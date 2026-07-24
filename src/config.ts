// 全局游戏常量与调色板

export const GAME_WIDTH = 800;
export const GAME_HEIGHT = 450;
export const GROUND_Y = 384; // 地面线 (机甲脚底所在 y)

// 机甲战斗参数
export const MECHA_CONFIG = {
  hp: 100,
  speed: 175,
  jumpVelocity: -440,
  lightDamage: 8,
  heavyDamage: 18,
  lightCooldown: 360,   // ms
  heavyCooldown: 780,   // ms
  defendReduction: 0.75, // 防御减伤 75%
  lightRange: 78,
  heavyRange: 96,
  energyMax: 100,
  heavyCost: 35,
  energyRegen: 14,      // 每秒回能
  invulnTime: 320,      // 受击无敌帧

  // —— 远程能量弹 ——
  shootDamage: 12,
  shootSpeed: 340,
  shootCost: 25,
  shootCooldown: 620,   // ms

  // —— 破防 / 护盾值 ——
  guardMax: 50,
  guardLightCost: 8,    // 防御时挡下一次轻击消耗的护盾
  guardHeavyCost: 22,   // 防御时挡下一次重击消耗的护盾
  guardRegen: 10,       // 非防御时每秒回复的护盾
  stunTime: 1200,       // 破防后眩晕时长
} as const;

// 回合制系列赛
export const MATCH_CONFIG = {
  winsToVictory: 2,     // 三局两胜
  roundResetDelay: 2600, // 单局 KO 后到下一局开始的间隔 (ms)
} as const;

// AI 行为参数
export const AI_CONFIG = {
  decisionInterval: 280, // 决策周期 (ms)
  preferredRange: 92,    // 期望交战距离 (轻击范围附近)
  shootRange: 360,       // 远距离射击阈值
  defendRange: 130,      // 对方逼近时举盾距离
  retreatHpRatio: 0.3,   // 血量低于此比例倾向后撤回能
  aggression: 0.6,       // 攻击倾向 (0~1)
} as const;

// 游戏模式
export type GameMode = 'pvp' | 'pve';

// 像素风调色板 (复古冷调 + 高饱和点缀)
export const Colors = {
  P1_MAIN: 0x3b82f6,   // 蓝
  P1_DARK: 0x1e3a8a,
  P1_LIGHT: 0x93c5fd,
  P2_MAIN: 0xef4444,   // 红
  P2_DARK: 0x7f1d1d,
  P2_LIGHT: 0xfca5a5,
  EYE: 0xfde047,       // 发光黄
  METAL: 0x9ca3af,
  METAL_DARK: 0x4b5563,
  GROUND: 0x111827,
  GROUND_TOP: 0x334155,
  SKY_TOP: 0x0b1020,
  SKY_BOT: 0x312e81,
  BUILDING: 0x1e293b,
  BUILDING_LIT: 0xfbbf24,
  WHITE: 0xffffff,
} as const;

export interface Palette {
  main: number;
  dark: number;
  light: number;
  visor: number;
  metal: number;
  metalDark: number;
}

export const P1_PALETTE: Palette = {
  main: Colors.P1_MAIN, dark: Colors.P1_DARK, light: Colors.P1_LIGHT,
  visor: Colors.EYE, metal: Colors.METAL, metalDark: Colors.METAL_DARK,
};

export const P2_PALETTE: Palette = {
  main: Colors.P2_MAIN, dark: Colors.P2_DARK, light: Colors.P2_LIGHT,
  visor: Colors.EYE, metal: Colors.METAL, metalDark: Colors.METAL_DARK,
};
