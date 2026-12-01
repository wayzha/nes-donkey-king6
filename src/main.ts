import { Renderer } from './engine/renderer';
import { Input } from './engine/input';
import { Sound } from './engine/sound';
import { ScreenState } from './engine/constants';
import { TitleScreen } from './screens/title';
import { GameState } from './game/state';
import { runGameplay } from './game/gameplay';
import { initBonusScore, addScore } from './game/scoring';
import { createNametable, decodeVRAMLayout, nametableToTilemap } from './engine/nametable';
import { Layout_Phase25M, Layout_Phase75M, Layout_Phase100M, Layout_HUD } from './data/layouts';
import type { TileEntry } from './engine/tile-engine';
import { drawEntity16x16, processEntityInit } from './engine/sprite-draw';
import { getDKTilemap, DK_Frame_Stationary, DK_Frame_Defeated1, DK_Frame_Defeated2 } from './game/dk';
import { EntityInitByPhase } from './data/sprites';
import {
  Input_Up, Input_Down, Input_Left, Input_Right,
  Input_A, Input_Start,
  Phase_25M, Phase_75M, Phase_100M,
  Jumpman_InitLives,
  Jumpman_State_Dead,
  Jumpman_State_Grounded,
  Jumpman_State_Jumping,
  OAMProp_Palette0,
  OAMProp_Palette3,
  Jumpman_GFXFrame_Stand,
  Jumpman_OAM_Slot,
  DonkeyKong_OAM_Slot,
  DonkeyKong_OAM_FirstTile,
  DonkeyKong_OAM_XPos,
  DonkeyKong_OAM_YPos,
  Heart_OAM_Tile,
  Heart_OAM_Slot,
  Ending_Jumpman_XPos,
  Ending_Jumpman_YPos,
  Ending_Heart_XPos,
  Ending_Heart_YPos,
} from './data/constants';
import {
  InitialBonusScore,
  PhaseCompletePlatformIndex,
} from './data/level-tables';

class Game {
  private renderer: Renderer;
  private input: Input;
  private sound: Sound;
  private screenState = ScreenState.TITLE;
  private titleScreen: TitleScreen;
  public gs: GameState;
  private gameOverTimer = 0;
  private deathTimer = 0;
  private bgTilemap: TileEntry[][] | null = null;

  constructor() {
    const canvas = document.getElementById('game') as HTMLCanvasElement;
    this.renderer = new Renderer(canvas);
    this.input = new Input();
    this.sound = new Sound();
    this.titleScreen = new TitleScreen();
    this.gs = new GameState();
  }

  private mapInput(): void {
    const s = this.gs;
    const prev = s.controllerInput;
    let bits = 0;
    if (this.input.right) bits |= Input_Right;
    if (this.input.left) bits |= Input_Left;
    if (this.input.down) bits |= Input_Down;
    if (this.input.up) bits |= Input_Up;
    if (this.input.jump) bits |= Input_A;
    if (this.input.start) bits |= Input_Start;
    s.controllerInputPrevious = prev;
    s.controllerInput = bits;

    // CODE_D175 — GetPlayerInput: update direction and check jump trigger
    const dirBits = bits & 0x0F;
    s.direction = dirBits;
    // Only update directionHorz when actually pressing left/right
    if (dirBits === Input_Left || dirBits === Input_Right) {
      s.directionHorz = dirBits;
    }

    // Jump trigger: if grounded and A pressed → set jumping state
    if (s.jumpmanState === Jumpman_State_Grounded) {
      if (bits & Input_A) {
        s.jumpmanState = Jumpman_State_Jumping;
        s.jumpmanJumpedFlag = 0; // first frame of jump
        s.entityGravityInitFlag[0] = 0; // reset gravity
      }
    }
  }

  private startGame(): void {
    this.gs.reset();
    // NES: RNG seed ($0F, $13)
    this.gs.rng[0] = 0x0F;
    this.gs.rng[1] = 0x13;
    this.gs.phaseNo = Phase_25M;
    this.gs.loopCount = 0;
    this.gs.jumpmanLives = Jumpman_InitLives;
    this.gs.gameControlFlag = 1;
    this.gs.titleScreenFlag = 0;
    this.screenState = ScreenState.PLAYING;
    this.initPhase();
  }

