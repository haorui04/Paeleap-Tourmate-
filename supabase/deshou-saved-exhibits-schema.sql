begin;

create table public.deshou_saved_exhibits (
  user_id uuid not null references auth.users (id) on delete cascade,
  artifact_id text not null references public.deshou_artifacts (id) on delete cascade,
  primary key (user_id, artifact_id)
);

create index deshou_saved_exhibits_artifact_idx on public.deshou_saved_exhibits (artifact_id);

alter table public.deshou_saved_exhibits enable row level security;
revoke all on public.deshou_saved_exhibits from public, anon, authenticated;
grant select, insert, delete on public.deshou_saved_exhibits to authenticated;

create policy "Read own saved exhibits" on public.deshou_saved_exhibits
  for select to authenticated using ((select auth.uid()) = user_id);

create policy "Save exhibits to own account" on public.deshou_saved_exhibits
  for insert to authenticated with check ((select auth.uid()) = user_id);

create policy "Remove own saved exhibits" on public.deshou_saved_exhibits
  for delete to authenticated using ((select auth.uid()) = user_id);

commit;
