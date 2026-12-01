/**
 * scoring.ts — Score and bonus-timer system
 *
 * Faithful TypeScript translation of the following NES ROM routines:
 *   CODE_D008 / CODE_CFC6         (line 2967 / 3020) — score addition + popup sprite
 *   HandleBonusCounter_EBB6       (line 8459)         — bonus countdown
 *   HandleHurryUpMusic_D041       (line 3064)         — hurry-up music gate
 *   HandleGlobalTimers_F4AC       (line 10385)        — per-frame / per-10-frame timers
 *   CODE_CB9E area                (line 2186)         — bonus score initialisation
 *   CODE_CC04                     (line 2284)         — extra-life award at 20 000
 *   UpdateTOPScorePrep_D032       (line 3047)         — TOP-score comparison
 *   CODE_F342 / CODE_F33E         (line 10057)        — BCD addition / subtraction
 *   CounterAddition_F3E3          (line 10197)        — BCD add helper
 *   CounterSubstraction_F404      (line 10211)        — BCD subtract helper
 *
 * Score layout (each array: index [0] = 100K/10K BCD, [1] = 1000/100 BCD, [2] = 10/1 BCD):
 *   scoreDisplayTop / scoreDisplayPlayer1 / scoreDisplayPlayer2
 *
 * Bonus counter:
 *   scoreDisplayBonus[0] holds a single BCD byte in hundred-point units.
 *   0x50 = "50" hundreds = 5 000 pts, 0x10 = "10" hundreds = 1 000 pts.
 */

import { GameState } from './state';
import {
  BonusScoreCounter_WhenHurryUp,
  Jumpman_State_Dead,
  Sound_Music_HurryUp,
  Score_OneTile,
  Score_ThreeTile,
  Score_FiveTile,
  Score_EightTile,
  Score_TwoZeroTile,
  Score_OAM_Slot,
} from '../data/constants';
import { InitialBonusScore } from '../data/level-tables';

// ============================================================
// Internal BCD arithmetic helpers
// ============================================================

/**
 * BCD-add one byte.
 * Mirrors CounterAddition_F3E3: manual BCD without the 6502 D-flag.
 *
 * @param cur  - BCD byte being accumulated (00-99 in BCD).
 * @param add  - BCD value to add (00-99 in BCD).
 * @param cin  - carry-in from the previous (lower) byte (0 or 1).
 * @returns    [result, carry-out]
 */
function bcdAddByte(cur: number, add: number, cin: number): [number, number] {
  let lo = (cur & 0x0F) + (add & 0x0F) + cin;
  let cLo = 0;
  if (lo >= 10) { lo -= 10; cLo = 1; }
  let hi = ((cur >> 4) & 0x0F) + ((add >> 4) & 0x0F) + cLo;
  let cHi = 0;
  if (hi >= 10) { hi -= 10; cHi = 1; }
  return [((hi << 4) | lo) & 0xFF, cHi];
}

/**
 * BCD-subtract one byte.
 * Mirrors CounterSubstraction_F404.
 *
 * @param cur    - BCD byte being decremented.
 * @param sub    - BCD value to subtract.
 * @param bin    - borrow-in from the previous (lower) byte (0 or 1).
 * @returns      [result, borrow-out]
 */
function bcdSubByte(cur: number, sub: number, bin: number): [number, number] {
  let lo = (cur & 0x0F) - (sub & 0x0F) - bin;
  let bLo = 0;
  if (lo < 0) { lo += 10; bLo = 1; }
  let hi = ((cur >> 4) & 0x0F) - ((sub >> 4) & 0x0F) - bLo;
  let bHi = 0;
  if (hi < 0) { hi += 10; bHi = 1; }
  return [((hi << 4) | lo) & 0xFF, bHi];
}

// ============================================================
// Private helpers
// ============================================================

/** Return the active player's score array. */
function getPlayerScore(s: GameState): number[] {
  return s.playersCurrentPlayer === 0 ? s.scoreDisplayPlayer1 : s.scoreDisplayPlayer2;
}

/**
 * Compare player score against TOP score and copy player → TOP when higher.
 * Mirrors UpdateTOPScorePrep_D032 + UpdateTOPScore_F435.
 *
 * BCD bytes are compared from the most-significant byte first.  Because each
 * nibble is a decimal digit (0-9), a direct numeric comparison of the byte
 * values gives the correct ordering without conversion.
 */
