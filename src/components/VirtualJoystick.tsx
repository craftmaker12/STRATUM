import React, { useCallback, useRef, useState } from 'react';

interface VirtualJoystickProps {
  dashReady: boolean;
  doubleJumpReady: boolean;
  rotatedLandscape?: boolean;
  onInput: (axisX: number, jump: boolean, dash: boolean) => void;
}

const MAX_RADIUS = 40;
const DEADZONE = 0.14;

export const VirtualJoystick: React.FC<VirtualJoystickProps> = ({
  dashReady,
  doubleJumpReady,
  rotatedLandscape = false,
  onInput,
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const stickPointerId = useRef<number | null>(null);
  const axisRef = useRef(0);
  const jumpRef = useRef(false);

  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [stickActive, setStickActive] = useState(false);
  const [jumpActive, setJumpActive] = useState(false);
  const [dashActive, setDashActive] = useState(false);

  const computeStickFromEvent = useCallback(
    (clientX: number, clientY: number) => {
      const el = padRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;

      // Raw screen delta
      const sdx = clientX - cx;
      const sdy = clientY - cy;

      // If container is CSS rotated 90deg clockwise, map screen delta into rotated local coordinates:
      // localX = sdy, localY = -sdx
      const dx = rotatedLandscape ? sdy : sdx;
      const dy = rotatedLandscape ? -sdx : sdy;

      const dist = Math.hypot(dx, dy);
      const clampedDist = Math.min(dist, MAX_RADIUS);
      const angle = Math.atan2(dy, dx);
      const kx = Math.cos(angle) * clampedDist;
      const ky = Math.sin(angle) * clampedDist;

      setKnobOffset({ x: kx, y: ky });

      const normX = kx / MAX_RADIUS;
      const cleanAxis = Math.abs(normX) < DEADZONE ? 0 : normX;
      axisRef.current = cleanAxis;
      onInput(cleanAxis, jumpRef.current, false);
    },
    [onInput, rotatedLandscape],
  );

  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (stickPointerId.current !== null) return;
    stickPointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    setStickActive(true);
    computeStickFromEvent(e.clientX, e.clientY);
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerId.current !== e.pointerId) return;
    e.preventDefault();
    computeStickFromEvent(e.clientX, e.clientY);
  };

  const handleStickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerId.current !== e.pointerId) return;
    e.preventDefault();
    stickPointerId.current = null;
    axisRef.current = 0;
    setStickActive(false);
    setKnobOffset({ x: 0, y: 0 });
    onInput(0, jumpRef.current, false);
  };

  const handleJumpDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    jumpRef.current = true;
    setJumpActive(true);
    onInput(axisRef.current, true, false);
  };

  const handleJumpUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    jumpRef.current = false;
    setJumpActive(false);
    onInput(axisRef.current, false, false);
  };

  const handleDashDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDashActive(true);
    onInput(axisRef.current, jumpRef.current, true);
  };

  const handleDashUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDashActive(false);
  };

  return (
    <div className="pointer-events-none flex w-full items-end justify-between px-2 pb-1">
      {/* Left: Virtual Analog Thumbstick */}
      <div
        ref={padRef}
        onPointerDown={handleStickDown}
        onPointerMove={handleStickMove}
        onPointerUp={handleStickUp}
        onPointerCancel={handleStickUp}
        role="slider"
        aria-label="Movement Joystick"
        aria-valuemin={-1}
        aria-valuemax={1}
        aria-valuenow={Math.round(axisRef.current * 100) / 100}
        className={`pointer-events-auto relative flex h-32 w-32 touch-none items-center justify-center rounded-full border transition-colors ${
          stickActive
            ? 'border-amber-400/65 bg-[#0e141f]/75'
            : 'border-white/20 bg-[#0e141f]/55'
        }`}
      >
        {/* Crosshair / Directional ticks */}
        <span className="pointer-events-none absolute left-3 text-xs font-bold text-white/35">
          ◀
        </span>
        <span className="pointer-events-none absolute right-3 text-xs font-bold text-white/35">
          ▶
        </span>
        <div className="pointer-events-none h-14 w-14 rounded-full border border-white/10" />

        {/* Thumb Knob */}
        <div
          style={{
            transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
          }}
          className={`pointer-events-none absolute flex h-14 w-14 items-center justify-center rounded-full border shadow-lg transition-colors ${
            stickActive
              ? 'border-amber-300 bg-amber-400 text-slate-950'
              : 'border-white/30 bg-[#1c2536]/90 text-[#f5f2eb]'
          }`}
        >
          <div className="h-3 w-3 rounded-full bg-current opacity-60" />
        </div>
      </div>

      {/* Right: Dash & Jump Arcade Action Buttons */}
      <div className="pointer-events-auto flex items-end gap-3.5 touch-none">
        <button
          type="button"
          onPointerDown={handleDashDown}
          onPointerUp={handleDashUp}
          onPointerCancel={handleDashUp}
          aria-label="Dash"
          className={`flex h-16 w-16 touch-none flex-col items-center justify-center rounded-full border-2 text-xs font-bold transition-transform duration-100 select-none ${
            dashActive ? 'scale-92' : 'scale-100'
          } ${
            dashReady
              ? 'border-sky-300/80 bg-[#0e141f]/80 text-sky-300 shadow-lg'
              : 'border-white/15 bg-[#0e141f]/60 text-slate-500'
          }`}
        >
          <span>DASH</span>
        </button>

        <button
          type="button"
          onPointerDown={handleJumpDown}
          onPointerUp={handleJumpUp}
          onPointerCancel={handleJumpUp}
          aria-label="Jump"
          className={`flex h-20 w-20 touch-none flex-col items-center justify-center rounded-full border-2 text-sm font-extrabold transition-transform duration-100 select-none ${
            jumpActive ? 'scale-92 bg-amber-300' : 'scale-100 bg-amber-400/90'
          } border-amber-200 text-slate-950 shadow-xl`}
        >
          <span>JUMP</span>
          <span className="text-[10px] font-semibold opacity-75">
            {doubleJumpReady ? 'x2' : 'x1'}
          </span>
        </button>
      </div>
    </div>
  );
};
