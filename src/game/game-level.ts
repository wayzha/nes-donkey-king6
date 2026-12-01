import { Renderer } from '../engine/renderer';
import { Input } from '../engine/input';
import { Sound } from '../engine/sound';
import { rectsOverlap, type Rect } from '../engine/collision';
import { drawText, drawNumber } from '../engine/font';
import { BG_PALETTES, OBJ_PALETTES, type Palette } from '../engine/tile-engine';
import {
  MARIO_STAND_R, MARIO_WALK1_R, MARIO_WALK2_R,
  MARIO_JUMP_R, MARIO_CLIMB1, MARIO_CLIMB2,
  MARIO_HAMMER1, MARIO_HAMMER2, MARIO_DEATH,
  getMarioWalkFrame, getMarioClimbFrame,
  getDKFrame, getBarrelFrame, getFireballFrame,
  PAULINE, HAMMER, OIL_DRUM,
} from '../assets/sprites';
import { type SpriteFrame } from '../engine/tile-engine';
import {
  GRAVITY, JUMP_FORCE, MOVE_SPEED, CLIMB_SPEED,
  BARREL_SPEED_X, BARREL_FALL_SPEED, FIREBALL_SPEED,
  MAX_FALL_SPEED, HAMMER_DURATION_FRAMES, BONUS_TICK_FRAMES,
  SCREEN_WIDTH, SCREEN_HEIGHT, KEYS,
} from '../engine/constants';
import {
  type LevelData, type Platform, type Ladder,
  LEVEL_1_DATA, getPlatformYAtX, drawLevel,
} from '../levels/level-data';
import { LEVEL_2_DATA } from '../levels/level2-conveyors';
import { LEVEL_3_DATA } from '../levels/level3-elevators';
import { LEVEL_4_DATA } from '../levels/level4-rivets';

interface Barrel {
  x: number;
  y: number;
  vx: number;
  vy: number;
  onPlatform: boolean;
  rollingRight: boolean;
  animTick: number;
}

interface Fireball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  onPlatform: boolean;
  animTick: number;
}

export class GameLevel {
  private levelData: LevelData;
  private currentLevel: number;

  private marioX: number;
  private marioY: number;
  private marioVx = 0;
  private marioVy = 0;
  private marioOnGround = false;
  private marioClimbing = false;
  private marioFacingRight = true;
  private marioAlive = true;
  private marioHasHammer = false;
  private hammerTimer = 0;

  private barrels: Barrel[] = [];
  private fireballs: Fireball[] = [];
  private barrelSpawnTimer = 0;
  private barrelSpawnInterval = 180;

  private score = 0;
  private lives = 3;
  private bonus = 5000;
  private bonusTimer = 0;
  private tick = 0;

  private deathTimer = 0;
  private levelComplete = false;
  private levelCompleteTimer = 0;

  private hammerPickups: { x: number; y: number; taken: boolean }[];

  constructor(level: number, score: number, lives: number) {
    this.currentLevel = level;
    this.score = score;
    this.lives = lives;
    this.levelData = this.getLevelData(level);
    this.marioX = this.levelData.marioStart.x;
    this.marioY = this.levelData.marioStart.y;
    this.hammerPickups = this.levelData.hammerPositions.map(h => ({ ...h, taken: false }));
    this.bonus = 5000;
  }

  private getLevelData(level: number): LevelData {
    switch (level) {
      case 2: return LEVEL_2_DATA;
      case 3: return LEVEL_3_DATA;
      case 4: return LEVEL_4_DATA;
      default: return LEVEL_1_DATA;
    }
  }

  getScore(): number { return this.score; }
  getLives(): number { return this.lives; }
  isComplete(): boolean { return this.levelComplete && this.levelCompleteTimer <= 0; }
  isDead(): boolean { return !this.marioAlive && this.deathTimer <= 0; }

  update(input: Input, sound: Sound): void {
    this.tick++;

    if (!this.marioAlive) {
      this.deathTimer--;
      return;
    }

    if (this.levelComplete) {
      this.levelCompleteTimer--;
      return;
    }

    this.updateMario(input, sound);
    this.updateBarrels();
    this.updateFireballs();
    this.spawnBarrels();
    this.checkCollisions(sound);
    this.updateBonus();
    this.checkHammerPickup(sound);
    this.checkLevelComplete(sound);
  }

