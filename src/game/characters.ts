import { BreathingStyle, CharacterDef, CharacterId, TechniqueDef } from './types';

export const PLAYABLE_CHARACTERS: Record<CharacterId, CharacterDef> = {
  renji: {
    id: 'renji',
    name: 'Renji Tachibana',
    title: 'Mist Demon Slayer',
    description: 'Balanced swordsman with agile katana combos and steady spirit recovery.',
    maxHp: 140,
    moveSpeed: 10.6,
    damageMult: 1.0,
    dashCooldown: 0.42,
    defaultStyle: 'water',
    haoriColor: 0x0f766e,
    haoriAccentColor: 0x042f2e,
    scarfColor: 0xe11d48,
    hairColor: 0x0f172a,
    bladeColor: 0xe2e8f0,
  },
  kaede: {
    id: 'kaede',
    name: 'Kaede Himura',
    title: 'Crimson Vanguard',
    description: 'High-vitality warrior wielding a heavy Nichirin blade for crushing blows.',
    maxHp: 170,
    moveSpeed: 9.6,
    damageMult: 1.22,
    dashCooldown: 0.48,
    defaultStyle: 'flame',
    haoriColor: 0x991b1b,
    haoriAccentColor: 0xf59e0b,
    scarfColor: 0xfbbf24,
    hairColor: 0x451a03,
    bladeColor: 0xfca5a5,
  },
  sora: {
    id: 'sora',
    name: 'Sora Kazama',
    title: 'Tempest Blade',
    description: 'Ultra-fast assassin with rapid dash recovery and razor-sharp speed.',
    maxHp: 125,
    moveSpeed: 12.6,
    damageMult: 1.05,
    dashCooldown: 0.28,
    defaultStyle: 'thunder',
    haoriColor: 0x3730a3,
    haoriAccentColor: 0xfacc15,
    scarfColor: 0x38bdf8,
    hairColor: 0xfde047,
    bladeColor: 0xbae6fd,
  },
};

export const CHARACTER_LIST: CharacterDef[] = [
  PLAYABLE_CHARACTERS.renji,
  PLAYABLE_CHARACTERS.kaede,
  PLAYABLE_CHARACTERS.sora,
];

export const BREATHING_TECHNIQUES: Record<BreathingStyle, TechniqueDef> = {
  water: {
    id: 'water',
    name: 'Water Breathing',
    formName: 'Flowing Dragon Wave',
    description: 'Surging tidal arc & piercing water wave that slows and pushes demons back.',
    cost: 35,
    colorHex: '#38bdf8',
  },
  flame: {
    id: 'flame',
    name: 'Flame Breathing',
    formName: 'Crimson Purgatory',
    description: 'Blazing 3D inferno burst that scorches nearby foes with burn damage.',
    cost: 35,
    colorHex: '#fb923c',
  },
  thunder: {
    id: 'thunder',
    name: 'Thunder Breathing',
    formName: 'Thunderclap & Flash',
    description: 'Lightning-speed forward flash that shocks all enemies along your path.',
    cost: 35,
    colorHex: '#facc15',
  },
  wind: {
    id: 'wind',
    name: 'Wind Breathing',
    formName: 'Gale Severing Vortex',
    description: 'Cyclone of emerald wind blades that pulls demons inward and shreds them.',
    cost: 35,
    colorHex: '#34d399',
  },
};

export const TECHNIQUE_ORDER: BreathingStyle[] = ['water', 'flame', 'thunder', 'wind'];