  private buildBackground(): void {
    const nt = createNametable();
    let layoutData: number[];
    switch (this.gs.phaseNo) {
      case Phase_25M: layoutData = Layout_Phase25M; break;
      case Phase_75M: layoutData = Layout_Phase75M; break;
      case Phase_100M: layoutData = Layout_Phase100M; break;
      default: layoutData = Layout_Phase25M; break;
    }
    decodeVRAMLayout(layoutData, nt);
    decodeVRAMLayout(Layout_HUD, nt);
    this.bgTilemap = nametableToTilemap(nt);
  }

  private initPhase(): void {
    const s = this.gs;
    this.deathTimer = 0;
    s.phaseCompleteFlag = 0;
    s.barrelState.fill(0);
    s.barrelJumpScored.fill(0);
    s.flameEnemyState.fill(0);
    s.barrelAnimationTimer = 0;
    s.timerEntitySpawn = 0x60;
    s.flameState = 0;
    s.jumpmanHeldHammerIndex = 0;
    s.hammerDestroyingEnemy = 0;
    s.hammerCanGrabFlag[0] = 1;
    s.hammerCanGrabFlag[1] = 1;
    s.hammerJumpmanFrame = 1;
    s.kongDefeatedFlag = 0;
    s.removedBoltCount = 0;
    s.boltRemovedFlag.fill(0);
    s.jumpmanTimingCounter = 0;
    s.entityTimingCounter = 0;

    const bonusIdx = Math.min(s.loopCount, 3);
    s.scoreDisplayBonus = [InitialBonusScore[bonusIdx], 0];
    initBonusScore(s);

    // Timer initialization (from phase init)
    s.timerTiming = 0x0A; // Time_ForTiming = 10

    s.jumpmanJumpedFlag = 0;
    s.jumpmanLandingFrameCounter = 0;
    s.jumpmanAirMoveFlag = 0;

    s.oamY.fill(0xFF);
    s.oamTile.fill(0);
    s.oamProp.fill(0);
    s.oamX.fill(0);

    // Process entity init data (Pauline, hammers, barrels, flame, jumpman)
    const phaseIdx = s.phaseNo - 1;
    if (phaseIdx >= 0 && phaseIdx < EntityInitByPhase.length) {
      processEntityInit(s, EntityInitByPhase[phaseIdx]);
    }

    switch (s.phaseNo) {
      case Phase_25M:
        s.setJumpmanX(0x30);
        s.setJumpmanY(0xC7);
        break;
      case Phase_75M:
        s.setJumpmanX(0x10);
        s.setJumpmanY(0xB7);
        // CODE_CCA6: init springboard speeds and spawn timer
        s.timerEntitySpawn = 0x20;
        for (let i = 1; i < 3; i++) {
          s.entityUpwardSubSpeed[i] = 0x50;
          s.entityUpwardSpeed[i] = 0x03;
        }
        break;
      case Phase_100M:
        s.setJumpmanX(0x78);
        s.setJumpmanY(0xC7);
        break;
    }
    s.jumpmanState = Jumpman_State_Grounded;
    s.jumpmanGFXFrame = Jumpman_GFXFrame_Stand;
    s.jumpmanOnPlatformFlag = 1;
    s.jumpmanCurrentPlatformIndex = 1;

    // Set jump upward speed (from phase init at CC50)
    s.entityUpwardSpeed[0] = 0x01;
    s.entityUpwardSubSpeed[0] = 0x58;
    s.entityGravityInitFlag[0] = 0;
    s.entityDownwardSpeed[0] = 0;
    s.entityDownwardSubSpeed[0] = 0;

    // Draw Jumpman as 2×2 sprite (4 OAM slots)
    drawEntity16x16(s, Jumpman_OAM_Slot, Jumpman_GFXFrame_Stand,
      s.getJumpmanX(), s.getJumpmanY(), false);

    // Enable DK animation
    s.kongAnimationFlag = 1;
    s.kongGFXFrameCode = 0x02; // stationary
    s.timerKongAnimation = 0x25;

    this.buildBackground();
  }

