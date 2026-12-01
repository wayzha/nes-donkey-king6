import { Renderer } from '../engine/renderer';
import { Input } from '../engine/input';
import { Sound } from '../engine/sound';
import { rectsOverlap, Rect } from '../engine/collision';
import { drawText } from '../engine/font';
import {
  MARIO_PALETTE, MARIO_STAND_RIGHT, MARIO_WALK1_RIGHT,
  MARIO_JUMP_RIGHT, MARIO_CLIMB1, MARIO_CLIMB2,
  MARIO_HAMMER,
  DK_PALETTE, DK_SPRITE,
  BARREL_PALETTE, BARREL_SPRITE,
  FIREBALL_PALETTE, FIREBALL_SPRITE,
  PAULINE_PALETTE, PAULINE_SPRITE,
  HAMMER_PALETTE, HAMMER_SPRITE,
} from '../assets/sprites';
import {
  GRAVITY, JUMP_FORCE, MOVE_SPEED, CLIMB_SPEED,
  BARREL_SPEED, FIREBALL_SPEED, COLORS, SCREEN_WIDTH,
} from '../engine/constants';
import {
  LevelData, LEVEL_1_DATA, getPlatformYAtX,
  isOnPlatform, isOnLadder, renderLevel,
} from '../levels/level-data';
import { LEVEL_2_DATA, renderConveyors, getConveyorAt, spawnCementPie, updateCementPie, renderCementPie, Conveyor, CementPie } from '../levels/level2-conveyors';
import { LEVEL_3_DATA, updateElevators, renderElevators, isOnElevator, Elevator } from '../levels/level3-elevators';
import { LEVEL_4_DATA, renderRivets, checkRivetRemoval, allRivetsRemoved, Rivet } from '../levels/level4-rivets';

interface Mario {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingRight: boolean;
  onGround: boolean;
  climbing: boolean;
  hasHammer: boolean;
  hammerTimer: number;
  walkFrame: number;
  climbFrame: number;
  animTimer: number;
  dead: boolean;
  width: number;
  height: number;
}

interface Barrel {
  x: number;
  y: number;
  vx: number;
  vy: number;
  onGround: boolean;
  width: number;
  height: number;
  scored: boolean;
}

interface Fireball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  onGround: boolean;
  width: number;
  height: number;
  animTimer: number;
}

interface HammerPickup {
  x: number;
  y: number;
  collected: boolean;
}

const LEVEL_DATA_LIST: LevelData[] = [LEVEL_1_DATA, LEVEL_2_DATA, LEVEL_3_DATA, LEVEL_4_DATA];

export class GameLevel {
  private mario: Mario;
  private barrels: Barrel[] = [];
  private fireballs: Fireball[] = [];
  private cementPies: CementPie[] = [];
  private hammers: HammerPickup[] = [];
  private level: LevelData;
  private score = 0;
  private lives = 3;
  private frameCount = 0;
  private barrelSpawnTimer = 0;
  private levelComplete = false;
  private deathTimer = 0;
  private currentLevel: number;
  private dkAnimTimer = 0;
  private dkThrowFrame = 0;
  private bonusTimer = 5000;
  private introTimer = 120;
  private highScore = 0;

  constructor(startLevel = 1, score = 0, lives = 3) {
    this.currentLevel = startLevel;
    this.score = score;
    this.lives = lives;
    this.level = this.cloneLevelData(LEVEL_DATA_LIST[(startLevel - 1) % 4]);
    this.mario = this.createMario();
    this.hammers = this.level.hammerPositions.map(h => ({
      x: h.x, y: h.y, collected: false,
    }));
  }

  private cloneLevelData(src: LevelData): LevelData {
    const clone = { ...src,
      platforms: src.platforms.map(p => ({ ...p })),
      ladders: src.ladders.map(l => ({ ...l })),
      hammerPositions: src.hammerPositions.map(h => ({ ...h })),
    };
    if ('rivets' in src) {
      (clone as any).rivets = (src as any).rivets.map((r: Rivet) => ({ ...r }));
    }
    if ('conveyors' in src) {
      (clone as any).conveyors = (src as any).conveyors.map((c: any) => ({ ...c }));
    }
    if ('elevators' in src) {
      (clone as any).elevators = (src as any).elevators.map((e: any) => ({ ...e }));
    }
    return clone;
  }

