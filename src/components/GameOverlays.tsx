import { ArrowRight, CheckCircle2, GitBranch, Play, RotateCcw, Sword, Trophy } from 'lucide-react';
import { CHARACTER_LIST } from '../game/characters';
import { LEVELS, getLevelDef } from '../game/levels';
import { CharacterId, HudSnapshot, SkillProgressionState } from '../game/types';

interface GameOverlaysProps {
  hud: HudSnapshot;
  selectedCharacter: CharacterId;
  selectedLevel: number;
  progression: SkillProgressionState;
  onSelectCharacter: (id: CharacterId) => void;
  onSelectLevel: (levelId: number) => void;
  onOpenSkillTree: () => void;
  onPlay: () => void;
  onNextLevel: () => void;
  onRestart: () => void;
  onResume: () => void;
  onMainMenu: () => void;
}

export function GameOverlays({
  hud,
  selectedCharacter,
  selectedLevel,
  progression,
  onSelectCharacter,
  onSelectLevel,
  onOpenSkillTree,
  onPlay,
  onNextLevel,
  onRestart,
  onResume,
  onMainMenu,
}: GameOverlaysProps) {
  if (hud.screen === 'PLAYING') {
    return null;
  }

  if (hud.screen === 'TITLE_MENU') {
    return (
      <div className="absolute inset-0 z-30 flex items-center justify-center overflow-y-auto bg-gradient-to-t from-[#090d16]/95 via-[#090d16]/75 to-[#090d16]/55 p-4 sm:p-6">
        <div className="relative z-10 flex w-full max-w-5xl flex-col items-center text-center">
          <p className="text-xs sm:text-sm font-medium tracking-widest text-sky-300">
            3D Action RPG · 3 Realms · Unique Character Skill Trees
          </p>

          <h1 className="font-display mt-1.5 text-balance text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-50 drop-shadow-lg">
            Demon Hunter: Final Strike
          </h1>

          {/* 1. Character Selector */}
          <div className="mt-4 w-full text-left">
            <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-300">
              <span>1. Select Demon Slayer</span>
              <span className="font-mono-num text-amber-300">
                {progression.skillPoints} Skill Points Available
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {CHARACTER_LIST.map((char) => {
                const active = selectedCharacter === char.id;
                const spentRanks = Object.values(progression.unlockedRanks[char.id] || {}).reduce(
                  (a, b) => a + b,
                  0
                );
                return (
                  <button
                    key={char.id}
                    type="button"
                    onClick={() => onSelectCharacter(char.id)}
                    className={`flex flex-col justify-between rounded-lg border p-3 transition-colors cursor-pointer ${
                      active
                        ? 'border-rose-500 bg-[#131b2e]/95'
                        : 'border-slate-700/80 bg-[#090d16]/90 hover:border-slate-500'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm sm:text-base font-bold text-slate-100">
                          {char.name}
                        </span>
                        <span className="text-[11px] font-semibold text-amber-300">
                          {active ? 'Selected' : char.title}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] sm:text-xs text-slate-300 leading-relaxed">
                        {char.description}
                      </p>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between border-t border-slate-800 pt-2 text-[11px] font-mono-num text-slate-300">
                      <span>HP {char.maxHp}</span>
                      <span>SPD {char.moveSpeed.toFixed(1)}</span>
                      <span>Skills {spentRanks}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Level Selector */}
          <div className="mt-4 w-full text-left">
            <div className="mb-1.5 text-xs font-semibold text-slate-300">
              2. Select Campaign Level (5 Waves + Boss Each)
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {LEVELS.map((lvl) => {
                const active = selectedLevel === lvl.id;
                const cleared = progression.clearedLevels.includes(lvl.id);
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => onSelectLevel(lvl.id)}
                    className={`flex flex-col justify-between rounded-lg border p-3 transition-colors cursor-pointer ${
                      active
                        ? 'border-sky-400 bg-[#111c30]/95'
                        : 'border-slate-700/80 bg-[#090d16]/90 hover:border-slate-500'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-sky-300">Level {lvl.id}</span>
                        {cleared && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Cleared</span>
                          </span>
                        )}
                      </div>
                      <div className="font-display mt-0.5 text-sm font-bold text-slate-100">
                        {lvl.name}
                      </div>
                      <p className="mt-1 text-[11px] text-slate-300 leading-snug">
                        {lvl.description}
                      </p>
                    </div>
                    <div className="mt-2 border-t border-slate-800 pt-1.5 text-[11px] text-rose-300">
                      Boss: {lvl.bossName}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary Actions */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onPlay}
              className="inline-flex items-center gap-2.5 rounded-lg bg-rose-600 px-8 py-3 text-base font-bold text-white shadow-lg transition-transform duration-150 hover:bg-rose-500 active:scale-95 cursor-pointer whitespace-nowrap"
            >
              <Play className="h-5 w-5 fill-current" />
              <span>Play Level {selectedLevel}</span>
            </button>

            <button
              type="button"
              onClick={onOpenSkillTree}
              className="inline-flex items-center gap-2 rounded-lg border border-amber-500/50 bg-amber-950/60 px-6 py-3 text-sm font-bold text-amber-200 transition-colors hover:bg-amber-900/70 cursor-pointer whitespace-nowrap"
            >
              <GitBranch className="h-4 w-4" />
              <span>Skill Tree ({progression.skillPoints} SP)</span>
            </button>
          </div>

          {/* Controls Summary */}
          <div className="mt-4 rounded-lg border border-slate-800 bg-[#090d16]/90 px-4 py-2 text-[11px] sm:text-xs text-slate-300">
            Arrows / WASD Move · Space Jump · J Attack · Hold J / U Heavy · K Special · L Dodge ·
            Q / 1–4 Swap Technique · T Skill Tree
          </div>
        </div>
      </div>
    );
  }

  if (hud.screen === 'PAUSED') {
    return (
      <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#090d16]/85 p-4">
        <div className="w-full max-w-sm rounded-xl border border-slate-700 bg-[#0f1624] p-6 text-center shadow-2xl">
          <h2 className="font-display text-2xl font-bold text-slate-100">Game Paused</h2>
          <p className="mt-1 text-sm text-slate-400">
            Level {hud.levelId} · {hud.isBossWave ? 'Boss Battle' : `Wave ${hud.wave}/${hud.totalWaves}`} · Score {hud.score.toLocaleString()}
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-500 cursor-pointer"
            >
              <Play className="h-4 w-4" />
              <span>Resume</span>
            </button>
            <button
              type="button"
              onClick={onOpenSkillTree}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-amber-500/50 bg-amber-950/60 px-4 py-2.5 text-sm font-semibold text-amber-200 hover:bg-amber-900/70 cursor-pointer"
            >
              <GitBranch className="h-4 w-4" />
              <span>Skill Tree ({progression.skillPoints} SP)</span>
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Restart Level</span>
            </button>
            <button
              type="button"
              onClick={onMainMenu}
              className="inline-flex w-full items-center justify-center rounded-lg border border-slate-700/60 px-4 py-2 text-sm font-medium text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              Main Menu
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (hud.screen === 'LEVEL_CLEAR') {
    const lvlDef = getLevelDef(hud.levelId);
    const nextLvlDef = getLevelDef(hud.levelId + 1);
    return (
      <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#090d16]/88 p-4">
        <div className="w-full max-w-md rounded-xl border border-sky-500/40 bg-[#0f1624] p-6 sm:p-8 text-center shadow-2xl">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-sky-500/40 bg-sky-950/60">
            <CheckCircle2 className="h-6 w-6 text-sky-400" />
          </div>

          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-50">
            Level {hud.levelId} Cleared
          </h2>
          <p className="mt-1.5 text-sm text-slate-300">
            {lvlDef.bossName} has fallen! Earned +{lvlDef.clearBonusSp} bonus Skill Points.
          </p>

          <div className="mt-5 grid grid-cols-2 gap-3 rounded-lg border border-slate-800 bg-[#090d16] p-4 text-left">
            <div>
              <div className="text-xs text-slate-400">Current Score</div>
              <div className="font-mono-num text-xl font-bold text-slate-100">
                {hud.score.toLocaleString()}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Skill Points</div>
              <div className="font-mono-num text-xl font-bold text-amber-400">
                {progression.skillPoints} SP
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Next Realm</div>
              <div className="text-xs font-semibold text-sky-300">{nextLvlDef.name}</div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Demons Slain</div>
              <div className="font-mono-num text-base font-semibold text-slate-200">
                {hud.enemiesKilled}
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onNextLevel}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-rose-600 px-5 py-3 text-sm font-bold text-white hover:bg-rose-500 cursor-pointer"
            >
              <span>Advance to Level {hud.levelId + 1}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onOpenSkillTree}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-amber-500/50 bg-amber-950/60 px-5 py-2.5 text-sm font-bold text-amber-200 hover:bg-amber-900/70 cursor-pointer"
            >
              <GitBranch className="h-4 w-4" />
              <span>Upgrade Skill Tree ({progression.skillPoints} SP)</span>
            </button>
            <button
              type="button"
              onClick={onMainMenu}
              className="inline-flex w-full items-center justify-center rounded-lg border border-slate-700 bg-slate-800 px-5 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
            >
              Main Menu
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isVictory = hud.screen === 'VICTORY';
  const rank = hud.score >= 8500 ? 'S' : hud.score >= 5500 ? 'A' : 'B';

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#090d16]/88 p-4">
      <div className="w-full max-w-md rounded-xl border border-slate-700/80 bg-[#0f1624] p-6 sm:p-8 text-center shadow-2xl">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-slate-700 bg-slate-800">
          {isVictory ? (
            <Trophy className="h-6 w-6 text-amber-400" />
          ) : (
            <Sword className="h-6 w-6 text-rose-400" />
          )}
        </div>

        <h2 className="font-display text-3xl font-extrabold text-slate-50">
          {isVictory ? 'Victory: All Realms Cleansed' : 'Fallen in the Mist'}
        </h2>
        <p className="mt-1.5 text-sm text-slate-300">
          {isVictory
            ? `${hud.characterName} vanquished Kurokaze across all 3 haunted realms.`
            : `Fallen in Level ${hud.levelId} (${hud.levelName}) · Wave ${hud.wave}/${hud.totalWaves}.`}
        </p>

        <div className="mt-6 grid grid-cols-2 gap-3 rounded-lg border border-slate-800 bg-[#090d16] p-4 text-left">
          <div>
            <div className="text-xs text-slate-400">Final Score</div>
            <div className="font-mono-num text-xl font-bold text-slate-100">
              {hud.score.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">{isVictory ? 'Slayer Rank' : 'Skill Points'}</div>
            <div className="font-mono-num text-xl font-bold text-amber-400">
              {isVictory ? `Rank ${rank}` : `${progression.skillPoints} SP`}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Max Combo</div>
            <div className="font-mono-num text-base font-semibold text-slate-200">
              {hud.maxCombo} Hits
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Demons Slain</div>
            <div className="font-mono-num text-base font-semibold text-slate-200">
              {hud.enemiesKilled}
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onOpenSkillTree}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-amber-500/50 bg-amber-950/60 px-5 py-2.5 text-sm font-bold text-amber-200 hover:bg-amber-900/70 cursor-pointer"
          >
            <GitBranch className="h-4 w-4" />
            <span>Upgrade Skill Tree ({progression.skillPoints} SP)</span>
          </button>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={onRestart}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-rose-600 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-rose-500 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4" />
              <span>{isVictory ? 'Play Again' : 'Retry Level'}</span>
            </button>
            <button
              type="button"
              onClick={onMainMenu}
              className="inline-flex flex-1 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 px-5 py-3 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-700 cursor-pointer whitespace-nowrap"
            >
              Main Menu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
