import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Flame,
  Shield,
  Sword,
  Waves,
  Wind,
  Zap,
} from 'lucide-react';
import { BreathingStyle } from '../game/types';

export type TouchAction =
  | 'left'
  | 'right'
  | 'forward'
  | 'backward'
  | 'jump'
  | 'attack'
  | 'heavy'
  | 'special'
  | 'dodge';

interface MobileControlsProps {
  breathingStyle: BreathingStyle;
  spirit: number;
  specialCost: number;
  onActionStart: (action: TouchAction) => void;
  onActionEnd: (action: TouchAction) => void;
}

export function MobileControls({
  breathingStyle,
  spirit,
  specialCost,
  onActionStart,
  onActionEnd,
}: MobileControlsProps) {
  const specialReady = spirit >= specialCost;

  const bindTouch = (action: TouchAction) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      onActionStart(action);
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      onActionEnd(action);
    },
    onPointerCancel: (e: React.PointerEvent) => {
      e.preventDefault();
      onActionEnd(action);
    },
  });

  const renderSpecialIcon = () => {
    if (breathingStyle === 'water') return <Waves className="h-4 w-4" />;
    if (breathingStyle === 'flame') return <Flame className="h-4 w-4" />;
    if (breathingStyle === 'thunder') return <Zap className="h-4 w-4" />;
    return <Wind className="h-4 w-4" />;
  };

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between p-3 sm:p-5 touch-none">
      <div className="pointer-events-auto grid grid-cols-3 gap-1.5">
        <div />
        <button
          type="button"
          aria-label="Move Forward"
          {...bindTouch('forward')}
          className="flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-xl border border-slate-600/80 bg-[#090d16]/90 text-slate-100 active:scale-95 active:bg-slate-700 touch-none"
        >
          <ArrowUp className="h-5 w-5" />
        </button>
        <div />
        <button
          type="button"
          aria-label="Move Left"
          {...bindTouch('left')}
          className="flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-xl border border-slate-600/80 bg-[#090d16]/90 text-slate-100 active:scale-95 active:bg-slate-700 touch-none"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <button
          type="button"
          aria-label="Move Backward"
          {...bindTouch('backward')}
          className="flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-xl border border-slate-600/80 bg-[#090d16]/90 text-slate-100 active:scale-95 active:bg-slate-700 touch-none"
        >
          <ArrowDown className="h-5 w-5" />
        </button>
        <button
          type="button"
          aria-label="Move Right"
          {...bindTouch('right')}
          className="flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-xl border border-slate-600/80 bg-[#090d16]/90 text-slate-100 active:scale-95 active:bg-slate-700 touch-none"
        >
          <ArrowRight className="h-5 w-5" />
        </button>
      </div>

      <div className="pointer-events-auto grid grid-cols-3 gap-2">
        <button
          type="button"
          aria-label="Jump"
          {...bindTouch('jump')}
          className="flex h-12 w-14 sm:h-14 sm:w-16 flex-col items-center justify-center rounded-xl border border-slate-600/80 bg-[#090d16]/90 text-slate-100 active:scale-95 active:bg-slate-700 touch-none"
        >
          <ArrowUp className="h-4 w-4" />
          <span className="text-[10px] font-semibold">Jump</span>
        </button>

        <button
          type="button"
          aria-label="Heavy Attack"
          {...bindTouch('heavy')}
          className="flex h-12 w-14 sm:h-14 sm:w-16 flex-col items-center justify-center rounded-xl border border-amber-500/60 bg-amber-950/85 text-amber-200 active:scale-95 active:bg-amber-800 touch-none"
        >
          <Zap className="h-4 w-4" />
          <span className="text-[10px] font-semibold">Heavy</span>
        </button>

        <button
          type="button"
          aria-label="Special Attack"
          {...bindTouch('special')}
          className={`flex h-12 w-14 sm:h-14 sm:w-16 flex-col items-center justify-center rounded-xl border active:scale-95 touch-none ${
            specialReady
              ? 'border-sky-400/70 bg-sky-950/90 text-sky-200 active:bg-sky-800'
              : 'border-slate-700 bg-slate-900/85 text-slate-500'
          }`}
        >
          {renderSpecialIcon()}
          <span className="text-[10px] font-semibold">Special</span>
        </button>

        <button
          type="button"
          aria-label="Dodge"
          {...bindTouch('dodge')}
          className="flex h-12 w-14 sm:h-14 sm:w-16 flex-col items-center justify-center rounded-xl border border-emerald-500/60 bg-emerald-950/85 text-emerald-200 active:scale-95 active:bg-emerald-800 touch-none"
        >
          <Shield className="h-4 w-4" />
          <span className="text-[10px] font-semibold">Dodge</span>
        </button>

        <button
          type="button"
          aria-label="Attack"
          {...bindTouch('attack')}
          className="col-span-2 flex h-12 sm:h-14 items-center justify-center gap-1.5 rounded-xl border border-rose-500/70 bg-rose-950/90 px-4 text-rose-100 active:scale-95 active:bg-rose-800 touch-none"
        >
          <Sword className="h-5 w-5" />
          <span className="text-xs font-bold">Attack</span>
        </button>
      </div>
    </div>
  );
}