  private createMario(): Mario {
    return {
      x: this.level.marioStart.x,
      y: this.level.marioStart.y,
      vx: 0, vy: 0,
      facingRight: true,
      onGround: false,
      climbing: false,
      hasHammer: false,
      hammerTimer: 0,
      walkFrame: 0,
      climbFrame: 0,
      animTimer: 0,
      dead: false,
      width: 12,
      height: 16,
    };
  }

  get isComplete(): boolean { return this.levelComplete; }
  get isDead(): boolean { return this.mario.dead && this.deathTimer > 60; }
  get isGameOver(): boolean { return this.lives <= 0; }
  get currentScore(): number { return this.score; }
  get currentLives(): number { return this.lives; }
  get levelNumber(): number { return this.currentLevel; }

  nextLevel(): GameLevel {
    return new GameLevel(this.currentLevel + 1, this.score, this.lives);
  }

  reset(): void {
    this.mario = this.createMario();
    this.barrels = [];
    this.fireballs = [];
    this.cementPies = [];
    this.barrelSpawnTimer = 0;
    this.levelComplete = false;
    this.bonusTimer = 5000;
    this.introTimer = 90;
    this.level = this.cloneLevelData(LEVEL_DATA_LIST[(this.currentLevel - 1) % 4]);
    this.hammers = this.level.hammerPositions.map(h => ({
      x: h.x, y: h.y, collected: false,
    }));
  }

  private die(sound: Sound): void {
    if (!this.mario.dead) {
      this.mario.dead = true;
      this.deathTimer = 0;
      this.lives--;
      sound.death();
    }
  }

  update(input: Input, sound: Sound): void {
    this.frameCount++;

    if (this.introTimer > 0) {
      this.introTimer--;
      return;
    }

    if (this.mario.dead) {
      this.deathTimer++;
      return;
    }

    if (this.frameCount % 60 === 0 && this.bonusTimer > 0) {
      this.bonusTimer -= 100;
    }

    if (this.isLevel3()) updateElevators((this.level as any).elevators);
    if (this.isLevel4()) {
      const rivets = (this.level as any).rivets as Rivet[];
      if (checkRivetRemoval(rivets, this.mario.x, this.mario.y + this.mario.height, this.mario.width)) {
        this.score += 100;
        sound.score();
      }
      if (allRivetsRemoved(rivets)) {
        this.levelComplete = true;
        this.score += 2000;
        sound.levelClear();
        return;
      }
    }

    this.updateMario(input, sound);
    this.updateBarrels(sound);
    this.updateFireballs();
    this.updateCementPies();
    this.spawnBarrels();
    this.checkCollisions(sound);
    this.checkHammerPickup(sound);
    this.checkLevelComplete(sound);
  }

  private isLevel2(): boolean { return (this.currentLevel - 1) % 4 === 1; }
  private isLevel3(): boolean { return (this.currentLevel - 1) % 4 === 2; }
  private isLevel4(): boolean { return (this.currentLevel - 1) % 4 === 3; }

