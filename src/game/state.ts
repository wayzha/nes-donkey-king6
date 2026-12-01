// GameState: mirrors NES zero-page and extended RAM from dk_defines.asm.
// Every field maps to a named address in the original game.

import {
  MAX_BARRELS,
  MAX_FLAME_ENEMIES,
  MAX_BOLTS,
  MAX_SPRINGBOARDS,
  Jumpman_State_Grounded,
  Jumpman_GFXFrame_Stand,
  Jumpman_InitLives,
} from '../data/constants';

export class GameState {
  // Controller ($14-$17)
  controllerInput = 0;
  controllerInputPrevious = 0;

  // RNG ($18-$1F)
  rng: Uint8Array = new Uint8Array(8);

  // Score display ($21-$2E) - BCD format, 3 bytes each
  scoreDisplayTop: number[] = [0, 0, 0];
  scoreDisplayPlayer1: number[] = [0, 0, 0];
  scoreDisplayPlayer2: number[] = [0, 0, 0];
  scoreDisplayBonus: number[] = [0, 0]; // also acts as timer
  scoreInvertOperandFlag = 0;

  // Timers ($34-$45)
  timerTiming = 0;
  timerGlobal = 0;
  timerEntitySpawn = 0;
  timerBarrelHold = 0;
  timerFlameAnimation = 0;
  timerPaulineAnimation = 0;
  timerPhaseEnd = 0;
  timerFlameEnemyMoveDirUpdate = 0;
  timerHammer = 0;
  timerFlameEnemySpawn = 0;
  timerScore: number[] = [0, 0];
  timerTransition = 0;
  timerDemo = 0;
  timerKongAnimation = 0;
  timerBonusScoreDecrease = 0;

  // Hitbox scratch ($46-$4D)
  hitboxA_XLeft = 0;
  hitboxA_YTop = 0;
  hitboxA_XRight = 0;
  hitboxA_YBottom = 0;
  hitboxB_XLeft = 0;
  hitboxB_YTop = 0;
  hitboxB_XRight = 0;
  hitboxB_YBottom = 0;

  // Game control ($4E-$58)
  titleScreenFlag = 0;
  gameControlFlag = 0;
  gameMode = 0;
  players = 0;
  playersCurrentPlayer = 0;

  phaseNo = 0;
  loopCount = 0;
  jumpmanLives = Jumpman_InitLives;

  direction = 0;
  directionHorz = 0;
  demoActive = 0;

  // Jumpman state ($59-$A2)
  jumpmanCurrentPlatformIndex = 0;
  jumpmanOnPlatformFlag = 0;
  jumpmanClimbOnPlatAnimCounter = 0;
  jumpmanClimbAnimCounter = 0;

  entityTimingIndex = 0;

  // Barrel arrays ($5D-$86)
  barrelCurrentIndex = 0;
  barrelState: Uint8Array = new Uint8Array(MAX_BARRELS);
  barrelCurrentPlatformIndex: Uint8Array = new Uint8Array(MAX_BARRELS);
  barrelGFXFrame: Uint8Array = new Uint8Array(MAX_BARRELS);
  barrelShiftDownFlag: Uint8Array = new Uint8Array(MAX_BARRELS);

  entitiesPerPlatform: Uint8Array = new Uint8Array(7);

  jumpmanAlternateWalkAnimFlag = 0;
  platformShiftIndex = 0;
  jumpmanTimingCounter = 0;
  entityTimingCounter = 0;

  // Jumpman jump/state ($94-$A2)
  jumpmanJumpedFlag = 0;
  jumpmanLandingFrameCounter = 0; // shares address with jumpedFlag
  jumpmanJumpYPos = 0;
  jumpmanState = Jumpman_State_Grounded;
  jumpmanGFXFrame = Jumpman_GFXFrame_Stand;
  jumpmanDeathFlipTimer = 0;

  // Flame enemy ($99)
  flameEnemyMoveDirection = 0;

  // Phase complete ($9A-$A2)
  phaseCompleteFlag = 0;
  jumpmanWalkFlag = 0;
  hitboxesXDistance = 0;
  hitboxesYDistance = 0;
  jumpmanAirMoveFlag = 0;
  hammerJumpmanFrame = 0;
  jumpmanHeldHammerIndex = 0;
  jumpmanCurrentLadderXPos = 0;
  hammerAnimationFrameCounter = 0;

  // Barrel ladder ($A3)
  barrelLadderYDestination = 0;

  // Oil flame ($AD)
  flameState = 0;

  // Flame enemies ($AE-$EC)
  flameEnemyCurrentIndex = 0;
  flameEnemyState: Uint8Array = new Uint8Array(MAX_FLAME_ENEMIES);
  flameEnemyDirection: Uint8Array = new Uint8Array(MAX_FLAME_ENEMIES);
  paulineAnimationCount = 0;
  paulineTimingCounter = 0;
  flameEnemyLadderBoundary: Uint8Array = new Uint8Array(MAX_FLAME_ENEMIES * 2);

  jumpmanActingFlag = 0;
  hammerDestroyingEnemy = 0;

  barrelEscapeYDestination = 0;
  boltRemovedFlag: Uint8Array = new Uint8Array(MAX_BOLTS);
  itemRemovedFlag: Uint8Array = new Uint8Array(2);

  movingPlatformCurrentIndex = 0;
  flameEnemyDontFollowFlag = 0;
  movingPlatformUpwardRespawnFlag = 0;
  movingPlatformDownwardRespawnFlag = 0;
  jumpmanStandingOnMovingPlatformValue = 0;

