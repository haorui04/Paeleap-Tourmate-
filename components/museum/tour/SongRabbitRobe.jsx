"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BufferGeometry, CanvasTexture, CatmullRomCurve3, DoubleSide,
  Float32BufferAttribute, MathUtils, SRGBColorSpace, Vector3,
} from "three";

const TWO_PI = Math.PI * 2;
const jade = "#769989";
const sides = [-1, 1];

function floralSprig(ctx, x, y, scale, rotation = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(rotation);
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = "#bba564";
  ctx.beginPath();
  ctx.moveTo(-26, 17);
  ctx.bezierCurveTo(-3, 17, 3, -14, 25, -17);
  ctx.stroke();

  for (const [lx, ly, angle] of [[-13, 11, -.85], [2, 1, .5], [13, -10, -.55]]) {
    ctx.beginPath();
    ctx.ellipse(lx, ly, 8, 2.6, angle, 0, TWO_PI);
    ctx.fillStyle = "#719d82";
    ctx.fill();
  }
  for (const [cx, cy, size] of [[-13, -2, 5.4], [4, -13, 6.5], [22, -19, 4.1]]) {
    for (let petal = 0; petal < 5; petal++) {
      const a = petal * TWO_PI / 5;
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * size, cy + Math.sin(a) * size, size, size * .54, a, 0, TWO_PI);
      ctx.fillStyle = petal % 2 ? "#ccac79" : "#e1c995";
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, size * .4, 0, TWO_PI);
    ctx.fillStyle = "#d59176";
    ctx.fill();
  }
  ctx.restore();
}