  /**
   * Update RNG bytes each frame. The NES DK "RNG" at $18-$1F is modified
   * by various game events, but the core update is a simple byte rotation
   * with XOR feedback, running every NMI. This provides adequate randomness
   * for barrel ladder choices, flame enemy movement, and springboard spawns.
   */
  private updateRNG(): void {
    const r = this.gs.rng;
    const feedback = (r[0] ^ r[1] ^ r[5] ^ r[7]) & 0xFF;
    for (let i = 7; i > 0; i--) {
      r[i] = r[i - 1];
    }
    r[0] = (feedback + 1) & 0xFF;
  }

  update(): void {
    this.input.update();
    this.updateRNG();

    switch (this.screenState) {
      case ScreenState.TITLE:
        this.titleScreen.render(this.renderer);
        if (this.input.isJustPressed(['Enter'])) {
          this.startGame();
        }
        break;

      case ScreenState.PLAYING:
        this.mapInput();
        this.updateGameplay();
        this.renderGameplay();
        break;

      case ScreenState.GAME_OVER:
        this.renderer.clear();
        // Draw "GAME OVER" text centered on screen
        this.drawGameOverText();
        this.renderer.flush();
        this.gameOverTimer--;
        if (this.gameOverTimer <= 0) {
          this.screenState = ScreenState.TITLE;
        }
        break;
    }
  }

  private updateGameplay(): void {
    const s = this.gs;
    if (s.pauseFlag) return;
    if (!s.gameControlFlag) return;
    if (s.phaseCompleteFlag) {
      if (s.timerTransition === 0) {
        s.timerTransition = s.timerPhaseEnd || 0x60;
      }
      this.handlePhaseComplete();
      return;
    }

    // Handle death animation delay
    if (s.jumpmanState === Jumpman_State_Dead) {
      if (this.deathTimer === 0) {
        this.deathTimer = 90;
      }
      this.deathTimer--;

      // Death animation: tumble for first 60 frames, then show dead pose
      const remaining = this.deathTimer;
      if (remaining > 30) {
        const phase = Math.floor((90 - remaining) / 8) % 4;
        const flipH = (phase === 1 || phase === 2);
        drawEntity16x16(s, Jumpman_OAM_Slot, 0x6C, s.getJumpmanX(), s.getJumpmanY(), flipH);
      } else if (remaining > 0) {
        drawEntity16x16(s, Jumpman_OAM_Slot, 0x7C, s.getJumpmanX(), s.getJumpmanY(), false);
      }

      // NES: barrels/flames continue during death animation
      runGameplay(s);

      if (this.deathTimer <= 0) {
        this.deathTimer = 0;
        s.jumpmanLives--;
        if (s.jumpmanLives <= 0) {
          this.screenState = ScreenState.GAME_OVER;
          this.gameOverTimer = 180;
        } else {
          this.initPhase();
        }
      }
      this.renderGameplay();
      return;
    }

    runGameplay(s);
  }

  private handlePhaseComplete(): void {
    const s = this.gs;

    if (s.phaseNo === Phase_100M && !s.kongDefeatedFlag) {
      // 100M: start DK defeat sequence (CODE_CCF4)
      s.kongDefeatedFlag = 1;
      s.timerTransition = 0xA0; // NES starts at $A0
      return;
    }

    if (s.phaseNo === Phase_100M && s.kongDefeatedFlag) {
      this.handleDKDefeatSequence();
      this.renderGameplay();
      return;
    }

    // 25M/75M: simple bonus countdown
    s.timerTransition--;

    if (s.timerTransition % 4 === 0 && s.scoreDisplayBonus[0] > 0) {
      s.scoreDisplayBonus[0]--;
      addScore(s, 100);
    }

    if (s.timerTransition <= 0) {
      while (s.scoreDisplayBonus[0] > 0) {
        s.scoreDisplayBonus[0]--;
        addScore(s, 100);
      }

      switch (s.phaseNo) {
        case Phase_25M: s.phaseNo = Phase_75M; break;
        case Phase_75M: s.phaseNo = Phase_100M; break;
        case Phase_100M:
          s.phaseNo = Phase_25M;
          s.loopCount++;
          break;
      }
      this.initPhase();
    }
    this.renderGameplay();
  }

