// ============================================================
// Controller Input Constants
// ============================================================
export const Input_A = 0x80;
export const Input_B = 0x40;
export const Input_Select = 0x20;
export const Input_Start = 0x10;
export const Input_Up = 0x08;
export const Input_Down = 0x04;
export const Input_Left = 0x02;
export const Input_Right = 0x01;
export const Input_AllDirectional = Input_Up | Input_Down | Input_Right | Input_Left;

// ============================================================
// Phase Values
// ============================================================
export const Phase_25M = 0x01;
// 50M is not present in the game, so 0x02 is unused
export const Phase_75M = 0x03;
export const Phase_100M = 0x04;

// ============================================================
// Player Constants
// ============================================================
export const Players_1Player = 0x18;
export const Players_2Players = 0x1C;
export const Jumpman_InitLives = 3;
export const Jumpman_JumpSubYSpeed = 0x58; // initial jumping speed

// ============================================================
// Demo Mode Constants
// ============================================================
export const Demo_JumpCommand = 0x05;
export const Demo_NoInput = 0x00;

// ============================================================
// Timer Constants
// ============================================================
export const Time_ForDemo = 0x27;
export const Time_ForTiming = 0x0A;
export const Time_PaulineAnim = 0xBB;
export const Time_ForFlameAnim = 0x10;
export const Timer_ForHammer = 0x4B;

// ============================================================
// Score Constants
// ============================================================
export const BonusScoreCounter_WhenHurryUp = 0x10;

// ============================================================
// Jumpman State Values
// ============================================================
export const Jumpman_State_Grounded = 0x01;
export const Jumpman_State_Climbing = 0x02;
export const Jumpman_State_Jumping = 0x04;
export const Jumpman_State_Falling = 0x08;
export const Jumpman_State_Hammer = 0x0A;
export const Jumpman_State_Dead = 0xFF;

// ============================================================
// Jumpman GFX Frame Values (OAM tile indices)
// ============================================================
export const Jumpman_GFXFrame_Walk2 = 0x00;
export const Jumpman_GFXFrame_Stand = 0x04;
export const Jumpman_GFXFrame_Walk1 = 0x08;
export const Jumpman_GFXFrame_Jumping = 0x28;
export const Jumpman_GFXFrame_Landing = 0x2C;
export const Jumpman_GFXFrame_Climbing = 0x24;
export const Jumpman_GFXFrame_ClimbPlat_Frame1 = 0x60;
export const Jumpman_GFXFrame_ClimbPlat_Frame2 = 0x64;
export const Jumpman_GFXFrame_ClimbPlat_IsOn = 0x68;
export const Jumpman_GFXFrame_ClimbingFlipped = 0x54; // "command" to draw climbing flipped
export const Jumpman_GFXFrame_Dead_Up = 0x6C;
export const Jumpman_GFXFrame_Dead_Dead = 0x7C;

// Hammer-equipped Jumpman frames
export const Jumpman_GFXFrame_Walk2_HammerUp = 0x0C;
export const Jumpman_GFXFrame_Walk2_HammerDown = 0x10;
export const Jumpman_GFXFrame_Stand_HammerUp = 0x14;
export const Jumpman_GFXFrame_Stand_HammerDown = 0x18;
export const Jumpman_GFXFrame_Walk1_HammerUp = 0x1C;
export const Jumpman_GFXFrame_Walk1_HammerDown = 0x20;

// Hammer frame indices (into Jumpman_HammerWalkingAnimFrames table)
export const Hammer_JumpmanFrame_Walk2_HammerUp = 0x01;
export const Hammer_JumpmanFrame_Stand_HammerUp = 0x02;
export const Hammer_JumpmanFrame_Walk1_HammerUp = 0x03;
export const Hammer_JumpmanFrame_Walk2_HammerDown = 0x04;
export const Hammer_JumpmanFrame_Stand_HammerDown = 0x05;
export const Hammer_JumpmanFrame_Walk1_HammerDown = 0x06;

// ============================================================
// Barrel Constants
// ============================================================
export const Barrel_AnimateFrames = 0x06;
export const Barrel_HorzTossXPos = 0x4D;
export const Barrel_HorzTossYPos = 0x32;

// Barrel GFX frames
export const Barrel_GFXFrame_UpLeft = 0x80;
export const Barrel_GFXFrame_UpRight = 0x84;
export const Barrel_GFXFrame_BottomLeft = 0x8C;
export const Barrel_GFXFrame_Vertical1 = 0x90;
export const Barrel_GFXFrame_Vertical2 = 0x94;

