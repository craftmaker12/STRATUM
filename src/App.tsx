import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { GameModals } from './components/GameModals';
import { StratumEngine } from './game/engine';
import { LEVELS } from './game/levels';
import { HudSnapshot } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  stageIndex: 0,
  stageCount: LEVELS.length,
  stageName: LEVELS[0].name,
  hp: 20,
  maxHp: 20,
  hearts: 5,
  maxHearts: 5,
  shardsCollected: 0,
  totalShards: LEVELS[0].shards.length,
  score: 0,
  combo: 0,
  elapsedSeconds: 0,
  dashReady: true,
  doubleJumpReady: true,
  muted: false,
  contextLost: false,
  boss: null,
};

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    navigator.maxTouchPoints > 0
  );
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<StratumEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [showJoystick, setShowJoystick] = useState<boolean>(() => detectTouchDevice());
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPortrait, setIsPortrait] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false,
  );
  const [forceLandscape, setForceLandscape] = useState(false);

  const rotatedLandscape = isPortrait && forceLandscape;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new StratumEngine(container, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    const updateOrientation = () => {
      const portrait = window.innerHeight > window.innerWidth;
      setIsPortrait(portrait);
      if (!portrait) {
        setForceLandscape(false);
      }
      requestAnimationFrame(() => {
        engineRef.current?.resize();
      });
    };

    const handleFsChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
      engineRef.current?.resize();
    };

    window.addEventListener('resize', updateOrientation);
    window.addEventListener('orientationchange', updateOrientation);
    document.addEventListener('fullscreenchange', handleFsChange);

    return () => {
      window.removeEventListener('resize', updateOrientation);
      window.removeEventListener('orientationchange', updateOrientation);
      document.removeEventListener('fullscreenchange', handleFsChange);
    };
  }, []);

  useEffect(() => {
    requestAnimationFrame(() => {
      engineRef.current?.resize();
    });
  }, [rotatedLandscape]);

  const tryLockLandscape = useCallback(async () => {
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Fullscreen may be blocked outside user gesture or in sandboxed iframes
    }
    try {
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (o: string) => Promise<void>;
      };
      if (orientation && typeof orientation.lock === 'function') {
        await orientation.lock('landscape');
      }
    } catch {
      // ScreenOrientation.lock is only allowed in fullscreen/PWA contexts
    }
  }, []);

  const handleEnableLandscape = useCallback(async () => {
    setForceLandscape(true);
    setShowJoystick(true);
    await tryLockLandscape();
  }, [tryLockLandscape]);

  const handleToggleFullscreen = useCallback(async () => {
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        // ignore
      }
    } else {
      await tryLockLandscape();
    }
  }, [tryLockLandscape]);

  const handleStart = useCallback(
    (stageIndex = 0) => {
      if (detectTouchDevice()) {
        setShowJoystick(true);
        void tryLockLandscape();
      }
      engineRef.current?.startGame(stageIndex);
    },
    [tryLockLandscape],
  );

  const handleTogglePause = useCallback(() => {
    engineRef.current?.togglePause();
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const handleRestart = useCallback(() => {
    engineRef.current?.restartStage();
  }, []);

  const handleNextStage = useCallback(() => {
    engineRef.current?.nextStage();
  }, []);

  const handleReturnTitle = useCallback(() => {
    engineRef.current?.returnToTitle();
  }, []);

  const handleTouchInput = useCallback(
    (axisX: number, jump: boolean, dash: boolean) => {
      engineRef.current?.setTouchInput(axisX, jump, dash);
    },
    [],
  );

  const stageWrapperStyle: React.CSSProperties = rotatedLandscape
    ? {
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vh',
        height: '100vw',
        transform: 'rotate(90deg) translateY(-100%)',
        transformOrigin: 'top left',
      }
    : {};

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#0e141f]">
      <div
        style={stageWrapperStyle}
        className={rotatedLandscape ? 'overflow-hidden bg-[#0e141f]' : 'relative h-full w-full'}
      >
        {/* Isolated WebGL Canvas Container */}
        <div
          ref={mountRef}
          className="absolute inset-0 h-full w-full"
          aria-label="3D Platformer Game Viewport"
        />

        {/* WebGL Context Lost Fallback */}
        {hud.contextLost && (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#0e141f] p-6 text-center">
            <div className="max-w-sm rounded-2xl border border-white/15 bg-[#121926] p-6">
              <h2 className="font-display text-xl font-bold text-[#f5f2eb]">
                Graphics Context Paused
              </h2>
              <p className="mt-2 text-sm text-[#cbbba2]">
                Waiting for the browser graphics context to restore, or reload to continue.
              </p>
            </div>
          </div>
        )}

        {/* Low-Occlusion Perimeter HUD + Virtual Joystick */}
        <GameHUD
          hud={hud}
          showJoystick={showJoystick}
          isFullscreen={isFullscreen}
          rotatedLandscape={rotatedLandscape}
          onToggleJoystick={() => setShowJoystick((v) => !v)}
          onToggleFullscreen={handleToggleFullscreen}
          onTogglePause={handleTogglePause}
          onToggleMute={handleToggleMute}
          onRestart={handleRestart}
          onTouchInput={handleTouchInput}
        />

        {/* Title Screen, Landscape Guard & State Modals */}
        <GameModals
          hud={hud}
          isPortrait={isPortrait}
          rotatedLandscape={rotatedLandscape}
          onEnableLandscape={handleEnableLandscape}
          onStart={handleStart}
          onResume={handleTogglePause}
          onNextStage={handleNextStage}
          onRestart={handleRestart}
          onReturnTitle={handleReturnTitle}
        />
      </div>
    </main>
  );
}