function updateTopScore(s: GameState): void {
  s.scoreUpdateFlag |= 0x01;

  const player = getPlayerScore(s);
  const top    = s.scoreDisplayTop;

  for (let i = 0; i < 3; i++) {
    if (player[i] > top[i]) {
      top[0] = player[0];
      top[1] = player[1];
      top[2] = player[2];
      return;
    }
    if (player[i] < top[i]) {
      return; // top stays
    }
  }
  // Equal: nothing to do
}

/**
 * Award a single extra life when the current player's score reaches 20 000.
 * The flag s.receivedLifeFlag[player] ensures it only happens once per game.
 * Mirrors CODE_CC04.
 *
 * 20 000 is encoded as 0x02 in score[0] (100K/10K BCD pair):
 *   high nibble = 0 (zero hundred-thousands), low nibble = 2 (two ten-thousands).
 */
function checkExtraLife(s: GameState): void {
  if (s.demoActive !== 0) return;

  const idx = s.playersCurrentPlayer;
  if (s.receivedLifeFlag[idx] !== 0) return;

  const score = getPlayerScore(s);
  if (score[0] >= 0x02) {           // score[0] = 10K/100K pair; ≥ 0x02 → ≥ 20 000
    s.receivedLifeFlag[idx] = score[0]; // any non-zero value marks as received
    s.jumpmanLives++;
    // Visual life-counter update (CODE_CBBD / VRAMUpdateSingle) is left to the
    // renderer which reads jumpmanLives each frame.
  }
}

/**
 * Play hurry-up music when the bonus falls below 1 000 points (< 0x10).
 * Mirrors HandleHurryUpMusic_D041.
 */
function checkHurryUpMusic(s: GameState): void {
  // CMP #BonusScoreCounter_WhenHurryUp; BPL RETURN → branch if not negative
  // i.e. play music only when bonus < $10
  if (s.scoreDisplayBonus[0] < BonusScoreCounter_WhenHurryUp) {
    s.soundMusic = Sound_Music_HurryUp;
  }
}

// ScorePointAwards_C600 — BCD hundreds-value for each reward index
const ScorePointAwards = [0x01, 0x03, 0x05, 0x08] as const;

// ScoreSpriteTiles_C604 — OAM tile for each reward index
const ScoreSpriteTiles: readonly number[] = [
  Score_OneTile,   // index 0 → 100
  Score_ThreeTile, // index 1 → 300 (unused award in practice)
  Score_FiveTile,  // index 2 → 500
  Score_EightTile, // index 3 → 800
];

// ============================================================
// Public API
// ============================================================

/**
 * addScore — CODE_D008 (BCD counter) + CODE_CFC6 (popup sprite)
 *
 * Adds `points` (100 | 300 | 500 | 800) to the current player's BCD score,
 * places a 2-tile OAM popup sprite at Jumpman's current on-screen position,
 * awards an extra life at 20 000 (once per game), and updates the TOP score.
 *
 * During demo mode the BCD counter update is skipped (CODE_D008 early-out),
 * but the TOP-score comparison always runs.
 *
 * Sprite notes (CODE_CFC6):
 *   Two score-popup slots exist (oamY[48..51]).  A slot is "free" when its
 *   first OAM-Y byte equals 0xFF (sprite hidden below screen).  The sprite
 *   consists of a digit tile (1/3/5/8) followed by a "00" tile 8 px to the
 *   right.  timerScore[slot] is set to 3; it decrements each frame / each
 *   10-frame cycle (see updateTimers) until the popup's display routine clears
 *   the OAM entries.
 */