  /**
   * DK defeat sequence for 100M (CODE_CCF4 → CODE_CE24).
   * Timer counts down from $A0. At specific values, different animations play:
   *   $A0-$9C: remove HUD/platforms/ladders, init DK sprite
   *   $9B-$90: animate BG DK (alternating frames)
   *   $8F-$86: DK sprite falls from Y=$3E to Y=$A0
   *   $85-$70: show defeated DK + Jumpman + Pauline + heart, animate
   *   <$70: bonus countdown, then advance
   */
  private handleDKDefeatSequence(): void {
    const s = this.gs;
    const t = s.timerTransition;
    s.timerTransition--;

    if (t > 0x9B) {
      // Phase 1: cleanup — set DK to falling animation frame
      s.kongGFXFrameCode = DK_Frame_Defeated1;
    } else if (t >= 0x90) {
      // Phase 2: animate BG DK between two frames before falling
      s.kongGFXFrameCode = (t & 1) ? DK_Frame_Defeated1 : DK_Frame_Defeated2;
    } else if (t === 0x8F) {
      // Phase 3 init: start sprite DK fall — place DK as sprites, remove from BG
      this.dkFallY = DonkeyKong_OAM_YPos;
      s.kongGFXFrameCode = DK_Frame_Defeated2; // keep last frame in BG
    } else if (t >= 0x86) {
      // Phase 3: DK sprite falling
      this.dkFallY = Math.min(this.dkFallY + 2, 0xA0);
      this.drawDKSpriteFall();
    } else if (t === 0x85) {
      // Phase 4 init: DK landed — show defeated BG DK at bottom, draw ending scene
      this.drawEndingScene();
    } else if (t >= 0x70) {
      // Phase 4: animate defeated DK + heart visible
      s.kongGFXFrameCode = (t & 1) ? DK_Frame_Defeated1 : DK_Frame_Defeated2;
      this.updateEndingDK();
    } else if (t > 0) {
      // Phase 5: bonus countdown
      if (t % 4 === 0 && s.scoreDisplayBonus[0] > 0) {
        s.scoreDisplayBonus[0]--;
        addScore(s, 100);
      }
    } else {
      // Done — advance to 25M
      while (s.scoreDisplayBonus[0] > 0) {
        s.scoreDisplayBonus[0]--;
        addScore(s, 100);
      }
      s.phaseNo = Phase_25M;
      s.loopCount++;
      this.initPhase();
    }
  }

  private dkFallY = 0;

  /** Draw DK as sprites during the fall sequence */
  private drawDKSpriteFall(): void {
    const s = this.gs;
    const baseSlot = DonkeyKong_OAM_Slot;
    const baseX = DonkeyKong_OAM_XPos;
    const baseY = this.dkFallY;
    let tile = DonkeyKong_OAM_FirstTile;

    // DK is 6 columns × 4 rows of 8×8 tiles
    for (let col = 0; col < 6; col++) {
      for (let row = 0; row < 4; row++) {
        const idx = baseSlot + col * 4 + row;
        if (idx < 64) {
          s.oamX[idx] = (baseX + col * 8) & 0xFF;
          s.oamY[idx] = (baseY + row * 8) & 0xFF;
          s.oamTile[idx] = tile;
          s.oamProp[idx] = OAMProp_Palette3;
        }
        tile++;
      }
    }
  }

  /** Set up the ending scene: Jumpman + Pauline reunited, heart floating */
  private drawEndingScene(): void {
    const s = this.gs;
    // Hide DK sprites
    for (let i = DonkeyKong_OAM_Slot; i < DonkeyKong_OAM_Slot + 24; i++) {
      if (i < 64) s.oamY[i] = 0xFF;
    }

    // Move defeated DK BG to lower position
    this.updateEndingDK();

    // Draw Jumpman at ending position
    drawEntity16x16(s, Jumpman_OAM_Slot, Jumpman_GFXFrame_Stand,
      Ending_Jumpman_XPos, Ending_Jumpman_YPos, false);

    // Draw heart
    drawEntity16x16(s, Heart_OAM_Slot, Heart_OAM_Tile,
      Ending_Heart_XPos, Ending_Heart_YPos, false);
  }

