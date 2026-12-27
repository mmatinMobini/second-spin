import { useMemo } from 'react';
import * as THREE from 'three';
import { RoundedBox } from '@react-three/drei';
import type { MementoId } from '../../shared/catalog';

const CREAM = '#FFF4E2';
const CORAL = '#EB5E3B';
const MUSTARD = '#EFB63F';
const COBALT = '#2F49D8';
const SAGE = '#7D9A72';
const TEAL = '#2F8B87';
const CARAMEL = '#BC763C';
const WALNUT = '#7A4A2B';
const TERRACOTTA = '#C9633F';
const SILVER = '#D8DADE';

function ChairMemento() {
  return (
    <group>
      {[
        [-0.2, 0.13, -0.16],
        [0.2, 0.13, -0.16],
        [-0.2, 0.13, 0.16],
        [0.2, 0.13, 0.16],
      ].map(([x, y, z], index) => (
        <mesh key={index} position={[x, y, z]} castShadow>
          <cylinderGeometry args={[0.032, 0.024, 0.26, 12]} />
          <meshStandardMaterial color={WALNUT} roughness={0.6} />
        </mesh>
      ))}
      <RoundedBox args={[0.58, 0.14, 0.5]} radius={0.06} smoothness={3} position={[0, 0.32, 0]} castShadow>
        <meshStandardMaterial color={MUSTARD} roughness={0.9} />
      </RoundedBox>
      <RoundedBox args={[0.58, 0.56, 0.13]} radius={0.06} smoothness={3} position={[0, 0.61, -0.2]} rotation={[-0.18, 0, 0]} castShadow>
        <meshStandardMaterial color="#F0B642" roughness={0.9} />
      </RoundedBox>
      {[-0.31, 0.31].map((x) => (
        <group key={x}>
          <RoundedBox args={[0.075, 0.06, 0.48]} radius={0.028} smoothness={2} position={[x, 0.53, 0]} castShadow>
            <meshStandardMaterial color={WALNUT} roughness={0.6} />
          </RoundedBox>
          <mesh position={[x, 0.45, 0.14]} castShadow>
            <cylinderGeometry args={[0.022, 0.022, 0.16, 10]} />
            <meshStandardMaterial color={WALNUT} roughness={0.6} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function CameraMemento() {
  return (
    <group>
      <RoundedBox args={[0.78, 0.46, 0.24]} radius={0.07} smoothness={3} position={[0, 0.28, 0]} castShadow>
        <meshStandardMaterial color="#2E2927" roughness={0.72} />
      </RoundedBox>
      <RoundedBox args={[0.82, 0.14, 0.26]} radius={0.05} smoothness={3} position={[0, 0.55, 0]} castShadow>
        <meshStandardMaterial color={SILVER} metalness={0.65} roughness={0.3} />
      </RoundedBox>
      <RoundedBox args={[0.28, 0.13, 0.12]} radius={0.035} smoothness={2} position={[-0.08, 0.66, -0.02]}>
        <meshStandardMaterial color={SILVER} metalness={0.6} roughness={0.3} />
      </RoundedBox>
      <mesh position={[0.27, 0.64, 0]} castShadow>
        <cylinderGeometry args={[0.075, 0.075, 0.06, 20]} />
        <meshStandardMaterial color={SILVER} metalness={0.7} roughness={0.25} />
      </mesh>
      <mesh position={[-0.27, 0.64, 0]}>
        <cylinderGeometry args={[0.045, 0.045, 0.04, 16]} />
        <meshStandardMaterial color="#44403D" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.3, 0.24]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.17, 0.18, 0.32, 28]} />
        <meshStandardMaterial color={SILVER} metalness={0.7} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.3, 0.31]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.125, 0.135, 0.2, 28]} />
        <meshStandardMaterial color="#1A191C" roughness={0.35} metalness={0.3} />
      </mesh>
      <mesh position={[0, 0.3, 0.415]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.102, 0.102, 0.02, 28]} />
        <meshStandardMaterial color="#2A3F7A" metalness={0.45} roughness={0.12} emissive="#16264D" emissiveIntensity={0.35} />
      </mesh>
      <mesh position={[-0.27, 0.39, 0.125]}>
        <sphereGeometry args={[0.022, 10, 10]} />
        <meshStandardMaterial color={CORAL} roughness={0.5} />
      </mesh>
    </group>
  );
}