  private updateMario(input: Input, sound: Sound): void {
    const m = this.mario;
    m.animTimer++;

    if (m.climbing) {
      m.vx = 0;
      m.vy = 0;
      if (input.up) m.vy = -CLIMB_SPEED;
      if (input.down) m.vy = CLIMB_SPEED;
      m.y += m.vy;

      if (m.vy !== 0 && m.animTimer % 10 === 0) {
        m.climbFrame = m.climbFrame === 0 ? 1 : 0;
      }

      const feetY = m.y + m.height;
      const ladder = isOnLadder(this.level.ladders, m.x, feetY - m.height / 2, m.width);
      if (!ladder) {
        m.climbing = false;
        const landPlatform = isOnPlatform(this.level.platforms, m.x, feetY, m.width);
        if (landPlatform) {
          m.y = getPlatformYAtX(landPlatform, m.x + m.width / 2) - m.height;
          m.onGround = true;
          m.vy = 0;
        } else {
          m.onGround = false;
        }
      }
      return;
    }

    m.vx = 0;
    if (input.left) { m.vx = -MOVE_SPEED; m.facingRight = false; }
    if (input.right) { m.vx = MOVE_SPEED; m.facingRight = true; }

    if (this.isLevel2()) {
      const conveyor = getConveyorAt((this.level as any).conveyors, m.x + m.width / 2, m.y + m.height);
      if (conveyor && m.onGround) {
        m.vx += conveyor.direction * conveyor.speed;
      }
    }

    if (this.isLevel3()) {
      const elevator = isOnElevator((this.level as any).elevators, m.x, m.y + m.height, m.width);
      if (elevator) {
        m.y += elevator.speed * elevator.direction;
        m.onGround = true;
        m.vy = 0;
      }
    }

    if (input.jump && m.onGround) {
      m.vy = JUMP_FORCE;
      m.onGround = false;
      sound.jump();
    }

    if (!m.onGround) {
      m.vy += GRAVITY;
    }

    m.x += m.vx;
    m.y += m.vy;

    if (m.x < 0) m.x = 0;
    if (m.x > SCREEN_WIDTH - m.width) m.x = SCREEN_WIDTH - m.width;

    if (m.y > 160) {
      this.die(sound);
      return;
    }

    const platform = isOnPlatform(this.level.platforms, m.x, m.y + m.height, m.width);
    if (platform && m.vy >= 0) {
      m.y = getPlatformYAtX(platform, m.x + m.width / 2) - m.height;
      m.vy = 0;
      m.onGround = true;
    } else if (m.vy > 0 && !this.isLevel3()) {
      m.onGround = false;
    }

    if ((input.up || input.down) && m.onGround) {
      const ladder = isOnLadder(this.level.ladders, m.x, m.y + m.height, m.width);
      if (ladder) {
        m.climbing = true;
        m.x = ladder.x - m.width / 2 + 4;
        return;
      }
      const ladderAbove = isOnLadder(this.level.ladders, m.x, m.y - 4, m.width);
      if (ladderAbove && input.up) {
        m.climbing = true;
        m.x = ladderAbove.x - m.width / 2 + 4;
        return;
      }
    }

    if (m.vx !== 0 && m.onGround && m.animTimer % 8 === 0) {
      m.walkFrame = m.walkFrame === 0 ? 1 : 0;
    }

    if (m.hasHammer) {
      m.hammerTimer--;
      if (m.hammerTimer <= 0) {
        m.hasHammer = false;
      }
      if (m.animTimer % 8 < 4) {
        m.walkFrame = 1;
      } else {
        m.walkFrame = 0;
      }
    }
  }

  private get difficulty(): number {
    return Math.min(5, Math.ceil(this.currentLevel / 4));
  }

  private spawnBarrels(): void {
    if (this.isLevel4()) return;

    this.barrelSpawnTimer++;
    this.dkAnimTimer++;
    const spawnInterval = Math.max(60, 180 - this.difficulty * 20);
    if (this.barrelSpawnTimer >= spawnInterval) {
      this.barrelSpawnTimer = 0;
      this.dkThrowFrame = 20;
      const dk = this.level.dkPosition;
      this.barrels.push({
        x: dk.x + 20, y: dk.y + 8,
        vx: BARREL_SPEED * (1 + this.difficulty * 0.1),
        vy: 0,
        onGround: false,
        width: 10, height: 10,
        scored: false,
      });
    }
    if (this.dkThrowFrame > 0) this.dkThrowFrame--;
  }

  private updateBarrels(sound: Sound): void {
    for (let i = this.barrels.length - 1; i >= 0; i--) {
      const b = this.barrels[i];

      if (!b.onGround) {
        b.vy += GRAVITY;
      }

      b.x += b.vx;
      b.y += b.vy;

      const platform = isOnPlatform(this.level.platforms, b.x, b.y + b.height, b.width);
      if (platform && b.vy >= 0) {
        b.y = getPlatformYAtX(platform, b.x + b.width / 2) - b.height;
        b.vy = 0;
        b.onGround = true;

        if (platform.slope !== 0) {
          b.vx = platform.slope < 0 ? -BARREL_SPEED : BARREL_SPEED;
        }
      } else if (b.vy > 0) {
        b.onGround = false;
      }

      if (b.onGround && (b.x <= 8 || b.x >= SCREEN_WIDTH - 18)) {
        b.onGround = false;
        b.vy = 0;
      }

      if (b.y > 170 || b.x < -20 || b.x > SCREEN_WIDTH + 20) {
        this.barrels.splice(i, 1);
        if (Math.random() < 0.3 && this.fireballs.length < 3) {
          this.fireballs.push({
            x: b.x, y: 142,
            vx: FIREBALL_SPEED * (this.mario.x > b.x ? 1 : -1),
            vy: 0, onGround: true,
            width: 6, height: 6, animTimer: 0,
          });
        }
      }
    }
  }

