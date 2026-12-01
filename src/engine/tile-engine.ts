// NES 2bpp tile format: 16 bytes per 8×8 tile (plane0[8] + plane1[8])
// pixel color = bit_from_plane0 | (bit_from_plane1 << 1) → 0,1,2,3

const CHR_ROM_B64 = "AAMHBwkJHAAAAwcABgYDAw8PD////IEBABA8Pz88AAAAwPiAIJA8AADA+GDcbsD4wMDA8PDgwOBQODDw8OAAAAcPDxITOAAPBw8ADQwHBwAfHx8YGR4cHgEDARcfHgAAgPAAQCB4AMCA8MC43IDwAOBg8PDw4ODwgODw8PDgAAAHDw8SEzgAPwcPAA0MBwcDPw4PHz98cDjD488fPwwAAIDwAEAgeADAgPDAuNyA8Abw+OT8/HwAAI7m4PDwcAAAAAIGBwkJHQMBAwcABgYCAA8PD////IEBAAAMPz88AAAAADjA4ND8wMDA+CAcLgA44OCw8PDgwOAAYPDw8OAAAAADBwcJCRwAAAMHAAYGAwMPDw////yBAQAADD8/PAAAAMD4gCCQPAAAwPhg3G7A+ODw8PDw4MDgRw8O8PDgAAAEDAwTEzsHDwcPAwwMBAAADw8PHx8eHB4AAQ8fHx4AAABwAMCg+IDAgPDAOFwAcEDgYPDw8ODg8MDg8PDw4AAABw8PEhM4AA8HDwANDAcHAR8fHx8fHhweAAATHx8eAACA8ABAIHgAwIDwwLjcgPCA+Pjw8PDg4PAHB/7w8OAAAAQMDBMTPwcPBw8DDAwAAAAPDw8fP3xwOAEBDx8/HAAAAHAAwKD4gMCA8MA4XABwQMBg5Pz8fAAAwODg8PBwAAAHDw8SEzgABwcPAA0MBwcBDw8PHz98cDgAAAkfPxwAAIDwAEAgeADAgPDAuNyA8ID4+OD8/HwAAAcH7vDwcAAAAAcHDw84f38ABwMAAAcEBB8fHx8PDw8HHh8fHw8IAAAA4Pj8/Bz4+Dj4wAAA4CAg+Pz8+HiAwMB4/Pz4AIAAAAADBwcJCRwAAAMHAAYGA2MfDwc3f98PBuAhAQcHHw8GAMD4gCCQPAAAwPhg3G7A++T+cPH//wAAg8Dw8Pz8AAAHDw8SEzhw/wcPAA0MBw8C3x4fHx8PBwEB818fH083wIDwAEAgeAD8gPDAuNyA8ADw4ODw+v782I/n4PDIiBAAAAcIECBAQAAAAAcIECAgAABAQCAQCAcAACAgEAgHAAAA4BAIBAICAAAA4BAIBAQAAAICBAgQ4AAABAQIEOAAAAAAAAMECBAAAAAAAAMECAAAEAgEAwAAAAAIBAMAAAAAAAAAwCAQCAAAAAAAwCAQAAAIECDAAAAAABAgwAAAAAAAAAAAAAEAAAAAAAAAAAAAAgEAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAABIRAAAAABAUAAAAAAAGAAABAhAQAAgAAAAABAAQEAAAAIEAAAAAAABAAAAAAADAAAEAgAAAACAAAAAAQAAAQCAQAAAAAADwcDAAABAQEAAAAAAAABAwAAAAAAAAEDBwcHAwEAAAAHBwcHAwEAAAAAAAAAAAAAAAAAAAAAAAAAQjn/////////////////fz8fDx//////fz8fH/////j37////n4+/////////38HAAAAAAAAAAcDAwEAAAAAAAAAwODw2/YAgIDA4PD//8vgxALR4dGD//////////8P/+CPbkTuYP////CAAACfg+DkxmEzHw////n5fz8fDwAAAAMHD1unAAEBAwcP//9zBydAi4eLwf//////////8P8P4exE7gz///8fAwEB84AOTsYMmPDg//8/P/z48OAAQpz//////////////////vz48Pj//////vz4+P///x/v9////nxw/////////vzgAAAAAAAAAOCAgAAAAAAAIECAAAAAAADw4MAAAICAgAAAAAAAAIDAAAAAAAAAgMDg4ODAgAAAAODg4ODAgAAAAAAAAAAAAAAAAAAAAAAAAP//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////AAAfPz9/f38ADyhcP39/f38+Hx8PDw8Hfz4fHwgAAAAAYPD4+Pj8/ACAQMT2/vz8+PDw4ICAwMD48AAAgAAAAAAfP3///z4PABw/f///PnAAAAABAAAAAAAAAAAAAAAAAODw/P7+//wAYPD4/Pz8/3z8+PDgAAAAfPyIAAAAAAAABwcPDwAfPwAHAwAABwQEf38fHx8eDx8Mnv8fHx4PAADg4PDwAPj8AODAAADgICD+/vj4+Hjw+DB5//j4ePAAAwcFCBsZBT8DBwIHBEbjwj8PBQc3Pz4cQgcHBwcDAgDg8FAIbMzQ/uDwoPCQMuMh/vjQ+Pv/PgwgcPD4+PAwAAB4+fP/ez8AAAEAAB5/PgAAPz97//t5OQA8Pn8eCAAAAACwuMaT9wDA4EAAOu9LAADj95PGuJAAAF9L7zoAYMAwfP/fHwsffwAMDx8fDw4EfwszNhAKDweEx0wJDwUPBzh8/OzgoPD8AEDA4ODg4EL8oJjYEKDgwEPHYiDgQODAAAkdY8nvxwADBABc99L6AADvyWMdDQAAANL3XAACBwOcnt//3vz8AAAAEHj+fDwAAPze/8+fHgAAfP54AACAAAAAAAAeP314AAABAAAgfHh8+///Xx8fH3z+//58YODhAAAAAACAgAB8ggGCfAAAAAAhoqOzjyf+EBla309z2wIAAAADDx8fAAAAAwwQIiAAHx8PAwAAAAAhIxAMAwAAAAAAAMDw+PgAAADAMAhkxAD4+PDAAAAAAIQECDDAAAAAAAAAAw8fHwAAAAMMECYjAB8fDwMAAAAAISAQDAMAAAAAAADA8Pj4AAAAwDAIRAQA+PjwwAAAAACExAgwwAAAAAAAAAMPHx8AAAADDBAgIQAfHw8DAAAAACMmEAwDAAAAAAAAwPD4+AAAAMAwCMSEAPj48MAAAAAABEQIMMAAAAAAAAADDx8fAAAAAwwQIyEAHx8PAwAAAAAgIhAMAwAAAAAAAMDw+PgAAADAMAgEhAD4+PDAAAAAAMRkCDDAAAAAAAAPMGA/fwAAAAAvP2AgAH8/YDAPAAAAIGA/LwAAAAAAAPgGA/7/AAAAAPr+AwIA//4DBvgAAAACA/76AAAAAAAAAC8/YCAAAAAPMGA/fwAgYD8vAAAAAH8/YDAPAAAAAAAA+v4DAgAAAPgGA/7/AAID/voAAAAA//4DBvgAAABEAEEgSycfAAAAQCAAAAEADx4fHx8PDwMDBwYGBwMAACBQIGBI4PAAAEAAAAgAQAD4eDw8PPz44ODw0NDw4AAAIUoMphcfHxAAAgCAAAMHAF48PT0+Hw8HBw8ODg8HAwAAgMhg4PT4AAAACACAJMAAfBwuLh78+ODw+NjY+PDAAAAA/zhsxoP/AAD/OGzGg/8AAP84bMaD/wAA/zhsxoP/klQ4/jhUkgAAAAAAAAAAAP//////////////////////////////////////////////////////////////////////////////////////////////////////////AAAAACOXLwAAAAAAAAEDAG7v9/9/P18PBwcDJx8HAAAAAAD4/P5eAAAAAADw+KwAXgye/v7++MCs+Pj48MAAAAAAAAADBy8AAAAAAAABAwBObv5/Px8PAwcHBycfBwEAAAAA+Pz+VgAAAAAA8PisAFYMDh////74rPj4/Pz48AD//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////wAHCBAQICAgAAcIEBAgICAfLzc6PT4/AB8/Pz8+Pz8AAAUZM2PHx8QABx8/f///3YAAAAAAAwMAiQEBAQEAAAAAAAAAAAAAAAAAAAAAAAMHAAAPAIBjHgAPDwAffxwAAAEDGTwZI1EgAQIZJBkiESwAAAAAAAAAAB8HAwMBAQEAPx8AAQABAAAAAAEDBw0ZAAARAAEAAR8/ACkZDQcDAAD8+ACAAIAAAAAAgMDgsJgAAIgAgACA+PwAlJiw4MAAAAAAAD8fAAAAAAAAAAABAAABAUEBAQAfPw95oXkPAQAAAAAA/PgAAAAAAAAAAIAAAICAgoCAAPj88J6FnvCAAAAAHj8/Pz8AAAAePz8/PwAAHw8HAwEAAAAfDwcDAQAAAAA8fv7+/gAAADx+/v7+AAD8+PDgwIAAAPz48ODAgAAA/////////////////////////////////////////////////////////////////////////////////////wgZCQkJCRwAAAAAAAAAAAA4BQUZBQU4AAAAAAAAAAAAPCEhPQUFOAAAAAAAAAAAABglJRklJRgAAAAAAAAAAADGKSkpKSnGAAAAAAAAAAAAAAAAAAAAAAAAAAEDYzEfAAAAADy2fPgAAPz+wECAAAADAwMHDBt3B38/UwcMGwcHDw8fP38/AAAPDwM4Pw4cDuDw8PAY/Pz8AJDw8Bj88PgA+Pz///7wAAD48Ic9/hwIAwMDAwEABx9/P1MDAQAHHwD//38/DwMAAM9jOD57MBjg8PDg/jzw/ACQ8OD4OPDw/Pj4+Pj4+AD4+Pg4gPgAXP////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8AAQMzGQ8/HwABAzMZDz8fKwcFDQsbGzsrBwUNCxsbAwkABwcPDQEAAQADBQ4NAQD4/Pjs+PDAwPj8wECAgACA8Pj46Mzm+//Q+PjozOb4/v/+/v7+jwAA/v4G+A6AAAABDwAABB4AAwEPBx07AQ8CBw8fDwcPDwMCAwJ3FwEAAODw8EjInADw4PAAsDBg8BD4/Pz4+HhwYDDw0Pz+CAAAAAB8iv7+/v4AEAB0AAAAAP58AAAAAAAAAAAQEBAQEBAHCw8LCwsLBwAEABQEBAQAwODg4ODg4MAAAAAfAAAAAAMHBwcHBwcDAAAA+AAAAADg0NDQ0PDQ4AAgICggACAAAAETNzt0ej4AAAglElMzOdiYqNjadCjICIAwnMq4mHgIWTBxeSs2FgAIAEAAMT0ZxsTMzLh87MgAgMDAwIi4uHzGxsbGfHwAAAAAAAAAAAAYODgYGH5+AAAAAAAAAAAAfMbGHHD+/gAAAAAAAAAAAHzGxhzGfHwAAAAAAAAAAAA8bGzM/gwMAAAAAAAAAAAA/MDA/Ab8/AAAAAAAAAAAAHzAwPzGfHwAAAAAAAAAAAD+xsYcMDAwAAAAAAAAAAAAeMTEeIZ8fAAAAAAAAAAAAHzGxn4GfHwAAAAAAAAAAAA4bGzG/sbGAAAAAAAAAAAA/MbG/Mb8/AAAAAAAAAAAAHzGxsDGfHwAAAAAAAAAAAD8xsbGxvz8AAAAAAAAAAAA/sDA/MD+/gAAAAAAAAAAAP7AwPzAwMAAAAAAAAAAAAB+wMDOxn5+AAAAAAAAAAAAxsbG/sbGxgAAAAAAAAAAADwYGBgYPDwAAAAAAAAAAAAeBgYGxv58AAAAAAAAAAAAxszc+NzOxgAAAAAAAAAAAGBgYGBgfn4AAAAAAAAAAADG7v7+1sbGAAAAAAAAAAAAxubm9t7OzgAAAAAAAAAAAHzGxsbGfHwAAAAAAAAAAAD8xsbG/MDAAAAAAAAAAAAAfMbGxt7MegAAAAAAAAAAAPzGxvzYzs4AAAAAAAAAAAB8wMB8Bvz8AAAAAAAAAAAAfhgYGBgYGAAAAAAAAAAAAMbGxsbGfHwAAAAAAAAAAADGxsZsOBAQAAAAAAAAAAAAxsbW/v7uxgAAAAAAAAAAAMbufDh87sYAAAAAAAAAAABmZmY8GBgYAAAAAAAAAAAA/g4cOHD+/gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAYOCAgICAAAAAAAAAAAeGVleWVleAAAAAAAAAAAAOSWlpeX9uYAAAAAAAAAAABZWVnZ2d9OAAAAAAAAAAAAPHBwPAwMeAAAAAAAAAAAAAAAxu4oKCgoAAAAAAAAAAAICAgIDgYGAAAAAAAAAAAAKCgoKO7GxgAAAAAAAAAAAAAAYHAQEBAQAAAAAAAAAAAcPjw4MABgAAAAAAAAAAAAEBAQEHBgYAAAAAAAAAAAAP84OGzGg4P/AAAAAAAAAAA4bGzGg///AAAAAAAAAAAAOGxsxoP//wAAAAAAAAAAAGzGxoP/AAAAAAAAAAAAAABsxsaD/wAAAAAAAAAAAAAAxoOD/wAAAAAAAAAAAAAAAIP//wAAAAAAAAAAAAAAAAD/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAP8AAAAAAAAAAAAAAAAAAAD/AAAAAAAAAAAAAAAAAP//OAAAAAAAAAAAAAAAAAD//zgAAAAAAAAAAAAAAAD/ODhsAAAAAAAAAAAAAAD/OGxsxgAAAAAAAAAAAP//OGzGxoMAAAAAAAAAAAAAAAAAAAAAgf//gYGB/4EAAAAAAAAA/4H//4GB//8AAAAAAAD//ziB//+BgQAAAAAAAAAA//84gf//gYEAAAAAAAAA/zg4bIH//4EAAAAAAAAA/zhsbMaB//8AAAAAAAD//zhsxsaDgQAAAAAAAAA4bGzGg///AAAAAAAAAACBOGxsxoP//wAAAAAAAAAAgWzGxoP/AAAAAAAAAAD//4FsxsaD/wAAAAAAAAAA//+BxoOD/wAAAAAAAAAAgf//gYP//wAAAAAAAAAAgYH//4G/X18AX1FRVf9/f39/f39/UV9fAF9fX79/f39/f3Jy///+/gD+JiYm//7+/v7+/v4i/v4A/v7+//7+/v7+Skr/BwAADx8fHx8FDw8LGxMTEx8fHx8PAAAHExMTGwsPDwUHAAAPHx8fHwUPDwsbExMTHx8fHw8AAAcTExMbCw8PBeAAAPH7+/v7oPHx0dvKysr7+/v78QAA4MrKytvR8fGg4AAA8fv7+/ug8fHR28rKyvv7+/vxAADgysrK29Hx8aD8AAD+/////7T+/np7eXl5//////4AAPx5eXl7ev7+tPwAAP7/////tP7+ent5eXn//////gAA/Hl5eXt6/v60AB8fEBAfHwB/v7/y8b+/fwD4+AgI+PgA/v39z2/9/f4AAQEC+QQEA/+vr/7/BwcDAICAQJ8gIMD/9fV//+DgwAMEBPkCAQEAAwcH//6vr//AICCfQICAAMDg4P9/9fX/////w4HDw///AADDgcPDAP+ZmQAAgYGBgWZmfn7//34AAAAAYGBgAAAAAAAAAAAAAAAAAGxsbAgAAAAAAAAAADwYGBgYPDwAAAAAAAAAAAD/ZmZmZmZm/wAAAAAAAAAAAwEAAAAAAAADAQAAAAAAAIPR4dEChPDO///////////AgAAAAAAAAMCAAAAAAAAAwYuHi0AhD9P//////////////x8PHj9/////Hx8/f//////48Hj8/v////j4/P7/AAAAPEKBgYEAAAA8QoGBgb1+fv/n////vX5+pdvn5/8BBwcfP39//QAFBRkzZ2fEiQEBAQEBAQCAAAAAAQEBAIDg4Pj8/v4/AKCgmMzm5iMRAAAAAEBAgAEAAAAAQECAAQEBAQEBAQEBAQEBAQEBAYCAgICAgICAgICAgICAgIABAwAAAxkBAAEDAwcEHDx/AAB8AgEAAAB///9/Px8DAAAAAQEDBwcPAAABAQMHBw8PBw8HARAgAP//Pz9//vww+P5/Hw8ZMHD4/v////////tzJw8fHz9//////////3///////v349v//////////78+fHw8tUEDvz58fD3///wAAAADg/v/zAAAA8P7////7+/v7+/P35///////////z58/Pz8PAwD//////////8Dw/PDwmAgA////8PD4+PgAAAAAAACAwAAAAAAAgMDg4ODw8PDw+Pjw8Pj4+Pz8/v7///////////////////8/Hx8PBwAAAP///w8HAAAAAADA4PDw8PgAgMDg8PDw/Pn/////DgIU//////8PHz+AoCAgoIAAAMDg4ODgwMCAAQUEBAUBAAADBwcHBwMDAQAAAwcPDw8PAAEDBw8PDz+f/////3BAKP//////8Pj8AAAAAAAAAQMAAAAAAAEDBwcHDw8PDx8fDw8fHx8/P39//////////////////////Pj48OAAAAD////w4AAAAAAAAAAHf//PAAAAD3/////f39/f38/v5///////////8/n8/PzwwAD//////////wMPPw8PGRAA////Dw8fHx8ff/748JgMDh9/////////387k8Pj4/P7//////////v////9/vx9v///////////38/n48LQKAvfz+fjw/v//gMAAAMCYgACAwMDgIDg8/gAAPkCAAAAA/v///vz4wAAAAICAwODg8AAAgIDA4ODw8ODw4IAIBAD///z8/n4/DAAAAQMDAwcHAAEDBwcHDw8HAwMDAwMDAQ8PBwcHAwMBAAAAAAABAgQBAQEAAAMHDwAAAAAAABw7AAAAAAEDP39+/v/////9+f////////358/f27v38+OHz/////////9PLw+H5OUIA//////////8PGRkzYnBwAQ8fHzz8////AB8f4MDw/////////////6vBgZGC/ODO///////////l2vDgwAAAAP//8ODAgIAA+MzM5iIGBsD4/Pyen////wD8/AcBB//////////////Vg4GJQT8H0///////////b9sPBwMAAAD//w8HAwEBAAAAAAAAADjcAAAAAIDA/P5+f3////+/n////////7+fz+9vd78/H4fP/////////8vTw4efnEIA//////////8AAIDAwMDg4ACAwODg4PDw4MDAwMDAwIDw8ODg4MDAgAAAAAAAgEAggICAAADA4PAAAAABAwcHBwAAAQMHBwcHAwEAAAAAAQEDAQAAAAEDAwEBBwMEAAAAAwMHHz8/PwAAAAAAAAAABwAAAAABAwMPDj5////v9/g/f////////////x8ff//+////H3/////////8+ICAAP////z4+PgAMH9/fz+Hh/DPiIjdyPj4/+XawAAAAAAA///AAAAAAAAG/////vDwB/mIiN2JDw//AAEBAgcAQP8DBwcPh4PD/39/f//////+//////////78uHh4sHj8/vz4+Pj4/P7///////+cQgD//////////wAAACBKHh6/wPDw/P7+/v/f//788OCAAP///vzw4IAAAAAABFJ4eP0DDw8/f39///v/fz8PBwEA//9/Pw8HAQAAgIBA4AAC/8Dg4PDhwcP//v7+/////3//////////fz8dHh4NHj9/Px8fHx8/f////////zlCAP//////////b9sDAAAAAAD//wMAAAAAAAAAAAAAAADgAAAAAIDAwPBwfH7///fvH/z+////////////+Pj+///////4/v///////z8eAQAA////Px8fHwAAAACAwODg4AAAgMDg4ODgwIAAAAAAgIDAgAAAAIDAwICA4MAgAAAAwMDg+Pz8/AAfBgYGBgYGAAAAAAAAAAAAOWVlZWV9OQAAAAAAAAAAAOCwsLbmgIAAAAAAAAAAAAA8WlqhoVpaPAAAAAAAAAAAAAAAAwYAAQcAAAAAAwcDBw8fP39/f/9/Hz9//////38AAACAAAAAoAAAAMDg8PD44PDg3frrgAD8+PD//////wAAAAMGAAEBAAAAAAMHDx8LBwNdr1MAAD8fB///////AAAAgAAAYPAAAADAwMDg+Pj8/P7+//9+/P7+//////4AAAAAAAAhPzY2fn9/fz8/Px8fDwcDAAA/Hx8PBwMAAD4eHg4PH5+fPx/fz8+f3//f/////9/nAP////////8PP0BAmD4eHwD//////////4E2Jq6v3v6P//n58LDR8Y/+AQEMPjz8AP//////////wDY2On69v/j/z8+Hhs3P+D48PDj4fH54/vz8+Pv9/v/4f3/+///zgf/////////5AAAAEEAgAAAAAAB4/Pz8/AYOfv7+/Pjw/v7+/v78+PAAAAAAAAAAAQAAAAAAAAAAAgAIARMBAAABDx8fOzMBAQAAAAAAAAAAAAAANmz9//8AQ39/fz8fB/9/f39/Px8HAAAAAAAAwAAAAAAAAAAA4BA4v///////+P////////9+Hh4ODx4ePv9/Hw8Pn5+/f3+/////58B/////////zwAAEP3664AAAADw//////8/Tk6/f39/fP/x8cTuxMSDOTYmrq/e/o/H+fnwsNHxjwAABF+vUwAAAAAH///////+OTn+////Hv/Hx0XuREThwDY2On69v/j/z8+Hhs3P+AAAAAAADggIAAAAAAABBw8fP///////fz//////////Pz48uHh4fn7///34///+//15e/////OA//////////gAAAAAAAAAAAAAAAAAAMDwEITgwICAAAD8/uzgwMCAgABIIAAABA7+cPz8/Pz8/v7+/Pz48OCAAP78/Pjw4IAADwYGBgYPDwAAAAAAAAAAAPBgYGZm8PAAAAAAAAAAAAA=";