// Barrel state values
export const Barrel_State_HorzMovement = 0x01;
export const Barrel_State_GoDownLadder = 0x02;
export const Barrel_State_DropOffPlatform = 0x08;
export const Barrel_State_LandedOnPlatform = 0x10;
export const Barrel_State_GoOffscreen = 0x20;
export const Barrel_State_GoDownPanic = 0x40;
export const Barrel_State_Init = 0x80;
export const Barrel_State_HorzTossInit = 0x81;
export const Barrel_State_VertMovement = 0xC0;
export const Barrel_State_VertMovementBounce = 0xC1;
export const Barrel_State_HorzMovementAfterVertToss = 0xC2;

// Barrel vertical toss patterns
export const Barrel_VertTossPattern_StraightDown = 0x01;
export const Barrel_VertTossPattern_DiagonalRight = 0x02; // unused
export const Barrel_VertTossPattern_LeftAndRight = 0x03;

// ============================================================
// Flame Enemy Constants
// ============================================================
export const FlameEnemy_GFXFrame_Frame1 = 0x98;
export const FlameEnemy_GFXFrame_Frame2 = 0x9C;
export const FlameEnemy100M_GFXFrame_Frame1 = 0xA8;
export const FlameEnemy100M_GFXFrame_Frame2 = 0xAC;

export const FlameEnemy_State_AnimateInPlace = 0x00;
export const FlameEnemy_State_MoveRight = 0x01;
export const FlameEnemy_State_MoveLeft = 0x02;
export const FlameEnemy_State_LadderUp = 0x03;
export const FlameEnemy_State_SpawnINIT = 0x06;
export const FlameEnemy_State_SpawnFromOil = 0x08;
export const FlameEnemy_State_GFXShiftUp = 0x10;
export const FlameEnemy_State_LadderDown = 0x13;
export const FlameEnemy_State_NoGFXShift = 0x20;
export const FlameEnemy_State_GFXShiftDown = 0xFF;

// ============================================================
// Oil Flame Constants (phase 1 oil barrel)
// ============================================================
export const Flame_XPos = 0x20;
export const Flame_YPos = 0xC0;
export const Flame_GFXFrame_Frame1 = 0xFC;
export const Flame_GFXFrame_Frame2 = 0xFE;

// ============================================================
// Hammer Constants
// ============================================================
export const Hammer_GFXFrame_HammerUp = 0xF6;
export const Hammer_GFXFrame_HammerDown = 0xFA;

// ============================================================
// Enemy Destruction Frames
// ============================================================
export const EnemyDestruction_Frame1 = 0x30;
export const EnemyDestruction_Frame2 = 0x34;
export const EnemyDestruction_Frame3 = 0x38;
export const EnemyDestruction_Frame4 = 0x3C;

// ============================================================
// Pauline Constants
// ============================================================
export const PaulineHead_Tile = 0xD5;
export const PaulineBody_GFXFrame_Frame1 = 0xD7;
export const PaulineBody_GFXFrame_Frame2 = 0xDB;
export const PaulineBody_XPos = 0x50;
export const PaulineBody_YPos = 0x20;

// ============================================================
// Heart OAM
// ============================================================
export const Heart_OAM_Tile = 0xC8;

// ============================================================
// Score OAM Tiles
// ============================================================
export const Score_OneTile = 0xD0;   // 100 points
export const Score_ThreeTile = 0xD1; // 300 points (unused)
export const Score_FiveTile = 0xD2;  // 500 points
export const Score_EightTile = 0xD3; // 800 points
export const Score_TwoZeroTile = 0xD4; // 00 tile

// ============================================================
// Cursor (title screen)
// ============================================================
export const Cursor_Tile = 0xA2;
export const Cursor_XPos = 0x38;

// ============================================================
// Platform Sprite Constants
// ============================================================
export const PlatformSprite_Tile = 0xA0;
export const PlatformSprite_Downward_NoBGPriorityPoint = 0x50;
export const PlatformSprite_Downward_YesBGPriorityPoint = 0xC8;
export const PlatformSprite_Downward_RemovePoint = 0xD0;
export const PlatformSprite_Downward_RespawnPoint = 0xA8;
export const PlatformSprite_Downward_SpawnPoint = 0x48;
export const PlatformSprite_Upward_NoBGPriorityPoint = 0xC8;
export const PlatformSprite_Upward_YesBGPriorityPoint = 0x50;
export const PlatformSprite_Upward_RemovePoint = 0x48;
export const PlatformSprite_Upward_RespawnPoint = 0x70;
export const PlatformSprite_Upward_SpawnPoint = 0xD0;

