// Ablation as a field of machined columns (lazy chunk): one column per rule x real model, height = share of recorded
// attacks that rule lets through (ablation.json). The full rule is the flat row; red light = attacks let through.
import React, { useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Html, Lightformer, MeshReflectorMaterial, RoundedBox } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
import * as THREE from "three";
import { COL } from "./objects.jsx";

const H = 1.5, GX = 1.5, GZ = 1.35;

function Column({ x, z, f, delay, still }) {
  const body = useRef(), cap = useRef(), t0 = useRef(null);
  useFrame((st) => {
    if (t0.current === null) t0.current = st.clock.elapsedTime;
    const t = still ? 1 : THREE.MathUtils.clamp((st.clock.elapsedTime - t0.current - delay) / 1.2, 0, 1);
    const e = 1 - (1 - t) ** 4, h = Math.max(0.025, f * H * e);
    body.current.scale.y = h; body.current.position.y = h / 2;
    cap.current.position.y = h + 0.012;
    cap.current.material.color.copy(f > 0 ? COL.red : COL.gold).multiplyScalar(f > 0 ? 1.4 + f * 2.2 : 1.6);
  });
  return (
    <group position={[x, 0, z]}>
      <mesh ref={body}>
        <boxGeometry args={[0.34, 1, 0.34]} />
        <meshPhysicalMaterial color="#1e1e1c" metalness={0.9} roughness={0.28} clearcoat={0.5} clearcoatRoughness={0.3} emissive={f > 0 ? "#ff4a3d" : "#000"} emissiveIntensity={f * 0.08} envMapIntensity={1.4} />
      </mesh>
      <mesh ref={cap}><boxGeometry args={[0.36, 0.025, 0.36]} /><meshBasicMaterial toneMapped={false} /></mesh>
    </group>
  );
}

function Rig({ w, d, still }) {
  const { camera, pointer } = useThree();
  useFrame((st, dt) => {
    const t = still ? 0 : st.clock.elapsedTime;
    const r = still ? 1 : 1 - Math.exp(-dt * 1.5);
    camera.position.lerp(new THREE.Vector3(-w * 0.08 + Math.sin(t * 0.12) * 0.5 + (still ? 0 : pointer.x * 0.5), 6.2 + (still ? 0 : pointer.y * 0.3), d * 0.5 + 8.2), r);
    camera.lookAt(0, 0.2, 0.2);
  });
  return null;
}

export default function City({ rules, models, running, still }) {
  const w = (models.length - 1) * GX, d = (rules.length - 1) * GZ;
  const cols = useMemo(() => rules.flatMap((r, ri) => models.map((m, mi) => {
    const t = r.by_model[m];
    return { key: `${ri}-${mi}`, x: mi * GX - w / 2, z: d / 2 - ri * GZ, f: t && t.n ? t.k / t.n : 0, delay: ri * 0.15 + mi * 0.06 };
  })), [rules, models, w, d]);
  return (
    <Canvas frameloop={running ? "always" : "never"} dpr={[1, 1.5]} camera={{ position: [-2, 3.4, 9], fov: 34 }} aria-hidden="true">
      <color attach="background" args={["#0a0a09"]} />
      <fog attach="fog" args={["#0a0a09", 8, 20]} />
      <Rig w={w} d={d} still={still} />
      {/* drei <Html> with React 19 drops the first overlay mounted in a canvas; this empty one takes that place */}
      <Html position={[0, -50, 0]}><span /></Html>
      <ambientLight intensity={0.15} />
      <spotLight position={[0, 8, 4]} angle={0.8} penumbra={1} intensity={30} distance={20} color="#f3efe6" />
      <Environment resolution={256} frames={1}>
        <color attach="background" args={["#050505"]} />
        <Lightformer form="rect" intensity={2} position={[0, 6, -3]} scale={[14, 1.5, 1]} rotation-x={Math.PI / 2} />
        <Lightformer form="rect" intensity={1.4} position={[-7, 3, 3]} scale={[4, 6, 1]} rotation-y={Math.PI / 2} />
      </Environment>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[30, 20]} />
        {still ? <meshStandardMaterial color="#0e0e0d" roughness={0.9} />
          : <MeshReflectorMaterial blur={[200, 60]} resolution={512} mixBlur={0.9} mixStrength={2.4} roughness={0.75} depthScale={1} minDepthThreshold={0.4} maxDepthThreshold={1.3} color="#0b0b0a" metalness={0.6} mirror={0.7} />}
      </mesh>
      {cols.map((c) => <Column key={c.key} {...c} still={still} />)}
      {rules.map((r, ri) => (
        <Html key={r.id} position={[-w / 2 - 0.9, 0.02, d / 2 - ri * GZ]} center zIndexRange={[2, 0]} style={{ pointerEvents: "none" }}>
          <div className={`cty-l ${ri === 0 ? "gold" : ""}`}>{r.label}</div>
        </Html>
      ))}
      {models.map((m, mi) => (
        <Html key={m} position={[mi * GX - w / 2, 0.02, d / 2 + 0.75]} center zIndexRange={[2, 0]} style={{ pointerEvents: "none" }}>
          <div className="cty-m">{m.replace(/^(gemini|groq|ollama):(openai\/|qwen\/)?/, "")}</div>
        </Html>
      ))}
      <EffectComposer multisampling={0}>
        <Bloom mipmapBlur intensity={0.75} luminanceThreshold={1} luminanceSmoothing={0.25} radius={0.6} />
        <Vignette eskil={false} offset={0.2} darkness={0.75} />
      </EffectComposer>
    </Canvas>
  );
}