let _chrData: Uint8Array | null = null;
let _decodedTiles: Uint8Array[] | null = null;

function getChrData(): Uint8Array {
  if (!_chrData) {
    const binary = atob(CHR_ROM_B64);
    _chrData = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      _chrData[i] = binary.charCodeAt(i);
    }
  }
  return _chrData;
}

/** Decode a single NES 2bpp tile → 64 pixels (8×8, values 0-3) */
function decodeTile(chrData: Uint8Array, tileIndex: number): Uint8Array {
  const offset = tileIndex * 16;
  const pixels = new Uint8Array(64);
  for (let row = 0; row < 8; row++) {
    const plane0 = chrData[offset + row];
    const plane1 = chrData[offset + row + 8];
    for (let col = 0; col < 8; col++) {
      const bit0 = (plane0 >> (7 - col)) & 1;
      const bit1 = (plane1 >> (7 - col)) & 1;
      pixels[row * 8 + col] = bit0 | (bit1 << 1);
    }
  }
  return pixels;
}

function getDecodedTiles(): Uint8Array[] {
  if (!_decodedTiles) {
    const chrData = getChrData();
    _decodedTiles = new Array(512);
    for (let i = 0; i < 512; i++) {
      _decodedTiles[i] = decodeTile(chrData, i);
    }
  }
  return _decodedTiles;
}

