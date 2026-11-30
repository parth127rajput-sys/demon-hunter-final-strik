import { Lock, RotateCcw, Sparkles, X } from 'lucide-react';
import { CHARACTER_LIST, PLAYABLE_CHARACTERS } from '../game/characters';
import {
  SKILL_TREES,
  canUpgradeSkill,
  getSkillRank,
  isSkillUnlocked,
} from '../game/skillTrees';
import { CharacterId, SkillNodeDef, SkillProgressionState } from '../game/types';

interface SkillTreeModalProps {
  open: boolean;
  activeCharacter: CharacterId;
  progression: SkillProgressionState;
  onSelectCharacter: (id: CharacterId) => void;
  onUpgradeSkill: (nodeId: string) => void;
  onResetCharacterSkills: (id: CharacterId) => void;
  onClose: () => void;
}

export function SkillTreeModal({
  open,
  activeCharacter,
  progression,
  onSelectCharacter,
  onUpgradeSkill,
  onResetCharacterSkills,
  onClose,
}: SkillTreeModalProps) {
  if (!open) return null;

  const nodes = SKILL_TREES[activeCharacter];
  const charDef = PLAYABLE_CHARACTERS[activeCharacter];

  const getNode = (tier: number, col: string) =>
    nodes.find((n) => n.tier === tier && n.column === col);

  const root = getNode(0, 'center');
  const left1 = getNode(1, 'left');
  const right1 = getNode(1, 'right');
  const left2 = getNode(2, 'left');
  const right2 = getNode(2, 'right');
  const ult = getNode(3, 'center');

  const renderNodeCard = (node: SkillNodeDef | undefined) => {
    if (!node) return <div />;
    const rank = getSkillRank(progression, activeCharacter, node.id);
    const unlocked = isSkillUnlocked(progression, node);
    const upgradable = canUpgradeSkill(progression, node);
    const maxed = rank >= node.maxRank;

    return (
      <div
        className={`relative flex flex-col justify-between rounded-lg border p-3 text-left transition-colors ${
          maxed
            ? 'border-amber-400/70 bg-[#151e32]'
            : rank > 0
              ? 'border-sky-400/60 bg-[#11192b]'
              : unlocked
                ? 'border-slate-600 bg-[#0d1424]'
                : 'border-slate-800 bg-[#080c16] opacity-70'
        }`}
      >
        <div>
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {!unlocked && <Lock className="h-3.5 w-3.5 shrink-0 text-slate-500" />}
              {node.isCapstone && unlocked && (
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              )}
              <span
                className="font-display text-xs sm:text-sm font-bold leading-snug"
                style={{ color: unlocked ? node.accentHex : '#94a3b8' }}
              >
                {node.name}
              </span>
            </div>
            <span className="font-mono-num shrink-0 text-[11px] font-semibold text-slate-300">
              {rank}/{node.maxRank}
            </span>
          </div>

          <p className="mt-1.5 text-[11px] sm:text-xs text-slate-300 leading-relaxed">
            {node.description}
          </p>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-800/90 pt-2">
          <span className="font-mono-num text-[11px] text-slate-400">
            {maxed ? 'Max Rank' : `Cost: ${node.costPerRank} SP`}
          </span>

          <button
            type="button"
            disabled={!upgradable}
            onClick={() => onUpgradeSkill(node.id)}
            className={`rounded px-2.5 py-1 text-[11px] font-bold transition-colors whitespace-nowrap ${
              maxed
                ? 'bg-amber-500/20 text-amber-300 cursor-default'
                : upgradable
                  ? 'bg-rose-600 text-white hover:bg-rose-500 cursor-pointer'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            {maxed ? 'Mastered' : rank > 0 ? 'Upgrade' : 'Unlock'}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center overflow-y-auto bg-[#06090f]/92 p-3 sm:p-6">
      <div className="flex max-h-[94dvh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-700 bg-[#0b111e] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-4 py-3 sm:px-6">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-slate-100">
              Slayer Skill Tree · {charDef.name}
            </h2>
            <p className="text-xs text-slate-400">
              Spend Skill Points earned from defeating demons to unlock passive boosts and technique
              upgrades.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="rounded-md border border-amber-500/40 bg-amber-950/40 px-3 py-1.5 text-xs font-semibold text-amber-300 font-mono-num whitespace-nowrap">
              {progression.skillPoints} SP Available
            </div>

            <button
              type="button"
              onClick={() => onResetCharacterSkills(activeCharacter)}
              title="Refund all spent Skill Points for this character"
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-700 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Skill Tree"
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Character Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-800 bg-[#080d18] px-4 py-2.5 sm:px-6">
          {CHARACTER_LIST.map((char) => {
            const active = char.id === activeCharacter;
            return (
              <button
                key={char.id}
                type="button"
                onClick={() => onSelectCharacter(char.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-rose-600 text-white'
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {char.name}
              </button>
            );
          })}
        </div>

        {/* Branching Tree Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto flex max-w-3xl flex-col gap-3">
            {/* Tier 0: Root Node */}
            <div className="mx-auto w-full max-w-sm">{renderNodeCard(root)}</div>

            {/* Connector lines Tier 0 -> Tier 1 */}
            <div className="mx-auto hidden h-5 w-1/2 border-x border-t border-slate-700 sm:block" />

            {/* Tier 1: Left & Right Branch */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {renderNodeCard(left1)}
              {renderNodeCard(right1)}
            </div>

            {/* Connector lines Tier 1 -> Tier 2 */}
            <div className="mx-auto hidden h-4 w-1/2 justify-between px-12 sm:flex">
              <div className="h-full w-px bg-slate-700" />
              <div className="h-full w-px bg-slate-700" />
            </div>

            {/* Tier 2: Advanced Technique Upgrades */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {renderNodeCard(left2)}
              {renderNodeCard(right2)}
            </div>

            {/* Connector lines Tier 2 -> Tier 3 Ultimate */}
            <div className="mx-auto hidden h-5 w-1/2 border-x border-b border-slate-700 sm:block" />

            {/* Tier 3: Ultimate Capstone */}
            <div className="mx-auto w-full max-w-md">{renderNodeCard(ult)}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
