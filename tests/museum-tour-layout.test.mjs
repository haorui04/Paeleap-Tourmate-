import assert from "node:assert/strict";
import test from "node:test";
import { createAislePath, getExhibitCasePosition, getRabbitStop } from "../lib/museum-tour-layout.js";
import { ENTRANCE, tourWaypoint } from "../lib/museum-tour-state.js";

test("right-hand cases move toward the wall and the rabbit introduces them from the aisle side", () => {
  const left = tourWaypoint(0);
  const right = tourWaypoint(1);
  assert.deepEqual(getExhibitCasePosition(left), [left[0] - 1.7, 0, left[2] - 1.5]);
  assert.deepEqual(getRabbitStop(left), left);

  const [caseX, , caseZ] = getExhibitCasePosition(right);
  const [stopX, , stopZ] = getRabbitStop(right);
  assert(caseX > right[0]);
  assert(caseX + 0.8 < 5.75, "case clears the right-side posts");
  assert(stopX + 0.85 < caseX - 0.8, "rabbit stands clear to the left of the case");
  assert.equal(stopZ, caseZ, "rabbit introduces the case from beside it");
});

test("every hop follows the open aisle and clears both columns of cases", () => {
  const waypoints = Array.from({ length: 12 }, (_, index) => tourWaypoint(index));
  const cases = waypoints.map(getExhibitCasePosition);
  const stops = [ENTRANCE, ...waypoints.map(getRabbitStop)];
  // The tops are 1.6 × 1.4 units. Allow 0.85 units for the rabbit's turning footprint.
  const clearanceX = 0.8 + 0.85;
  const clearanceZ = 0.7 + 0.85;

  for (let i = 1; i < stops.length; i++) {
    const path = createAislePath(stops[i - 1], stops[i]);
    assert.deepEqual(path.getPointAt(0).toArray(), stops[i - 1]);
    assert.deepEqual(path.getPointAt(1).toArray(), stops[i]);
    for (const { x, z } of path.getSpacedPoints(100)) {
      for (const [caseX, , caseZ] of cases) {
        assert(Math.abs(x - caseX) > clearanceX || Math.abs(z - caseZ) > clearanceZ,
          `Hop ${i} intersects a case at (${caseX}, ${caseZ})`);
      }
    }
  }
});