// ============================================================

export type RGB = [number, number, number];
export type Palette = [RGB, RGB, RGB, RGB];

// Mesen default NES 2C02 master palette (64 entries, indexed $00–$3F)
export const NES_MASTER_PALETTE: RGB[] = [
  // $00–$0F
  [102,102,102],[0,42,136],[20,18,167],[59,0,164],
  [92,0,126],[110,0,64],[108,7,0],[86,29,0],
  [51,53,0],[11,72,0],[0,82,0],[0,79,8],
  [0,64,77],[0,0,0],[0,0,0],[0,0,0],
  // $10–$1F
  [173,173,173],[21,95,217],[66,64,255],[117,39,254],
  [160,26,204],[183,30,123],[181,49,32],[153,78,0],
  [107,109,0],[56,135,0],[13,148,0],[0,144,50],
  [0,124,141],[0,0,0],[0,0,0],[0,0,0],
  // $20–$2F
  [255,255,255],[100,176,255],[146,144,255],[198,118,255],
  [242,106,255],[254,110,205],[254,129,112],[234,158,34],
  [188,190,0],[136,216,0],[92,228,48],[69,224,130],
  [72,205,222],[79,79,79],[0,0,0],[0,0,0],
  // $30–$3F
  [255,255,255],[192,223,255],[211,210,255],[232,200,255],
  [251,194,255],[254,196,234],[255,204,197],[247,216,165],
  [228,229,148],[211,236,148],[192,238,178],[180,238,210],
  [190,230,251],[196,196,196],[0,0,0],[0,0,0],
];