  private updateMario(input: Input, sound: Sound): void {
    if (this.marioHasHammer) {
      this.hammerTimer--;
      if (this.hammerTimer <= 0) {
        this.marioHasHammer = false;
      }
    }

    if (this.marioClimbing) {
      this.marioVx = 0;
      this.marioVy = 0;

      if (input.isDown(KEYS.UP)) {
        this.marioY -= CLIMB_SPEED;
      }
      if (input.isDown(KEYS.DOWN)) {
        this.marioY += CLIMB_SPEED;
      }

      const onLadder = this.isOnLadder(this.marioX + 8, this.marioY + 16);
      if (!onLadder) {
        this.marioClimbing = false;
      }
      if (input.isDown(KEYS.LEFT) || input.isDown(KEYS.RIGHT)) {
        this.marioClimbing = false;
      }
      return;
    }

    if (input.isDown(KEYS.LEFT)) {
      this.marioVx = -MOVE_SPEED;
      this.marioFacingRight = false;
    } else if (input.isDown(KEYS.RIGHT)) {
      this.marioVx = MOVE_SPEED;
      this.marioFacingRight = true;
    } else {
      this.marioVx = 0;
    }

    if (this.marioOnGround && input.isJustPressed(KEYS.JUMP)) {
      this.marioVy = JUMP_FORCE;
      this.marioOnGround = false;
      sound.play(440, 0.1, 'square', 0.05);
    }

    if (input.isDown(KEYS.UP)) {
      const onLadder = this.isOnLadder(this.marioX + 8, this.marioY + 16);
      if (onLadder && this.marioOnGround) {
        this.marioClimbing = true;
        return;
      }
    }
    if (input.isDown(KEYS.DOWN)) {
      const belowLadder = this.isOnLadder(this.marioX + 8, this.marioY + 20);
      if (belowLadder) {
        this.marioClimbing = true;
        return;
      }
    }

    this.marioVy += GRAVITY;
    if (this.marioVy > MAX_FALL_SPEED) this.marioVy = MAX_FALL_SPEED;

    this.marioX += this.marioVx;
    this.marioY += this.marioVy;

    if (this.marioX < 0) this.marioX = 0;
    if (this.marioX > SCREEN_WIDTH - 16) this.marioX = SCREEN_WIDTH - 16;

    this.marioOnGround = false;
    for (const p of this.levelData.platforms) {
      const platY = getPlatformYAtX(p, this.marioX + 8);
      if (this.marioY + 16 >= platY && this.marioY + 16 <= platY + 6 &&
          this.marioX + 12 > p.x && this.marioX + 4 < p.x + p.width &&
          this.marioVy >= 0) {
        this.marioY = platY - 16;
        this.marioVy = 0;
        this.marioOnGround = true;
        break;
      }
    }

    if (this.marioY > SCREEN_HEIGHT) {
      this.die(sound);
    }
  }

  private isOnLadder(x: number, y: number): boolean {
    for (const l of this.levelData.ladders) {
      if (l.broken) continue;
      if (x >= l.x && x <= l.x + 16 &&
          y >= l.y && y <= l.y + l.height + 8) {
        return true;
      }
    }
    return false;
  }

  private spawnBarrels(): void {
    this.barrelSpawnTimer++;
    if (this.barrelSpawnTimer >= this.barrelSpawnInterval) {
      this.barrelSpawnTimer = 0;
      const dk = this.levelData.dkPosition;
      this.barrels.push({
        x: dk.x + 32,
        y: dk.y + 24,
        vx: BARREL_SPEED_X,
        vy: 0,
        onPlatform: false,
        rollingRight: true,
        animTick: 0,
      });
    }
  }