export function addScore(s: GameState, points: number): void {
  if (s.demoActive === 0) {
    // Resolve ScorePointAwards index from the point value
    const awardIdx = [100, 300, 500, 800].indexOf(points);
    const bcdHundreds: number =
      awardIdx >= 0 ? ScorePointAwards[awardIdx] : (Math.floor(points / 100) & 0xFF);

    // CODE_F342 / CODE_F36B:
    //   Bit 3 of $01 is set (ORA #$18), so the value goes into the
    //   hundreds/thousands byte (score[1]).  Carry propagates to score[0].
    const score = getPlayerScore(s);

    let carry: number;
    [score[1], carry] = bcdAddByte(score[1], bcdHundreds, 0);
    if (carry) {
      score[0] = bcdAddByte(score[0], 0x01, 0)[0];
      // 6-digit BCD overflow (> 999 999) discards the outgoing carry —
      // matches hardware behaviour where the counter simply wraps.
    }

    checkExtraLife(s);
  }

  updateTopScore(s);

  // --- Score popup sprite (CODE_CFC6) ---
  // Find a free OAM slot pair.  Score_OAM_Slot = 48; two pairs of two
  // consecutive slots (48-49, 50-51) hold at most two simultaneous popups.
  const awardIdx2 = [100, 300, 500, 800].indexOf(points);
  const tileIdx   = awardIdx2 >= 0 ? awardIdx2 : 0;
  const sprX = s.getJumpmanX();
  const sprY = s.getJumpmanY();

  for (let slot = 0; slot < 2; slot++) {
    const base = Score_OAM_Slot + slot * 2; // two OAM entries per popup
    if (s.oamY[base] !== 0xFF) continue;    // slot occupied

    s.oamY[base]        = sprY;
    s.oamX[base]        = sprX;
    s.oamTile[base]     = ScoreSpriteTiles[tileIdx];
    s.oamProp[base]     = 0;

    s.oamY[base + 1]    = sprY;
    s.oamX[base + 1]    = (sprX + 8) & 0xFF;
    s.oamTile[base + 1] = Score_TwoZeroTile;
    s.oamProp[base + 1] = 0;

    // Timer_Score,slot = 3  (decremented by updateTimers)
    s.timerScore[slot] = 3;
    break;
  }
}

/**
 * handleBonusCounter — HandleBonusCounter_EBB6
 *
 * Called every frame.  The actual gating is done by timerBonusScoreDecrease
 * which is decremented every 10 frames by updateTimers (Timer_Global+16).
 * When it reaches 0:
 *
 *   • bonus display is 0 → kill the player (Jumpman_State_Dead).
 *   • bonus display > 0 → subtract one hundred (BCD 0x01 from byte[0]),
 *     reset the timer to 11 (0x0B), flag display for update, and trigger
 *     hurry-up music when the bonus drops below 1 000 (< 0x10).
 *
 * The BCD subtraction mirrors CODE_F33E with $00=0x01, $01=0x0A
 * (counter index 2 = bonus counter, bit-3 set → hundreds position).
 */
export function handleBonusCounter(s: GameState): void {
  // HandleBonusCounter_EBB6: LDA Timer_BonusScoreDecrease; BEQ …; RTS
  if (s.timerBonusScoreDecrease !== 0) return;

  const bonusBcd = s.scoreDisplayBonus[0];

  if (bonusBcd === 0) {
    // CODE_EBB6 → LDA #Jumpman_State_Dead; STA Jumpman_State
    s.jumpmanState = Jumpman_State_Dead;
    return;
  }

  // CODE_EBC4: reset the per-hundred timer
  s.timerBonusScoreDecrease = 0x0B; // 11 × 10-frame windows ≈ 110 frames

  // Subtract 1 BCD hundred (mirrors CODE_F33E / CounterSubstraction_F404)
  s.scoreDisplayBonus[0] = bcdSubByte(bonusBcd, 0x01, 0)[0];

  // JMP CODE_F23C with $00=2: flag the bonus counter display for update
  s.scoreUpdateFlag |= 0x01;

  // HandleHurryUpMusic_D041 (called from same game-loop slot)
  checkHurryUpMusic(s);
}

