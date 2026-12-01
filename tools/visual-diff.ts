import { readFileSync, writeFileSync, existsSync } from 'fs';
import { resolve, dirname } from 'path';

const PROJECT_ROOT = resolve(dirname(new URL(import.meta.url).pathname), '..');
const BASELINE_DIR = resolve(PROJECT_ROOT, 'baseline');

const W = 240;
const H = 160;
const BYTES_PER_FRAME = W * H * 4;

function loadBaselineFrame(frameIndex: number): Uint8Array {
  const fbPath = resolve(BASELINE_DIR, 'framebuffer.bin');
  if (!existsSync(fbPath)) {
    throw new Error(`Baseline framebuffer not found: ${fbPath}`);
  }
  const fb = readFileSync(fbPath);
  const offset = frameIndex * BYTES_PER_FRAME;
  if (offset + BYTES_PER_FRAME > fb.length) {
    throw new Error(`Frame ${frameIndex} out of range (max ${Math.floor(fb.length / BYTES_PER_FRAME) - 1})`);
  }
  const frame = fb.subarray(offset, offset + BYTES_PER_FRAME);
  const rgba = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    rgba[i * 4] = frame[i * 4 + 2];
    rgba[i * 4 + 1] = frame[i * 4 + 1];
    rgba[i * 4 + 2] = frame[i * 4];
    rgba[i * 4 + 3] = 255;
  }
  return rgba;
}

function loadRawRGBA(path: string): Uint8Array {
  const data = readFileSync(path);
  if (data.length !== W * H * 4) {
    throw new Error(`Expected ${W * H * 4} bytes RGBA, got ${data.length}`);
  }
  return new Uint8Array(data.buffer, data.byteOffset, data.length);
}

function compareFrames(baseline: Uint8Array, actual: Uint8Array): {
  total: number;
  matching: number;
  different: number;
  matchPct: number;
  maxDiff: number;
  avgDiff: number;
} {
  const total = W * H;
  let matching = 0;
  let maxDiff = 0;
  let totalDiff = 0;
  let diffCount = 0;

  for (let i = 0; i < total; i++) {
    const idx = i * 4;
    const dr = Math.abs(baseline[idx] - actual[idx]);
    const dg = Math.abs(baseline[idx + 1] - actual[idx + 1]);
    const db = Math.abs(baseline[idx + 2] - actual[idx + 2]);
    const channelMax = Math.max(dr, dg, db);

    if (channelMax === 0) {
      matching++;
    } else {
      maxDiff = Math.max(maxDiff, channelMax);
      totalDiff += (dr + dg + db) / 3;
      diffCount++;
    }
  }

  return {
    total,
    matching,
    different: total - matching,
    matchPct: (matching / total) * 100,
    maxDiff,
    avgDiff: diffCount > 0 ? totalDiff / diffCount : 0,
  };
}

function generateDiffBMP(baseline: Uint8Array, actual: Uint8Array, outPath: string): void {
  const headerSize = 54;
  const rowSize = Math.ceil(W * 3 / 4) * 4;
  const pixelDataSize = rowSize * H;
  const fileSize = headerSize + pixelDataSize;
  const bmp = Buffer.alloc(fileSize);

  bmp[0] = 0x42; bmp[1] = 0x4D;
  bmp.writeUInt32LE(fileSize, 2);
  bmp.writeUInt32LE(headerSize, 10);
  bmp.writeUInt32LE(40, 14);
  bmp.writeInt32LE(W, 18);
  bmp.writeInt32LE(H, 22);
  bmp.writeUInt16LE(1, 26);
  bmp.writeUInt16LE(24, 28);
  bmp.writeUInt32LE(pixelDataSize, 34);

  for (let y = H - 1; y >= 0; y--) {
    const rowStart = headerSize + (H - 1 - y) * rowSize;
    for (let x = 0; x < W; x++) {
      const idx = (y * W + x) * 4;
      const dr = Math.abs(baseline[idx] - actual[idx]);
      const dg = Math.abs(baseline[idx + 1] - actual[idx + 1]);
      const db = Math.abs(baseline[idx + 2] - actual[idx + 2]);
      const dstIdx = rowStart + x * 3;

      if (dr === 0 && dg === 0 && db === 0) {
        bmp[dstIdx] = baseline[idx + 2] >> 2;
        bmp[dstIdx + 1] = baseline[idx + 1] >> 2;
        bmp[dstIdx + 2] = baseline[idx] >> 2;
      } else {
        const intensity = Math.min(255, (dr + dg + db) * 2);
        bmp[dstIdx] = 0;
        bmp[dstIdx + 1] = 0;
        bmp[dstIdx + 2] = intensity;
      }
    }
  }

  writeFileSync(outPath, bmp);
}

