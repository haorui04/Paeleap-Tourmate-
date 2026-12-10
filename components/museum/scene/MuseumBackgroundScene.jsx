"use client";

import { Component, useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { MathUtils, PCFSoftShadowMap } from "three";
import DeshouPalaceModel from "./DeshouPalaceModel.jsx";
import styles from "./MuseumBackgroundScene.module.css";

const MIST = "#384744";
const REFERENCE_ANGLE = -.67;

function CameraRig({ moving }) {
  const { camera, size, scene } = useThree();
  const time = useRef(0);
  const pointer = useRef({ x: 0, y: 0 });
  const aspect = size.width / Math.max(size.height, 1);
  const radius = 58 / Math.min(1.16, Math.max(.56, aspect));
  const targetX = aspect > 1 ? -10.3 : -.8;
  const targetY = aspect > 1 ? 6.4 : 4.8;

  useEffect(() => {
    const angle = REFERENCE_ANGLE + Math.sin(time.current * .17) * .135;
    camera.position.set(Math.sin(angle) * radius, radius * .77, Math.cos(angle) * radius);
    camera.lookAt(targetX, targetY, 0);
    if (scene.fog) {
      scene.fog.near = radius * 1.25;
      scene.fog.far = radius * 2.55;
    }
  }, [camera, radius, targetX, targetY, scene]);

  useEffect(() => {
    if (!moving) return;
    const move = event => {
      if (event.pointerType === "mouse") {
        pointer.current = { x: event.clientX / window.innerWidth * 2 - 1, y: event.clientY / window.innerHeight * 2 - 1 };
      }
    };
    const reset = () => { pointer.current = { x: 0, y: 0 }; };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("blur", reset);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("blur", reset);
    };
  }, [moving]);

  useFrame((_, delta) => {
    if (!moving) return;
    const step = Math.min(delta, .05);
    time.current += step;
    const angle = REFERENCE_ANGLE + Math.sin(time.current * .17) * .135 + pointer.current.x * .043;
    camera.position.x = MathUtils.damp(camera.position.x, Math.sin(angle) * radius, 1.6, step);
    camera.position.z = MathUtils.damp(camera.position.z, Math.cos(angle) * radius, 1.6, step);
    camera.position.y = MathUtils.damp(camera.position.y, radius * (.77 + pointer.current.y * .033), 1.6, step);
    camera.lookAt(targetX, targetY, 0);
  });
  return null;
}

function PalaceFallback() {
  return <div className={styles.fallback}>
    <svg viewBox="0 0 1000 700" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <path d="M102 348 565 158 945 321 480 552Z" fill="#bcb8ab"/>
      <path d="M102 348 480 552 945 321 945 355 480 594 102 385Z" fill="#858987"/>
      <path d="M287 355 551 237 732 320 468 459Z" fill="#d2cbb9"/>
      <path d="M132 352 458 532 458 504 132 326ZM467 504 916 306 916 333 467 555Z" fill="#5d4036"/>
      <path d="M121 323 160 294 477 474 460 513ZM449 501 479 448 862 278 928 304 833 348 480 525Z" fill="#414c58"/>
      <path d="M171 283 478 160 572 201 258 333ZM543 212 608 169 875 276 836 313Z" fill="#3a4650"/>
      <path d="M279 201 541 102 712 160 607 200 558 178 383 240Z" fill="#535d64"/>
      <path d="M485 490 850 328M150 351 451 514M225 296 525 177M604 190 848 287" fill="none" stroke="#7b858e" strokeWidth="2"/>
    </svg>
  </div>;
}

class WebGLBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <PalaceFallback/> : this.props.children; }
}

export default function MuseumBackgroundScene({ paused = false, reducedMotion = false }) {
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(true);
  const [lost, setLost] = useState(false);
  const host = useRef(null);
  useEffect(() => {
    setMounted(true);
    const update = () => setVisible(!document.hidden);
    update();
    const node = host.current;
    const contextLost = event => { event.preventDefault(); setLost(true); };
    document.addEventListener("visibilitychange", update);
    node.addEventListener("webglcontextlost", contextLost, true);
    return () => {
      document.removeEventListener("visibilitychange", update);
      node.removeEventListener("webglcontextlost", contextLost, true);
    };
  }, []);
  const moving = !paused && !reducedMotion && visible;
  return <div ref={host} className={styles.background} aria-hidden="true" data-museum-scene>
    <PalaceFallback/>
    {mounted && !lost && <WebGLBoundary><Canvas
      shadows={{ type: PCFSoftShadowMap }} dpr={[1, 1.5]} camera={{ position: [-31, 38, 39], fov: 45, near: .25, far: 270 }}
      frameloop={!visible ? "never" : moving ? "always" : "demand"}
      gl={{ antialias: true, alpha: false, powerPreference: "low-power" }}
      fallback={<PalaceFallback/>}>
      <color attach="background" args={[MIST]}/>
      <fog attach="fog" args={[MIST, 51, 130]}/>
      <hemisphereLight args={["#e0eafb", "#786c57", 1.45]}/>
      <directionalLight position={[-23, 43, 30]} color="#fff2d8" intensity={2.25} castShadow
        shadow-mapSize={[2048, 2048]} shadow-camera-left={-32} shadow-camera-right={32}
        shadow-camera-top={33} shadow-camera-bottom={-31} shadow-camera-far={100}
        shadow-normalBias={.07} shadow-autoUpdate={false} shadow-needsUpdate/>
      <CameraRig moving={moving}/>
      <DeshouPalaceModel/>
    </Canvas></WebGLBoundary>}
    <div className={styles.shade}/>
  </div>;
}
