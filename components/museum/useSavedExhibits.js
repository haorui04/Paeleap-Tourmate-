"use client";

import { useEffect, useReducer, useRef, useState } from "react";

const table = "deshou_saved_exhibits";
const empty = { ids: [], status: "loading", pending: false, writeFailure: null };
const requestSignal = signal => AbortSignal.any([signal, AbortSignal.timeout(10000)]);

async function readSavedExhibits(client, ownerId, signal) {
  const ids = [];
  const pageSize = 500;
  const deadline = requestSignal(signal);
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await client.from(table).select("artifact_id")
      .eq("user_id", ownerId).order("artifact_id")
      .range(offset, offset + pageSize - 1).abortSignal(deadline);
    if (error) throw error;
    ids.push(...data.map(row => row.artifact_id));
    if (data.length < pageSize) return ids;
  }
}

export function useSavedExhibits(client, ownerId) {
  const current = useRef(null);
  const [snapshot, setSnapshot] = useState(null);
  const [revision, retry] = useReducer(value => value + 1, 0);

  useEffect(() => {
    if (!client || !ownerId) return;
    const controller = new AbortController();
    const request = { ownerId, controller, state: empty };
    current.current = request;
    setSnapshot({ ownerId, ...empty });
    readSavedExhibits(client, ownerId, controller.signal).then(
      ids => apply(request, { ids, status: "ready" }),
      () => apply(request, { status: "error" })
    );
    return () => {
      current.current = null;
      controller.abort();
    };
  }, [client, ownerId, revision]);

  function apply(request, changes) {
    if (current.current !== request) return;
    request.state = { ...request.state, ...changes };
    setSnapshot({ ownerId: request.ownerId, ...request.state });
  }

  async function updateSaved(artifactId, removing) {
    const request = current.current;
    if (!request || request.ownerId !== ownerId || request.state.pending) return;
    const { ids, status } = request.state;
    if (status === "error") { retry(); return; }
    if (status !== "ready") return;
    if (ids.includes(artifactId) !== removing) return;

    apply(request, { pending: true, writeFailure: null });
    try {
      const query = removing
        ? client.from(table).delete().eq("user_id", ownerId).eq("artifact_id", artifactId)
        : client.from(table).upsert({ user_id: ownerId, artifact_id: artifactId }, {
          onConflict: "user_id,artifact_id", ignoreDuplicates: true
        });
      const { error } = await query.abortSignal(requestSignal(request.controller.signal));
      if (error) throw error;
      apply(request, {
        ids: removing ? ids.filter(id => id !== artifactId) : [...ids, artifactId],
        pending: false
      });
    } catch {
      apply(request, { pending: false, writeFailure: removing ? "remove" : "save" });
    }
  }

  const state = ownerId && snapshot?.ownerId === ownerId ? snapshot : empty;
  return {
    ...state,
    save: artifactId => updateSaved(artifactId, false),
    remove: artifactId => updateSaved(artifactId, true),
    retry
  };
}