  private updateBarrels(): void {
    for (let i = this.barrels.length - 1; i >= 0; i--) {
      const b = this.barrels[i];
      b.animTick++;

      b.vy += GRAVITY;
      if (b.vy > BARREL_FALL_SPEED) b.vy = BARREL_FALL_SPEED;

      b.x += b.vx;
      b.y += b.vy;

      b.onPlatform = false;
      for (const p of this.levelData.platforms) {
        const platY = getPlatformYAtX(p, b.x + 8);
        if (b.y + 16 >= platY && b.y + 16 <= platY + 8 &&
            b.x + 12 > p.x && b.x + 4 < p.x + p.width &&
            b.vy >= 0) {
          b.y = platY - 16;
          b.vy = 0;
          b.onPlatform = true;

          const slope = p.slope;
          if (slope < 0) {
            b.vx = -BARREL_SPEED_X;
            b.rollingRight = false;
          } else if (slope > 0) {
            b.vx = BARREL_SPEED_X;
            b.rollingRight = true;
          }
          break;
        }
      }

      if (b.y > SCREEN_HEIGHT || b.x < -20 || b.x > SCREEN_WIDTH + 20) {
        this.barrels.splice(i, 1);
        if (this.fireballs.length < 5 && Math.random() < 0.3) {
          this.fireballs.push({
            x: 24, y: 136,
            vx: FIREBALL_SPEED,
            vy: 0,
            onPlatform: false,
            animTick: 0,
          });
        }
      }
    }
  }

  private updateFireballs(): void {
    for (const f of this.fireballs) {
      f.animTick++;

      const dx = this.marioX - f.x;
      f.vx = dx > 0 ? FIREBALL_SPEED : -FIREBALL_SPEED;

      f.vy += GRAVITY;
      if (f.vy > MAX_FALL_SPEED) f.vy = MAX_FALL_SPEED;

      f.x += f.vx;
      f.y += f.vy;

      for (const p of this.levelData.platforms) {
        const platY = getPlatformYAtX(p, f.x + 8);
        if (f.y + 16 >= platY && f.y + 16 <= platY + 8 &&
            f.x + 12 > p.x && f.x + 4 < p.x + p.width &&
            f.vy >= 0) {
          f.y = platY - 16;
          f.vy = 0;
          f.onPlatform = true;
          break;
        }
      }

      const nearLadder = this.levelData.ladders.find(l =>
        !l.broken && Math.abs(f.x + 8 - (l.x + 8)) < 8 && f.y + 16 >= l.y && f.y < l.y + l.height
      );
      if (nearLadder && f.onPlatform && Math.random() < 0.02) {
        if (this.marioY < f.y) {
          f.y -= 2;
          f.vy = -2;
          f.onPlatform = false;
        }
      }
    }
  }

  private checkCollisions(sound: Sound): void {
    const marioRect: Rect = { x: this.marioX + 2, y: this.marioY + 2, width: 12, height: 14 };

    for (let i = this.barrels.length - 1; i >= 0; i--) {
      const b = this.barrels[i];
      const barrelRect: Rect = { x: b.x + 2, y: b.y + 2, width: 12, height: 12 };

      if (this.marioHasHammer && rectsOverlap(marioRect, { x: b.x - 4, y: b.y - 4, width: 24, height: 24 })) {
        this.barrels.splice(i, 1);
        this.score += 300;
        sound.play(880, 0.15, 'square', 0.05);
        continue;
      }

      if (rectsOverlap(marioRect, barrelRect)) {
        this.die(sound);
        return;
      }

      if (this.marioOnGround && !this.marioClimbing && this.marioVy === 0 &&
          b.y + 16 > this.marioY + 16 && b.y < this.marioY + 24 &&
          Math.abs(b.x + 8 - (this.marioX + 8)) < 20) {
      }
    }

    for (let i = this.fireballs.length - 1; i >= 0; i--) {
      const f = this.fireballs[i];
      const fireRect: Rect = { x: f.x + 2, y: f.y + 2, width: 12, height: 12 };

      if (this.marioHasHammer && rectsOverlap(marioRect, { x: f.x - 4, y: f.y - 4, width: 24, height: 24 })) {
        this.fireballs.splice(i, 1);
        this.score += 500;
        sound.play(880, 0.15, 'square', 0.05);
        continue;
      }

      if (rectsOverlap(marioRect, fireRect)) {
        this.die(sound);
        return;
      }
    }
  }

