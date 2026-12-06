import { useEffect, useMemo } from 'react';
import { CanvasTexture, SRGBColorSpace } from 'three';
import type { Texture } from 'three';
import { sceneConfig } from './config';
import { floorLabelZ, floorMarks } from './warehouseArt';
import { bakedFloorPixels, FLOOR_BAKE_SIZE } from './advancedLighting';
import type { SurfaceTexture } from './warehouseArt';

export type WarehouseTextures = Readonly<Record<SurfaceTexture, Texture | null>>;

function random(seed: number) {
  let state = seed >>> 0;
  return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
}

function texture(size: number, paint: (ctx: CanvasRenderingContext2D, size: number) => void): Texture | null {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  paint(ctx, size);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function speckle(ctx: CanvasRenderingContext2D, size: number, seed: number, count: number, opacity: number) {
  const rand = random(seed);
  ctx.save();
  ctx.globalAlpha = opacity;
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = rand() > 0.5 ? '#ffffff' : '#26343d';
    const radius = 0.6 + rand() * 2.7;
    ctx.fillRect(rand() * size, rand() * size, radius, radius * (0.5 + rand()));
  }
  ctx.restore();
}

function paintFloor(ctx: CanvasRenderingContext2D, size: number) {
  const { width, depth } = sceneConfig.floor;
  const px = (x: number) => (x / width + 0.5) * size;
  const py = (z: number) => (z / depth + 0.5) * size;
  const rect = (x: number, z: number, w: number, d: number) => ctx.fillRect(px(x), py(z), w / width * size, d / depth * size);
  const base = ctx.createLinearGradient(0, 0, size, size);
  base.addColorStop(0, '#aeb8b8'); base.addColorStop(0.55, '#939fa2'); base.addColorStop(1, '#a7b2b4');
  ctx.fillStyle = base; ctx.fillRect(0, 0, size, size);
  const rand = random(6073);
  // Broad concrete mottling, fine aggregate and restrained expansion joints.
  for (let i = 0; i < 180; i++) {
    const x = rand() * size, y = rand() * size, r = 20 + rand() * 85;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rand() > 0.5 ? '#ffffff12' : '#293c4214'); g.addColorStop(1, '#ffffff00');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  speckle(ctx, size, 37, 21000, 0.09);
  ctx.fillStyle = '#74878c';
  for (const x of [-4, -2, 0, 2, 4]) rect(x - 0.006, -depth / 2, 0.012, depth);
  for (const z of [-2.5, 0, 2.5]) rect(-width / 2, z - 0.008, width, 0.016);
  // Painted safety perimeter and traffic guides are part of the top
  // texture. They have no thickness, collider or game objective.
  ctx.strokeStyle = '#e5c15f'; ctx.lineWidth = size * 0.006;
  ctx.strokeRect(px(-width / 2 + 0.47), py(-depth / 2 + 0.47),
    (width - 0.94) / width * size, (depth - 0.94) / depth * size);
  ctx.fillStyle = '#e9e9d8';
  for (let x = -4.8; x < 4.4; x += 0.78) rect(x, 1.95, 0.37, 0.045);
  for (const mark of floorMarks) {
    const [x, z] = mark.center, [w, d] = mark.size;
    ctx.strokeStyle = mark.color; ctx.lineWidth = size * 0.005;
    ctx.strokeRect(px(x - w / 2), py(z - d / 2), w / width * size, d / depth * size);
    const labelZ = floorLabelZ(mark);
    ctx.fillStyle = '#414f54';
    ctx.fillRect(px(x - w / 2), py(labelZ), w / width * size, 0.31 / depth * size);
    ctx.font = 'bold ' + Math.round(size * 0.024) + 'px sans-serif';
    ctx.fillStyle = '#eee9d9'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(mark.label, px(x), py(labelZ + 0.155));
  }
  // Repeated narrow rack-zone lines, not additional obstacles.
  ctx.fillStyle = '#b7c9c8';
  for (let z = -4.2; z < -2.0; z += 0.23) rect(-5.1, z, 0.19, 0.05);
  // One static light/contact bake at scene setup; no extra GPU map or
  // geometry. Multiply over the painted markings as well as concrete.
  const bake = document.createElement('canvas');
  bake.width = bake.height = FLOOR_BAKE_SIZE;
  const bakeContext = bake.getContext('2d');
  if (bakeContext) {
    const image = bakeContext.createImageData(FLOOR_BAKE_SIZE, FLOOR_BAKE_SIZE);
    image.data.set(bakedFloorPixels());
    bakeContext.putImageData(image, 0, 0);
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(bake, 0, 0, size, size);
    ctx.restore();
  }
}

