import {
  Flame,
  Gamepad2,
  GitBranch,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  Waves,
  Wind,
  Zap,
} from 'lucide-react';
import { BREATHING_TECHNIQUES, TECHNIQUE_ORDER } from '../game/characters';
import { BreathingStyle, HudSnapshot } from '../game/types';

interface GameHUDProps {
  hud: HudSnapshot;
  muted: boolean;
  showTouchControls: boolean;
  onToggleMute: () => void;
  onToggleTouchControls: () => void;
  onSelectBreathing: (style: BreathingStyle) => void;
  onOpenSkillTree: () => void;
  onRestart: () => void;
  onTogglePause: () => void;
}

export function GameHUD({
  hud,
  muted,
  showTouchControls,
  onToggleMute,
  onToggleTouchControls,
  onSelectBreathing,
  onOpenSkillTree,
  onRestart,
  onTogglePause,
}: GameHUDProps) {
  const hpPercent = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const spiritPercent = Math.max(0, Math.min(100, (hud.spirit / hud.maxSpirit) * 100));
  const specialReady = hud.spirit >= hud.specialCost;
  const bossPercent =
    hud.bossMaxHp > 0 ? Math.max(0, Math.min(100, (hud.bossHp / hud.bossMaxHp) * 100)) : 0;
  const isLowHp = hpPercent <= 30;

  const renderTechniqueIcon = (style: BreathingStyle) => {
    if (style === 'water') return <Waves className="h-3.5 w-3.5" />;
    if (style === 'flame') return <Flame className="h-3.5 w-3.5" />;
    if (style === 'thunder') return <Zap className="h-3.5 w-3.5" />;
    return <Wind className="h-3.5 w-3.5" />;
  };

  return (
    <>
      {/* 3D World-Projected Enemy Health Bars & Floating Damage Numbers */}
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {hud.enemyBars.map((bar) => {
          const pct = Math.max(0, Math.min(100, (bar.hp / bar.maxHp) * 100));
          return (
            <div
              key={bar.id}
              className="absolute -translate-x-1/2 -translate-y-full"
              style={{ left: `${bar.xPercent}%`, top: `${bar.yPercent}%` }}
            >
              <div className="mb-0.5 text-center text-[10px] font-semibold text-slate-200 drop-shadow whitespace-nowrap">
                {bar.name}
              </div>
              <div className="h-1.5 w-16 overflow-hidden rounded-sm border border-slate-900 bg-slate-950/90">
                <div
                  className={`h-full ${
                    bar.shocked
                      ? 'bg-amber-400'
                      : bar.burning
                        ? 'bg-orange-500'
                        : bar.slowed
                          ? 'bg-sky-400'
                          : 'bg-rose-500'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}

        {hud.floatingTexts.map((ft) => (
          <div
            key={ft.id}
            className="absolute -translate-x-1/2 -translate-y-1/2 font-bold drop-shadow-[0_2px_3px_rgba(0,0,0,0.95)] whitespace-nowrap"
            style={{
              left: `${ft.xPercent}%`,
              top: `${ft.yPercent}%`,
              color: ft.color,
              opacity: ft.alpha,
              fontSize: `${Math.round(15 * ft.scale)}px`,
            }}
          >
            {ft.text}
          </div>
        ))}
      </div>

      {/* Top HUD Bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col gap-2 p-3 sm:p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          {/* Left: Character Health, Spirit & 4 Breathing Technique Selector */}
          <div className="pointer-events-auto flex flex-col gap-1.5 rounded-lg border border-slate-700/80 bg-[#090d16]/90 px-3.5 py-2.5 min-w-[235px] sm:min-w-[285px]">
            <div className="flex items-center justify-between text-xs font-medium text-slate-200">
              <span>{hud.characterName}</span>
              <span className="font-mono-num text-slate-300">
                HP {hud.hp}/{hud.maxHp} {isLowHp ? '· LOW' : ''}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-sm bg-slate-800">
              <div
                className={`h-full transition-all duration-150 ${
                  isLowHp ? 'bg-rose-500' : 'bg-emerald-500'
                }`}
                style={{ width: `${hpPercent}%` }}
              />
            </div>

            <div className="mt-0.5 flex items-center justify-between text-[11px] text-slate-300">
              <span>{BREATHING_TECHNIQUES[hud.breathingStyle].name}</span>
              <span className="font-mono-num">
                Spirit {hud.spirit}/{hud.maxSpirit} ({hud.specialCost})
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-sm bg-slate-800">
              <div
                className="h-full transition-all duration-100"
                style={{
                  width: `${spiritPercent}%`,
                  backgroundColor: specialReady
                    ? BREATHING_TECHNIQUES[hud.breathingStyle].colorHex
                    : '#64748b',
                }}
              />
            </div>

            <div className="mt-1 grid grid-cols-4 gap-1">
              {TECHNIQUE_ORDER.map((style, idx) => {
                const active = hud.breathingStyle === style;
                const tech = BREATHING_TECHNIQUES[style];
                return (
                  <button
                    key={style}
                    type="button"
                    onClick={() => onSelectBreathing(style)}
                    title={`${tech.name} (${idx + 1})`}
                    className={`inline-flex items-center justify-center gap-1 rounded px-1.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-slate-700 text-white border border-slate-400'
                        : 'bg-slate-900/90 text-slate-400 border border-slate-800 hover:text-slate-200'
                    }`}
                    style={active ? { borderColor: tech.colorHex, color: tech.colorHex } : undefined}
                  >
                    {renderTechniqueIcon(style)}
                    <span className="capitalize">{style}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Center: Level, Wave & Combo Status */}
          <div className="flex flex-col items-center gap-0.5 rounded-lg border border-slate-700/80 bg-[#090d16]/90 px-4 py-2">
            <div className="text-[11px] font-medium text-slate-400 whitespace-nowrap">
              Level {hud.levelId}/{hud.totalLevels} ·{' '}
              {hud.isBossWave ? 'Boss Battle' : `Wave ${hud.wave}/${hud.totalWaves}`}
            </div>
            <div className="font-display text-sm sm:text-base font-bold tracking-wide text-slate-100 whitespace-nowrap">
              {hud.isBossWave ? hud.bossName : `${hud.enemiesRemaining} Demons Left`}
            </div>
            {hud.combo > 1 && (
              <div className="font-mono-num text-xs font-bold text-amber-400">
                {hud.combo} Hit Combo
              </div>
            )}
          </div>

          {/* Right: Score, Skill Tree & Controls */}
          <div className="pointer-events-auto flex items-center gap-2 rounded-lg border border-slate-700/80 bg-[#090d16]/90 px-3 py-2">
            <div className="pr-2 text-right">
              <div className="text-[11px] font-medium text-slate-400">Score</div>
              <div className="font-mono-num text-base sm:text-lg font-bold text-slate-100">
                {hud.score.toLocaleString()}
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenSkillTree}
              title="Open Skill Tree (T)"
              className="inline-flex h-10 items-center gap-1.5 rounded-md border border-amber-500/50 bg-amber-950/60 px-2.5 text-xs font-bold text-amber-200 transition-colors hover:bg-amber-900/70 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <GitBranch className="h-3.5 w-3.5" />
              <span className="font-mono-num">Skills · {hud.skillPoints} SP</span>
            </button>

            <button
              type="button"
              onClick={onToggleTouchControls}
              aria-label="Toggle on-screen controls"
              title="Toggle Mobile Controls"
              className={`inline-flex h-10 w-10 items-center justify-center rounded-md border transition-colors cursor-pointer ${
                showTouchControls
                  ? 'border-sky-400/50 bg-sky-500/20 text-sky-200'
                  : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <Gamepad2 className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              title={muted ? 'Unmute' : 'Mute'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-slate-700 bg-slate-800 text-slate-300 transition-colors hover:bg-slate-700 cursor-pointer"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={onTogglePause}
              aria-label={hud.screen === 'PAUSED' ? 'Resume game' : 'Pause game'}
              title={hud.screen === 'PAUSED' ? 'Resume' : 'Pause'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-slate-700 bg-slate-800 text-slate-300 transition-colors hover:bg-slate-700 cursor-pointer"
            >
              {hud.screen === 'PAUSED' ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={onRestart}
              className="inline-flex h-10 items-center gap-1.5 rounded-md border border-rose-500/40 bg-rose-900/40 px-3 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-800/60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Restart</span>
            </button>
          </div>
        </div>

        {/* Boss Health Bar */}
        {hud.bossHp > 0 && (
          <div className="mx-auto w-full max-w-xl rounded-lg border border-rose-500/50 bg-[#090d16]/90 px-4 py-2">
            <div className="mb-1 flex items-center justify-between text-xs font-semibold">
              <span className="font-display text-rose-200 tracking-wide">{hud.bossName}</span>
              <span className="font-mono-num text-rose-300">
                {hud.bossHp} / {hud.bossMaxHp}
              </span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-sm bg-slate-900">
              <div
                className="h-full bg-gradient-to-r from-rose-700 via-red-500 to-amber-400 transition-all duration-100"
                style={{ width: `${bossPercent}%` }}
              />
            </div>
          </div>
        )}

        {/* Wave Announcement Banner */}
        {hud.bannerAlpha > 0.05 && (
          <div
            className="mx-auto mt-2 text-center transition-opacity duration-150"
            style={{ opacity: hud.bannerAlpha }}
          >
            <div className="inline-block rounded-lg border border-slate-600/60 bg-[#090d16]/90 px-6 py-2.5">
              <div className="font-display text-lg sm:text-2xl font-bold text-slate-100">
                {hud.bannerText}
              </div>
              <div className="text-xs sm:text-sm text-slate-300">{hud.bannerSubtext}</div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
