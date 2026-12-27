import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import type { MementoId } from '../../shared/catalog';
import { MEMENTO_SCALES, Memento } from './Mementos';
import { useCardTexture } from './cardTexture';

export interface StallData {
  title: string;
  priceCents: number;
  /** Category accent colour used for the plinth and card frame. */
  accent: string;
  image: string | null;
  conditionLabel: string;
  memento: MementoId;
}

const CARD_WIDTH = 1.28;
const CARD_HEIGHT = 1.6;
const CARD_Y = 1.9;
const CARD_Z = -0.05;
const CARD_TILT = -0.075;
const PLINTH_TOP = 0.4125;
const MEMENTO_Z = 0.16;

let sharedShadowTexture: THREE.CanvasTexture | null = null;

function getShadowTexture(): THREE.CanvasTexture {
  if (sharedShadowTexture) return sharedShadowTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const gradient = ctx.createRadialGradient(128, 128, 10, 128, 128, 126);
    gradient.addColorStop(0, 'rgba(0, 0, 0, 0.62)');
    gradient.addColorStop(0.5, 'rgba(0, 0, 0, 0.26)');
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  sharedShadowTexture = texture;
  return texture;
}

interface StallProps {
  data: StallData;
  selected?: boolean;
  /** Extra scale multiplier (used by the sell preview). */
  emphasis?: number;
  floatPhase?: number;
  reducedMotion?: boolean;
  interactive?: boolean;
  onSelect?: () => void;
  onOpen?: () => void;
}

/**
 * One stop on the showroom ring: a coloured plinth, a little memento sculpture
 * and a floating collectible card painted from the listing's photo.
 */
export function Stall({
  data,
  selected = false,
  emphasis = 1,
  floatPhase = 0,
  reducedMotion = false,
  interactive = true,
  onSelect,
  onOpen,
}: StallProps) {
  const rootRef = useRef<THREE.Group>(null);
  const cardRef = useRef<THREE.Group>(null);
  const hovered = useRef(false);

  const phase = floatPhase;

  const invalidate = useThree((state) => state.invalidate);
  const shadowTexture = useMemo(() => getShadowTexture(), []);
  const texture = useCardTexture(
    {
      image: data.image,
      title: data.title,
      priceCents: data.priceCents,
      accent: data.accent,
      selected,
      conditionLabel: data.conditionLabel,
    },
    invalidate,
  );

  const colors = useMemo(() => {
    const base = new THREE.Color(data.accent);
    const rim = base.clone().lerp(new THREE.Color('#FFF3E0'), 0.34);
    const foot = base.clone().multiplyScalar(0.8);
    return { base, rim, foot };
  }, [data.accent]);

  const targetScale = () => emphasis * (selected ? 1.035 : hovered.current ? 1.0 : 0.955);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const root = rootRef.current;
    if (root) {
      const target = targetScale();
      const current = root.scale.x;
      const next = reducedMotion ? target : THREE.MathUtils.damp(current, target, 8, dt);
      if (Math.abs(next - current) > 0.0001) root.scale.setScalar(next);
    }

    const card = cardRef.current;
    if (card) {
      const t = state.clock.elapsedTime;
      // useFrame always runs the latest render's callback, so `selected` is fresh.
      if (reducedMotion) {
        card.position.y = CARD_Y + (selected ? 0.035 : 0);
        card.rotation.set(CARD_TILT, 0, 0);
      } else {
        const bob = Math.sin(t * 1.1 + phase) * 0.022;
        card.position.y = CARD_Y + bob + (selected ? 0.035 : 0);
        card.rotation.z = Math.sin(t * 0.8 + phase) * 0.011;
        card.rotation.x = CARD_TILT + Math.sin(t * 0.9 + phase * 1.3) * 0.012;
        card.rotation.y = Math.sin(t * 0.62 + phase) * (selected ? 0.028 : 0.055);
      }
    }
  });

  useEffect(
    () => () => {
      if (hovered.current) {
        hovered.current = false;
        document.body.style.cursor = '';
      }
    },
    [],
  );

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    if (!interactive) return;
    event.stopPropagation();
    if (selected) onOpen?.();
    else onSelect?.();
  };

  const handleOver = (event: ThreeEvent<PointerEvent>) => {
    if (!interactive) return;
    event.stopPropagation();
    hovered.current = true;
    document.body.style.cursor = 'pointer';
  };

  const handleOut = () => {
    if (!interactive) return;
    hovered.current = false;
    document.body.style.cursor = '';
  };

  const mementoScale = MEMENTO_SCALES[data.memento] ?? 0.6;

  return (
    <group
      ref={rootRef}
      onClick={handleClick}
      onPointerOver={handleOver}
      onPointerOut={handleOut}
    >
      {/* Soft contact shadow printed on the floor. */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.008, 0]} renderOrder={1}>
        <planeGeometry args={[2.25, 2.25]} />
        <meshBasicMaterial
          map={shadowTexture}
          transparent
          opacity={0.34}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* Halo ring around the featured plinth. */}
      <mesh visible={selected} rotation-x={-Math.PI / 2} position={[0, 0.014, 0]} renderOrder={2}>
        <ringGeometry args={[0.83, 0.9, 64]} />
        <meshBasicMaterial color="#FFF8EC" transparent opacity={0.9} toneMapped={false} />
      </mesh>

      {/* Plinth: foot, drum and polished rim. */}
      <mesh position={[0, 0.035, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.71, 0.725, 0.07, 48]} />
        <meshStandardMaterial color={colors.foot} roughness={0.62} metalness={0.04} />
      </mesh>
      <mesh position={[0, 0.21, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.6, 0.67, 0.35, 48]} />
        <meshStandardMaterial color={colors.base} roughness={0.56} metalness={0.06} />
      </mesh>
      <mesh position={[0, 0.385, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.635, 0.635, 0.055, 48]} />
        <meshStandardMaterial color={colors.rim} roughness={0.5} metalness={0.08} />
      </mesh>

      {/* Memento trinket perched on the plinth. */}
      <group position={[0, PLINTH_TOP, MEMENTO_Z]} scale={mementoScale}>
        <Memento kind={data.memento} />
      </group>

      {/* Floating collector card. */}
      <group ref={cardRef} position={[0, CARD_Y, CARD_Z]} rotation={[CARD_TILT, 0, 0]}>
        <RoundedBox
          args={[CARD_WIDTH + 0.015, CARD_HEIGHT + 0.015, 0.035]}
          radius={0.105}
          smoothness={3}
          position={[0, 0, -0.024]}
        >
          <meshStandardMaterial color="#E2CEB5" roughness={0.82} />
        </RoundedBox>
        <mesh>
          <planeGeometry args={[CARD_WIDTH, CARD_HEIGHT]} />
          <meshBasicMaterial map={texture} alphaTest={0.5} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}
