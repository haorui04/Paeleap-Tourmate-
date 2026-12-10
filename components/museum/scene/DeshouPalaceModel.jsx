import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  BufferGeometry, CatmullRomCurve3, Color, DataTexture, DoubleSide, Float32BufferAttribute,
  LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial, Object3D, RepeatWrapping, SRGBColorSpace,
  TubeGeometry, Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const HALF_TURN = Math.PI / 2;
const STONE = "#b8b8b2";
const PLASTER = "#ddd9ce";
const TIMBER = "#683d2c";
const BEAMS = "#44312b";
const DOORS = "#695247";
const FASCIA = "#373b3f";
const ROOF = "#a3adbd";
const DARK_ROOF = "#616b78";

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

function makeTexture(size, sample) {
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const shade = sample(x / size, y / size, x, y);
      pixels.set([shade, shade, shade, 255], (y * size + x) * 4);
    }
  }
  const texture = new DataTexture(pixels, size, size);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function grain(x, y) {
  return (((x * 47 + y * 131) ^ (x * 13 + y * 39)) & 31) / 31;
}

function roofTexture() {
  return makeTexture(128, (u, v, x, y) => {
    const channel = u * 8 % 1;
    const course = v * 6 % 1;
    const rib = Math.pow(Math.sin(channel * Math.PI), 1.5);
    return (channel < .12 ? 51 : 81 + 77 * rib) - (course < .09 ? 22 : 0) + 13 * grain(x, y);
  });
}

function stoneTexture() {
  return makeTexture(128, (u, v, x, y) => {
    const row = Math.floor(v * 4);
    const joint = v * 4 % 1 < .045 || (u * 3 + row * .5) % 1 < .032;
    return (joint ? 155 : 223) + Math.sin((x + y) * .13) * 4 + grain(x, y) * 12;
  });
}

// Smooth concave slopes, a raised eave at each corner, and a short hip at either end.
function makeRoof(width, depth, rise, tile) {
  const ridge = Math.max(width / 2 - depth * .39, width * .18);
  const halfWidth = width / 2;
  const halfDepth = depth / 2;
  const eave = [
    [-halfWidth, -halfDepth], [halfWidth, -halfDepth],
    [halfWidth, halfDepth], [-halfWidth, halfDepth],
  ];
  const crest = [[-ridge, -.025], [ridge, -.025], [ridge, .025], [-ridge, .025]];
  const count = 24;
  const points = [];
  const uv = [];
  const index = [];
  const edges = [];

  for (let panel = 0; panel < 4; panel++) {
    const next = (panel + 1) % 4;
    const base = points.length / 3;
    const edge = [];
    const hip = [];
    const length = panel % 2 ? depth : width;
    for (let row = 0; row <= count; row++) {
      const t = row / count;
      const inset = t ** .9;
      for (let column = 0; column <= count; column++) {
        const u = column / count;
        const x = (eave[panel][0] * (1 - u) + eave[next][0] * u) * (1 - inset)
          + (crest[panel][0] * (1 - u) + crest[next][0] * u) * inset;
        const z = (eave[panel][1] * (1 - u) + eave[next][1] * u) * (1 - inset)
          + (crest[panel][1] * (1 - u) + crest[next][1] * u) * inset;
        const y = rise * (.3 * t + .7 * t ** 1.85)
          + Math.min(.43, rise * .16) * (1 - t) ** 3 * Math.abs(2 * u - 1) ** 6;
        points.push(x, y, z);
        uv.push(u * length * (tile ? .73 : .08), t * depth * (tile ? .46 : .08));
        if (row === 0) edge.push(new Vector3(x, y, z));
        if (column === 0) hip.push(new Vector3(x, y + .025, z));
        if (row < count && column < count) {
          const a = base + row * (count + 1) + column;
          const b = a + count + 1;
          index.push(a, b, a + 1, a + 1, b, b + 1);
        }
      }
    }
    edges.push(new TubeGeometry(new CatmullRomCurve3(edge), 24, .058, 5, false));
    edges.push(new TubeGeometry(new CatmullRomCurve3(hip), 18, .064, 5, false));
  }
  edges.push(new TubeGeometry(new CatmullRomCurve3([
    new Vector3(-ridge - .24, rise + .25, 0),
    new Vector3(-ridge + .16, rise + .11, 0),
    new Vector3(0, rise + .095, 0),
    new Vector3(ridge - .16, rise + .11, 0),
    new Vector3(ridge + .24, rise + .25, 0),
  ]), 30, .11, 6, false));
  const surface = new BufferGeometry();
  surface.setAttribute("position", new Float32BufferAttribute(points, 3));
  surface.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  surface.setIndex(index);
  surface.computeVertexNormals();
  const edging = mergeGeometries(edges);
  edges.forEach(edge => edge.dispose());
  return { surface, edging };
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

  put(STONE, 0, plinth / 2, 0, width + .51, plinth, depth + .52);
  put("#c9c6bc", 0, plinth - .06, 0, width + .64, .13, depth + .65);
  put(BEAMS, 0, top - .04, 0, width + .28, .32, depth + .26);
  put(PLASTER, 0, plinth + height / 2, (face - back) / 2, width - .13, height, face + back - .12);

  for (const side of [-1, 1]) {
    const panelZ = side < 0 ? -back + .05 : face;
    put(TIMBER, 0, plinth + .43, panelZ, width, .11, .14);
    put(TIMBER, 0, top - .5, panelZ, width, .14, .18);
    put(BEAMS, 0, top - .18, side * back, width, .21, .25);
    for (let i = 0; i <= bays; i++) {
      const bayWidth = width / bays;
      const line = -width / 2 + i * bayWidth;
      put(TIMBER, line, plinth + height / 2, side * (back - .04), .19, height, .19);
      put("#9d9d93", line, plinth + .1, side * (back - .04), .31, .2, .29);
      put(TIMBER, line, top - .2, side * back, .38, .17, .36);
      if (i === bays) continue;
      const center = line + bayWidth / 2;
      if (porch || windows) {
        const openingWidth = bayWidth * .73;
        const openingHeight = height * (porch ? .67 : .48);
        const sill = plinth + (porch ? .15 : height * .32);
        put(BEAMS, center, sill + openingHeight / 2, panelZ + side * .022, openingWidth + .12, openingHeight + .12, .085);
        put(porch ? DOORS : "#625e57", center, sill + openingHeight / 2, panelZ + side * .074, openingWidth, openingHeight, .04);
        for (let mullion = -1; mullion <= 1; mullion++) {
          put(TIMBER, center + mullion * openingWidth * .25, sill + openingHeight / 2, panelZ + side * .102, .042, openingHeight, .055);
        }
        put(TIMBER, center, sill + openingHeight * .67, panelZ + side * .102, openingWidth, .043, .055);
      }
    }
    for (let rafter = -Math.floor(width * 1.45); rafter <= Math.floor(width * 1.45); rafter++) {
      put(BEAMS, rafter / 2.9, top + .009, side * (back + .39), .073, .105, .8);
    }
    for (let post = -1; post <= 1; post++) {
      put(TIMBER, side * width / 2, plinth + height / 2, post * (back - .13), .17, height, .16);
    }
    put(TIMBER, side * width / 2, top - .49, 0, .15, .13, depth);
  }

  if (stair) {
    const steps = plinth > .75 ? 7 : 4;
    for (let n = 0; n < steps; n++) {
      const h = plinth * (steps - n) / steps;
      put(n % 2 ? STONE : "#c2bfb6", 0, h / 2, back + .39 + n * .29, stair, h, .34);
    }
  }
  roofs.push({ x, y: top + .07, z, width: width + 1.55, depth: depth + 1.82, rise, turn });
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
    for (let p = -Math.floor(w); p <= Math.floor(w); p++) {
      box("#323f43", x - .2 + p * .48, above + .35, z + d / 2, .31, .34, .03);
    }
    if (row === levels - 1) roofs.push({ x: x - .2, y: above + .68, z, width: w + .45, depth: d + .46, rise: .64, turn: 0, tile: false });
  }
}

