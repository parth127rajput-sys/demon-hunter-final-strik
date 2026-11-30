import { CharacterId, SkillNodeDef, SkillProgressionState } from './types';

export const SKILL_TREES: Record<CharacterId, SkillNodeDef[]> = {
  renji: [
    {
      id: 'renji_flow',
      characterId: 'renji',
      name: 'Serene Stance',
      description: '+15 Max HP and +12% Spirit regeneration per rank.',
      maxRank: 3,
      costPerRank: 1,
      tier: 0,
      column: 'center',
      accentHex: '#38bdf8',
    },
    {
      id: 'renji_tide',
      characterId: 'renji',
      name: 'Crashing Tide',
      description: '+22% Water Breathing damage and larger tidal waves per rank.',
      maxRank: 3,
      costPerRank: 1,
      requires: ['renji_flow'],
      tier: 1,
      column: 'left',
      accentHex: '#0ea5e9',
    },
    {
      id: 'renji_gale',
      characterId: 'renji',
      name: 'Mist Blade Mastery',
      description: '+15% Katana combo & Wind Breathing damage per rank.',
      maxRank: 3,
      costPerRank: 1,
      requires: ['renji_flow'],
      tier: 1,
      column: 'right',
      accentHex: '#34d399',
    },
    {
      id: 'renji_whirlpool',
      characterId: 'renji',
      name: 'Dead Calm Dodge',
      description: 'Dashing restores +8 Spirit and extends dodge invulnerability per rank.',
      maxRank: 2,
      costPerRank: 2,
      requires: ['renji_tide'],
      tier: 2,
      column: 'left',
      accentHex: '#7dd3fc',
    },
    {
      id: 'renji_twin_fang',
      characterId: 'renji',
      name: 'Tidal Cleave',
      description: 'Heavy Sword Attack launches a piercing water wave (+35% wave dmg at Rank 2).',
      maxRank: 2,
      costPerRank: 2,
      requires: ['renji_gale'],
      tier: 2,
      column: 'right',
      accentHex: '#2dd4bf',
    },
    {
      id: 'renji_ult_dragon',
      characterId: 'renji',
      name: '11th Form: Azure Dragon',
      description: 'Ultimate: Water Breathing unleashes 3 surging dragon waves in a wide fan.',
      maxRank: 1,
      costPerRank: 3,
      requires: ['renji_whirlpool', 'renji_twin_fang'],
      tier: 3,
      column: 'center',
      isCapstone: true,
      accentHex: '#38bdf8',
    },
  ],

  kaede: [
    {
      id: 'kaede_ember',
      characterId: 'kaede',
      name: 'Blazing Resolve',
      description: '+20 Max HP and +8% all attack damage per rank.',
      maxRank: 3,
      costPerRank: 1,
      tier: 0,
      column: 'center',
      accentHex: '#fb923c',
    },
    {
      id: 'kaede_inferno',
      characterId: 'kaede',
      name: 'Raging Inferno',
      description: '+25% Flame Breathing damage and stronger burn damage per rank.',
      maxRank: 3,
      costPerRank: 1,
      requires: ['kaede_ember'],
      tier: 1,
      column: 'left',
      accentHex: '#f97316',
    },
    {
      id: 'kaede_cleave',
      characterId: 'kaede',
      name: 'Titan Cleave',
      description: '+22% Heavy Sword Attack damage and wider impact shockwave per rank.',
      maxRank: 3,
      costPerRank: 1,
      requires: ['kaede_ember'],
      tier: 1,
      column: 'right',
      accentHex: '#facc15',
    },
    {
      id: 'kaede_cinder',
      characterId: 'kaede',
      name: 'Scorched Earth',
      description: 'Flame Breathing erupts an extra fire blast around nearby demons (+30 dmg/rank).',
      maxRank: 2,
      costPerRank: 2,
      requires: ['kaede_inferno'],
      tier: 2,
      column: 'left',
      accentHex: '#ef4444',
    },
    {
      id: 'kaede_vampiric',
      characterId: 'kaede',
      name: 'Ashen Leech',
      description: 'Defeating any demon restores +8 HP per rank.',
      maxRank: 2,
      costPerRank: 2,
      requires: ['kaede_cleave'],
      tier: 2,
      column: 'right',
      accentHex: '#fb7185',
    },
    {
      id: 'kaede_ult_sun',
      characterId: 'kaede',
      name: 'Sun Halo: Crimson Nova',
      description: 'Ultimate: Flame Breathing hurls 4 blazing fireballs in all directions.',
      maxRank: 1,
      costPerRank: 3,
      requires: ['kaede_cinder', 'kaede_vampiric'],
      tier: 3,
      column: 'center',
      isCapstone: true,
      accentHex: '#f97316',
    },
  ],

  sora: [
    {
      id: 'sora_spark',
      characterId: 'sora',
      name: 'Static Reflex',
      description: '+0.8 Move Speed and -10% Dash cooldown per rank.',
      maxRank: 3,
      costPerRank: 1,
      tier: 0,
      column: 'center',
      accentHex: '#facc15',
    },
    {
      id: 'sora_thunder',
      characterId: 'sora',
      name: 'Godspeed Flash',
      description: '+25% Thunder Breathing damage and longer lightning stun per rank.',
      maxRank: 3,
      costPerRank: 1,
      requires: ['sora_spark'],
      tier: 1,
      column: 'left',
      accentHex: '#eab308',
    },
    {
      id: 'sora_tempest',
      characterId: 'sora',
      name: 'Razor Gale',
      description: '+22% Wind Breathing and Katana combo damage per rank.',
      maxRank: 3,
      costPerRank: 1,
      requires: ['sora_spark'],
      tier: 1,
      column: 'right',
      accentHex: '#34d399',
    },
    {
      id: 'sora_chain',
      characterId: 'sora',
      name: 'Bolt Aftershock',
      description: 'Thunder Breathing blasts extra shockwaves at the end of your flash (+28 dmg/rank).',
      maxRank: 2,
      costPerRank: 2,
      requires: ['sora_thunder'],
      tier: 2,
      column: 'left',
      accentHex: '#fde047',
    },
    {
      id: 'sora_phantom',
      characterId: 'sora',
      name: 'Phantom Step',
      description: 'Dashing fires a razor wind crescent at nearby demons (+24 dmg/rank).',
      maxRank: 2,
      costPerRank: 2,
      requires: ['sora_tempest'],
      tier: 2,
      column: 'right',
      accentHex: '#6ee7b7',
    },
    {
      id: 'sora_ult_godspeed',
      characterId: 'sora',
      name: '7th Form: Thunder God',
      description: 'Ultimate: All Breathing Techniques cost -10 Spirit and trigger an extra wind blast.',
      maxRank: 1,
      costPerRank: 3,
      requires: ['sora_chain', 'sora_phantom'],
      tier: 3,
      column: 'center',
      isCapstone: true,
      accentHex: '#facc15',
    },
  ],
};