  flameEnemyLadderEndYPos = 0;
  flameEnemyCurrentPlatformIndex: Uint8Array = new Uint8Array(MAX_FLAME_ENEMIES);
  flameEnemyTimingCounter: Uint8Array = new Uint8Array(MAX_FLAME_ENEMIES);
  flameEnemyLadderRestTime: Uint8Array = new Uint8Array(MAX_FLAME_ENEMIES);
  flameEnemyFollowDirection: Uint8Array = new Uint8Array(MAX_FLAME_ENEMIES);

  timerForVertBarrelToss = 0;

  kongGFXFrameCode = 0x02; // current DK visual frame code (0x02 = stationary)

  // Extended RAM ($0400+)
  phaseNoPerPlayer: number[] = [0, 0];
  loopCountPerPlayer: number[] = [0, 0];
  jumpmanLivesPerPlayer: number[] = [Jumpman_InitLives, Jumpman_InitLives];
  gameOverFlagPerPlayer: number[] = [0, 0];
  receivedLifeFlag: number[] = [0, 0];
  lostALifeFlag = 0;

  barrelAnimationTimer = 0;
  barrelJumpScored: Uint8Array = new Uint8Array(MAX_BARRELS); // prevent repeated jump-over scoring
  barrelVertTossHorzMovementDir: Uint8Array = new Uint8Array(MAX_BARRELS);
  barrelVertTossPattern: Uint8Array = new Uint8Array(MAX_BARRELS);
  barrelVertTossLandingXPos: Uint8Array = new Uint8Array(MAX_BARRELS);

  // Gravity/physics ($042C-$043E)
  entityGravityInitFlag: number[] = [0, 0, 0];
  entitySubYPos: number[] = [0, 0, 0];
  entityDownwardSubSpeed: number[] = [0, 0, 0];
  entityDownwardSpeed: number[] = [0, 0, 0];
  entityUpwardSubSpeed: number[] = [0, 0, 0];
  entityUpwardSpeed: number[] = [0, 0, 0];

  // Springboard ($0445-$044F)
  springboardCurrentIndex = 0;
  springboardSpawnedXPos: Uint8Array = new Uint8Array(MAX_SPRINGBOARDS);

  removedBoltCount = 0;

  // Misc ($0450+)
  kongDefeatedFlag = 0;
  hammerCanGrabFlag: number[] = [0, 0];

  kongAnimationFlag = 0;
  scoreUpdateFlag = 0;
  scoreTop: number[] = [0, 0, 0, 0]; // 4 bytes for game A and B

  demoInitFlag = 0;
  demoInputTimer = 0;
  demoInput = 0;
  demoInputIndex = 0;

  titleScreenMainCodeFlag = 0;
  cursorYPosition = 0;
  titleScreenSelectHeldFlag = 0;

  pauseHeldPressed = 0;
  kongTossToTheSideFlag = 0;
  pauseFlag = 0;
  pauseTimer = 0;
  titleScreenDemoCount = 0;
  soundMusicHammerBackup = 0;

  // Sound ($F0-$FF, $0680+)
  soundEffect2Current = 0;
  soundMusic = 0;
  soundFanfare = 0;
  soundEffect = 0;
  soundEffect2 = 0;
  soundFanfarePlayFlag = 0;
  soundMusicCurrent = 0;
  soundEffectCurrent = 0;

  // OAM - 64 sprites × 4 bytes ($0200-$02FF)
  oamY: Uint8Array = new Uint8Array(64);
  oamTile: Uint8Array = new Uint8Array(64);
  oamProp: Uint8Array = new Uint8Array(64);
  oamX: Uint8Array = new Uint8Array(64);

  // Convenience getters for specific OAM entities
  getJumpmanX(): number { return this.oamX[0]; }
  setJumpmanX(v: number) { this.oamX[0] = v & 0xFF; }
  getJumpmanY(): number { return this.oamY[0]; }
  setJumpmanY(v: number) { this.oamY[0] = v & 0xFF; }

  // NES barrel OAM: GetBarrelOAM_EFD5 → (index+3)<<4 bytes = sprite (index+3)*4
  getBarrelX(i: number): number { return this.oamX[12 + i * 4]; }
  setBarrelX(i: number, v: number) { this.oamX[12 + i * 4] = v & 0xFF; }
  getBarrelY(i: number): number { return this.oamY[12 + i * 4]; }
  setBarrelY(i: number, v: number) { this.oamY[12 + i * 4] = v & 0xFF; }

  // NES flame OAM: GetFlameEnemyOAM_EFDD → (index+1)<<4 bytes = sprite (index+1)*4
  getFlameEnemyX(i: number): number { return this.oamX[4 + i * 4]; }
  setFlameEnemyX(i: number, v: number) { this.oamX[4 + i * 4] = v & 0xFF; }
  getFlameEnemyY(i: number): number { return this.oamY[4 + i * 4]; }
  setFlameEnemyY(i: number, v: number) { this.oamY[4 + i * 4] = v & 0xFF; }

  reset(): void {
    this.jumpmanState = Jumpman_State_Grounded;
    this.jumpmanGFXFrame = Jumpman_GFXFrame_Stand;
    this.jumpmanLives = Jumpman_InitLives;
    this.phaseNo = 0;
    this.loopCount = 0;
    this.gameControlFlag = 0;
    this.phaseCompleteFlag = 0;
    this.barrelState.fill(0);
    this.flameEnemyState.fill(0);
    this.boltRemovedFlag.fill(0);
    this.removedBoltCount = 0;
    this.kongDefeatedFlag = 0;
    this.pauseFlag = 0;
  }
}