function LampMemento() {
  return (
    <group>
      <mesh position={[0, 0.035, 0]} castShadow>
        <cylinderGeometry args={[0.25, 0.29, 0.07, 32]} />
        <meshStandardMaterial color={SILVER} metalness={0.8} roughness={0.2} />
      </mesh>
      <mesh position={[0, 0.28, 0]} castShadow>
        <cylinderGeometry args={[0.028, 0.034, 0.44, 16]} />
        <meshStandardMaterial color={SILVER} metalness={0.8} roughness={0.2} />
      </mesh>
      <mesh position={[0, 0.47, 0]} scale={[1, 0.72, 1]} castShadow>
        <sphereGeometry args={[0.34, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#F47A31" emissive="#FF8A3D" emissiveIntensity={0.3} roughness={0.42} />
      </mesh>
      <mesh position={[0, 0.466, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.335, 32]} />
        <meshBasicMaterial color="#FFE1A0" />
      </mesh>
      <mesh position={[0, 0.47, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.335, 0.016, 8, 40]} />
        <meshStandardMaterial color="#D9531F" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.725, 0]}>
        <sphereGeometry args={[0.04, 12, 12]} />
        <meshStandardMaterial color="#F47A31" roughness={0.45} />
      </mesh>
    </group>
  );
}

function SneakerMemento() {
  return (
    <group rotation={[0, -0.3, 0]}>
      <RoundedBox args={[0.78, 0.1, 0.32]} radius={0.05} smoothness={3} position={[0, 0.07, 0]} castShadow>
        <meshStandardMaterial color={CREAM} roughness={0.85} />
      </RoundedBox>
      <RoundedBox args={[0.8, 0.035, 0.33]} radius={0.017} smoothness={2} position={[0, 0.02, 0]}>
        <meshStandardMaterial color="#C58B4A" roughness={0.8} />
      </RoundedBox>
      <RoundedBox args={[0.5, 0.27, 0.28]} radius={0.11} smoothness={3} position={[-0.06, 0.22, 0]} castShadow>
        <meshStandardMaterial color="#C95C31" roughness={0.92} />
      </RoundedBox>
      <mesh position={[0.22, 0.17, 0]} scale={[1.12, 0.82, 0.92]} castShadow>
        <sphereGeometry args={[0.18, 24, 16]} />
        <meshStandardMaterial color={CREAM} roughness={0.85} />
      </mesh>
      <RoundedBox args={[0.7, 0.02, 0.29]} radius={0.01} smoothness={2} position={[0, 0.124, 0]}>
        <meshStandardMaterial color={SAGE} roughness={0.85} />
      </RoundedBox>
      <RoundedBox args={[0.2, 0.17, 0.25]} radius={0.08} smoothness={3} position={[-0.23, 0.35, 0]} castShadow>
        <meshStandardMaterial color={SAGE} roughness={0.9} />
      </RoundedBox>
      <RoundedBox args={[0.07, 0.2, 0.14]} radius={0.03} smoothness={2} position={[-0.32, 0.32, 0]} rotation={[0, 0, 0.12]}>
        <meshStandardMaterial color="#63805B" roughness={0.9} />
      </RoundedBox>
      {[-0.02, 0.07, 0.16].map((x) => (
        <RoundedBox key={x} args={[0.032, 0.03, 0.25]} radius={0.014} smoothness={2} position={[x, 0.365, 0]} rotation={[0, 0, -0.35]}>
          <meshStandardMaterial color={CREAM} roughness={0.85} />
        </RoundedBox>
      ))}
      <RoundedBox args={[0.3, 0.055, 0.02]} radius={0.012} smoothness={2} position={[-0.06, 0.23, 0.145]} rotation={[0, 0, 0.42]}>
        <meshStandardMaterial color={SAGE} roughness={0.9} />
      </RoundedBox>
      <mesh position={[0.22, 0.28, 0.02]} rotation={[0, 0, 0.5]}>
        <torusGeometry args={[0.07, 0.012, 8, 16, Math.PI]} />
        <meshStandardMaterial color={CREAM} roughness={0.85} />
      </mesh>
    </group>
  );
}