function silkTexture(isSleeve) {
  const canvas = document.createElement("canvas");
  canvas.width = isSleeve ? 1024 : 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d");
  const { width, height } = canvas;
  const fill = ctx.createLinearGradient(0, 0, 0, height);
  fill.addColorStop(0, "#638f7c");
  fill.addColorStop(.53, "#537c6d");
  fill.addColorStop(1, "#3c6258");
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, width, height);

  // Fine warp and weft, then a larger woven diamond pattern to read at tour distance.
  ctx.fillStyle = "#f5e7c81a";
  for (let x = 0; x < width; x += 5) ctx.fillRect(x, 0, 1, height);
  ctx.fillStyle = "#183f341d";
  for (let y = 0; y < height; y += 4) ctx.fillRect(0, y, width, 1);
  ctx.strokeStyle = "#a9cdad28";
  ctx.lineWidth = 2.5;
  for (let y = 30; y < height; y += 52) {
    for (let x = y % 104; x < width; x += 68) {
      ctx.beginPath();
      ctx.moveTo(x, y - 19);
      ctx.lineTo(x + 25, y);
      ctx.lineTo(x, y + 19);
      ctx.lineTo(x - 25, y);
      ctx.closePath();
      ctx.stroke();
    }
  }

  const hem = isSleeve ? 817 : 888;
  ctx.fillStyle = "#294c46";
  ctx.fillRect(0, hem, width, height - hem);
  for (const y of [hem + 11, hem + 21, height - 18]) {
    ctx.fillStyle = "#d5bb79";
    ctx.fillRect(0, y, width, 4);
  }
  for (let x = 44; x < width; x += 102) floralSprig(ctx, x, (hem + height) / 2 + 9, 1);

  if (!isSleeve) {
    // The UV edges are the two open fronts, so the plackets flex with the robe.
    for (const x of [0, width - 62]) {
      ctx.fillStyle = "#2a4f47";
      ctx.fillRect(x, 0, 62, height);
      ctx.fillStyle = "#c9ad70";
      ctx.fillRect(x + 5, 0, 4, height);
      ctx.fillRect(x + 53, 0, 4, height);
      for (let y = 46; y < height; y += 85) floralSprig(ctx, x + 30, y, .85, -Math.PI / 2);
    }
  }

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function tailoredMesh(isSleeve, side = 1) {
  const profile = isSleeve
    ? [[.135, 0, .19], [.186, -.15, .253], [.178, -.36, .246], [.142, -.56, .184]]
    : [[.29, 1.30, .277], [.47, 1.15, .392], [.535, .91, .455],
       [.543, .65, .444], [.591, .415, .448], [.642, .275, .458]];
  const fit = new CatmullRomCurve3(profile.map(point => new Vector3(...point)));
  const rings = isSleeve ? 28 : 48;
  const around = isSleeve ? 40 : 80;
  const positions = [], uvs = [], indices = [], drape = [];
  for (let row = 0; row <= rings; row++) {
    const v = row / rings;
    const { x: radius, y, z: depth } = fit.getPoint(v);
    const flex = v * v;
    for (let col = 0; col <= around; col++) {
      const u = col / around;
      const opening = isSleeve ? 0 : .25 + v * .085;
      const a = opening + u * (TWO_PI - 2 * opening);
      const fold = 1 + (isSleeve ? .032 : .052) * Math.cos(a * (isSleeve ? 5 : 9)) * (.34 + .66 * flex);
      const x = Math.sin(a) * radius * fold + (isSleeve ? side * .105 * v : 0);
      positions.push(x, y + Math.cos(a * 5) * flex * .012, Math.cos(a) * depth * fold);
      uvs.push(u, 1 - v);
      drape.push(.018 * flex * Math.sin(a), .016 * flex * Math.cos(a * 3), -.031 * flex * Math.cos(a));
      if (row < rings && col < around) {
        const i = row * (around + 1) + col;
        const below = i + around + 1;
        indices.push(i, below, i + 1, i + 1, below, below + 1);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.morphAttributes.position = [new Float32BufferAttribute(drape, 3)];
  geometry.morphTargetsRelative = true;
  geometry.computeVertexNormals();
  return geometry;
}

function Silk({ map }) {
  return <meshPhysicalMaterial map={map} side={DoubleSide} roughness={.62}
    sheen={.65} sheenColor={jade} sheenRoughness={.75} />;
}

/** A tailored, open-front outer robe inspired by surviving Southern Song beizi. */
export default function SongRabbitRobe({ gait, reducedMotion, idlePaused }) {
  const coat = useRef(null);
  const sleeves = useRef([]);
  const t = useRef(0);
  const movement = useRef(0);
  const fabric = useMemo(() => [
    { geometry: tailoredMesh(false), map: silkTexture(false) },
    { geometry: tailoredMesh(true, -1), map: silkTexture(true) },
    { geometry: tailoredMesh(true, 1), map: null },
  ], []);

  useEffect(() => () => {
    for (const { geometry, map } of fabric) {
      geometry.dispose();
      map?.dispose();
    }
  }, [fabric]);

  useFrame((_, delta) => {
    if (!coat.current || reducedMotion) return;
    const step = Math.min(delta, .05);
    const active = gait?.current?.moving;
    t.current += step;
    movement.current = idlePaused && !active ? 0 : MathUtils.damp(movement.current, active ? 1 : 0, 8, step);
    const idle = idlePaused ? 0 : Math.sin(t.current * 1.35) * .09;
    const swing = idle + movement.current * Math.sin((gait?.current?.phase ?? 0) - .65);
    coat.current.morphTargetInfluences[0] = swing;
    sides.forEach((side, index) => {
      const sleeve = sleeves.current[index];
      if (!sleeve) return;
      sleeve.rotation.x = swing * .10;
      sleeve.rotation.z = side * (.055 + Math.abs(swing) * .045);
    });
  });

  return <group>
    {/* A light inner layer and a muted silk tie are visible through the front opening. */}
    <mesh position={[0, .77, 0]} scale={[.486, .607, .394]} castShadow>
      <sphereGeometry args={[1, 40, 24]} />
      <meshPhysicalMaterial color="#eee1c3" roughness={.76} sheen={.35} />
    </mesh>
    <mesh position={[0, .751, .40]} scale={[.19, .052, .028]} castShadow>
      <sphereGeometry args={[1, 24, 12]} /><meshStandardMaterial color="#a36351" roughness={.74} />
    </mesh>
    <mesh position={[0, .75, .432]} scale={[.045, .041, .026]} castShadow>
      <sphereGeometry args={[1, 16, 12]} /><meshStandardMaterial color="#c99373" roughness={.66} />
    </mesh>
    <mesh ref={coat} args={[fabric[0].geometry]} castShadow>
      <Silk map={fabric[0].map} />
    </mesh>
    {sides.map((side, i) => <group key={side} ref={node => { sleeves.current[i] = node; }}
      position={[side * .405, 1.155, .018]} rotation={[0, 0, side * .055]}>
      <mesh args={[fabric[i + 1].geometry]} castShadow>
        <Silk map={fabric[1].map} />
      </mesh>
      <mesh position={[side * .105, -.573, .06]} scale={[.121, .135, .133]} castShadow>
        <sphereGeometry args={[1, 24, 16]} /><meshStandardMaterial color="#fff5df" roughness={.72} />
      </mesh>
    </group>)}
  </group>;
}