function paintCrate(ctx: CanvasRenderingContext2D, s: number) {
  // Neutral albedo tint keeps the original recognizable cargo colors.
  ctx.fillStyle = '#b6b9b8'; ctx.fillRect(0, 0, s, s);
  const g = ctx.createLinearGradient(0, 0, s, s);
  g.addColorStop(0, '#f4f4ef'); g.addColorStop(1, '#d4d7d4');
  ctx.fillStyle = g; ctx.fillRect(s * 0.105, s * 0.105, s * 0.79, s * 0.79);
  ctx.strokeStyle = '#8b9090'; ctx.lineWidth = s * 0.024;
  ctx.strokeRect(s * 0.10, s * 0.10, s * 0.8, s * 0.8);
  ctx.strokeStyle = '#eeeeea'; ctx.lineWidth = s * 0.018;
  ctx.strokeRect(s * 0.033, s * 0.033, s * 0.934, s * 0.934);
  // Recessed reinforcing ribs and a small printed shipping label.
  for (const x of [0.24, 0.76]) {
    ctx.fillStyle = '#a4aaa9'; ctx.fillRect(s * (x - 0.018), s * 0.13, s * 0.036, s * 0.74);
    ctx.fillStyle = '#e7e9e5'; ctx.fillRect(s * (x - 0.018), s * 0.13, s * 0.01, s * 0.74);
  }
  ctx.fillStyle = '#f6f5eb'; ctx.fillRect(s * 0.37, s * 0.53, s * 0.30, s * 0.21);
  ctx.fillStyle = '#515b5b';
  for (let i = 0; i < 13; i++) ctx.fillRect(s * (0.39 + 0.019 * i), s * 0.56, s * (i % 3 === 0 ? 0.012 : 0.007), s * 0.09);
  ctx.font = 'bold ' + Math.round(s * 0.042) + 'px sans-serif';
  ctx.textAlign = 'center'; ctx.fillText('CARGO', s * 0.52, s * 0.71);
  for (const x of [0.055, 0.945]) for (const y of [0.055, 0.945]) {
    ctx.beginPath(); ctx.arc(s * x, s * y, s * 0.014, 0, 2 * Math.PI); ctx.fill();
  }
  speckle(ctx, s, 91, 1500, 0.035);
}