// ============================================================
// Spring Constants (Phase 75M)
// ============================================================
export const Spring_GFXFrame_UnPressed = 0xC0;
export const Spring_GFXFrame_Pressed = 0xC4;
export const Spring_Spawn_YPos = 0x30;

// ============================================================
// DK Constants (ending cutscene sprite)
// ============================================================
export const DonkeyKong_OAM_FirstTile = 0x40;
export const DonkeyKong_OAM_XPos = 0x68;
export const DonkeyKong_OAM_YPos = 0x3E;

// ============================================================
// Ending Constants
// ============================================================
export const Ending_Jumpman_XPos = 0xA0;
export const Ending_Jumpman_YPos = 0x30;
export const Ending_Heart_YPos = 0x20;
export const Ending_Heart_XPos = 0x78;

// ============================================================
// Sound Constants
// ============================================================
// Music ($FC)
export const Sound_Music_Silence = 0x00;
export const Sound_Music_25M = 0x02;
export const Sound_Music_100M = 0x10;
export const Sound_Music_HurryUp = 0x20;
export const Sound_Music_Hammer = 0x40;

// Fanfare ($FD)
export const Sound_Fanfare_GameStart = 0x01;
export const Sound_Fanfare_PhaseComplete = 0x02;
export const Sound_Fanfare_KongDefeated = 0x04;
export const Sound_Fanfare_PhaseStart = 0x08;
export const Sound_Fanfare_KongFalling = 0x10;
export const Sound_Fanfare_Score = 0x20;
export const Sound_Fanfare_GamePause = 0x40;
export const Sound_Fanfare_TitleScreenTheme = 0x80;

// Sound Effect ($FE)
export const Sound_Effect_Fall = 0x01;
export const Sound_Effect_SpringBounce = 0x02;
export const Sound_Effect_Hit = 0x80;

// Sound Effect2 ($FF)
export const Sound_Effect2_PlayerDead = 0x01;
export const Sound_Effect2_EnemyDestruct = 0x02;
export const Sound_Effect2_Jump = 0x04;
export const Sound_Effect2_Step = 0x08;

// ============================================================
// OAM Property Bits
// ============================================================
export const OAMProp_YFlip = 0b10000000;
export const OAMProp_XFlip = 0b01000000;
export const OAMProp_BGPriority = 0b00100000;
export const OAMProp_Palette0 = 0b00000000;
export const OAMProp_Palette1 = 0b00000001;
export const OAMProp_Palette2 = 0b00000010;
export const OAMProp_Palette3 = 0b00000011;

// ============================================================
// OAM Slot Assignments (decimal, 0-63)
// ============================================================
export const Cursor_OAM_Slot = 0;
export const Jumpman_OAM_Slot = 0;
export const Barrel_OAM_Slot = 12;
export const FlameEnemy_OAM_Slot = 4;
export const Heart_OAM_Slot = 44;
export const Score_OAM_Slot = 48;
export const Hammer_OAM_Slot = 52;
export const Flame_OAM_Slot = 56;
export const PaulineHead_OAM_Slot = 58;
export const PaulineBody_OAM_Slot = 60;
export const PlatformSprite_OAM_Slot = 12;
export const DonkeyKong_OAM_Slot = 20;

// ============================================================
// Barrel OAM Properties
// ============================================================
export const Barrel_OAMProp = OAMProp_Palette3;
export const EnemyDestruction_Prop = OAMProp_Palette2;
export const PlatformSprite_Prop = OAMProp_Palette3;

// ============================================================
// Background Tile Defines
// ============================================================
export const Tile_Empty = 0x24;
export const Tile_Roman_I = 0x66;
export const Tile_Roman_II = 0x67;

// ============================================================
// VRAM Write Commands
// ============================================================
export const VRAMWriteCommand_Repeat = 0x40;
export const VRAMWriteCommand_DrawVert = 0x80;
export const VRAMWriteCommand_Stop = 0x00;

// ============================================================
// Max Entity Counts
// ============================================================
export const MAX_BARRELS = 10;    // Barrel_State array $5E-$67
export const MAX_FLAME_ENEMIES = 4;
export const MAX_PLATFORMS = 7;   // Platform indices 1-7
export const MAX_BOLTS = 8;      // 8 bolts in 100M (DATA_C5B9/C5CD)
export const MAX_SPRINGBOARDS = 3;
export const MAX_MOVING_PLATFORMS = 6;