function buildPalettes(indices: number[][]): Palette[] {
  return indices.map(idx =>
    idx.map(i => NES_MASTER_PALETTE[i]) as unknown as Palette
  );
}

// 25M palette indices (from Layout_Phase25M $3F00 writes)
const BG_INDICES_25M: number[][] = [
  [0x0F, 0x15, 0x2C, 0x12],
  [0x0F, 0x27, 0x02, 0x17],
  [0x0F, 0x30, 0x36, 0x06],
  [0x0F, 0x30, 0x2C, 0x24],
];
const OBJ_INDICES_25M: number[][] = [
  [0x0F, 0x02, 0x36, 0x16],
  [0x0F, 0x30, 0x27, 0x24],
  [0x0F, 0x16, 0x30, 0x37],
  [0x0F, 0x06, 0x27, 0x02],
];

export let BG_PALETTES: Palette[] = buildPalettes(BG_INDICES_25M);
export let OBJ_PALETTES: Palette[] = buildPalettes(OBJ_INDICES_25M);

/** Update BG and OBJ palettes from NES palette index arrays (for phase changes). */
export function setPalettes(bgIndices: number[][], objIndices: number[][]): void {
  BG_PALETTES = buildPalettes(bgIndices);
  OBJ_PALETTES = buildPalettes(objIndices);
}