  /** Update the defeated DK BG tiles at bottom of screen */
  private updateEndingDK(): void {
    if (!this.bgTilemap) return;
    const frame = this.gs.kongGFXFrameCode;
    const tilemap = getDKTilemap(frame);
    // Defeated DK rendered at bottom: NES VRAM $228D → row 20, col 13
    const DK_ROW = 20;
    const DK_COL = 13;
    for (let strip = 0; strip < 6; strip++) {
      for (let row = 0; row < 4; row++) {
        const tileIdx = tilemap[1 + strip * 4 + row];
        const bgRow = this.bgTilemap[DK_ROW + row];
        if (bgRow?.[DK_COL + strip]) {
          bgRow[DK_COL + strip] = { tile: tileIdx, palette: 1 };
        }
      }
    }
  }

  // 100M bolt nametable positions, indexed by BoltYPositions/BoltXPositions order:
  //   bolt 0: Y=$A9,X=$3B → VRAM $22E8 → (23,8)   bolt 1: Y=$A9,X=$B3 → VRAM $22F7 → (23,23)
  //   bolt 2: Y=$81,X=$3B → VRAM $2248 → (18,8)   bolt 3: Y=$81,X=$B3 → VRAM $2257 → (18,23)
  //   bolt 4: Y=$59,X=$3B → VRAM $21A8 → (13,8)   bolt 5: Y=$59,X=$B3 → VRAM $21B7 → (13,23)
  //   bolt 6: Y=$31,X=$38 → VRAM $2108 → (8,8)    bolt 7: Y=$31,X=$B3 → VRAM $2117 → (8,23)
  private static readonly BOLT_NT_POS: [number, number][] = [
    [23, 8], [23, 23], [18, 8], [18, 23],
    [13, 8], [13, 23], [8, 8], [8, 23],
  ];

  private updateBoltTiles(): void {
    if (!this.bgTilemap || this.gs.phaseNo !== Phase_100M) return;
    for (let i = 0; i < 8; i++) {
      if (this.gs.boltRemovedFlag[i]) {
        const [row, col] = Game.BOLT_NT_POS[i];
        if (this.bgTilemap[row]?.[col]) {
          this.bgTilemap[row][col] = { tile: 0x24, palette: 0 }; // Tile_Empty
        }
      }
    }
  }

  private renderGameplay(): void {
    const r = this.renderer;
    r.clear();

    if (this.bgTilemap) {
      this.updateDKTiles();
      this.updateBoltTiles();
      this.updateHUD();
      r.drawTilemap(this.bgTilemap, 0, 0);
    }

    r.renderOam(this.gs);
    r.flush();
  }

  /** Update score, bonus, and lives in the background tilemap.
   *  NES VRAM positions from ScoreVRAMUpdData_C000:
   *    P1 score: $2064 → row 3, cols 4-9 (6 BCD digits)
   *    TOP score: $2070 → row 3, cols 16-21
   *    Bonus: $20B7 → row 5, cols 23-26 (2 BCD + "00")
   *    Lives: $2063 → row 3, col 3 */
  private updateHUD(): void {
    const tm = this.bgTilemap;
    if (!tm) return;
    const s = this.gs;

    // P1 score (6 BCD digits, row 3, cols 4-9)
    this.writeBCDToTilemap(tm, 3, 4, s.scoreDisplayPlayer1, 3);

    // TOP score (row 3, cols 16-21)
    this.writeBCDToTilemap(tm, 3, 16, s.scoreDisplayTop, 3);

    // Bonus counter (row 5, cols 23-26: 2 BCD digits from bonus[0] + "00")
    if (tm[5]) {
      const b0 = s.scoreDisplayBonus[0];
      tm[5][23] = { ...tm[5][23], tile: (b0 >> 4) & 0x0F };
      tm[5][24] = { ...tm[5][24], tile: b0 & 0x0F };
      tm[5][25] = { ...tm[5][25], tile: 0 };
      tm[5][26] = { ...tm[5][26], tile: 0 };
    }

    // Lives counter ($20B5 → row 5, col 21)
    if (tm[5]) {
      tm[5][21] = { ...tm[5][21], tile: Math.min(s.jumpmanLives, 9) };
    }

    // Level/loop counter ($20BC → row 5, col 28)
    if (tm[5]) {
      tm[5][28] = { ...tm[5][28], tile: Math.min(s.loopCount + 1, 9) };
    }
  }

