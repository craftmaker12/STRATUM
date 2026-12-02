import React from 'react';
import {
  Gamepad2,
  Maximize2,
  Minimize2,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { HudSnapshot } from '../game/types';
import { VirtualJoystick } from './VirtualJoystick';

interface GameHUDProps {
  hud: HudSnapshot;
  showJoystick: boolean;
  isFullscreen: boolean;
  rotatedLandscape: boolean;
  onToggleJoystick: () => void;
  onToggleFullscreen: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onRestart: () => void;
  onTouchInput: (axisX: number, jump: boolean, dash: boolean) => void;
}

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  showJoystick,
  isFullscreen,
  rotatedLandscape,
  onToggleJoystick,
  onToggleFullscreen,
  onTogglePause,
  onToggleMute,
  onRestart,
  onTouchInput,
}) => {
  if (hud.phase === 'title') {
    return (
      <div className="pointer-events-none absolute inset-0 z-10 flex items-start justify-end gap-2 p-4 sm:p-5">
        <button
          type="button"
          onClick={onToggleJoystick}
          aria-label={showJoystick ? 'Hide virtual joystick' : 'Show virtual joystick'}
          title="Toggle Virtual Joystick"
          className={`pointer-events-auto flex h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
            showJoystick
              ? 'border-amber-400/60 bg-amber-400/20 text-amber-200'
              : 'border-white/15 bg-[#0e141f]/80 text-[#f5f2eb] hover:bg-[#1a2333]'
          }`}
        >
          <Gamepad2 className="h-4 w-4" />
          <span className="hidden sm:inline">Joystick</span>
        </button>

        <button
          type="button"
          onClick={onToggleFullscreen}
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter landscape fullscreen'}
          title="Landscape Fullscreen"
          className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-[#0e141f]/80 text-[#f5f2eb] transition-colors hover:bg-[#1a2333] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
        >
          {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
          className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-[#0e141f]/80 text-[#f5f2eb] transition-colors hover:bg-[#1a2333] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
        >
          {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>
      </div>
    );
  }

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-3 sm:p-5">
      {/* Top Perimeter Status Clusters */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: Stage, Integrity Hearts & Dash */}
        <div className="flex flex-col gap-1.5 rounded-xl border border-white/12 bg-[#0e141f]/80 px-3.5 py-2">
          <div className="flex items-center gap-2 text-xs text-[#cbbba2]">
            <span className="font-display font-bold tracking-wide text-[#f5f2eb]">
              {hud.stageName}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">
              {hud.stageIndex + 1}/{hud.stageCount}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1" aria-label={`Health: ${hud.hp} of ${hud.maxHp}`}>
              {Array.from({ length: hud.maxHearts }).map((_, idx) => {
                const active = idx < hud.hearts;
                return (
                  <svg
                    key={idx}
                    width="15"
                    height="15"
                    viewBox="0 0 20 20"
                    className="shrink-0"
                    aria-hidden="true"
                  >
                    <polygon
                      points="10,2 18,8 15,18 5,18 2,8"
                      fill={active ? '#f59e0b' : 'rgba(255,255,255,0.12)'}
                      stroke={active ? '#fde68a' : 'rgba(255,255,255,0.2)'}
                      strokeWidth="1.5"
                    />
                  </svg>
                );
              })}
              <span className="font-mono-num ml-1 text-xs font-bold text-[#f5f2eb]">
                {hud.hp}/{hud.maxHp}
              </span>
            </div>

            <span className="h-3.5 w-px bg-white/15" aria-hidden="true" />

            <div className="flex items-center gap-2 text-xs">
              <span className={hud.dashReady ? 'text-sky-300 font-medium' : 'text-slate-500'}>
                Dash {hud.dashReady ? 'Ready' : 'Cooldown'}
              </span>
              <span aria-hidden="true" className="text-white/20">/</span>
              <span className={hud.doubleJumpReady ? 'text-teal-300 font-medium' : 'text-slate-500'}>
                Air Jump
              </span>
            </div>
          </div>
        </div>

        {/* Top-Right: Shards, Score, Time & Utility Buttons */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-3 rounded-xl border border-white/12 bg-[#0e141f]/80 px-3.5 py-2 text-xs sm:text-sm">
            <div className="flex items-center gap-1.5">
              <svg width="13" height="17" viewBox="0 0 14 18" aria-hidden="true">
                <polygon points="7,1 13,9 7,17 1,9" fill="#38bdf8" stroke="#bae6fd" strokeWidth="1.2" />
              </svg>
              <span className="font-mono-num font-bold text-[#f5f2eb]">
                {hud.shardsCollected}/{hud.totalShards}
              </span>
            </div>

            <span className="h-4 w-px bg-white/15" aria-hidden="true" />

            <div className="flex items-baseline gap-1">
              <span className="font-mono-num font-bold text-[#f5f2eb]">
                {hud.score.toLocaleString()}
              </span>
              {hud.combo > 1 && (
                <span className="font-mono-num text-xs font-bold text-amber-400">
                  x{Math.min(hud.combo, 5)}
                </span>
              )}
            </div>

            <span className="hidden sm:inline h-4 w-px bg-white/15" aria-hidden="true" />

            <span className="hidden sm:inline font-mono-num text-xs text-[#cbbba2]">
              {formatTime(hud.elapsedSeconds)}
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleJoystick}
            aria-label={showJoystick ? 'Hide virtual joystick' : 'Show virtual joystick'}
            title="Toggle Virtual Joystick"
            className={`pointer-events-auto flex h-10 w-10 items-center justify-center rounded-xl border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
              showJoystick
                ? 'border-amber-400/60 bg-amber-400/20 text-amber-200'
                : 'border-white/12 bg-[#0e141f]/80 text-[#f5f2eb] hover:bg-[#1a2333]'
            }`}
          >
            <Gamepad2 className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen landscape'}
            title="Fullscreen"
            className="pointer-events-auto hidden sm:flex h-10 w-10 items-center justify-center rounded-xl border border-white/12 bg-[#0e141f]/80 text-[#f5f2eb] transition-colors hover:bg-[#1a2333] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onRestart}
            aria-label="Restart stage"
            title="Restart Stage (R)"
            className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-xl border border-white/12 bg-[#0e141f]/80 text-[#f5f2eb] transition-colors hover:bg-[#1a2333] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
            title={hud.muted ? 'Unmute' : 'Mute'}
            className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-xl border border-white/12 bg-[#0e141f]/80 text-[#f5f2eb] transition-colors hover:bg-[#1a2333] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
          >
            {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onTogglePause}
            aria-label="Pause game"
            title="Pause (Esc)"
            className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-xl border border-white/12 bg-[#0e141f]/80 text-[#f5f2eb] transition-colors hover:bg-[#1a2333] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Level 8 Boss Health Bar (Top-Center Perimeter) */}
      {hud.boss && (
        <div className="mx-auto mt-2 w-full max-w-md px-2">
          {!hud.boss.active && !hud.boss.defeated && (
            <div className="rounded-xl border border-rose-400/30 bg-[#0e141f]/80 px-4 py-2 text-center text-xs text-rose-200">
              Advance into the Sanctum to challenge {hud.boss.name} · Stomp Crown or Dash Strike
            </div>
          )}

          {hud.boss.active && !hud.boss.defeated && (
            <div className="rounded-xl border border-rose-500/40 bg-[#0e141f]/85 px-4 py-2.5 shadow-lg">
              <div className="flex items-center justify-between text-xs">
                <span className="font-display font-bold text-[#f5f2eb]">
                  {hud.boss.name}
                </span>
                <div className="flex items-center gap-2 text-[#cbbba2]">
                  <span className="font-mono-num text-rose-300 font-semibold">
                    DMG {hud.boss.damage}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num font-bold text-[#f5f2eb]">
                    {hud.boss.hp} / {hud.boss.maxHp}
                  </span>
                </div>
              </div>
              <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  style={{
                    width: `${Math.max(0, Math.min(100, (hud.boss.hp / hud.boss.maxHp) * 100))}%`,
                  }}
                  className="h-full rounded-full bg-gradient-to-r from-rose-600 to-amber-400 transition-[width] duration-150"
                />
              </div>
            </div>
          )}

          {hud.boss.defeated && (
            <div className="rounded-xl border border-teal-400/40 bg-[#0e141f]/85 px-4 py-2 text-center text-xs font-semibold text-teal-200">
              {hud.boss.name} Defeated — Enter the Astrolabe Portal
            </div>
          )}
        </div>
      )}

      <div className="flex-1" />

      {/* Bottom: Virtual Analog Joystick or Desktop Control Hint */}
      {showJoystick ? (
        <VirtualJoystick
          dashReady={hud.dashReady}
          doubleJumpReady={hud.doubleJumpReady}
          rotatedLandscape={rotatedLandscape}
          onInput={onTouchInput}
        />
      ) : (
        <div className="flex items-end justify-between">
          <p className="text-xs text-[#e8dfd1]/85 bg-[#0e141f]/70 px-3 py-1.5 rounded-lg border border-white/10">
            A/D Move · Space Jump / Double Jump · Shift Dash · R Restart · Esc Pause
          </p>
        </div>
      )}
    </div>
  );
};