function VaseMemento() {
  const points = useMemo(
    () => [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(0.14, 0),
      new THREE.Vector2(0.24, 0.12),
      new THREE.Vector2(0.3, 0.3),
      new THREE.Vector2(0.24, 0.48),
      new THREE.Vector2(0.14, 0.57),
      new THREE.Vector2(0.165, 0.65),
      new THREE.Vector2(0.15, 0.66),
    ],
    [],
  );
  const geometry = useMemo(() => new THREE.LatheGeometry(points, 36), [points]);

  return (
    <group>
      <mesh geometry={geometry} castShadow>
        <meshStandardMaterial color={TERRACOTTA} roughness={0.88} />
      </mesh>
      <mesh position={[0, 0.62, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.16, 0.028, 10, 32]} />
        <meshStandardMaterial color={CREAM} roughness={0.85} />
      </mesh>
      {[
        { tilt: 0.22, z: 0.1, height: 0.38, color: '#F2D6B0' },
        { tilt: -0.26, z: -0.12, height: 0.44, color: '#E7C59A' },
        { tilt: 0.02, z: 0.3, height: 0.34, color: '#F8E3C4' },
      ].map((stem, index) => (
        <group key={index} position={[0, 0.64, 0]} rotation={[stem.z, 0, stem.tilt]}>
          <mesh position={[0, stem.height / 2, 0]}>
            <cylinderGeometry args={[0.009, 0.011, stem.height, 8]} />
            <meshStandardMaterial color="#B58A57" roughness={0.9} />
          </mesh>
          <mesh position={[0, stem.height + 0.01, 0]} scale={[0.62, 1.7, 0.62]} castShadow>
            <sphereGeometry args={[0.07, 14, 12]} />
            <meshStandardMaterial color={stem.color} roughness={0.95} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function JacketMemento() {
  return (
    <group>
      <RoundedBox args={[0.64, 0.05, 0.06]} radius={0.02} smoothness={2} position={[0, 0.88, -0.02]} rotation={[0, 0, 0]}>
        <meshStandardMaterial color={WALNUT} roughness={0.65} />
      </RoundedBox>
      <mesh position={[0, 0.97, -0.02]} rotation={[0, 0, 0.4]}>
        <torusGeometry args={[0.075, 0.018, 8, 18, Math.PI * 1.5]} />
        <meshStandardMaterial color={WALNUT} roughness={0.65} />
      </mesh>
      <RoundedBox args={[0.18, 0.58, 0.2]} radius={0.075} smoothness={3} position={[-0.35, 0.5, 0]} rotation={[0, 0, -0.17]} castShadow>
        <meshStandardMaterial color="#A96632" roughness={0.92} />
      </RoundedBox>
      <RoundedBox args={[0.18, 0.58, 0.2]} radius={0.075} smoothness={3} position={[0.35, 0.5, 0]} rotation={[0, 0, 0.17]} castShadow>
        <meshStandardMaterial color="#A96632" roughness={0.92} />
      </RoundedBox>
      <RoundedBox args={[0.54, 0.64, 0.2]} radius={0.09} smoothness={3} position={[0, 0.5, 0]} castShadow>
        <meshStandardMaterial color={CARAMEL} roughness={0.92} />
      </RoundedBox>
      <RoundedBox args={[0.032, 0.58, 0.02]} radius={0.01} smoothness={2} position={[0, 0.5, 0.105]}>
        <meshStandardMaterial color="#6B3D1D" roughness={0.85} />
      </RoundedBox>
      <RoundedBox args={[0.1, 0.24, 0.025]} radius={0.024} smoothness={2} position={[-0.085, 0.72, 0.105]} rotation={[0, 0, 0.42]}>
        <meshStandardMaterial color="#D18F50" roughness={0.9} />
      </RoundedBox>
      <RoundedBox args={[0.1, 0.24, 0.025]} radius={0.024} smoothness={2} position={[0.085, 0.72, 0.105]} rotation={[0, 0, -0.42]}>
        <meshStandardMaterial color="#D18F50" roughness={0.9} />
      </RoundedBox>
      {[-0.16, 0.16].map((x) => (
        <RoundedBox key={x} args={[0.15, 0.14, 0.025]} radius={0.03} smoothness={2} position={[x, 0.34, 0.106]}>
          <meshStandardMaterial color="#D18F50" roughness={0.9} />
        </RoundedBox>
      ))}
      {[0.58, 0.45, 0.32].map((y) => (
        <mesh key={y} position={[0.055, y, 0.12]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.024, 0.024, 0.018, 14]} />
          <meshStandardMaterial color="#4A2A16" roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
}

function TurntableMemento() {
  return (
    <group>
      <RoundedBox args={[0.78, 0.14, 0.54]} radius={0.065} smoothness={3} position={[0, 0.07, 0]} castShadow>
        <meshStandardMaterial color={TEAL} roughness={0.6} />
      </RoundedBox>
      <mesh position={[-0.08, 0.16, 0]} castShadow>
        <cylinderGeometry args={[0.25, 0.25, 0.045, 36]} />
        <meshStandardMaterial color="#1B1817" roughness={0.45} />
      </mesh>
      <mesh position={[-0.08, 0.185, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.19, 0.007, 8, 36]} />
        <meshStandardMaterial color="#514A45" roughness={0.5} />
      </mesh>
      <mesh position={[-0.08, 0.187, 0]}>
        <cylinderGeometry args={[0.078, 0.078, 0.012, 24]} />
        <meshStandardMaterial color={CORAL} roughness={0.6} />
      </mesh>
      <mesh position={[-0.08, 0.2, 0]}>
        <cylinderGeometry args={[0.016, 0.016, 0.02, 12]} />
        <meshStandardMaterial color={SILVER} metalness={0.7} roughness={0.25} />
      </mesh>
      <mesh position={[0.3, 0.19, -0.13]} castShadow>
        <cylinderGeometry args={[0.055, 0.06, 0.07, 20]} />
        <meshStandardMaterial color={SILVER} metalness={0.65} roughness={0.3} />
      </mesh>
      <RoundedBox args={[0.03, 0.025, 0.36]} radius={0.01} smoothness={2} position={[0.21, 0.215, -0.02]} rotation={[0, 0.55, 0]}>
        <meshStandardMaterial color={SILVER} metalness={0.65} roughness={0.3} />
      </RoundedBox>
      <RoundedBox args={[0.075, 0.065, 0.085]} radius={0.02} smoothness={2} position={[0.085, 0.2, 0.105]} rotation={[0, 0.55, 0]}>
        <meshStandardMaterial color="#2E2927" roughness={0.6} />
      </RoundedBox>
      {[-0.19, 0.19].map((x) => (
        <RoundedBox key={x} args={[0.075, 0.055, 0.025]} radius={0.014} smoothness={2} position={[x, 0.07, 0.28]}>
          <meshStandardMaterial color="#E2B64D" metalness={0.55} roughness={0.35} />
        </RoundedBox>
      ))}
      <mesh position={[0.27, 0.14, 0.17]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.03, 0.03, 0.02, 16]} />
        <meshStandardMaterial color="#E2B64D" metalness={0.55} roughness={0.35} />
      </mesh>
    </group>
  );
}

function RecordsMemento() {
  const tilt = 0.26;
  return (
    <group position={[0, 0.42, 0]} rotation={[-tilt, 0, 0]}>
      <RoundedBox args={[0.58, 0.58, 0.06]} radius={0.025} smoothness={2} position={[-0.02, 0, -0.04]} castShadow>
        <meshStandardMaterial color="#B49CE0" roughness={0.75} />
      </RoundedBox>
      <mesh position={[0.17, 0.02, -0.075]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.24, 0.24, 0.025, 36]} />
        <meshStandardMaterial color="#1C1918" roughness={0.42} />
      </mesh>
      <mesh position={[0.17, 0.02, -0.055]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.18, 0.008, 8, 36]} />
        <meshStandardMaterial color="#57504A" roughness={0.5} />
      </mesh>
      <mesh position={[0.17, 0.02, -0.058]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.07, 0.07, 0.02, 24]} />
        <meshStandardMaterial color={CORAL} roughness={0.6} />
      </mesh>
      <mesh position={[-0.12, 0.1, -0.008]}>
        <circleGeometry args={[0.14, 28]} />
        <meshStandardMaterial color={MUSTARD} roughness={0.7} />
      </mesh>
      <RoundedBox args={[0.58, 0.1, 0.012]} radius={0.006} smoothness={2} position={[-0.02, -0.17, -0.006]}>
        <meshStandardMaterial color={CORAL} roughness={0.7} />
      </RoundedBox>
      <RoundedBox args={[0.3, 0.06, 0.012]} radius={0.006} smoothness={2} position={[-0.14, -0.05, -0.006]}>
        <meshStandardMaterial color={CREAM} roughness={0.7} />
      </RoundedBox>
    </group>
  );
}

function ComicMemento() {
  return (
    <group>
      <RoundedBox args={[0.52, 0.055, 0.68]} radius={0.022} smoothness={2} position={[0, 0.03, 0]} rotation={[0, 0.18, 0]} castShadow>
        <meshStandardMaterial color={COBALT} roughness={0.75} />
      </RoundedBox>
      <RoundedBox args={[0.52, 0.055, 0.68]} radius={0.022} smoothness={2} position={[0.02, 0.088, 0.01]} rotation={[0, -0.14, 0]} castShadow>
        <meshStandardMaterial color={CORAL} roughness={0.75} />
      </RoundedBox>
      <RoundedBox args={[0.52, 0.055, 0.68]} radius={0.022} smoothness={2} position={[-0.01, 0.146, 0.02]} rotation={[0, 0.22, 0]} castShadow>
        <meshStandardMaterial color={MUSTARD} roughness={0.75} />
      </RoundedBox>
      <RoundedBox args={[0.34, 0.015, 0.18]} radius={0.007} smoothness={2} position={[-0.025, 0.18, 0.1]} rotation={[0, 0.22, 0]}>
        <meshStandardMaterial color={CREAM} roughness={0.8} />
      </RoundedBox>
      <mesh position={[0.03, 0.19, -0.06]} rotation={[Math.PI / 2, 0, 0.22]}>
        <cylinderGeometry args={[0.07, 0.07, 0.012, 20]} />
        <meshStandardMaterial color={COBALT} roughness={0.7} />
      </mesh>
    </group>
  );
}

/** Per-memento scale so every trinket lands at roughly the same height on a plinth. */
export const MEMENTO_SCALES: Record<MementoId, number> = {
  chair: 0.6,
  camera: 0.7,
  lamp: 0.66,
  sneaker: 0.95,
  vase: 0.42,
  jacket: 0.5,
  turntable: 1.3,
  records: 0.6,
  comic: 1.8,
};

/** Small, toy-like 3D trinkets that sit on the rim of each plinth. */
export function Memento({ kind }: { kind: MementoId }) {
  switch (kind) {
    case 'chair':
      return <ChairMemento />;
    case 'camera':
      return <CameraMemento />;
    case 'lamp':
      return <LampMemento />;
    case 'sneaker':
      return <SneakerMemento />;
    case 'vase':
      return <VaseMemento />;
    case 'jacket':
      return <JacketMemento />;
    case 'turntable':
      return <TurntableMemento />;
    case 'records':
      return <RecordsMemento />;
    case 'comic':
      return <ComicMemento />;
    default:
      return <ComicMemento />;
  }
}
