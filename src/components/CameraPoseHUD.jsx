"use client";

import { Camera, Crosshair, Keyboard, Sliders, VideoOff } from "lucide-react";

export default function CameraPoseHUD({
  videoRef,
  canvasRef,
  cameraStatus,
  errorMessage,
  poseState,
  calibrate,
  inputMode,
  onToggleInputMode,
  sensitivity,
  onChangeSensitivity,
}) {
  const stanceBadge =
    poseState.stance === "JUMP"
      ? "bg-lime-500/20 text-lime-300 border-lime-400/50"
      : poseState.stance === "DUCK"
      ? "bg-orange-500/20 text-orange-300 border-orange-400/50"
      : "bg-slate-800/80 text-slate-300 border-slate-700";

  const laneBadge =
    poseState.lane === "LEFT"
      ? "bg-cyan-500/20 text-cyan-300 border-cyan-400/50"
      : poseState.lane === "RIGHT"
      ? "bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-400/50"
      : "bg-slate-800/80 text-slate-300 border-slate-700";

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-[#0b1120] p-4 shadow-xl">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              inputMode === "keyboard"
                ? "bg-amber-400"
                : cameraStatus === "ready"
                ? "bg-lime-400 animate-pulse"
                : cameraStatus === "loading"
                ? "bg-cyan-400 animate-ping"
                : "bg-rose-500"
            }`}
          />
          <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
            {inputMode === "keyboard"
              ? "Keyboard Mode"
              : cameraStatus === "ready"
              ? `Live Pose Cam (${poseState.fps || 30} fps)`
              : cameraStatus === "loading"
              ? "Starting AI Camera..."
              : "Camera Offline"}
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleInputMode}
          className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-300 transition hover:border-cyan-500/50 hover:text-white"
        >
          {inputMode === "camera" ? (
            <>
              <Keyboard className="h-3.5 w-3.5 text-amber-400" />
              Use Keys
            </>
          ) : (
            <>
              <Camera className="h-3.5 w-3.5 text-cyan-400" />
              Use Camera
            </>
          )}
        </button>
      </div>

      {/* Live mirrored webcam feed + skeleton overlay */}
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
        {inputMode === "camera" ? (
          <>
            <video
              ref={videoRef}
              playsInline
              muted
              className="h-full w-full -scale-x-100 object-cover"
            />
            <canvas
              ref={canvasRef}
              className="pointer-events-none absolute inset-0 h-full w-full"
            />

            {cameraStatus === "loading" && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/85 p-4 text-center">
                <div className="mb-2 h-8 w-8 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent" />
                <p className="text-xs font-medium text-slate-300">
                  Loading real-time body tracking model...
                </p>
              </div>
            )}

            {cameraStatus === "error" && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/90 p-4 text-center">
                <VideoOff className="mb-2 h-8 w-8 text-rose-400" />
                <p className="text-xs text-rose-300">{errorMessage}</p>
                <button
                  type="button"
                  onClick={onToggleInputMode}
                  className="mt-3 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-bold text-slate-950"
                >
                  Switch to Keyboard Mode
                </button>
              </div>
            )}

            {/* Top HUD chips */}
            {cameraStatus === "ready" && (
              <div className="pointer-events-none absolute left-2 right-2 top-2 flex items-center justify-between text-[11px] font-bold">
                <span className={`rounded-md border px-2 py-0.5 ${laneBadge}`}>
                  {poseState.lane}
                </span>
                <span className={`rounded-md border px-2 py-0.5 ${stanceBadge}`}>
                  {poseState.stance}
                </span>
              </div>
            )}
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center p-4 text-center">
            <Keyboard className="mb-2 h-10 w-10 text-amber-400" />
            <p className="text-sm font-bold text-white">Keyboard Practice Mode</p>
            <p className="mt-1 text-xs text-slate-400">
              Use <kbd className="rounded bg-slate-800 px-1.5 py-0.5">A</kbd> /{" "}
              <kbd className="rounded bg-slate-800 px-1.5 py-0.5">D</kbd> or{" "}
              <kbd className="rounded bg-slate-800 px-1.5 py-0.5">←</kbd> /{" "}
              <kbd className="rounded bg-slate-800 px-1.5 py-0.5">→</kbd> to step,{" "}
              <kbd className="rounded bg-slate-800 px-1.5 py-0.5">W</kbd> /{" "}
              <kbd className="rounded bg-slate-800 px-1.5 py-0.5">↑</kbd> to Jump,{" "}
              <kbd className="rounded bg-slate-800 px-1.5 py-0.5">S</kbd> /{" "}
              <kbd className="rounded bg-slate-800 px-1.5 py-0.5">↓</kbd> to Duck.
            </p>
          </div>
        )}
      </div>

      {/* Calibration & sensitivity controls */}
      {inputMode === "camera" && (
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={calibrate}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 py-2 text-xs font-bold text-cyan-300 transition hover:bg-cyan-500/20"
          >
            <Crosshair className="h-4 w-4" />
            Stand Center & Calibrate Pose
          </button>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-2">
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <Sliders className="h-3.5 w-3.5 text-cyan-400" />
              <span>Sensitivity</span>
            </div>
            <input
              type="range"
              min="0.7"
              max="1.5"
              step="0.1"
              value={sensitivity}
              onChange={(e) => onChangeSensitivity(Number(e.target.value))}
              className="h-1.5 w-24 cursor-pointer accent-cyan-400"
            />
            <span className="w-8 text-right text-xs font-bold text-cyan-300">
              {sensitivity.toFixed(1)}x
            </span>
          </div>

          <p className="text-[11px] leading-relaxed text-slate-400">
            Tip: Step back 1.5–2m so your shoulders and torso are visible. Dashed
            lines show your Left/Right, Jump, and Duck trigger zones.
          </p>
        </div>
      )}
    </div>
  );
}