  private updateFireballs(): void {
    for (let i = this.fireballs.length - 1; i >= 0; i--) {
      const f = this.fireballs[i];
      f.animTimer++;
      if (f.animTimer % 60 === 0) {
        f.vx = FIREBALL_SPEED * (this.mario.x > f.x ? 1 : -1);
      }

      f.x += f.vx;
      if (!f.onGround) f.vy += GRAVITY;
      f.y += f.vy;

      if (f.y > 170 || f.x < -20 || f.x > SCREEN_WIDTH + 20) {
        this.fireballs.splice(i, 1);
        continue;
      }

      const platform = isOnPlatform(this.level.platforms, f.x, f.y + f.height, f.width);
      if (platform && f.vy >= 0) {
        f.y = getPlatformYAtX(platform, f.x + f.width / 2) - f.height;
        f.vy = 0;
        f.onGround = true;
      }

      if (f.x <= 8 || f.x >= SCREEN_WIDTH - 14) {
        const ladder = isOnLadder(this.level.ladders, f.x, f.y + f.height, f.width);
        if (ladder && Math.random() < 0.5) {
          f.vy = -CLIMB_SPEED;
          f.onGround = false;
        } else {
          f.vx = -f.vx;
        }
      }
    }
  }

  private updateCementPies(): void {
    if (!this.isLevel2()) return;
    const conveyors = (this.level as any).conveyors as Conveyor[];
    if (this.frameCount % 180 === 0 && this.cementPies.length < 4) {
      const pie = spawnCementPie(conveyors);
      if (pie) this.cementPies.push(pie);
    }
    for (let i = this.cementPies.length - 1; i >= 0; i--) {
      if (!updateCementPie(this.cementPies[i], conveyors)) {
        this.cementPies.splice(i, 1);
      }
    }
  }

  private checkCollisions(sound: Sound): void {
    const mRect: Rect = {
      x: this.mario.x + 2, y: this.mario.y + 2,
      width: this.mario.width - 4, height: this.mario.height - 4,
    };

    for (let i = this.barrels.length - 1; i >= 0; i--) {
      const b = this.barrels[i];
      const bRect: Rect = { x: b.x, y: b.y, width: b.width, height: b.height };

      if (this.mario.hasHammer && rectsOverlap(mRect, bRect)) {
        this.barrels.splice(i, 1);
        this.score += 300;
        sound.hammer();
        continue;
      }

      if (!this.mario.onGround && this.mario.vy > 0 &&
          this.mario.y + this.mario.height < b.y + 4 &&
          Math.abs(this.mario.x - b.x) < 16 && !b.scored) {
        b.scored = true;
        this.score += 100;
        sound.score();
        continue;
      }

      if (rectsOverlap(mRect, bRect)) {
        this.die(sound);
        return;
      }
    }

    for (const f of this.fireballs) {
      const fRect: Rect = { x: f.x, y: f.y, width: f.width, height: f.height };
      if (this.mario.hasHammer && rectsOverlap(mRect, fRect)) {
        f.x = -100;
        this.score += 200;
        sound.hammer();
        continue;
      }
      if (rectsOverlap(mRect, fRect)) {
        this.die(sound);
        return;
      }
    }

    for (const pie of this.cementPies) {
      const pRect: Rect = { x: pie.x, y: pie.y, width: pie.width, height: pie.height };
      if (rectsOverlap(mRect, pRect)) {
        this.die(sound);
        return;
      }
    }
  }

  private checkHammerPickup(sound: Sound): void {
    for (const h of this.hammers) {
      if (h.collected) continue;
      if (Math.abs(this.mario.x - h.x) < 12 && Math.abs(this.mario.y - h.y) < 12) {
        h.collected = true;
        this.mario.hasHammer = true;
        this.mario.hammerTimer = 300;
        sound.hammer();
      }
    }
  }