export const BG_EXTENDED_COLORS: Record<number, RGB> = {
  9:  NES_MASTER_PALETTE[0x00],  // medium gray
  10: NES_MASTER_PALETTE[0x10],  // light gray
  11: NES_MASTER_PALETTE[0x2C],  // cyan
  12: NES_MASTER_PALETTE[0x20],  // white
  13: NES_MASTER_PALETTE[0x28],  // yellow-green
  14: NES_MASTER_PALETTE[0x16],  // red
};

// ============================================================

export interface TileEntry {
  tile: number;
  palette: number;
  flipH?: boolean;
  flipV?: boolean;
}

export interface SpriteFrame {
  tiles: {
    tileIndex: number;
    offsetX: number;
    offsetY: number;
    flipH?: boolean;
    flipV?: boolean;
  }[];
  palette: number;
  width: number;
  height: number;
}

/**
 * Render one 8×8 CHR tile.
 * @param transparentZero color index 0 is transparent (for sprites)
 */
export function renderTile(
  imageData: ImageData,
  tileIndex: number,
  palette: Palette,
  x: number, y: number,
  flipH = false, flipV = false,
  transparentZero = false,
  behindBG = false
): void {
  const tiles = getDecodedTiles();
  if (tileIndex < 0 || tileIndex >= 512) return;
  const tile = tiles[tileIndex];
  const data = imageData.data;
  const w = imageData.width;
  const h = imageData.height;

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const srcRow = flipV ? 7 - row : row;
      const srcCol = flipH ? 7 - col : col;
      const colorIdx = tile[srcRow * 8 + srcCol];
      if (transparentZero && colorIdx === 0) continue;
      const px = x + col;
      const py = y + row;
      if (px >= 0 && px < w && py >= 0 && py < h) {
        const idx = (py * w + px) * 4;
        if (behindBG && (data[idx] > 0 || data[idx + 1] > 0 || data[idx + 2] > 0)) continue;
        const [r, g, b] = palette[colorIdx];
        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        data[idx + 3] = 255;
      }
    }
  }
}

