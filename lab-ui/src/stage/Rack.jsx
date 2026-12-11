// The seven THANATOS agents as a rack of glass monoliths (lazy chunk). Red cores: the two that attack. The chosen one speaks.
import React, { useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, MeshReflectorMaterial } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
import * as THREE from "three";
import { Monolith } from "./objects.jsx";
import { LightCone } from "./fx.jsx";
import { COL } from "./objects.jsx";

function Rig({ n, k, still }) {
  const { camera, pointer, size } = useThree();
  const look = useRef(new THREE.Vector3());
  useFrame((st, dt) => {
    const span = (n - 1) * 1.25, x = (k - (n - 1) / 2) * 1.25;
    const fit = (span / 2 + 1) / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * (size.width / size.height));
    const r = still ? 1 : 1 - Math.exp(-dt * 2);
    camera.position.lerp(new THREE.Vector3(x * 0.35 + (still ? 0 : pointer.x * 0.4), 1.9 + (still ? 0 : pointer.y * 0.2), Math.max(4.6, fit * 0.92)), r);
    look.current.lerp(new THREE.Vector3(x * 0.25, 0.75, 0), r);
    camera.lookAt(look.current);
  });
  return null;
}

export default function Rack({ tones, k, running, still }) {
  const n = tones.length;
  return (
    <Canvas frameloop={running ? "always" : "never"} dpr={[1, 1.5]} camera={{ position: [0, 2, 6], fov: 32 }} aria-hidden="true">
      <color attach="background" args={["#0a0a09"]} />
      <fog attach="fog" args={["#0a0a09", 6, 16]} />
      <Rig n={n} k={k} still={still} />
      <ambientLight intensity={0.12} />
      <spotLight position={[0, 6, 3]} angle={0.8} penumbra={1} intensity={24} distance={14} color="#f3efe6" />
      <Environment resolution={256} frames={1}>
        <color attach="background" args={["#050505"]} />
        <Lightformer form="rect" intensity={2.2} position={[0, 5, -2]} scale={[12, 1.2, 1]} rotation-x={Math.PI / 2} />
        <Lightformer form="rect" intensity={1.3} position={[-6, 2, 3]} scale={[4, 6, 1]} rotation-y={Math.PI / 2} />
        <Lightformer form="rect" intensity={1.6} position={[6, 2, 2]} scale={[3, 6, 1]} rotation-y={-Math.PI / 2} color="#dfe6ee" />
      </Environment>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[30, 14]} />
        {still ? <meshStandardMaterial color="#0e0e0d" roughness={0.9} />
          : <MeshReflectorMaterial blur={[200, 60]} resolution={512} mixBlur={0.9} mixStrength={2.6} roughness={0.75} depthScale={1} minDepthThreshold={0.4} maxDepthThreshold={1.3} color="#0b0b0a" metalness={0.6} mirror={0.7} />}
      </mesh>
      {tones.map((t, i) => (
        <group key={i} position={[(i - (n - 1) / 2) * 1.25, 0, 0]}>
          <LightCone on={i === k} color={t === "bad" ? COL.red : COL.ink} h={3} r={0.75} />
          <Monolith tone={t || "ink"} active speaking={i === k} />
        </group>
      ))}
      <EffectComposer multisampling={0}>
        <Bloom mipmapBlur intensity={0.8} luminanceThreshold={1} luminanceSmoothing={0.25} radius={0.65} />
        <Vignette eskil={false} offset={0.2} darkness={0.75} />
      </EffectComposer>
    </Canvas>
  );
}
