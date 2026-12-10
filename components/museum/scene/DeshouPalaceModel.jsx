import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { BufferGeometry, Color, Float32BufferAttribute, Object3D } from "three";

const HALF_TURN = Math.PI / 2;
const STONE = "#b8b8b2";
const PLASTER = "#ddd9ce";
const TIMBER = "#683d2c";
const BEAMS = "#44312b";
const DOORS = "#695247";
const ROOF = "#505760";
const ROOF_TRIM = "#777d84";
const DARK_ROOF = "#555b64";

// Coordinates are proportions traced from the aerial reference. Positive z is the near edge.
const HALLS = [
  { x: 12.9, z: -4.3, width: 19.6, depth: 7, height: 3.25, rise: 2.72, bays: 11, turn: HALF_TURN, plinth: 1.02, porch: true, stair: 7 },
  { x: 13.65, z: 8.05, width: 8.2, depth: 6.25, height: 3.15, rise: 2.22, bays: 5, turn: HALF_TURN, plinth: .65, porch: true, stair: 2.3 },
  { x: -6.8, z: -7.1, width: 14.6, depth: 5.55, height: 2.5, rise: 2.05, bays: 9, plinth: .65, porch: true, stair: 5 },
  { x: 3.65, z: 14.95, width: 22.6, depth: 6.3, height: 2.95, rise: 2.6, bays: 14, windows: true },
  { x: -10.65, z: 13.8, width: 10.2, depth: 6.6, height: 2.9, rise: 2.52, bays: 5, turn: HALF_TURN, windows: true },
  { x: -14.2, z: 6.6, width: 9.2, depth: 4.6, height: 2.25, rise: 1.72, bays: 5, turn: HALF_TURN, windows: true },
  { x: -16.1, z: -.65, width: 6.6, depth: 3.65, height: 2.05, rise: 1.28, bays: 4, turn: HALF_TURN },
  { x: -15.9, z: -9.1, width: 7.5, depth: 4.9, height: 2.2, rise: 1.77, bays: 5, turn: HALF_TURN },
  { x: -11.25, z: -13.6, width: 12.5, depth: 2.75, height: 1.78, rise: .92, bays: 10, windows: true },
  { x: 3.6, z: -8.65, width: 6.2, depth: 2.7, height: 1.95, rise: .94, bays: 5, windows: true },
  { x: 7.05, z: 12.05, width: 9.3, depth: 2.6, height: 1.8, rise: .93, bays: 6, porch: true },
  { x: -11.05, z: 6.45, width: 5, depth: 2.5, height: 1.72, rise: .94, bays: 4, turn: HALF_TURN, porch: true },
];

// Three simple rings give the original flat facets and shallow flare at the eaves.
function makeRoof(width, depth, rise) {
  const rings = [
    [width / 2, depth / 2, 0],
    [width * .43, depth * .4, rise * .13],
    [width * .28, .055, rise],
  ].map(([x, z, y]) => [[-x, y, -z], [x, y, -z], [x, y, z], [-x, y, z]]);
  const vertices = [];

  for (let level = 0; level < rings.length - 1; level++) {
    const lower = rings[level];
    const upper = rings[level + 1];
    for (let side = 0; side < 4; side++) {
      const next = (side + 1) % 4;
      vertices.push(...lower[side], ...upper[side], ...lower[next],
        ...lower[next], ...upper[side], ...upper[next]);
    }
  }
  const ridge = rings[rings.length - 1];
  vertices.push(...ridge[0], ...ridge[3], ...ridge[1],
    ...ridge[1], ...ridge[3], ...ridge[2]);

  const surface = new BufferGeometry();
  surface.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  surface.computeVertexNormals();
  return surface;
}

function addHall(box, roofs, hall) {
  const { x, z, width, depth, height, rise, bays, turn = 0, plinth = .42, porch, stair, windows } = hall;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const put = (color, dx, y, dz, w, h, d) =>
    box(color, x + cos * dx + sin * dz, y, z - sin * dx + cos * dz, w, h, d, turn);
  const top = plinth + height;
  const back = depth / 2;
  const face = porch ? back - .95 : back - .075;
  const bayWidth = width / bays;
  const postWidth = Math.min(.23, bayWidth * .17);

  put(STONE, 0, plinth / 2, 0, width + .51, plinth, depth + .52);
  put("#c9c6bc", 0, plinth - .06, 0, width + .64, .13, depth + .65);
  put(BEAMS, 0, top - .055, 0, width + .28, .23, depth + .26);
  put(PLASTER, 0, plinth + height / 2, (face - back) / 2, width - .13, height, face + back - .12);

  for (const side of [-1, 1]) {
    const panelZ = side < 0 ? -back + .05 : face;
    if (porch) {
      put(DOORS, 0, plinth + height * .46, panelZ, width - bayWidth * .65, height * .8, .07);
    }
    put(TIMBER, 0, top - .18, side * back, width, .23, .23);
    for (let i = 0; i <= bays; i++) {
      const line = -width / 2 + i * bayWidth;
      put(TIMBER, line, plinth + height / 2, side * (back - .04), postWidth, height, postWidth);
      if (windows && i < bays) {
        put(DOORS, line + bayWidth / 2, plinth + height * .54, panelZ, bayWidth * .58, height * .48, .065);
      }
    }
    put(TIMBER, side * width / 2, top - .18, 0, .2, .23, depth);
  }

  if (stair) {
    const steps = plinth > .75 ? 7 : 4;
    for (let n = 0; n < steps; n++) {
      const h = plinth * (steps - n) / steps;
      put(n % 2 ? STONE : "#c2bfb6", 0, h / 2, back + .39 + n * .29, stair, h, .34);
    }
  }
  addRoof(box, roofs, { x, y: top + .07, z, width: width + 1.55, depth: depth + 1.82, rise, turn });
}