  private checkHammerPickup(sound: Sound): void {
    for (const h of this.hammerPickups) {
      if (h.taken) continue;
      if (Math.abs(this.marioX + 8 - (h.x + 4)) < 12 &&
          Math.abs(this.marioY + 8 - (h.y + 4)) < 12) {
        h.taken = true;
        this.marioHasHammer = true;
        this.hammerTimer = HAMMER_DURATION_FRAMES;
        sound.play(660, 0.2, 'square', 0.05);
      }
    }
  }

  private checkLevelComplete(_sound: Sound): void {
    const paul = this.levelData.paulinePosition;
    if (Math.abs(this.marioX + 8 - (paul.x + 8)) < 16 &&
        Math.abs(this.marioY + 8 - (paul.y + 12)) < 16) {
      this.levelComplete = true;
      this.levelCompleteTimer = 120;
      this.score += this.bonus;
    }
  }

  private updateBonus(): void {
    this.bonusTimer++;
    if (this.bonusTimer >= BONUS_TICK_FRAMES) {
      this.bonusTimer = 0;
      this.bonus = Math.max(0, this.bonus - 100);
    }
  }

  private die(sound: Sound): void {
    this.marioAlive = false;
    this.deathTimer = 90;
    this.lives--;
    sound.play(220, 0.3, 'square', 0.05);
  }

  render(renderer: Renderer): void {
    renderer.clear();

    drawLevel(renderer, this.levelData);

    this.drawHUD(renderer);

    const dk = this.levelData.dkPosition;
    renderer.drawSprite(getDKFrame(this.tick), dk.x, dk.y);

    const paul = this.levelData.paulinePosition;
    renderer.drawSprite(PAULINE, paul.x, paul.y);

    for (const h of this.hammerPickups) {
      if (!h.taken) {
        renderer.drawSprite(HAMMER, h.x, h.y);
      }
    }

    renderer.drawSprite(OIL_DRUM, 16, 136);

    for (const b of this.barrels) {
      renderer.drawSprite(getBarrelFrame(b.animTick), Math.round(b.x), Math.round(b.y));
    }

    for (const f of this.fireballs) {
      renderer.drawSprite(getFireballFrame(f.animTick), Math.round(f.x), Math.round(f.y));
    }

    this.drawMario(renderer);

    renderer.flush();
  }

  private drawMario(renderer: Renderer): void {
    let frame: SpriteFrame;

    if (!this.marioAlive) {
      frame = MARIO_DEATH;
    } else if (this.marioClimbing) {
      frame = getMarioClimbFrame(this.tick);
    } else if (this.marioHasHammer) {
      frame = (Math.floor(this.tick / 8) % 2 === 0) ? MARIO_HAMMER1 : MARIO_HAMMER2;
    } else if (!this.marioOnGround) {
      frame = MARIO_JUMP_R;
    } else if (this.marioVx !== 0) {
      frame = getMarioWalkFrame(this.tick);
    } else {
      frame = MARIO_STAND_R;
    }

    renderer.drawSprite(frame, Math.round(this.marioX), Math.round(this.marioY), !this.marioFacingRight);
  }

  private drawHUD(renderer: Renderer): void {
    const white: Palette = [[0,0,0], [255,255,255], [255,255,255], [255,255,255]];
    const cyan: Palette = [[0,0,0], [16,239,255], [16,239,255], [16,239,255]];
    const yellow: Palette = [[0,0,0], [255,255,0], [255,255,0], [255,255,0]];

    drawText(renderer, '1', 8, 0, white);
    drawNumber(renderer, this.score, 24, 0, 6, white);

    drawText(renderer, 'TOP', 104, 0, cyan);
    drawNumber(renderer, 0, 136, 0, 6, cyan);

    drawText(renderer, 'BONUS', 192, 0, yellow);
    drawNumber(renderer, this.bonus, 200, 8, 4, yellow);

    for (let i = 0; i < this.lives; i++) {
      renderer.fillRect(8 + i * 10, 8, 8, 8, 255, 66, 41);
    }
  }
}