export function renderSprite(
  imageData: ImageData,
  frame: SpriteFrame,
  x: number, y: number,
  flipH = false
): void {
  const palette = OBJ_PALETTES[frame.palette];
  for (const t of frame.tiles) {
    const tx = flipH ? x + frame.width - 8 - t.offsetX : x + t.offsetX;
    const ty = y + t.offsetY;
    const tileFlipH = flipH ? !t.flipH : !!t.flipH;
    renderTile(imageData, t.tileIndex, palette, tx, ty, tileFlipH, !!t.flipV, true);
  }
}

export function getTilePixels(tileIndex: number): Uint8Array {
  return getDecodedTiles()[tileIndex];
}

export function renderTilemap(
  imageData: ImageData,
  tilemap: TileEntry[][],
  offsetX: number, offsetY: number,
  startCol = 0, startRow = 0,
  numCols?: number, numRows?: number
): void {
  const rows = numRows ?? tilemap.length;
  const cols = numCols ?? (tilemap[0]?.length ?? 0);
  
  for (let r = startRow; r < startRow + rows && r < tilemap.length; r++) {
    for (let c = startCol; c < startCol + cols && c < tilemap[r].length; c++) {
      const entry = tilemap[r][c];
      if (entry.tile === 0x24) continue; // Tile_Empty ($24) — skip rendering
      const palette = BG_PALETTES[entry.palette];
      const x = offsetX + (c - startCol) * 8;
      const y = offsetY + (r - startRow) * 8;
      // BG uses pattern table 1 (NES PPUCTRL bit 4 set): tile indices offset by 256
      renderTile(imageData, entry.tile + 256, palette, x, y, !!entry.flipH, !!entry.flipV);
    }
  }
}

export { getChrData, getDecodedTiles };
