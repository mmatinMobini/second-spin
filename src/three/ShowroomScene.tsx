import { Suspense, useEffect, useLayoutEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { Stall, type StallData } from './Stall';
import { useFloorTexture, useVinylTexture } from './floorTexture';

export interface ShowroomItem extends StallData {
  id: string;
}

interface ShowroomSceneProps {
  items: ShowroomItem[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  onOpen: (index: number) => void;
  reducedMotion: boolean;
  /** When false the render loop sleeps to save battery while off screen. */
  active: boolean;
}

function CameraRig() {
  const camera = useThree((state) => state.camera);
  const width = useThree((state) => state.size.width);
  const height = useThree((state) => state.size.height);
  const invalidate = useThree((state) => state.invalidate);
  useLayoutEffect(() => {
    const aspect = height > 0 ? width / height : 1.2;
    // Keep the ring comfortably framed on narrow stages by easing the camera back.
    const pullBack = THREE.MathUtils.clamp(1.2 / aspect, 1, 1.42);
    camera.position.set(0, 0.8 + 1.95 * pullBack, 11.8 * pullBack);
    camera.lookAt(0, 0.8, 0);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, height, width, invalidate]);
  return null;
}

function ringRadiusFor(count: number): number {
  if (count <= 1) return 3.7;
  if (count <= 6) return 3.45;
  if (count <= 9) return 3.7;
  return 4.05;
}

function ShowroomRing({ items, selectedIndex, onSelect, onOpen, reducedMotion, active }: ShowroomSceneProps) {
  const carouselRef = useRef<THREE.Group>(null);
  const targetRef = useRef(0);
  const vinylRef = useRef<THREE.Mesh>(null);
  const floorTexture = useFloorTexture();
  const vinylTexture = useVinylTexture();
  const invalidate = useThree((state) => state.invalidate);

  // With reduced motion there is no idle animation, so the scene renders on
  // demand: once whenever the ring, its items or the viewport change.
  useEffect(() => {
    if (active) invalidate();
  }, [active, items, selectedIndex, reducedMotion, invalidate]);

  const count = items.length;
  const step = count > 0 ? (Math.PI * 2) / count : 0;
  const radius = ringRadiusFor(count);

  // Ease toward whichever stall should stand at the front, always taking the
  // shortest way around the ring.
  useEffect(() => {
    const desired = -selectedIndex * step;
    const currentTarget = targetRef.current;
    const deltaAngle = Math.atan2(Math.sin(desired - currentTarget), Math.cos(desired - currentTarget));
    targetRef.current = currentTarget + deltaAngle;
    if (reducedMotion && carouselRef.current) carouselRef.current.rotation.y = targetRef.current;
  }, [selectedIndex, step, reducedMotion]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const carousel = carouselRef.current;
    if (carousel) {
      if (reducedMotion) carousel.rotation.y = targetRef.current;
      else carousel.rotation.y = THREE.MathUtils.damp(carousel.rotation.y, targetRef.current, 4.4, dt);
    }
    if (vinylRef.current && !reducedMotion) {
      vinylRef.current.rotation.z = state.clock.elapsedTime * 0.14;
    }
  });

  return (
    <>
      <ambientLight intensity={0.52} color="#fff1e2" />
      <hemisphereLight args={['#fff6ea', '#cf9c74', 0.82]} />
      <directionalLight
        position={[4.5, 8.5, 6.5]}
        intensity={1.85}
        color="#fff0dc"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-6.5}
        shadow-camera-right={6.5}
        shadow-camera-top={6.5}
        shadow-camera-bottom={-6.5}
        shadow-camera-near={1}
        shadow-camera-far={26}
        shadow-bias={-0.0004}
        shadow-normalBias={0.025}
      />

      <Suspense fallback={null}>
        <Environment resolution={128} frames={1}>
          <Lightformer form="rect" intensity={1.5} color="#fff2e0" position={[0, 5, -8]} scale={[20, 10, 1]} />
          <Lightformer form="rect" intensity={2.1} color="#ffd9b0" position={[-8, 2.5, 3]} scale={[8, 10, 1]} />
          <Lightformer form="rect" intensity={1.5} color="#ffe8cf" position={[8, 2.5, 3]} scale={[8, 10, 1]} />
          <Lightformer form="ring" intensity={2.6} color="#ffffff" position={[0, 7.5, 2]} scale={5} />
          <Lightformer form="circle" intensity={1.2} color="#fff7ec" position={[0, 2, 9]} scale={7} />
        </Environment>
      </Suspense>

      {/* Sun-warmed floor. */}
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[46, 46]} />
        <meshStandardMaterial map={floorTexture} roughness={0.94} metalness={0} />
      </mesh>

      {/* Thin concentric rug lines around the ring. */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.004, 0]}>
        <ringGeometry args={[2.86, 2.9, 96]} />
        <meshBasicMaterial color="#FFF3E0" transparent opacity={0.42} toneMapped={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.004, 0]}>
        <ringGeometry args={[3.02, 3.045, 96]} />
        <meshBasicMaterial color="#FFF3E0" transparent opacity={0.28} toneMapped={false} />
      </mesh>

      {/* Rotating vinyl-record medallion at the heart of the ring. */}
      <mesh ref={vinylRef} rotation-x={-Math.PI / 2} position={[0, 0.024, 0]}>
        <circleGeometry args={[1.78, 72]} />
        <meshBasicMaterial map={vinylTexture} toneMapped={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.02, 0]}>
        <torusGeometry args={[1.74, 0.022, 10, 96]} />
        <meshStandardMaterial color="#231C18" roughness={0.45} metalness={0.12} />
      </mesh>

      {/* The rotating ring of stalls. items[selectedIndex] sits at angle 0. */}
      <group ref={carouselRef}>
        {items.map((item, index) => {
          const angle = index * step;
          return (
            <group
              key={item.id}
              position={[Math.sin(angle) * radius, 0, Math.cos(angle) * radius]}
              rotation-y={angle}
            >
              <Stall
                data={item}
                selected={index === selectedIndex}
                floatPhase={index * 1.37}
                reducedMotion={reducedMotion}
                onSelect={() => onSelect(index)}
                onOpen={() => onOpen(index)}
              />
            </group>
          );
        })}
      </group>
    </>
  );
}

export function ShowroomScene({ active, reducedMotion, ...ringProps }: ShowroomSceneProps) {
  return (
    <Canvas
      shadows={{ type: THREE.PCFShadowMap }}
      dpr={[1, 1.8]}
      frameloop={!active ? 'never' : reducedMotion ? 'demand' : 'always'}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      camera={{ fov: 29, near: 0.1, far: 90, position: [0, 2.75, 11.8] }}
    >
      <CameraRig />
      <ShowroomRing active={active} reducedMotion={reducedMotion} {...ringProps} />
    </Canvas>
  );
}
