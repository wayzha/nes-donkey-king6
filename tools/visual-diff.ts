import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs';
import { resolve, dirname } from 'path';

const PROJECT_ROOT = resolve(dirname(new URL(import.meta.url).pathname), '..');
const BASELINE_DIR = resolve(PROJECT_ROOT, 'baseline');
const OUTPUT_DIR = resolve(PROJECT_ROOT, 'baseline', 'diff-output');

interface DiffResult {
  totalPixels: number;
  matchingPixels: number;
  differentPixels: number;
  matchPercentage: number;
  maxChannelDiff: number;
  avgChannelDiff: number;
}

function parsePNG(pngPath: string): { width: number; height: number; data: Uint8Array } | null {
  try {
    const sharp = require('sharp');
    return null;
  } catch {
    return null;
  }
}

function loadFramebufferFrame(frameIndex: number): Uint8Array {
  const fb = readFileSync(resolve(BASELINE_DIR, 'framebuffer.bin'));
  const bytesPerFrame = 240 * 160 * 4;
  const offset = frameIndex * bytesPerFrame;
  const frame = new Uint8Array(fb.buffer, fb.byteOffset + offset, bytesPerFrame);

  const rgba = new Uint8Array(240 * 160 * 4);
  for (let i = 0; i < 240 * 160; i++) {
    rgba[i * 4] = frame[i * 4 + 2];     // R (from XRGB B position)
    rgba[i * 4 + 1] = frame[i * 4 + 1]; // G
    rgba[i * 4 + 2] = frame[i * 4];     // B (from XRGB R position)
    rgba[i * 4 + 3] = 255;              // A
  }
  return rgba;
}

function comparePixelData(
  baseline: Uint8Array,
  actual: Uint8Array,
  width: number,
  height: number,
): DiffResult {
  const totalPixels = width * height;
  let matching = 0;
  let maxDiff = 0;
  let totalDiff = 0;
  let diffCount = 0;

  for (let i = 0; i < totalPixels; i++) {
    const idx = i * 4;
    const dr = Math.abs(baseline[idx] - actual[idx]);
    const dg = Math.abs(baseline[idx + 1] - actual[idx + 1]);
    const db = Math.abs(baseline[idx + 2] - actual[idx + 2]);
    const channelDiff = Math.max(dr, dg, db);

    if (channelDiff === 0) {
      matching++;
    } else {
      maxDiff = Math.max(maxDiff, channelDiff);
      totalDiff += (dr + dg + db) / 3;
      diffCount++;
    }
  }

  return {
    totalPixels,
    matchingPixels: matching,
    differentPixels: totalPixels - matching,
    matchPercentage: (matching / totalPixels) * 100,
    maxChannelDiff: maxDiff,
    avgChannelDiff: diffCount > 0 ? totalDiff / diffCount : 0,
  };
}

function generateDiffImage(
  baseline: Uint8Array,
  actual: Uint8Array,
  width: number,
  height: number,
): Uint8Array {
  const diff = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const idx = i * 4;
    const dr = Math.abs(baseline[idx] - actual[idx]);
    const dg = Math.abs(baseline[idx + 1] - actual[idx + 1]);
    const db = Math.abs(baseline[idx + 2] - actual[idx + 2]);

    if (dr === 0 && dg === 0 && db === 0) {
      diff[idx] = baseline[idx] >> 2;
      diff[idx + 1] = baseline[idx + 1] >> 2;
      diff[idx + 2] = baseline[idx + 2] >> 2;
    } else {
      const intensity = Math.min(255, (dr + dg + db) * 2);
      diff[idx] = intensity;
      diff[idx + 1] = 0;
      diff[idx + 2] = 0;
    }
    diff[idx + 3] = 255;
  }
  return diff;
}

export {
  loadFramebufferFrame,
  comparePixelData,
  generateDiffImage,
  type DiffResult,
};

if (import.meta.main) {
  console.log('Visual Diff Tool');
  console.log('Usage: bun tools/visual-diff.ts <frame-index> <web-capture-rgba-path>');
  console.log('');
  console.log('The baseline framebuffer is loaded from baseline/framebuffer.bin');
  console.log('Frame 60 = title screen (stable)');
}
