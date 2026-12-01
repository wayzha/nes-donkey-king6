# Donkey Kong (Classic NES Series, GBA) - Reverse Engineering Report

## ROM Structure
- GBA ROM: 4MB (1MB unique data mirrored 4x)
- Contains an embedded NES emulator + NES Donkey Kong ROM data
- NES ROM: Mapper 0 (NROM), 16KB PRG + 8KB CHR, vertical mirroring

## Extracted NES Data Location in GBA EWRAM
| GBA Address | EWRAM Offset | Size | Content |
|-------------|-------------|------|---------|
| 0x02000000 | 0x0000 | 2KB | NES CPU RAM ($0000-$07FF) |
| 0x02004000 | 0x4000 | 16KB | NES PRG ROM ($C000-$FFFF) |
| 0x02008000 | 0x8000 | 8KB | NES CHR ROM (512 tiles) |

## NES Interrupt Vectors (from PRG end)
- NMI (VBlank): $C85F
- RESET: $C79E  
- IRQ: $FFF0

## NES RESET Handler ($C79E)
```
SEI            ; disable interrupts
CLD            ; clear decimal mode
LDA #$10
STA $2000      ; PPUCTRL: enable NMI on VBlank
LDX #$FF
TXS            ; init stack pointer
; wait for VBlank
LDA $2002      ; read PPUSTATUS
AND #$80
BEQ -7         ; loop until VBlank
; clear RAM pages $00-$07FF
LDY #$07
STY $01
LDY #$00
STY $00
LDA #$00
STA ($00),Y    ; clear memory loop
DEY
BNE -5
DEC $01
BPL -7
; then JSR $C7E7 (init PPU)
; main game loop: JSR $F4ED / JMP $C7E1
```

## GBA Display Configuration (During Gameplay)
- DISPCNT = 0x1960: BG Mode 0, OBJ 1D mapping, BG0+BG3+OBJ enabled
- BG0: priority 0 (overlay), char_base=0x4000, screen_base=0x6800, 16-color, 256x512
- BG3: priority 2 (background), char_base=0x0000, screen_base=0x5000, 16-color, 512x256
- BG scroll: (290, 290) = effectively (-222 mod 512, -222 mod 512)

## GBA Color Palette (Gameplay State)

### Background Palettes (BG)
| Palette | Col0 | Col1 | Col2 | Col3 |
|---------|------|------|------|------|
| BG pal0 | #000000 (black) | #ff426b (red-pink) | #10efff (cyan) | #524aff (blue-purple) |
| BG pal0 (cols 9-14) | #6b6b6b (gray) | #9c9c9c (lt gray) | #84ffff (lt cyan) | #ffffff (white), #ffff00 (yellow), #ff0000 (red) |
| BG pal1 | #000000 | #ffa56b (orange) | #5221de (blue) | #e75a10 (dk orange) |
| BG pal2 | #000000 | #ffffff (white) | #ffdeb5 (peach) | #d62121 (red) |
| BG pal3 | #000000 | #ffffff (white) | #10efff (cyan) | #ff84de (pink) |

### Sprite Palettes (OBJ)
| Palette | Col0 (transparent) | Col1 | Col2 | Col3 |
|---------|-------------------|------|------|------|
| OBJ pal0 | transparent | #5221de (blue) | #ffdeb5 (peach/skin) | #ff4229 (red) |
| OBJ pal1 | transparent | #ffffff (white) | #ffa56b (orange) | #ff84de (pink) |
| OBJ pal2 | transparent | #ff4229 (red) | #ffffff (white) | #ffdebd (peach) |
| OBJ pal3 | transparent | #d62121 (dk red) | #ffa56b (orange) | #5221de (blue) |

### Character Color Mapping
- **Mario**: OBJ pal0 — blue (#5221de) body, peach (#ffdeb5) skin, red (#ff4229) hat/shirt
- **DK**: OBJ pal3 — dark red (#d62121) + orange (#ffa56b) body, blue (#5221de) details
- **Pauline**: OBJ pal1 — white dress, orange hair, pink accents
- **Barrel**: OBJ pal2 — red + white + peach bands
- **Girders**: BG pal0 col3 (#524aff blue-purple) with col1 (#ff426b red-pink) highlights
- **Ladders**: BG pal0 col13 (#ffff00 yellow)
- **Text/HUD**: BG pal0 cols 9-14 — white, cyan, yellow, red on black

## GBA OAM Sprites (Gameplay Snapshot)
18 visible GBA sprites at the time of capture:
- Mario (4 sprites at 40,140-48,146: tiles 0x004-0x007, pal 0)
- DK (4 sprites at 40,91-48,97: tiles 0x094-0x097, pal 3)
- Oil drum fires (2 sprites at 24,86-92 and 24,43-49: tile 0x0F6-0x0F7, pal 3)
- Pauline (6 sprites at 72,9-80,21: tiles 0x0D5-0x0DE, pal 1)

## CHR Tile Mapping (from tileset visualization)
The 512 NES tiles (8KB CHR ROM) are divided into:
- **Tiles 0x00-0x3F**: DK sprites (climbing, throwing, various frames)
- **Tiles 0x40-0x7F**: Mario sprites (walking L/R, jumping, climbing, hammer, death)
- **Tiles 0x80-0x9F**: Pauline, Heart, Help! text
- **Tiles 0xA0-0xBF**: Barrel, fireball, oil drum sprites
- **Tiles 0xC0-0xDF**: Background tiles — girder texture, ladder rungs, rivets
- **Tiles 0xE0-0xFF**: Font characters (0-9, A-Z) and misc UI
- **Tiles 0x100-0x1FF (page 2)**: Additional background tiles, conveyor belts, elevator platforms, cement pie, spring

## NES Game Logic Data Tables (from PRG ROM analysis)
- Main game loop at $F4ED (called repeatedly from $C7E1)
- State machine jump table using indirect JMP at $C65E via ($A3C7)  
- Level data tables at $C03C-$C0A6 (platform positions, ladder positions)
- Sprite data lookup at $C4A7-$C4C0

## Files Provided
- `reverse/prg.bin` — 16KB NES PRG ROM (raw 6502 code)
- `reverse/chr.bin` — 8KB NES CHR ROM (raw tile data)
- `reverse/donkey_kong.nes` — Reconstructed NES ROM with iNES header
- `reverse/chr_tileset.png` — Visual tileset (16x32 tiles, grayscale)
- `reverse/prg_disasm.txt` — Full 6502 disassembly (8192 lines)
- `reverse/states/*.png` — Framebuffer screenshots at 5 game states
- `reverse/states/*_palette.bin` — GBA palette dumps
- `reverse/states/*_oam.bin` — GBA OAM (sprite) dumps
- `reverse/states/*_vram.bin` — GBA VRAM dumps
- `reverse/states/*_ewram.bin` — NES emulator state dumps
