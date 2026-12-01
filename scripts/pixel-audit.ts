/**
 * pixel-audit.ts — Full-screen pixel-level verification for NES DK web port.
 * 
 * Injects into the running game page to:
 * 1. Read the bgTilemap (tile indices + palettes)
 * 2. Decode CHR ROM tiles 
 * 3. Render expected pixels using NES 2C02 palette
 * 4. Compare against actual canvas pixels
 * 5. Report mismatches by tile position
 * 
 * Usage: paste the compiled JS into browser console, or inject via browser_eval
 */
(function pixelAudit() {
  const canvas = document.querySelector('canvas') as HTMLCanvasElement;
  const ctx = canvas.getContext('2d')!;
  const actual = ctx.getImageData(0, 0, 256, 240);
  const ad = actual.data;

  const game = (window as any)._game;
  const gs = game.gs;
  const tm: { tile: number; palette: number; flipH?: boolean; flipV?: boolean }[][] = game.bgTilemap;

  if (!tm) { console.log('NO_TILEMAP'); return; }

  // NES 2C02 master palette (64 entries)
  const NES_PALETTE: [number, number, number][] = [
    [84,84,84],[0,30,116],[8,16,144],[48,0,136],[68,0,100],[92,0,48],[84,4,0],[60,24,0],
    [32,42,0],[8,58,0],[0,64,0],[0,60,0],[0,50,60],[0,0,0],[0,0,0],[0,0,0],
    [152,150,152],[8,76,196],[48,50,236],[92,30,228],[136,20,176],[160,20,100],[152,34,32],[120,60,0],
    [84,90,0],[40,114,0],[8,124,0],[0,118,40],[0,102,120],[0,0,0],[0,0,0],[0,0,0],
    [236,238,236],[76,154,236],[120,124,236],[176,98,236],[228,84,236],[236,88,180],[236,106,100],[212,136,32],
    [160,170,0],[116,196,0],[76,208,32],[56,204,108],[56,180,204],[60,60,60],[0,0,0],[0,0,0],
    [236,238,236],[168,204,236],[188,188,236],[212,178,236],[236,174,236],[236,174,212],[236,180,176],[228,196,144],
    [204,210,120],[180,222,120],[168,226,144],[152,226,180],[160,214,228],[160,162,160],[0,0,0],[0,0,0],
  ];

  // Decode the CHR ROM from tile-engine
  // The game stores decoded tiles as 8x8 arrays of palette indices (0-3)
  const renderer = game.renderer;
  
  // BG palette from game state
  // bgPalette[paletteGroup][colorIndex] -> NES color index
  const bgPal = gs.bgPalette; // number[][] (4 groups, 4 colors each)

  function getExpectedColor(paletteGroup: number, colorIdx: number): [number, number, number] {
    const nesColor = bgPal[paletteGroup][colorIdx];
    return NES_PALETTE[nesColor & 0x3F];
  }

  // Get decoded tile pixels
  // tiles are in the decodedTiles array
  const tiles = renderer.decodedTiles;
  
  let totalPixels = 0;
  let mismatchPixels = 0;
  const tileErrors: { row: number; col: number; tile: number; palette: number; mismatches: number }[] = [];

  for (let row = 0; row < 30; row++) {
    for (let col = 0; col < 32; col++) {
      const entry = tm[row][col];
      // BG tiles use pattern table 1 (tile + 256)
      const tileIdx = entry.tile + 256;
      const palGroup = entry.palette;
      const tileData = tiles[tileIdx];
      
      if (!tileData) continue;

      let tileMismatches = 0;

      for (let py = 0; py < 8; py++) {
        for (let px = 0; px < 8; px++) {
          const sx = entry.flipH ? (7 - px) : px;
          const sy = entry.flipV ? (7 - py) : py;
          const colorIdx = tileData[sy * 8 + sx];
          
          let expected: [number, number, number];
          if (colorIdx === 0) {
            // Color 0 = universal background (palette 0, color 0)
            expected = getExpectedColor(0, 0);
          } else {
            expected = getExpectedColor(palGroup, colorIdx);
          }

          const screenX = col * 8 + px;
          const screenY = row * 8 + py;
          const idx = (screenY * 256 + screenX) * 4;
          const ar = ad[idx], ag = ad[idx + 1], ab = ad[idx + 2];

          totalPixels++;
          if (ar !== expected[0] || ag !== expected[1] || ab !== expected[2]) {
            mismatchPixels++;
            tileMismatches++;
          }
        }
      }

      if (tileMismatches > 0) {
        tileErrors.push({ row, col, tile: entry.tile, palette: palGroup, mismatches: tileMismatches });
      }
    }
  }

  const pct = ((totalPixels - mismatchPixels) / totalPixels * 100).toFixed(2);
  console.log(`=== Pixel Audit ===`);
  console.log(`Total BG pixels: ${totalPixels}`);
  console.log(`Matching: ${totalPixels - mismatchPixels} (${pct}%)`);
  console.log(`Mismatching: ${mismatchPixels}`);
  console.log(`Tiles with errors: ${tileErrors.length}`);
  
  if (tileErrors.length > 0) {
    console.log(`\nTop 20 worst tiles:`);
    tileErrors.sort((a, b) => b.mismatches - a.mismatches);
    for (const e of tileErrors.slice(0, 20)) {
      console.log(`  R${e.row}C${e.col}: tile=0x${e.tile.toString(16).padStart(2,'0')} pal=${e.palette} errors=${e.mismatches}/64`);
    }
  }

  return {
    total: totalPixels,
    matching: totalPixels - mismatchPixels,
    pct: parseFloat(pct),
    errorTiles: tileErrors.length,
    errors: tileErrors.slice(0, 50),
  };
})();
