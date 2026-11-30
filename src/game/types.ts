export type GameScreenState =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'LEVEL_CLEAR'
  | 'VICTORY'
  | 'GAME_OVER';

export type CharacterId = 'renji' | 'kaede' | 'sora';

export type BreathingStyle = 'water' | 'flame' | 'thunder' | 'wind';

export type EnemyType =
  | 'imp'
  | 'stalker'
  | 'oni'
  | 'spider'
  | 'kitsune'
  | 'miniboss'
  | 'spider_queen'
  | 'boss';

export type PlayerAnimState =
  | 'idle'
  | 'run'
  | 'jump'
  | 'dash'
  | 'slash1'
  | 'slash2'
  | 'slash3'
  | 'heavy'
  | 'water_special'
  | 'flame_special'
  | 'thunder_special'
  | 'wind_special'
  | 'hurt';

export interface CharacterDef {
  id: CharacterId;
  name: string;
  title: string;
  description: string;
  maxHp: number;
  moveSpeed: number;
  damageMult: number;
  dashCooldown: number;
  defaultStyle: BreathingStyle;
  haoriColor: number;
  haoriAccentColor: number;
  scarfColor: number;
  hairColor: number;
  bladeColor: number;
}

export interface TechniqueDef {
  id: BreathingStyle;
  name: string;
  formName: string;
  description: string;
  cost: number;
  colorHex: string;
}

export interface SkillNodeDef {
  id: string;
  characterId: CharacterId;
  name: string;
  description: string;
  maxRank: number;
  costPerRank: number;
  requires?: string[]; // OR-gate if multiple listed (any parent >= 1)
  tier: 0 | 1 | 2 | 3; // row in tree UI
  column: 'center' | 'left' | 'right';
  isCapstone?: boolean;
  accentHex: string;
}

export interface SkillProgressionState {
  skillPoints: number;
  totalSpEarned: number;
  unlockedRanks: Record<CharacterId, Record<string, number>>;
  clearedLevels: number[];
}

export interface LevelWaveConfig {
  enemies: EnemyType[];
  subtitle: string;
}

export interface LevelDef {
  id: number;
  name: string;
  subtitle: string;
  description: string;
  fogColor: number;
  skyColor: number;
  moonColor: number;
  moonLightColor: number;
  lanternColor: number;
  waves: LevelWaveConfig[];
  bossType: EnemyType;
  bossName: string;
  bossSubtitle: string;
  bossMaxHp: number;
  clearBonusSp: number;
}

export interface InputState3D {
  moveX: number;
  moveZ: number;
  jumpPressed: boolean;
  attackPressed: boolean;
  attackHeld: boolean;
  heavyPressed: boolean;
  specialPressed: boolean;
  dodgePressed: boolean;
  switchStylePressed: boolean;
  selectStyleIndex: number | null;
}

export interface ProjectedEnemyBar {
  id: number;
  name: string;
  xPercent: number;
  yPercent: number;
  hp: number;
  maxHp: number;
  burning: boolean;
  slowed: boolean;
  shocked: boolean;
}

export interface ProjectedFloatingText {
  id: number;
  xPercent: number;
  yPercent: number;
  text: string;
  color: string;
  scale: number;
  alpha: number;
}

export interface HudSnapshot {
  screen: GameScreenState;
  levelId: number;
  levelName: string;
  totalLevels: number;
  characterId: CharacterId;
  characterName: string;
  hp: number;
  maxHp: number;
  spirit: number;
  maxSpirit: number;
  specialCost: number;
  breathingStyle: BreathingStyle;
  score: number;
  skillPoints: number;
  wave: number;
  totalWaves: number;
  isBossWave: boolean;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  combo: number;
  maxCombo: number;
  enemiesKilled: number;
  enemiesRemaining: number;
  bannerText: string;
  bannerSubtext: string;
  bannerAlpha: number;
  elapsedSeconds: number;
  enemyBars: ProjectedEnemyBar[];
  floatingTexts: ProjectedFloatingText[];
}

export const ARENA_RADIUS = 23;
export const SPECIAL_COST = 35;
export const TOTAL_WAVES_PER_LEVEL = 5;
export const TOTAL_LEVELS = 3;
