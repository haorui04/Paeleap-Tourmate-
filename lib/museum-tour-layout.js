import { CubicBezierCurve3, Vector3 } from "three";

const RIGHT_CASE_X = 4;
const CASE_Z_OFFSET = 1.5;
const AISLE_X = 0;

export function getExhibitCasePosition([x, , z]) {
  return [x > 0 ? RIGHT_CASE_X : x - 1.7, 0, z - CASE_Z_OFFSET];
}

export function getRabbitStop(waypoint) {
  const [x, y] = waypoint;
  return x > 0 ? [x, y, getExhibitCasePosition(waypoint)[2]] : waypoint;
}

export function createAislePath(from, to) {
  // Both handles pull the hop toward the open aisle between the display columns.
  // The curve stays between the aisle-side stops for its entire length.
  return new CubicBezierCurve3(
    new Vector3(...from),
    new Vector3(AISLE_X, from[1], from[2]),
    new Vector3(AISLE_X, to[1], to[2]),
    new Vector3(...to)
  );
}