function paintWood(ctx: CanvasRenderingContext2D, s: number) {
  ctx.fillStyle = '#e0d9c9'; ctx.fillRect(0, 0, s, s);
  const rand = random(813);
  // Grain runs along the texture's horizontal direction. These details
  // are albedo only: no plank gap or bolt changes a support surface.
  for (let i = 0; i < 70; i++) {
    const y = rand() * s, wave = 0.5 + rand() * 4;
    ctx.strokeStyle = i % 3 ? '#a59b8555' : '#f9f4e980';
    ctx.lineWidth = 0.6 + rand() * 1.8;
    ctx.beginPath(); ctx.moveTo(0, y);
    ctx.bezierCurveTo(s * 0.30, y + wave, s * 0.62, y - wave, s, y + wave / 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#93816c';
  for (const x of [0.07, 0.93]) for (const y of [0.18, 0.82]) {
    ctx.beginPath(); ctx.arc(x * s, y * s, s * 0.013, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = '#a79e8a'; ctx.lineWidth = s * 0.009;
  ctx.strokeRect(s * 0.018, s * 0.018, s * 0.964, s * 0.964);
}

function paintRack(ctx: CanvasRenderingContext2D, s: number, post: boolean) {
  ctx.fillStyle = '#e4e6e2'; ctx.fillRect(0, 0, s, s);
  ctx.fillStyle = '#a5b0b0'; ctx.fillRect(0, 0, s * 0.10, s); ctx.fillRect(s * 0.90, 0, s * 0.10, s);
  if (post) {
    ctx.fillStyle = '#414b50';
    for (let i = 1; i < 11; i++) ctx.fillRect(s * 0.40, s * i / 12, s * 0.20, s * 0.025);
  } else {
    ctx.strokeStyle = '#b0b8b8'; ctx.lineWidth = s * 0.012;
    for (let x = s * 0.16; x < s * 0.90; x += s * 0.14) {
      ctx.beginPath(); ctx.moveTo(x, s * 0.10); ctx.lineTo(x, s * 0.90); ctx.stroke();
    }
    ctx.strokeStyle = '#919c9f'; ctx.strokeRect(s * 0.05, s * 0.05, s * 0.90, s * 0.90);
  }
}

function paintWall(ctx: CanvasRenderingContext2D, s: number) {
  ctx.fillStyle = '#7b929d'; ctx.fillRect(0, 0, s, s);
  ctx.fillStyle = '#a2b3b8'; ctx.fillRect(0, 0, s, s * 0.18);
  ctx.fillStyle = '#516a78'; ctx.fillRect(0, s * 0.82, s, s * 0.18);
  ctx.strokeStyle = '#506c78'; ctx.lineWidth = s * 0.006;
  for (let i = 1; i < 8; i++) {
    ctx.beginPath(); ctx.moveTo(s * i / 8, s * 0.18); ctx.lineTo(s * i / 8, s * 0.82); ctx.stroke();
  }
}

function paintPlatform(ctx: CanvasRenderingContext2D, s: number) {
  ctx.fillStyle = '#738891'; ctx.fillRect(0, 0, s, s);
  ctx.fillStyle = '#5b707a'; ctx.fillRect(s * 0.105, s * 0.105, s * 0.79, s * 0.79);
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, s, s); ctx.rect(s * 0.10, s * 0.10, s * 0.80, s * 0.80); ctx.clip('evenodd');
  ctx.fillStyle = '#e3b84d'; ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = '#394851'; ctx.lineWidth = s * 0.065;
  for (let i = -10; i < 20; i++) {
    const x = s * i / 10;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x - s, s); ctx.stroke();
  }
  ctx.restore();
  speckle(ctx, s, 44, 1700, 0.06);
}

function paintSign(ctx: CanvasRenderingContext2D, s: number) {
  // Compensate for the 1.35 x 0.40 m sign's aspect so the type is not
  // stretched on the actual wall face.
  const w = s * 1.35 / 0.40;
  ctx.save(); ctx.scale(s / w, 1);
  ctx.fillStyle = '#263d4c'; ctx.fillRect(0, 0, w, s);
  ctx.strokeStyle = '#e4b74f'; ctx.lineWidth = s * 0.035;
  ctx.strokeRect(s * 0.08, s * 0.08, w - s * 0.16, s * 0.84);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#f4f4e9';
  ctx.font = 'bold ' + Math.round(s * 0.35) + 'px sans-serif'; ctx.fillText('DOCK 01', w / 2, s * 0.38);
  ctx.font = 'bold ' + Math.round(s * 0.17) + 'px sans-serif'; ctx.fillText('STEM WAREHOUSE', w / 2, s * 0.72);
  ctx.restore();
}

export function createWarehouseTextures(): WarehouseTextures {
  return {
    floor: texture(1024, paintFloor),
    wallBase: texture(256, paintWall),
    rackPost: texture(256, (ctx, s) => paintRack(ctx, s, true)),
    rackDeck: texture(256, (ctx, s) => paintRack(ctx, s, false)),
    platform: texture(256, paintPlatform),
    crate: texture(256, paintCrate),
    wood: texture(256, paintWood),
    sign: texture(256, paintSign),
  };
}

// A single, bounded texture set belongs to this mounted warehouse.
// No external requests or per-frame texture generation.
export function useWarehouseTextures(): WarehouseTextures {
  const textures = useMemo(createWarehouseTextures, []);
  useEffect(() => () => {
    for (const map of Object.values(textures)) map?.dispose();
  }, [textures]);
  return textures;
}
