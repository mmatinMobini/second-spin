import { useCallback, useEffect, useMemo } from 'react';
import * as THREE from 'three';

const SIZE = 1024;
const CREAM = '#FFF4E2';
const INK = '#2A211B';

function drawArcText(
  ctx: CanvasRenderingContext2D,
  text: string,
  radius: number,
  centerAngle: number,
  invert: boolean,
  tracking: number,
): void {
  const widths: number[] = [];
  let total = 0;
  for (const character of text) {
    const width = ctx.measureText(character).width;
    widths.push(width);
    total += width;
  }
  total += tracking * Math.max(0, text.length - 1);
  const spread = total / radius;
  const direction = invert ? -1 : 1;
  let angleCursor = centerAngle - direction * (spread / 2);
  const cx = SIZE / 2;
  const cy = SIZE / 2;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < text.length; i += 1) {
    const width = widths[i];
    const charAngle = angleCursor + direction * (width / 2) / radius;
    ctx.save();
    ctx.translate(cx + Math.cos(charAngle) * radius, cy + Math.sin(charAngle) * radius);
    ctx.rotate(charAngle + (invert ? -Math.PI / 2 : Math.PI / 2));
    ctx.fillText(text[i], 0, 0);
    ctx.restore();
    angleCursor += direction * (width + tracking) / radius;
  }
}

function paintVinyl(ctx: CanvasRenderingContext2D): void {
  const cx = SIZE / 2;
  const cy = SIZE / 2;
  ctx.clearRect(0, 0, SIZE, SIZE);

  // Record body with a soft warm sheen.
  const body = ctx.createRadialGradient(cx - 150, cy - 190, 40, cx, cy, 500);
  body.addColorStop(0, '#3A302A');
  body.addColorStop(0.45, '#231C18');
  body.addColorStop(1, '#14100E');
  ctx.beginPath();
  ctx.arc(cx, cy, 500, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();

  // Outer rim.
  ctx.beginPath();
  ctx.arc(cx, cy, 496, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 244, 226, 0.22)';
  ctx.lineWidth = 6;
  ctx.stroke();

  // Grooves.
  for (let radius = 478; radius > 238; radius -= 7) {
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.strokeStyle = radius % 14 === 0 ? 'rgba(255, 244, 226, 0.11)' : 'rgba(255, 244, 226, 0.055)';
    ctx.lineWidth = radius % 28 === 3 ? 2.4 : 1.4;
    ctx.stroke();
  }

  // Specular arcs sweeping across the grooves.
  const sweep = (start: number, end: number, alpha: number, width: number) => {
    for (let radius = 484; radius > 232; radius -= 7) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, start, end);
      ctx.strokeStyle = `rgba(255, 244, 226, ${alpha})`;
      ctx.lineWidth = width;
      ctx.stroke();
    }
  };
  sweep(-2.55, -2.05, 0.13, 3);
  sweep(0.5, 0.95, 0.09, 3);
  sweep(-2.25, -2.15, 0.2, 2);

  // Label.
  const label = ctx.createLinearGradient(cx - 220, cy - 220, cx + 220, cy + 220);
  label.addColorStop(0, '#F37853');
  label.addColorStop(0.6, '#E85C3A');
  label.addColorStop(1, '#C84224');
  ctx.beginPath();
  ctx.arc(cx, cy, 222, 0, Math.PI * 2);
  ctx.fillStyle = label;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, 214, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 244, 226, 0.55)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 204, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 244, 226, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Circular lettering.
  ctx.fillStyle = CREAM;
  ctx.font = '600 46px "Fraunces Variable", Georgia, serif';
  drawArcText(ctx, 'SECOND SPIN', 150, -Math.PI / 2, false, 4.5);
  ctx.font = '700 19px "Manrope Variable", "Trebuchet MS", sans-serif';
  ctx.fillStyle = 'rgba(255, 244, 226, 0.92)';
  drawArcText(ctx, 'PRE-LOVED • RE-HOMED • RE-LOVED', 150, Math.PI / 2, true, 2.6);

  // Small stars left and right of the label.
  const drawSparkle = (x: number, y: number, outer: number, inner: number, color: string) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const radius = i % 2 === 0 ? outer : inner;
      const angle = (i / 8) * Math.PI * 2;
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  };
  drawSparkle(cx - 152, cy + 2, 17, 5, CREAM);
  drawSparkle(cx + 152, cy + 2, 17, 5, CREAM);

  // Spindle hole.
  ctx.beginPath();
  ctx.arc(cx, cy, 32, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 244, 226, 0.2)';
  ctx.fill();
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 15, 0, Math.PI * 2);
  ctx.fillStyle = INK;
  ctx.fill();
}

/** Rotating vinyl-record floor medallion. */
export function useVinylTexture(): THREE.CanvasTexture {
  const canvas = useMemo(() => {
    const element = document.createElement('canvas');
    element.width = SIZE;
    element.height = SIZE;
    return element;
  }, []);

  const texture = useMemo(() => {
    const canvasTexture = new THREE.CanvasTexture(canvas);
    canvasTexture.colorSpace = THREE.SRGBColorSpace;
    canvasTexture.anisotropy = 8;
    return canvasTexture;
  }, [canvas]);

  const paint = useCallback(() => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    paintVinyl(ctx);
    texture.needsUpdate = true;
  }, [canvas, texture]);

  useEffect(() => {
    paint();
    let alive = true;
    document.fonts?.ready
      .then(() => {
        if (alive) paint();
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [paint]);

  useEffect(() => () => texture.dispose(), [texture]);

  return texture;
}

/** Sunlit, softly banded terrazzo floor for the showroom. */
export function useFloorTexture(): THREE.CanvasTexture {
  const canvas = useMemo(() => {
    const element = document.createElement('canvas');
    element.width = SIZE;
    element.height = SIZE;
    return element;
  }, []);

  const texture = useMemo(() => {
    const canvasTexture = new THREE.CanvasTexture(canvas);
    canvasTexture.colorSpace = THREE.SRGBColorSpace;
    canvasTexture.anisotropy = 8;
    return canvasTexture;
  }, [canvas]);

  useEffect(() => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const cx = SIZE / 2;
    const cy = SIZE / 2;
    const gradient = ctx.createRadialGradient(cx - 60, cy - 80, 20, cx, cy, SIZE / 2);
    gradient.addColorStop(0, '#F9E6CD');
    gradient.addColorStop(0.34, '#F2D3B0');
    gradient.addColorStop(0.68, '#E8BF98');
    gradient.addColorStop(1, '#DDAF86');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, SIZE, SIZE);

    // Faint terrazzo flecks for warmth and texture.
    let seed = 20260;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    for (let i = 0; i < 620; i += 1) {
      const angle = random() * Math.PI * 2;
      const distance = Math.sqrt(random()) * (SIZE / 2);
      const x = cx + Math.cos(angle) * distance;
      const y = cy + Math.sin(angle) * distance;
      const radius = 2 + random() * 7;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 241, 220, 0.22)' : 'rgba(150, 92, 56, 0.075)';
      ctx.fill();
    }
    texture.needsUpdate = true;
  }, [canvas, texture]);

  useEffect(() => () => texture.dispose(), [texture]);

  return texture;
}
