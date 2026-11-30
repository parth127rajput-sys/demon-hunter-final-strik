/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { GameOverlays } from './components/GameOverlays';
import { MobileControls, TouchAction } from './components/MobileControls';
import { SkillTreeModal } from './components/SkillTreeModal';
import { soundEngine } from './game/audio';
import { GameEngine3D } from './game/engine3d';
import { createInitialProgression } from './game/skillTrees';
import {
  BreathingStyle,
  CharacterId,
  HudSnapshot,
  InputState3D,
  SPECIAL_COST,
  SkillProgressionState,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  screen: 'TITLE_MENU',
  levelId: 1,
  levelName: 'Midnight Cedar Shrine',
  totalLevels: 3,
  characterId: 'renji',
  characterName: 'Renji Tachibana',
  hp: 140,
  maxHp: 140,
  spirit: 100,
  maxSpirit: 100,
  specialCost: SPECIAL_COST,
  breathingStyle: 'water',
  score: 0,
  skillPoints: 2,
  wave: 1,
  totalWaves: 5,
  isBossWave: false,
  bossName: 'Gozu, Iron Juggernaut',
  bossHp: 0,
  bossMaxHp: 480,
  combo: 0,
  maxCombo: 0,
  enemiesKilled: 0,
  enemiesRemaining: 0,
  bannerText: '',
  bannerSubtext: '',
  bannerAlpha: 0,
  elapsedSeconds: 0,
  enemyBars: [],
  floatingTexts: [],
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine3D | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [progression, setProgression] = useState<SkillProgressionState>(() =>
    createInitialProgression()
  );
  const [selectedChar, setSelectedChar] = useState<CharacterId>('renji');
  const [selectedLevel, setSelectedLevel] = useState<number>(1);
  const [skillTreeOpen, setSkillTreeOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [showTouchControls, setShowTouchControls] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 900;
  });

  const heldKeysRef = useRef({
    left: false,
    right: false,
    forward: false,
    backward: false,
    attack: false,
  });

  const edgePressRef = useRef<{
    jump: boolean;
    attack: boolean;
    heavy: boolean;
    special: boolean;
    dodge: boolean;
    switchStyle: boolean;
    selectStyleIndex: number | null;
  }>({
    jump: false,
    attack: false,
    heavy: false,
    special: false,
    dodge: false,
    switchStyle: false,
    selectStyleIndex: null,
  });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const getInput = (): InputState3D => {
      const h = heldKeysRef.current;
      const e = edgePressRef.current;
      const moveX = (h.right ? 1 : 0) - (h.left ? 1 : 0);
      const moveZ = (h.backward ? 1 : 0) - (h.forward ? 1 : 0);

      const snapshot: InputState3D = {
        moveX,
        moveZ,
        jumpPressed: e.jump,
        attackPressed: e.attack,
        attackHeld: h.attack,
        heavyPressed: e.heavy,
        specialPressed: e.special,
        dodgePressed: e.dodge,
        switchStylePressed: e.switchStyle,
        selectStyleIndex: e.selectStyleIndex,
      };

      e.jump = false;
      e.attack = false;
      e.heavy = false;
      e.special = false;
      e.dodge = false;
      e.switchStyle = false;
      e.selectStyleIndex = null;
      return snapshot;
    };

    const engine = new GameEngine3D(container, getInput, setHud, setProgression);
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleOpenSkillTree = useCallback(() => {
    if (engineRef.current && engineRef.current.screen === 'PLAYING') {
      engineRef.current.togglePause();
    }
    setSkillTreeOpen(true);
  }, []);

  const handleCloseSkillTree = useCallback(() => {
    setSkillTreeOpen(false);
    if (engineRef.current && engineRef.current.screen === 'PAUSED') {
      engineRef.current.togglePause();
    }
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) {
        if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
        return;
      }
      const code = e.code;
      const key = e.key.toLowerCase();

      if (key === 't') {
        e.preventDefault();
        setSkillTreeOpen((prev) => {
          const next = !prev;
          if (next && engineRef.current?.screen === 'PLAYING') {
            engineRef.current.togglePause();
          } else if (!next && engineRef.current?.screen === 'PAUSED') {
            engineRef.current.togglePause();
          }
          return next;
        });
        return;
      }

      if (code === 'ArrowLeft' || key === 'a') {
        e.preventDefault();
        heldKeysRef.current.left = true;
      } else if (code === 'ArrowRight' || key === 'd') {
        e.preventDefault();
        heldKeysRef.current.right = true;
      } else if (code === 'ArrowUp' || key === 'w') {
        e.preventDefault();
        heldKeysRef.current.forward = true;
      } else if (code === 'ArrowDown' || key === 's') {
        e.preventDefault();
        heldKeysRef.current.backward = true;
      } else if (code === 'Space') {
        e.preventDefault();
        edgePressRef.current.jump = true;
      } else if (key === 'j') {
        if (e.shiftKey) {
          edgePressRef.current.heavy = true;
        } else {
          heldKeysRef.current.attack = true;
          edgePressRef.current.attack = true;
        }
      } else if (key === 'u' || key === 'h') {
        edgePressRef.current.heavy = true;
      } else if (key === 'k') {
        edgePressRef.current.special = true;
      } else if (key === 'l') {
        edgePressRef.current.dodge = true;
      } else if (key === 'q') {
        edgePressRef.current.switchStyle = true;
      } else if (key === '1' || key === '2' || key === '3' || key === '4') {
        edgePressRef.current.selectStyleIndex = Number(key) - 1;
      } else if (code === 'Escape' || key === 'p') {
        if (skillTreeOpen) {
          handleCloseSkillTree();
        } else {
          engineRef.current?.togglePause();
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      const key = e.key.toLowerCase();

      if (code === 'ArrowLeft' || key === 'a') heldKeysRef.current.left = false;
      else if (code === 'ArrowRight' || key === 'd') heldKeysRef.current.right = false;
      else if (code === 'ArrowUp' || key === 'w') heldKeysRef.current.forward = false;
      else if (code === 'ArrowDown' || key === 's') heldKeysRef.current.backward = false;
      else if (key === 'j') heldKeysRef.current.attack = false;
    };

    const handleBlur = () => {
      heldKeysRef.current.left = false;
      heldKeysRef.current.right = false;
      heldKeysRef.current.forward = false;
      heldKeysRef.current.backward = false;
      heldKeysRef.current.attack = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [skillTreeOpen, handleCloseSkillTree]);

  const handleSelectCharacter = useCallback((id: CharacterId) => {
    setSelectedChar(id);
    engineRef.current?.selectCharacter(id);
  }, []);

  const handleSelectLevel = useCallback((lvlId: number) => {
    setSelectedLevel(lvlId);
    engineRef.current?.selectLevel(lvlId);
  }, []);

  const handlePlay = useCallback(() => {
    engineRef.current?.startNewGame(selectedChar, selectedLevel);
  }, [selectedChar, selectedLevel]);

  const handleNextLevel = useCallback(() => {
    const nextLvl = hud.levelId + 1;
    setSelectedLevel(nextLvl);
    engineRef.current?.startNextLevel();
  }, [hud.levelId]);

  const handleRestart = useCallback(() => {
    engineRef.current?.startNewGame(selectedChar, hud.screen === 'TITLE_MENU' ? selectedLevel : hud.levelId);
  }, [selectedChar, selectedLevel, hud.levelId, hud.screen]);

  const handleTogglePause = useCallback(() => {
    engineRef.current?.togglePause();
  }, []);

  const handleMainMenu = useCallback(() => {
    engineRef.current?.returnToMenu();
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  const handleSelectBreathing = useCallback((style: BreathingStyle) => {
    engineRef.current?.setBreathingStyle(style);
  }, []);

  const handleUpgradeSkill = useCallback((nodeId: string) => {
    engineRef.current?.upgradeSkill(nodeId);
  }, []);

  const handleResetCharacterSkills = useCallback((charId: CharacterId) => {
    engineRef.current?.resetCharacterSkills(charId);
  }, []);

  const handleTouchStart = useCallback((action: TouchAction) => {
    if (action === 'left') heldKeysRef.current.left = true;
    else if (action === 'right') heldKeysRef.current.right = true;
    else if (action === 'forward') heldKeysRef.current.forward = true;
    else if (action === 'backward') heldKeysRef.current.backward = true;
    else if (action === 'jump') edgePressRef.current.jump = true;
    else if (action === 'attack') {
      heldKeysRef.current.attack = true;
      edgePressRef.current.attack = true;
    } else if (action === 'heavy') edgePressRef.current.heavy = true;
    else if (action === 'special') edgePressRef.current.special = true;
    else if (action === 'dodge') edgePressRef.current.dodge = true;
  }, []);

  const handleTouchEnd = useCallback((action: TouchAction) => {
    if (action === 'left') heldKeysRef.current.left = false;
    else if (action === 'right') heldKeysRef.current.right = false;
    else if (action === 'forward') heldKeysRef.current.forward = false;
    else if (action === 'backward') heldKeysRef.current.backward = false;
    else if (action === 'attack') heldKeysRef.current.attack = false;
  }, []);

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#06090f]">
      {/* Isolated WebGL Mount Container */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Active Gameplay HUD & 3D World-Projected Bars */}
      {hud.screen !== 'TITLE_MENU' && (
        <GameHUD
          hud={hud}
          muted={muted}
          showTouchControls={showTouchControls}
          onToggleMute={handleToggleMute}
          onToggleTouchControls={() => setShowTouchControls((v) => !v)}
          onSelectBreathing={handleSelectBreathing}
          onOpenSkillTree={handleOpenSkillTree}
          onRestart={handleRestart}
          onTogglePause={handleTogglePause}
        />
      )}

      {/* Mobile / Touch Controls */}
      {hud.screen === 'PLAYING' && showTouchControls && (
        <MobileControls
          breathingStyle={hud.breathingStyle}
          spirit={hud.spirit}
          specialCost={hud.specialCost}
          onActionStart={handleTouchStart}
          onActionEnd={handleTouchEnd}
        />
      )}

      {/* Subtle Desktop Controls Bar */}
      {hud.screen === 'PLAYING' && !showTouchControls && (
        <div className="pointer-events-none absolute bottom-3 left-1/2 z-10 -translate-x-1/2 rounded-md border border-slate-800 bg-[#090d16]/85 px-3.5 py-1 text-[11px] text-slate-300 hidden md:block whitespace-nowrap">
          Arrows / WASD Move · Space Jump · J Attack · Hold J / U Heavy · K Special · L Dodge · Q or 1–4 Technique · T Skills
        </div>
      )}

      {/* Title Menu, Pause, Level Clear, Game Over, Victory */}
      <GameOverlays
        hud={hud}
        selectedCharacter={selectedChar}
        selectedLevel={selectedLevel}
        progression={progression}
        onSelectCharacter={handleSelectCharacter}
        onSelectLevel={handleSelectLevel}
        onOpenSkillTree={handleOpenSkillTree}
        onPlay={handlePlay}
        onNextLevel={handleNextLevel}
        onRestart={handleRestart}
        onResume={handleTogglePause}
        onMainMenu={handleMainMenu}
      />

      {/* Character Skill Tree Modal */}
      <SkillTreeModal
        open={skillTreeOpen}
        activeCharacter={selectedChar}
        progression={progression}
        onSelectCharacter={handleSelectCharacter}
        onUpgradeSkill={handleUpgradeSkill}
        onResetCharacterSkills={handleResetCharacterSkills}
        onClose={handleCloseSkillTree}
      />
    </main>
  );
}