function frameToBMP(rgba: Uint8Array, outPath: string): void {
  const headerSize = 54;
  const rowSize = Math.ceil(W * 3 / 4) * 4;
  const pixelDataSize = rowSize * H;
  const fileSize = headerSize + pixelDataSize;
  const bmp = Buffer.alloc(fileSize);

  bmp[0] = 0x42; bmp[1] = 0x4D;
  bmp.writeUInt32LE(fileSize, 2);
  bmp.writeUInt32LE(headerSize, 10);
  bmp.writeUInt32LE(40, 14);
  bmp.writeInt32LE(W, 18);
  bmp.writeInt32LE(H, 22);
  bmp.writeUInt16LE(1, 26);
  bmp.writeUInt16LE(24, 28);
  bmp.writeUInt32LE(pixelDataSize, 34);

  for (let y = H - 1; y >= 0; y--) {
    const rowStart = headerSize + (H - 1 - y) * rowSize;
    for (let x = 0; x < W; x++) {
      const idx = (y * W + x) * 4;
      const dstIdx = rowStart + x * 3;
      bmp[dstIdx] = rgba[idx + 2];
      bmp[dstIdx + 1] = rgba[idx + 1];
      bmp[dstIdx + 2] = rgba[idx];
    }
  }

  writeFileSync(outPath, bmp);
}

if (import.meta.main) {
  const args = process.argv.slice(2);

  if (args[0] === 'extract') {
    const frameIdx = parseInt(args[1] || '60');
    const outPath = args[2] || `frame_${frameIdx}.bmp`;
    const frame = loadBaselineFrame(frameIdx);
    frameToBMP(frame, outPath);
    console.log(`Extracted frame ${frameIdx} → ${outPath}`);
    process.exit(0);
  }

  if (args[0] === 'compare') {
    const frameIdx = parseInt(args[1] || '60');
    const actualPath = args[2];
    if (!actualPath) {
      console.error('Usage: bun tools/visual-diff.ts compare <frame-idx> <actual.rgba>');
      process.exit(1);
    }

    const baseline = loadBaselineFrame(frameIdx);
    const actual = loadRawRGBA(actualPath);
    const result = compareFrames(baseline, actual);

    console.log(`\nVisual Diff: frame ${frameIdx} vs ${actualPath}`);
    console.log(`  Total pixels:  ${result.total}`);
    console.log(`  Matching:      ${result.matching} (${result.matchPct.toFixed(2)}%)`);
    console.log(`  Different:     ${result.different} (${(100 - result.matchPct).toFixed(2)}%)`);
    console.log(`  Max channel Δ: ${result.maxDiff}`);
    console.log(`  Avg channel Δ: ${result.avgDiff.toFixed(1)}`);
    console.log(`  Result:        ${result.different === 0 ? 'PASS ✅' : 'FAIL ❌'}`);

    const diffPath = actualPath.replace(/\.\w+$/, '_diff.bmp');
    generateDiffBMP(baseline, actual, diffPath);
    console.log(`  Diff heatmap:  ${diffPath}`);

    process.exit(result.different === 0 ? 0 : 1);
  }

  console.log('Visual Diff Tool for Donkey Kong Web Port');
  console.log('');
  console.log('Commands:');
  console.log('  bun tools/visual-diff.ts extract <frame-idx> [output.bmp]');
  console.log('    Extract a baseline frame as BMP');
  console.log('');
  console.log('  bun tools/visual-diff.ts compare <frame-idx> <actual.rgba>');
  console.log('    Compare a 240x160 RGBA file against a baseline frame');
  console.log('    Generates diff heatmap and reports match percentage');
}

export { loadBaselineFrame, compareFrames, generateDiffBMP, frameToBMP };