function addRoof(box, roofs, roof) {
  const { x, y, z, width, depth, rise, turn } = roof;
  roofs.push(roof);
  box(ROOF_TRIM, x, y + rise + .025, z, width * .58, .095, .16, turn);
  for (const side of [-1, 1]) {
    const offset = side * depth / 2;
    box(ROOF_TRIM, x + Math.sin(turn) * offset, y, z + Math.cos(turn) * offset, width, .09, .12, turn);
  }
}

function addMuseumAnnex(box, roofs, x, z, width, depth, levels) {
  box("#858585", x, 1.3, z, width, 2.6, depth);
  box("#555b64", x, 2.58, z, width + .28, .18, depth + .3);
  for (const side of [-1, 1]) {
    box("#818890", x, 2.77, z + side * depth / 2, width + .28, .29, .21);
    box("#818890", x + side * width / 2, 2.77, z, .21, .29, depth);
  }
  for (let row = 0; row < levels; row++) {
    const w = width * (.74 - row * .21);
    const d = depth * (.65 - row * .21);
    const above = 2.65 + row * .88;
    box("#4b4946", x - .2, above + .33, z, w, .64, d);
    box("#777e86", x - .2, above + .61, z, w + .29, .16, d + .25);
    box(DOORS, x - .2, above + .35, z + d / 2, w * .77, .34, .06);
    if (row === levels - 1) {
      addRoof(box, roofs, { x: x - .2, y: above + .68, z, width: w + .45, depth: d + .46, rise: .64, turn: 0, color: DARK_ROOF });
    }
  }
}

function makeScene() {
  const boxes = [];
  const roofs = [];
  const box = (color, x, y, z, w, h, d, turn = 0) => {
    boxes.push({ color, x, y, z, w, h, d, turn });
  };

  // Raised museum platform with simple masonry trim.
  const front = 18.5;
  const rear = -21.25;
  const center = (front + rear) / 2;
  const depth = front - rear;
  box("#c0bfbb", 0, -1.35, center, 38.4, 2.65, depth);
  for (const side of [-1, 1]) {
    const edge = side < 0 ? rear : front;
    box("#d1d0c9", 0, -.1, edge, 38.55, .26, .32);
    box("#cbc9c1", side * 19.2, -.1, center, .33, .26, depth);
    box("#a3a39b", 0, -2.57, edge, 38.55, .2, .27);
  }

  for (const hall of HALLS) addHall(box, roofs, hall);
  addMuseumAnnex(box, roofs, -4.9, -16.9, 15.2, 7.05, 1);
  addMuseumAnnex(box, roofs, 10.3, -17.25, 16.8, 7.35, 2);

  // Open central court with the pale pavement and low rectilinear stonework in the photo.
  box("#cecac0", -.65, .035, 3, 20.6, .07, 20.35);
  box("#aea99d", -.5, .13, 10.25, 14.6, .12, .47);
  for (let i = 0; i < 3; i++) {
    box(i % 2 ? "#aca89e" : "#b7b5aa", -4.7, .16 - i * .04, 8.5 + i * .37, 8.1, .24 - i * .08, .41);
  }
  const fragments = [
    [-6.5, 1.4, 1.8, .24], [-4.8, 2.1, 1.92, .26], [-3.2, 1.35, 1.33, .22],
    [1.45, 3.8, 2.4, .27], [2.85, 4.35, 1.35, .23], [5.65, 7.9, 1.55, .43],
    [-9.7, -3.1, .4, .41], [-8.1, -3.1, .44, .45], [-6.4, -3.1, .41, .4],
    [-9.6, 5.5, .75, .4], [-7.6, 6.5, 1.16, .38], [4.9, -1.5, .93, .58],
  ];
  fragments.forEach(([x, z, w, d], index) => box(index % 2 ? "#96948b" : "#aaa79c", x, .15, z, w, .16, d));
  return { boxes, roofs };
}

function InstancedDetails({ items }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    const matrix = new Object3D();
    const color = new Color();
    items.forEach(({ x, y, z, w, h, d, turn, color: shade }, i) => {
      matrix.position.set(x, y, z);
      matrix.rotation.y = turn;
      matrix.scale.set(w, h, d);
      matrix.updateMatrix();
      mesh.setMatrixAt(i, matrix.matrix);
      mesh.setColorAt(i, color.set(shade));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items]);
  return <instancedMesh ref={ref} args={[null, null, items.length]} castShadow receiveShadow>
    <boxGeometry />
    <meshStandardMaterial roughness={.93} />
  </instancedMesh>;
}

function PalaceRoof({ roof }) {
  const { x, y, z, width, depth, rise, turn, color = ROOF } = roof;
  const geometry = useMemo(() => makeRoof(width, depth, rise), [width, depth, rise]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  return <mesh position={[x, y, z]} rotation={[0, turn, 0]} geometry={geometry} castShadow receiveShadow>
    <meshStandardMaterial color={color} roughness={.84} />
  </mesh>;
}

export default function DeshouPalaceModel() {
  const { boxes, roofs } = useMemo(makeScene, []);
  return <group>
    <InstancedDetails items={boxes} />
    {roofs.map(roof => <PalaceRoof key={roof.x + "," + roof.z} roof={roof} />)}
  </group>;
}
