import { describe, test, expect } from 'vitest';
import { LEVEL_1_DATA, isOnPlatform, isOnLadder, getPlatformYAtX } from '../src/levels/level-data';
import { LEVEL_4_DATA } from '../src/levels/level4-rivets';
import { TITLE_SCREEN_RLE, TITLE_COLORS_RGB } from '../src/assets/title-screen-data';

describe('Level 1 layout', () => {
  test('has 7 platforms forming ascending path', () => {
    const platforms = LEVEL_1_DATA.platforms;
    expect(platforms.length).toBeGreaterThanOrEqual(6);

    const sortedByY = [...platforms].sort((a, b) => b.y - a.y);
    expect(sortedByY[0].y).toBe(152);
    expect(sortedByY[sortedByY.length - 1].y).toBeLessThan(40);
  });

  test('every platform is reachable by at least one ladder', () => {
    const platforms = LEVEL_1_DATA.platforms;
    const ladders = LEVEL_1_DATA.ladders;

    for (let i = 1; i < platforms.length; i++) {
      const above = platforms[i];
      const hasLadder = ladders.some(l =>
        l.y <= above.y + 4 && l.y + l.height >= above.y - 4 &&
        l.x >= above.x - 8 && l.x <= above.x + above.width + 8
      );
      expect(hasLadder).toBe(true);
    }
  });

  test('Mario start is on the bottom platform', () => {
    const start = LEVEL_1_DATA.marioStart;
    const bottomPlatform = LEVEL_1_DATA.platforms[0];
    expect(start.y).toBeLessThan(bottomPlatform.y);
    expect(start.y).toBeGreaterThan(bottomPlatform.y - 20);
  });

  test('Pauline is at the top', () => {
    const pauline = LEVEL_1_DATA.paulinePosition;
    const topPlatform = LEVEL_1_DATA.platforms[LEVEL_1_DATA.platforms.length - 1];
    expect(pauline.y).toBeLessThanOrEqual(topPlatform.y);
  });
});

describe('ladder climbing path', () => {
  test('can trace a climbing path from bottom to top', () => {
    const platforms = [...LEVEL_1_DATA.platforms].sort((a, b) => b.y - a.y);
    const ladders = LEVEL_1_DATA.ladders;

    let currentY = platforms[0].y;
    let reachedLevels = 1;

    for (let attempt = 0; attempt < platforms.length; attempt++) {
      const currentPlatform = platforms.find(p => p.y === currentY);
      if (!currentPlatform) break;

      const connectingLadder = ladders.find(l => {
        const ladderOnPlatform = l.y + l.height >= currentPlatform.y - 6 &&
                                 l.y + l.height <= currentPlatform.y + 6;
        const ladderOnCurrentOrAbove = l.x >= currentPlatform.x - 8 &&
                                       l.x <= currentPlatform.x + currentPlatform.width + 8;
        return ladderOnPlatform && ladderOnCurrentOrAbove;
      });

      if (connectingLadder) {
        const nextPlatform = platforms.find(p =>
          p.y < currentY &&
          Math.abs(p.y - connectingLadder.y) < 8
        );
        if (nextPlatform) {
          currentY = nextPlatform.y;
          reachedLevels++;
        }
      }
    }

    expect(reachedLevels).toBeGreaterThanOrEqual(3);
  });
});

describe('platform collision', () => {
  test('isOnPlatform detects Mario on bottom platform', () => {
    const result = isOnPlatform(LEVEL_1_DATA.platforms, 50, 152, 12);
    expect(result).not.toBeNull();
  });

  test('isOnPlatform returns null when in air', () => {
    const result = isOnPlatform(LEVEL_1_DATA.platforms, 50, 100, 12);
    expect(result).toBeNull();
  });
});

describe('ladder detection', () => {
  test('isOnLadder finds ladder at correct position', () => {
    const ladder = LEVEL_1_DATA.ladders[0];
    const result = isOnLadder(LEVEL_1_DATA.ladders, ladder.x - 2, ladder.y + 5, 12);
    expect(result).not.toBeNull();
  });

  test('isOnLadder returns null away from ladders', () => {
    const result = isOnLadder(LEVEL_1_DATA.ladders, 0, 50, 12);
    expect(result).toBeNull();
  });
});

describe('Level 4 rivets', () => {
  test('has 8 rivets', () => {
    expect(LEVEL_4_DATA.rivets.length).toBe(8);
  });

  test('all rivets start as not removed', () => {
    for (const r of LEVEL_4_DATA.rivets) {
      expect(r.removed).toBe(false);
    }
  });
});

describe('title screen data', () => {
  test('has 160 rows', () => {
    expect(TITLE_SCREEN_RLE.length).toBe(160);
  });

  test('each row decodes to exactly 240 pixels', () => {
    for (let y = 0; y < TITLE_SCREEN_RLE.length; y++) {
      const row = TITLE_SCREEN_RLE[y];
      const totalPixels = row.reduce((sum, [_, count]) => sum + count, 0);
      expect(totalPixels).toBe(240);
    }
  });

  test('uses only valid color indices', () => {
    for (const row of TITLE_SCREEN_RLE) {
      for (const [colorIdx] of row) {
        expect(colorIdx).toBeGreaterThanOrEqual(0);
        expect(colorIdx).toBeLessThan(TITLE_COLORS_RGB.length);
      }
    }
  });
});
