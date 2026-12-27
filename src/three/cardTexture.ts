import { useCallback, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { formatPrice } from '../lib/format';

export const CARD_TEXTURE_WIDTH = 720;
export const CARD_TEXTURE_HEIGHT = 900;

const INK = '#2A211B';
const CREAM = '#FFFBF4';

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0');
  const value = Number.parseInt(full, 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function mixHex(hex: string, target: string, amount: number): string {
  const [r1, g1, b1] = hexToRgb(hex);
  const [r2, g2, b2] = hexToRgb(target);
  const mix = (a: number, b: number) => Math.round(a + (b - a) * amount);
  return `rgb(${mix(r1, r2)}, ${mix(g1, g2)}, ${mix(b1, b2)})`;
}

function withAlpha(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed.trimEnd()}…`;
}

function drawPlaceholder(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, accent: string): void {
  const gradient = ctx.createLinearGradient(x, y, x + size, y + size);
  gradient.addColorStop(0, mixHex(accent, '#fffaf2', 0.72));
  gradient.addColorStop(1, mixHex(accent, '#f4e2cd', 0.86));
  ctx.fillStyle = gradient;
  ctx.fillRect(x, y, size, size);

  // A tiny sunlit gallery for listings that do not have a photo yet.
  ctx.fillStyle = withAlpha(accent, 0.34);
  ctx.beginPath();
  ctx.arc(x + size * 0.72, y + size * 0.28, size * 0.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = withAlpha(accent, 0.28);
  ctx.beginPath();
  ctx.moveTo(x, y + size);
  ctx.lineTo(x, y + size * 0.78);
  ctx.quadraticCurveTo(x + size * 0.22, y + size * 0.55, x + size * 0.46, y + size * 0.8);
  ctx.quadraticCurveTo(x + size * 0.68, y + size * 0.62, x + size, y + size * 0.88);
  ctx.lineTo(x + size, y + size);
  ctx.closePath();
  ctx.fill();

  const iconX = x + size / 2;
  const iconY = y + size * 0.46;
  ctx.strokeStyle = withAlpha('#2A211B', 0.62);
  ctx.lineWidth = 10;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  roundedRect(ctx, iconX - 78, iconY - 60, 156, 118, 26);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(iconX + 36, iconY - 22, 13, 0, Math.PI * 2);
  ctx.fillStyle = withAlpha('#2A211B', 0.58);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(iconX - 58, iconY + 38);
  ctx.lineTo(iconX - 14, iconY - 6);
  ctx.lineTo(iconX + 16, iconY + 22);
  ctx.lineTo(iconX + 38, iconY + 2);
  ctx.lineTo(iconX + 62, iconY + 38);
  ctx.stroke();

  ctx.fillStyle = withAlpha('#2A211B', 0.7);
  ctx.font = '700 28px "Manrope Variable", "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Your photo here', x + size / 2, y + size * 0.68);
}

export interface CardPaintOptions {
  image: HTMLImageElement | null;
  title: string;
  priceCents: number;
  accent: string;
  selected: boolean;
  conditionLabel: string;
}

export function paintCard(ctx: CanvasRenderingContext2D, options: CardPaintOptions): void {
  const W = CARD_TEXTURE_WIDTH;
  const H = CARD_TEXTURE_HEIGHT;
  const { image, accent, selected, conditionLabel } = options;

  ctx.clearRect(0, 0, W, H);

  // Card frame. A selected plinth wears a thicker accent frame.
  roundedRect(ctx, 0, 0, W, H, 54);
  ctx.fillStyle = selected ? accent : '#E7D6BF';
  ctx.fill();

  const inset = selected ? 11 : 4;
  roundedRect(ctx, inset, inset, W - inset * 2, H - inset * 2, 46);
  ctx.fillStyle = CREAM;
  ctx.fill();

  // Photo area (square, cover-cropped, rounded).
  const photoX = 26;
  const photoY = 26;
  const photoSize = 668;
  ctx.save();
  roundedRect(ctx, photoX, photoY, photoSize, photoSize, 34);
  ctx.clip();
  if (image && image.naturalWidth > 0 && image.naturalHeight > 0) {
    const iw = image.naturalWidth;
    const ih = image.naturalHeight;
    const side = Math.min(iw, ih);
    const sx = (iw - side) / 2;
    const sy = (ih - side) / 2;
    ctx.drawImage(image, sx, sy, side, side, photoX, photoY, photoSize, photoSize);
  } else {
    drawPlaceholder(ctx, photoX, photoY, photoSize, accent);
  }
  // Soft vignette at the top of the photo so the condition chip always reads.
  const vignette = ctx.createLinearGradient(0, photoY, 0, photoY + 150);
  vignette.addColorStop(0, 'rgba(28, 18, 12, 0.24)');
  vignette.addColorStop(1, 'rgba(28, 18, 12, 0)');
  ctx.fillStyle = vignette;
  ctx.fillRect(photoX, photoY, photoSize, 150);
  ctx.restore();

  // Condition chip.
  const chipText = conditionLabel.toUpperCase();
  ctx.font = '700 22px "Manrope Variable", "Trebuchet MS", sans-serif';
  const spacing = 2.4;
  let chipTextWidth = 0;
  for (const character of chipText) chipTextWidth += ctx.measureText(character).width + spacing;
  chipTextWidth -= spacing;
  const chipW = chipTextWidth + 66;
  const chipH = 50;
  const chipX = 50;
  const chipY = 50;
  roundedRect(ctx, chipX, chipY, chipW, chipH, 25);
  ctx.fillStyle = 'rgba(255, 250, 242, 0.95)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(chipX + 28, chipY + chipH / 2, 7, 0, Math.PI * 2);
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  let cursor = chipX + 46;
  for (const character of chipText) {
    ctx.fillText(character, cursor, chipY + chipH / 2 + 1);
    cursor += ctx.measureText(character).width + spacing;
  }

  // Title.
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = INK;
  ctx.font = '700 31px "Manrope Variable", "Trebuchet MS", sans-serif';
  const title = fitText(ctx, options.title.trim() || 'Untitled find', 606);
  ctx.fillText(title, 42, 752);

  // Price.
  if (options.priceCents > 0) {
    ctx.font = '600 64px "Fraunces Variable", Georgia, serif';
    ctx.fillStyle = INK;
    ctx.fillText(formatPrice(options.priceCents), 42, 848);
  } else {
    ctx.font = 'italic 500 46px "Fraunces Variable", Georgia, serif';
    ctx.fillStyle = 'rgba(42, 33, 27, 0.55)';
    ctx.fillText('Set your price', 42, 842);
  }

  // Arrow coin.
  const coinX = 646;
  const coinY = 822;
  ctx.beginPath();
  ctx.arc(coinX, coinY, 31, 0, Math.PI * 2);
  ctx.fillStyle = selected ? accent : INK;
  ctx.fill();
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(coinX - 9, coinY + 9);
  ctx.lineTo(coinX + 9, coinY - 9);
  ctx.moveTo(coinX - 6, coinY - 9);
  ctx.lineTo(coinX + 9, coinY - 9);
  ctx.lineTo(coinX + 9, coinY + 6);
  ctx.stroke();
}

export interface CardTextureOptions {
  image?: string | null;
  title: string;
  priceCents: number;
  accent: string;
  selected?: boolean;
  conditionLabel?: string;
}

/**
 * Paints a listing's collectible card into a live canvas texture.
 * `onPaint` fires after every repaint so on-demand scenes can schedule a frame.
 */
export function useCardTexture(options: CardTextureOptions, onPaint?: () => void): THREE.CanvasTexture {
  const { image, title, priceCents, accent, selected = false, conditionLabel = 'Good' } = options;

  const canvas = useMemo(() => {
    const element = document.createElement('canvas');
    element.width = CARD_TEXTURE_WIDTH;
    element.height = CARD_TEXTURE_HEIGHT;
    return element;
  }, []);

  const texture = useMemo(() => {
    const canvasTexture = new THREE.CanvasTexture(canvas);
    canvasTexture.colorSpace = THREE.SRGBColorSpace;
    canvasTexture.anisotropy = 8;
    return canvasTexture;
  }, [canvas]);

  const loadedImage = useRef<{ src: string; element: HTMLImageElement } | null>(null);

  const paint = useCallback(() => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const current = loadedImage.current;
    paintCard(ctx, {
      image: current && current.src === (image ?? null) ? current.element : null,
      title,
      priceCents,
      accent,
      selected,
      conditionLabel,
    });
    texture.needsUpdate = true;
    onPaint?.();
  }, [canvas, texture, title, priceCents, accent, selected, conditionLabel, image, onPaint]);

  useEffect(() => {
    if (!image) {
      loadedImage.current = null;
      paint();
      return;
    }
    if (loadedImage.current?.src === image) {
      paint();
      return;
    }

    let cancelled = false;
    const element = new Image();
    if (!image.startsWith('data:') && !image.startsWith('blob:')) element.crossOrigin = 'anonymous';
    element.decoding = 'async';
    element.onload = () => {
      if (cancelled) return;
      loadedImage.current = { src: image, element };
      paint();
    };
    element.onerror = () => {
      if (cancelled) return;
      loadedImage.current = null;
      paint();
    };
    element.src = image;
    paint();

    return () => {
      cancelled = true;
    };
  }, [image, paint]);

  // Canvas text uses the same variable fonts as the page; repaint once they are ready.
  useEffect(() => {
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
