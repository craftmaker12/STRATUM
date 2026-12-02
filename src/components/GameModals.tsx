import React, { useState } from 'react';
import { Download, ExternalLink, Smartphone } from 'lucide-react';
import { LEVELS } from '../game/levels';
import { HudSnapshot } from '../game/types';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface GameModalsProps {
  hud: HudSnapshot;
  isPortrait: boolean;
  rotatedLandscape: boolean;
  onEnableLandscape: () => void;
  onStart: (stageIndex?: number) => void;
  onResume: () => void;
  onNextStage: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
}

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const GameModals: React.FC<GameModalsProps> = ({
  hud,
  isPortrait,
  rotatedLandscape,
  onEnableLandscape,
  onStart,
  onResume,
  onNextStage,
  onRestart,
  onReturnTitle,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [zipDownloaded, setZipDownloaded] = useState(false);

  const currentOriginUrl =
    typeof window !== 'undefined' ? window.location.origin : '';

  if (isPortrait && !rotatedLandscape) {
    return (
      <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#0a0f18]/92 p-6 text-center">
        <div className="max-w-sm rounded-2xl border border-white/15 bg-[#121926] p-6 shadow-2xl">
          <div className="mx-auto mb-4 flex h-14 w-20 items-center justify-center rounded-xl border-2 border-amber-400/70 bg-amber-400/10">
            <span className="text-xs font-bold text-amber-300">16:9</span>
          </div>
          <h2 className="font-display text-xl font-bold text-[#f5f2eb]">
            Landscape Mode Recommended
          </h2>
          <p className="mt-2 text-sm text-[#cbbba2]">
            Rotate your device horizontally for full widescreen gameplay and virtual joystick controls, or switch to rotated landscape now.
          </p>
          <button
            type="button"
            onClick={onEnableLandscape}
            className="mt-5 w-full rounded-xl bg-amber-400 px-5 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-300"
          >
            Play in Landscape
          </button>
        </div>
      </div>
    );
  }

  if (hud.phase === 'playing') return null;

  if (hud.phase === 'title') {
    return (
      <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-5 sm:p-10">
        {/* Title Lockup anchored in upper-left negative space */}
        <div className="pointer-events-auto max-w-md rounded-2xl border border-white/15 bg-[#0e141f]/82 p-5 sm:p-7 shadow-2xl">
          <div className="flex items-center gap-3.5">
            <svg
              width="42"
              height="42"
              viewBox="0 0 44 44"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <circle cx="22" cy="22" r="19" stroke="#e3b460" strokeWidth="2" />
              <circle cx="22" cy="22" r="12" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="4 3" />
              <polygon points="22,6 29,22 22,38 15,22" fill="#2dd4bf" fillOpacity="0.9" />
              <circle cx="22" cy="22" r="3" fill="#f5f2eb" />
            </svg>
            <div>
              <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-[#f5f2eb] leading-none">
                STRATUM
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-[#cbbba2]">
                Sunlit 2.5D Clockwork Platformer
              </p>
            </div>
          </div>

          <p className="mt-3.5 text-xs sm:text-sm leading-relaxed text-[#dfd6c7]">
            Traverse the suspended stone terraces of the sky-citadel. Chain wall-jumps, air-dashes, and sentinel stomps across eight elevated stages.
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onStart(0)}
              className="rounded-xl bg-amber-400 px-6 py-2.5 text-sm font-bold text-slate-950 transition-transform duration-150 hover:bg-amber-300 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 whitespace-nowrap"
            >
              Play
            </button>

            <a
              href="/stratum-project.zip"
              download="stratum-project.zip"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setZipDownloaded(true)}
              className="flex items-center gap-1.5 rounded-xl border border-emerald-400/45 bg-emerald-500/20 px-4 py-2.5 text-xs font-bold text-emerald-200 transition-colors hover:bg-emerald-500/30 whitespace-nowrap"
            >
              <Smartphone className="h-4 w-4" />
              Android APK
            </a>

            {!isInstalled && isInstallable && (
              <button
                type="button"
                onClick={install}
                className="flex items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-400/15 px-4 py-2.5 text-xs font-bold text-sky-200 transition-colors hover:bg-sky-400/25 whitespace-nowrap"
              >
                <Download className="h-4 w-4" />
                Install App
              </button>
            )}

            {!isInstalled && !isInstallable && isIOS && (
              <button
                type="button"
                onClick={() => setShowIOSGuide(true)}
                className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-[#f5f2eb] transition-colors hover:bg-white/10 whitespace-nowrap"
              >
                <Download className="h-4 w-4" />
                Add to Home
              </button>
            )}
          </div>

          {zipDownloaded && (
            <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
              <span>Downloading full project: <code>stratum-project.zip</code></span>
              {currentOriginUrl && (
                <a
                  href={`${currentOriginUrl}/stratum-project.zip`}
                  download="stratum-project.zip"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 font-semibold text-amber-300 underline"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Direct Link
                </a>
              )}
            </div>
          )}

          {/* Stage Direct Select (Levels 1-8) */}
          <div className="mt-4 border-t border-white/10 pt-3">
            <div className="text-xs font-medium text-[#cbbba2] mb-2">Select Stage (1–8)</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {LEVELS.map((lvl) => (
                <button
                  key={lvl.index}
                  type="button"
                  onClick={() => onStart(lvl.index)}
                  className={`rounded-lg border px-2 py-1.5 text-left text-xs font-medium transition-colors truncate ${
                    lvl.boss
                      ? 'border-rose-400/45 bg-rose-500/15 text-rose-200 hover:border-rose-300 hover:bg-rose-500/25'
                      : 'border-white/15 bg-white/5 text-[#f5f2eb] hover:border-amber-400/60 hover:bg-white/10'
                  }`}
                  title={lvl.boss ? `${lvl.index + 1}. ${lvl.name} (Boss)` : `${lvl.index + 1}. ${lvl.name}`}
                >
                  {lvl.index + 1}. {lvl.boss ? 'Boss Fight' : lvl.name.split(' ')[0]}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Single flat control-hint line at bottom */}
        <div className="flex items-center justify-between">
          <p className="rounded-lg border border-white/10 bg-[#0e141f]/75 px-3.5 py-1.5 text-xs text-[#e8dfd1]">
            Joystick / A-D Move · Jump &amp; Wall Jump · Shift Dash · Esc Pause
          </p>
        </div>

        {showIOSGuide && (
          <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
            <div className="w-full max-w-sm rounded-2xl border border-white/15 bg-[#121926] p-6 shadow-2xl">
              <h3 className="font-display text-lg font-bold text-[#f5f2eb]">
                Install STRATUM on iOS
              </h3>
              <p className="mt-2 text-sm text-[#cbbba2] leading-relaxed">
                1. Tap the <strong>Share</strong> button in Safari.<br />
                2. Choose <strong>Add to Home Screen</strong> to launch fullscreen in landscape.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded-xl bg-amber-400 py-2.5 text-sm font-bold text-slate-950"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0a0f18]/65 p-4">
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#121926] p-6 sm:p-7 shadow-2xl">
        {hud.phase === 'paused' && (
          <>
            <h2 className="font-display text-2xl font-bold text-[#f5f2eb]">Game Paused</h2>
            <p className="mt-1 text-sm text-[#cbbba2]">
              {hud.stageName} · Stage {hud.stageIndex + 1} of {hud.stageCount}
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onResume}
                className="w-full rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-300"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="w-full rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-semibold text-[#f5f2eb] transition-colors hover:bg-white/10"
              >
                Restart Stage
              </button>
              <button
                type="button"
                onClick={onReturnTitle}
                className="w-full rounded-xl border border-white/10 px-5 py-2.5 text-sm font-medium text-[#cbbba2] transition-colors hover:bg-white/5 hover:text-[#f5f2eb]"
              >
                Main Menu
              </button>
            </div>
          </>
        )}

        {hud.phase === 'stage_clear' && (
          <>
            <div className="text-xs font-semibold text-teal-300">Stage Complete</div>
            <h2 className="font-display mt-1 text-2xl sm:text-3xl font-bold text-[#f5f2eb]">
              {hud.stageName}
            </h2>
            <div className="mt-4 grid grid-cols-3 gap-3 rounded-xl border border-white/10 bg-[#0c111b] p-4 text-center">
              <div>
                <div className="text-xs text-[#cbbba2]">Score</div>
                <div className="font-mono-num mt-1 text-lg font-bold text-[#f5f2eb]">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#cbbba2]">Shards</div>
                <div className="font-mono-num mt-1 text-lg font-bold text-sky-300">
                  {hud.shardsCollected}/{hud.totalShards}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#cbbba2]">Time</div>
                <div className="font-mono-num mt-1 text-lg font-bold text-[#f5f2eb]">
                  {formatTime(hud.elapsedSeconds)}
                </div>
              </div>
            </div>
            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={onNextStage}
                className="flex-1 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-300"
              >
                Next Stage
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-[#f5f2eb] transition-colors hover:bg-white/10"
              >
                Replay
              </button>
            </div>
          </>
        )}

        {hud.phase === 'victory' && (
          <>
            <div className="text-xs font-semibold text-amber-300">All Stages Complete</div>
            <h2 className="font-display mt-1 text-2xl sm:text-3xl font-bold text-[#f5f2eb]">
              Citadel Ascended
            </h2>
            <p className="mt-2 text-sm text-[#cbbba2]">
              You cleared every stratum of the sky-citadel and reached the Astrolabe Summit.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-white/10 bg-[#0c111b] p-4 text-center">
              <div>
                <div className="text-xs text-[#cbbba2]">Final Score</div>
                <div className="font-mono-num mt-1 text-xl font-bold text-amber-300">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#cbbba2]">Final Stage Shards</div>
                <div className="font-mono-num mt-1 text-xl font-bold text-sky-300">
                  {hud.shardsCollected}/{hud.totalShards}
                </div>
              </div>
            </div>
            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={() => onStart(0)}
                className="flex-1 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-300"
              >
                Play Again
              </button>
              <button
                type="button"
                onClick={onReturnTitle}
                className="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-[#f5f2eb] transition-colors hover:bg-white/10"
              >
                Main Menu
              </button>
            </div>
          </>
        )}

        {hud.phase === 'gameover' && (
          <>
            <div className="text-xs font-semibold text-rose-400">Integrity Depleted</div>
            <h2 className="font-display mt-1 text-2xl sm:text-3xl font-bold text-[#f5f2eb]">
              Run Ended
            </h2>
            <p className="mt-2 text-sm text-[#cbbba2]">
              Fell at {hud.stageName}. Ready to try this stage again?
            </p>
            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={onRestart}
                className="flex-1 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-300"
              >
                Retry Stage
              </button>
              <button
                type="button"
                onClick={onReturnTitle}
                className="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-[#f5f2eb] transition-colors hover:bg-white/10"
              >
                Main Menu
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