function makeScene() {
  const boxes = [];
  const roofs = [];
  const box = (color, x, y, z, w, h, d, turn = 0) => {
    boxes.push({ color, x, y, z, w, h, d, turn });
  };

  // Raised museum platform with pale masonry, panels, grilles and recessed service openings.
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
    for (let col = -8; col <= 8; col++) {
      box("#a6a7a3", col * 2.2, -1.18, edge + side * .01, .075, 1.92, .043);
    }
    for (let i = -5; i <= 5; i++) {
      box("#666e6c", i * 2.7, -2.06, edge + side * .03, .78, .47, .062);
      box("#737975", side * 19.24, -1.89, i * 2.75, .065, .52, 1.1);
    }
  }

  for (const hall of HALLS) addHall(box, roofs, hall);
  addMuseumAnnex(box, roofs, -4.9, -16.9, 15.2, 7.05, 1);
  addMuseumAnnex(box, roofs, 10.3, -17.25, 16.8, 7.35, 2);

  // Open central court with the pale pavement and low rectilinear stonework in the photo.
  box("#c7c3b6", -.65, .035, 3, 20.6, .07, 20.35);
  box("#b5b2a7", -.2, .105, 4.7, 13.6, .08, .11);
  box("#b5b2a7", 3.9, .105, 1.4, .11, .08, 8.1);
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

function PalaceRoof({ roof, tiles, trim }) {
  const { x, y, z, width, depth, rise, turn, tile = true } = roof;
  const { surface, edging } = useMemo(() => makeRoof(width, depth, rise, tile), [width, depth, rise, tile]);
  useEffect(() => () => {
    surface.dispose();
    edging.dispose();
  }, [surface, edging]);
  return <group position={[x, y, z]} rotation={[0, turn, 0]}>
    <mesh geometry={surface} castShadow receiveShadow>
      <meshStandardMaterial color={tile ? ROOF : DARK_ROOF} map={tile ? tiles : null} roughness={.88} side={DoubleSide} />
    </mesh>
    <mesh geometry={edging} material={trim} receiveShadow />
  </group>;
}

export default function DeshouPalaceModel() {
  const { boxes, roofs } = useMemo(makeScene, []);
  const [tiles, paving] = useMemo(() => {
    const stone = stoneTexture();
    stone.repeat.set(7, 5);
    return [roofTexture(), stone];
  }, []);
  const trim = useMemo(() => new MeshStandardMaterial({ color: FASCIA, roughness: .92 }), []);
  useEffect(() => () => {
    trim.dispose();
    tiles.dispose();
    paving.dispose();
  }, [tiles, paving, trim]);

  return <group>
    <mesh position={[-.65, .073, 3]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[20.6, 20.35]} />
      <meshStandardMaterial color="#d3cfc3" map={paving} roughness={.94} />
    </mesh>
    <InstancedDetails items={boxes} />
    {roofs.map(roof => <PalaceRoof key={roof.x + "," + roof.z} roof={roof} tiles={tiles} trim={trim} />)}
  </group>;
}