/**
 * updateTimers — HandleGlobalTimers_F4AC (line 10385)
 *
 * Called once per NES frame (vblank).  Decrements all timers that are
 * non-zero; timers clamp at 0 (they never go negative).
 *
 * Timer_Timing ($34) is the master 10-frame counter.  On the frame it
 * underflows (< 0 → reload to 10), timers at offsets +10 … +16 are also
 * decremented in addition to the every-frame set (+0 … +9).
 *
 * Address map relative to Timer_Global base ($35):
 *
 *  Offset │ TS field                   │ Cadence
 *  ───────┼───────────────────────────┼─────────────────
 *     +0  │ timerGlobal               │ every frame
 *     +1  │ timerEntitySpawn          │
 *     +2  │ timerBarrelHold           │
 *     +3  │ timerFlameAnimation       │
 *     +4  │ timerPaulineAnimation     │
 *     +5  │ timerPhaseEnd             │
 *     +6  │ timerFlameEnemyMoveDirUpdate │
 *     +7  │ timerHammer               │
 *     +8  │ timerFlameEnemySpawn      │
 *     +9  │ timerScore[0]             │
 *    +10  │ timerScore[1]             │ every 10 frames
 *    +11  │ timerTransition           │
 *    +12  │ timerDemo                 │
 *    +13  │ timerKongAnimation        │
 *    +14  │ (unnamed — $43)           │
 *    +15  │ (unnamed — $44)           │
 *    +16  │ timerBonusScoreDecrease   │
 */
export function updateTimers(s: GameState): void {
  s.timerTiming--;

  if (s.timerTiming < 0) {
    // LDA #$0A; STA Timer_Timing
    s.timerTiming = 0x0A; // = Time_ForTiming = 10

    // Every-10-frame timers (loop from X=16 downto X=10 in the ASM)
    // The loop then continues to X=9..0, which are the every-frame timers below.
    if (s.timerBonusScoreDecrease > 0) s.timerBonusScoreDecrease--; // +16
    // +15 ($44) and +14 ($43) are unnamed in the TS state; no fields to touch
    if (s.timerKongAnimation > 0)         s.timerKongAnimation--;    // +13
    if (s.timerDemo > 0)                  s.timerDemo--;             // +12
    if (s.timerTransition > 0)            s.timerTransition--;       // +11
    if (s.timerScore[1] > 0)              s.timerScore[1]--;         // +10
  }

  // Every-frame timers (X=9 downto X=0)
  if (s.timerScore[0] > 0)                s.timerScore[0]--;                   // +9
  if (s.timerFlameEnemySpawn > 0)         s.timerFlameEnemySpawn--;            // +8
  if (s.timerHammer > 0)                  s.timerHammer--;                     // +7
  if (s.timerFlameEnemyMoveDirUpdate > 0) s.timerFlameEnemyMoveDirUpdate--;    // +6
  if (s.timerPhaseEnd > 0)                s.timerPhaseEnd--;                   // +5
  if (s.timerPaulineAnimation > 0)        s.timerPaulineAnimation--;           // +4
  if (s.timerFlameAnimation > 0)          s.timerFlameAnimation--;             // +3
  if (s.timerBarrelHold > 0)              s.timerBarrelHold--;                 // +2
  if (s.timerEntitySpawn > 0)             s.timerEntitySpawn--;                // +1
  if (s.timerGlobal > 0)                  s.timerGlobal--;                     // +0
}

/**
 * initBonusScore — CODE_CB9E area (line 2186)
 *
 * Sets the bonus display counter from InitialBONUSScore_C207 based on the
 * current loop count, then arms the per-hundred decrease timer.
 *
 * Table (InitialBONUSScore_C207):
 *   loop 0 → 0x50 = 5 000 pts
 *   loop 1 → 0x60 = 6 000 pts
 *   loop 2 → 0x70 = 7 000 pts
 *   loop 3 → 0x80 = 8 000 pts
 *   loop ≥ 4 → capped at 0x80 (the BPL guard in the original code)
 *
 * Timer initialised to 0x0D (13) for the first interval — slightly longer
 * than the in-game reset value of 0x0B (11) to give the player a head-start.
 */
export function initBonusScore(s: GameState): void {
  const loop     = s.loopCount;
  const bonusBcd = loop < 4 ? InitialBonusScore[loop] : 0x80;

  s.scoreDisplayBonus[0] = bonusBcd;

  // LDA #$0D; STA Timer_BonusScoreDecrease
  s.timerBonusScoreDecrease = 0x0D;

  // LDA #$00; STA Score_InvertOperandFlag+12 — reset the overflow guard
  s.scoreInvertOperandFlag = 0;

  // JSR CODE_F23C with $00=2 — flag bonus counter display for update
  s.scoreUpdateFlag |= 0x01;
}