const STORAGE_KEY = 'demon_hunter_final_strike_progression_v1';

export function createInitialProgression(): SkillProgressionState {
  return {
    skillPoints: 2, // Start with 2 SP so players can unlock their first skill right away
    totalSpEarned: 2,
    unlockedRanks: {
      renji: {},
      kaede: {},
      sora: {},
    },
    clearedLevels: [],
  };
}

export function loadProgression(): SkillProgressionState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialProgression();
    const parsed = JSON.parse(raw) as Partial<SkillProgressionState>;
    return {
      skillPoints: typeof parsed.skillPoints === 'number' ? parsed.skillPoints : 2,
      totalSpEarned: typeof parsed.totalSpEarned === 'number' ? parsed.totalSpEarned : 2,
      unlockedRanks: {
        renji: parsed.unlockedRanks?.renji || {},
        kaede: parsed.unlockedRanks?.kaede || {},
        sora: parsed.unlockedRanks?.sora || {},
      },
      clearedLevels: Array.isArray(parsed.clearedLevels) ? parsed.clearedLevels : [],
    };
  } catch {
    return createInitialProgression();
  }
}

export function saveProgression(state: SkillProgressionState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function getSkillRank(
  state: SkillProgressionState,
  characterId: CharacterId,
  nodeId: string
): number {
  return state.unlockedRanks[characterId]?.[nodeId] || 0;
}

export function isSkillUnlocked(
  state: SkillProgressionState,
  node: SkillNodeDef
): boolean {
  if (!node.requires || node.requires.length === 0) return true;
  return node.requires.some((reqId) => getSkillRank(state, node.characterId, reqId) > 0);
}

export function canUpgradeSkill(
  state: SkillProgressionState,
  node: SkillNodeDef
): boolean {
  const rank = getSkillRank(state, node.characterId, node.id);
  if (rank >= node.maxRank) return false;
  if (state.skillPoints < node.costPerRank) return false;
  return isSkillUnlocked(state, node);
}
