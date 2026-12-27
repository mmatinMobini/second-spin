import { Suspense, useEffect, useLayoutEffect } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { Stall, type StallData } from './Stall';

function PreviewCamera({ active, data }: { active: boolean; data: StallData }) {
  const camera = useThree((state) => state.camera);
  const invalidate = useThree((state) => state.invalidate);
  useLayoutEffect(() => {
    camera.position.set(0, 2.2, 6.8);
    camera.lookAt(0, 1.42, 0);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, invalidate]);
  // With reduced motion the preview only renders when the form or visibility changes.
  useEffect(() => {
    if (active) invalidate();
  }, [active, data, invalidate]);
  return null;
}

interface SellPreviewSceneProps {
  data: StallData;
  reducedMotion: boolean;
  active: boolean;
}

/** A single, larger stall that updates live as the seller fills in the form. */
export function SellPreviewScene({ data, reducedMotion, active }: SellPreviewSceneProps) {
  return (
    <Canvas
      shadows={{ type: THREE.PCFShadowMap }}
      dpr={[1, 1.75]}
      frameloop={!active ? 'never' : reducedMotion ? 'demand' : 'always'}
      gl={{ antialias: true, alpha: true }}
      camera={{ fov: 30, near: 0.1, far: 40, position: [0, 2.2, 6.8] }}
    >
      <PreviewCamera active={active} data={data} />
      <ambientLight intensity={0.56} color="#fff1e2" />
      <hemisphereLight args={['#fff6ea', '#cf9c74', 0.84]} />
      <directionalLight
        position={[3.5, 7.5, 5.5]}
        intensity={1.9}
        color="#fff0dc"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-3.5}
        shadow-camera-right={3.5}
        shadow-camera-top={3.5}
        shadow-camera-bottom={-3.5}
        shadow-camera-near={1}
        shadow-camera-far={22}
        shadow-bias={-0.0004}
        shadow-normalBias={0.025}
      />
      <Suspense fallback={null}>
        <Environment resolution={128} frames={1}>
          <Lightformer form="rect" intensity={1.6} color="#fff2e0" position={[0, 4, -6]} scale={[14, 8, 1]} />
          <Lightformer form="rect" intensity={2.1} color="#ffd9b0" position={[-6, 2.5, 3]} scale={[6, 8, 1]} />
          <Lightformer form="rect" intensity={1.6} color="#ffe8cf" position={[6, 2.5, 3]} scale={[6, 8, 1]} />
          <Lightformer form="ring" intensity={2.4} color="#ffffff" position={[0, 6.5, 2]} scale={4} />
        </Environment>
      </Suspense>

      {/* Rounded display mat under the plinth. */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.002, 0]} receiveShadow>
        <circleGeometry args={[1.42, 64]} />
        <meshStandardMaterial color="#F2D9BB" roughness={0.95} />
      </mesh>

      <Stall data={data} selected emphasis={1.03} reducedMotion={reducedMotion} interactive={false} />
    </Canvas>
  );
}