  private checkLevelComplete(sound: Sound): void {
    if (this.levelComplete) return;
    const p = this.level.paulinePosition;
    if (Math.abs(this.mario.x - p.x) < 20 && Math.abs(this.mario.y - p.y) < 20) {
      this.levelComplete = true;
      this.score += this.bonusTimer + 1000;
      if (this.score > this.highScore) this.highScore = this.score;
      sound.levelClear();
    }
  }

  render(renderer: Renderer): void {
    renderer.clear('#000000');

    renderLevel(renderer, this.level);

    if (this.isLevel2()) {
      renderConveyors(renderer, (this.level as any).conveyors, this.frameCount);
    }
    if (this.isLevel3()) {
      renderElevators(renderer, (this.level as any).elevators);
    }
    if (this.isLevel4()) {
      renderRivets(renderer, (this.level as any).rivets);
    }

    for (const h of this.hammers) {
      if (!h.collected) {
        renderer.drawSprite(HAMMER_SPRITE, HAMMER_PALETTE, h.x, h.y);
      }
    }

    const p = this.level.paulinePosition;
    renderer.drawSprite(PAULINE_SPRITE, PAULINE_PALETTE, p.x, p.y);

    const dk = this.level.dkPosition;
    const dkDrawX = dk.x + (this.dkThrowFrame > 0 ? (this.dkThrowFrame % 4 < 2 ? -2 : 2) : 0);
    renderer.drawSprite(DK_SPRITE, DK_PALETTE, dkDrawX, dk.y);

    for (const b of this.barrels) {
      renderer.drawSprite(BARREL_SPRITE, BARREL_PALETTE, b.x, b.y);
    }

    for (const f of this.fireballs) {
      renderer.drawSprite(FIREBALL_SPRITE, FIREBALL_PALETTE, f.x, f.y);
    }

    for (const pie of this.cementPies) {
      renderCementPie(renderer, pie);
    }

    this.renderMario(renderer);
    this.renderHUD(renderer);
  }

  private renderMario(renderer: Renderer): void {
    const m = this.mario;
    if (m.dead && this.deathTimer % 10 < 5) return;

    let sprite: number[][];
    if (m.climbing) {
      sprite = m.climbFrame === 0 ? MARIO_CLIMB1 : MARIO_CLIMB2;
    } else if (m.hasHammer) {
      sprite = MARIO_HAMMER;
    } else if (!m.onGround) {
      sprite = MARIO_JUMP_RIGHT;
    } else if (m.vx !== 0) {
      sprite = m.walkFrame === 0 ? MARIO_STAND_RIGHT : MARIO_WALK1_RIGHT;
    } else {
      sprite = MARIO_STAND_RIGHT;
    }

    renderer.drawSprite(sprite, MARIO_PALETTE, m.x, m.y, !m.facingRight);
  }

  private renderHUD(renderer: Renderer): void {
    const { ctx } = renderer;
    const scoreStr = String(this.score).padStart(6, '0');
    const highStr = String(this.highScore).padStart(6, '0');

    drawText(ctx, `1.${scoreStr}`, 16, 9, COLORS.WHITE);
    drawText(ctx, `TOP.${highStr}`, 100, 9, COLORS.WHITE);

    if (this.introTimer > 0) {
      drawText(ctx, 'HOW HIGH CAN', 60, 60, COLORS.BLUE);
      drawText(ctx, 'YOU GET?', 78, 72, COLORS.BLUE);
    }

    for (let i = 0; i < this.lives; i++) {
      renderer.fillRect(6 + i * 12, 15, 2, 1, COLORS.DK_MEDIUM);
      renderer.fillRect(5 + i * 12, 16, 4, 2, COLORS.DK_MEDIUM);
      renderer.fillRect(5 + i * 12, 18, 1, 2, COLORS.DK_MEDIUM);
      renderer.fillRect(8 + i * 12, 18, 1, 2, COLORS.DK_MEDIUM);
    }

    const levelNames = ['25m', '50m', '75m', '100m'];
    drawText(ctx, `L=${String(this.currentLevel).padStart(2, '0')}`, 160, 9, COLORS.BLUE);

    if (this.bonusTimer > 0) {
      drawText(ctx, String(this.bonusTimer), 192, 9, COLORS.YELLOW);
    }
  }
}
