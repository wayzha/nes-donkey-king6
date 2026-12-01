# Donkey Kong NES → TypeScript Port: Faithful Reimplementation Methodology

## Approach: Annotated Disassembly → 1:1 TypeScript Translation

Inspired by [re-skill](https://github.com/vgrichina/re-skill) (phases: Identify → Disassemble → Extract Assets → Map Data → Validate → Web Port), and [REA](https://github.com/morluto/rea) evidence-based workflow.

### Key Principle
**Every game logic function in the original 6502 assembly gets a corresponding TypeScript function.** Not "inspired by" — literally translated line by line.

## Source Material

### Primary: Fully Annotated Disassembly
- `reverse/dk_annotated.asm` — 12,393 lines, complete annotated 6502 source
- `reverse/dk_defines.asm` — 693 lines, complete RAM map with named variables
- Source: [RussianManSMWC/Donkey-Kong-NES-Disassembly](https://github.com/RussianManSMWC/Donkey-Kong-NES-Disassembly)
- Covers all 3 revisions (JP, US, GameCube) — we target US/Rev1

### Secondary: ROM Extraction
- `reverse/chr.bin` — 8KB CHR ROM (512 NES tiles, 2bpp format)
- `reverse/prg.bin` — 16KB PRG ROM (raw binary for verification)
- `reverse/states/*.png` — Reference screenshots at 5 game states
- GBA palette dumps for exact colors

## Architecture

### NES Donkey Kong Memory Map (from dk_defines.asm)
```
$0000-$00FF  Zero Page (game variables — see full RAM map)
$0100-$01FF  Stack + Sound variables  
$0200-$02FF  OAM (sprite data, 64 sprites × 4 bytes)
$0300-$03FF  VRAM update buffer
$0400-$07FF  Extended game variables
$2000-$2007  PPU registers
$4000-$4017  APU + I/O registers
$C000-$FFFF  PRG ROM (game code)
```

### Game Loop Structure
```
RESET ($C79E) → init hardware, clear RAM, JSR init_PPU
  └→ GameLoop ($CFE1): wait for NMI
  
NMI ($C85F) → THE ACTUAL GAME LOOP:
  1. OAM DMA (upload sprites)
  2. UpdateScreen (tile buffer → VRAM)
  3. ReadControllers
  4. SoundEngine
  5. if TitleScreen → HandleTitleScreen
  6. if GameControlFlag → 
     a. if PhaseComplete → handle completion
     b. else CODE_CE7C → MAIN GAMEPLAY:
        - HandlePause
        - ProcessScoreSprites
        - Check JumpmanState (Dead/Falling/Jumping/Grounded)
        - HandleDonkeyKong animations
        - HandleBonusCounter
        - HandleHurryUpMusic  
        - HandleJumpmanState (movement/physics)
        - HandlePauline
        - HandleFlameEnemySpawning
        - HandleItems/Bolts
        - Phase-specific: Barrels(25M) / Springboards(75M) / MovingPlatforms(75M) / Rivets(100M)
        - HandleFlameEnemies
        - Hitbox collision detection
        - HandleHammer
        - UpdateTimers
```

### Key Constants (from dk_defines.asm)
```
Jumpman_JumpSubYSpeed = $58    ; initial jump velocity (sub-pixel)
Jumpman_InitLives = 3
Time_ForDemo = $27
Time_PaulineAnim = $BB
Time_ForFlameAnim = $10
Timer_ForHammer = $4B
BonusScoreCounter_WhenHurryUp = $10
Barrel_AnimateFrames = $06
```

### Physics System (from CODE_EF72)
```
Gravity for Jumpman:  sub-pixel += $10 per frame
Gravity for Springs:  sub-pixel += $30 per frame  
Initial downward sub-speed: Jumpman=$08, Springs=$80
Sub-position init: $F0

Each frame:
  1. Apply gravity: downward_sub += gravity_constant
     if overflow: downward_speed++
  2. Apply upward: sub_pos -= upward_sub_speed
     y_pos -= upward_speed (with borrow)
  3. Apply downward: sub_pos += downward_sub_speed
     y_pos += downward_speed (with carry)
```

### Jumpman State Machine
```
$01 = Grounded (can walk, climb, jump)
$02 = Climbing (on ladder, up/down movement)
$04 = Jumping (rising arc, physics-driven)
$08 = Falling (descending, check death on landing)
$0A = Hammer (special attack mode with timer)
$FF = Dead (death animation playing)
```

### Movement Timing
```
Walking: pattern %11011011 / %00110110
  → move every 2 frames, then 2 frames wait, repeat
  → 1 pixel per movement frame = ~1.5 px/frame average

Climbing: pattern %00100100 / %01001001
  → move every 2-3 frames alternating

Walking animation: Stand → Walk1 → Stand → Walk2 → repeat
  → alternated via Jumpman_AlternateWalkAnimFlag
```

### Barrel System
States: Init($80) → HorzMovement($01) / GoDownLadder($02) / DropOff($08) / Landed($10) / Offscreen($20) / Panic($40) / VertToss($C0)
- Up to 10 barrels tracked (Barrel_State array $5E-$67)
- Animation: 4 frames, cycle every 6 ticks
- Vertical toss patterns: StraightDown($01), DiagonalRight($02), LeftAndRight($03)

### Flame Enemy System
States: AnimateInPlace($00) → MoveRight($01) / MoveLeft($02) → LadderUp($03) / LadderDown($13) → various spawn states
- Tracks player position periodically via Timer_FlameEnemyMoveDirUpdate
- Up to 4 flame enemies
- In 100M, different graphics (FlameEnemy100M)

### Level Data (platform/ladder hitboxes from C0xx-C2xx)
Phase25M: platforms at DATA_C0C3, gaps at DATA_C0DF, ladders at DATA_C0E3, broken ladders at DATA_C161
Phase75M: platforms at DATA_C210, ladders at DATA_C263, moving platforms at DATA_C2C8
Phase100M: bolts, rivets, flame enemies with different behavior

## Translation Rules

1. **Every 6502 subroutine → TypeScript function** with the same name
2. **Zero-page variables → class properties** on a GameState object
3. **Carry/borrow arithmetic → explicit overflow handling** in JS
4. **Timing patterns ($0A/$0B bit checking) → frame counter modulo** equivalent
5. **OAM operations → canvas draw calls** at exact NES coordinates
6. **PPU/VRAM writes → tilemap array updates** rendered each frame
7. **Data tables → const arrays** with values copied verbatim from ASM

## Verification

1. **Frame-by-frame** comparison against mGBA gameplay captures
2. **Pixel-perfect title screen** (already verified)
3. **Physics traces**: record Mario position each frame, compare vs emulator
4. **Hitbox visualization**: overlay collision boxes on gameplay
5. **State machine audit**: log state transitions, compare timing

## Files

| Original (6502) | TypeScript Target | Contents |
|---|---|---|
| NMI_C85F | `src/game/game-loop.ts` | Main game loop dispatcher |
| CODE_CE7C | `src/game/gameplay.ts` | Core gameplay frame handler |
| HandleJumpmanState_D1A4 | `src/game/jumpman.ts` | Full Jumpman state machine |
| CODE_EF72 | `src/game/physics.ts` | Gravity/jump physics |
| HandleDonkeyKong_EB06 | `src/game/dk.ts` | DK animations & barrel spawning |
| HandlePauline_EA5F | `src/game/pauline.ts` | Pauline animation |
| Barrel handling (various) | `src/game/barrels.ts` | Barrel state machine |
| FlameEnemy handling | `src/game/flame-enemies.ts` | Flame AI |
| Collision routines | `src/game/collision.ts` | Hitbox system |
| Score/Timer routines | `src/game/scoring.ts` | Score & timer management |
| SoundEngine_FA48 | `src/game/sound.ts` | Sound effects (Web Audio) |
| DATA_C0xx-C2xx | `src/data/level-tables.ts` | All level data tables |
| dk_defines.asm | `src/data/constants.ts` | All game constants |
| CHR ROM | `src/data/chr-rom.ts` | Tile graphics data |
| Palette data | `src/data/palettes.ts` | NES → RGB color mapping |
| OAM sprite defs | `src/data/sprites.ts` | Sprite tile compositions |
| Tilemap data | `src/data/tilemaps.ts` | Background tile layouts |