  /** Write 3 BCD bytes (6 digits) to tilemap at given row/col. */
  private writeBCDToTilemap(
    tm: TileEntry[][], row: number, startCol: number,
    bcd: number[], numBytes: number
  ): void {
    const tmRow = tm[row];
    if (!tmRow) return;
    for (let b = 0; b < numBytes; b++) {
      const val = bcd[b] || 0;
      const col = startCol + b * 2;
      if (tmRow[col]) tmRow[col] = { ...tmRow[col], tile: (val >> 4) & 0x0F };
      if (tmRow[col + 1]) tmRow[col + 1] = { ...tmRow[col + 1], tile: val & 0x0F };
    }
  }

  /** Write DK's current animation frame tiles into the background tilemap.
   *  DK occupies nametable starting at row 4, col 13.
   *  Header byte 0x46: low nibble = 6 (number of vertical strips/columns),
   *  high nibble = 4 (tiles per strip/rows). Data is column-major.
   *  NES writes each strip vertically (DrawVert), advancing 1 col per strip. */
  private updateDKTiles(): void {
    if (!this.bgTilemap) return;
    const tilemap = getDKTilemap(this.gs.kongGFXFrameCode);
    const DK_ROW = 4;
    // DK VRAM position per phase: DATA_C608 gives low byte of $20XX
    // Phase 25M: $2084 → offset 0x84=132 → row=4, col=4
    // Phase 100M: $208D → offset 0x8D=141 → row=4, col=13
    const DK_COL = this.gs.phaseNo === Phase_100M ? 13 : 4;
    const NUM_STRIPS = 6;  // columns (low nibble of 0x46)
    const TILES_PER_STRIP = 4;  // rows (high nibble of 0x46)
    for (let strip = 0; strip < NUM_STRIPS; strip++) {
      for (let row = 0; row < TILES_PER_STRIP; row++) {
        const tileIdx = tilemap[1 + strip * TILES_PER_STRIP + row];
        const bgRow = this.bgTilemap[DK_ROW + row];
        if (!bgRow) continue;
        const entry = bgRow[DK_COL + strip];
        if (entry) {
          entry.tile = tileIdx;
          entry.palette = 1; // DK uses BG palette 1 (brown/orange)
        }
      }
    }
  }

  private drawGameOverText(): void {
    const r = this.renderer;
    // "GAME OVER" using PT1 tile indices: G=$10, A=$0A, M=$16, E=$0E, space=$24, O=$18, V=$1F, E=$0E, R=$1B
    const tiles = [0x10, 0x0A, 0x16, 0x0E, 0x24, 0x18, 0x1F, 0x0E, 0x1B];
    const startX = (256 - tiles.length * 8) >> 1; // center horizontally
    const y = 112; // center vertically
    for (let i = 0; i < tiles.length; i++) {
      r.drawBgTile(tiles[i], 2, startX + i * 8, y);
    }
  }

  run(): void {
    const FRAME_MS = 1000 / 60.0988; // NTSC NES: 60.0988 Hz
    let lastTime = 0;
    let accumulator = 0;

    const loop = (now: number) => {
      if (lastTime === 0) lastTime = now;
      accumulator += now - lastTime;
      lastTime = now;

      // Run at most 3 frames per rAF to avoid spiral-of-death
      let frames = 0;
      while (accumulator >= FRAME_MS && frames < 3) {
        this.update();
        accumulator -= FRAME_MS;
        frames++;
      }
      // If we ran 0 frames this rAF, don't skip — just wait
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}

import { getDecodedTiles, BG_PALETTES, OBJ_PALETTES } from './engine/tile-engine';

const game = new Game();
(window as any)._game = game;
(window as any)._tiles = getDecodedTiles();
(window as any)._bgPal = BG_PALETTES;
(window as any)._objPal = OBJ_PALETTES;
game.run();
