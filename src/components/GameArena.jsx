"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  ArrowLeft,
  Flame,
  Pause,
  Play,
  RotateCcw,
  Square,
  Trophy,
  Volume2,
  VolumeX,
  Activity,
  CheckCircle2,
} from "lucide-react";
import { usePoseTracker } from "@/hooks/usePoseTracker";
import CameraPoseHUD from "@/components/CameraPoseHUD";
import { calculateCalories, formatDuration, getBurnBadge } from "@/lib/calories";
import { sfx } from "@/lib/soundEffects";
import NeonRunnerGame from "@/components/games/NeonRunnerGame";
import MeteorDodgeGame from "@/components/games/MeteorDodgeGame";
import RhythmPulseGame from "@/components/games/RhythmPulseGame";
import SkyVaultGame from "@/components/games/SkyVaultGame";

export default function GameArena({ game }) {
  const { data: session } = useSession();
  const weightKg = session?.user?.weightKg || 70;

  const [inputMode, setInputMode] = useState("camera"); // "camera" | "keyboard"
  const [sensitivity, setSensitivity] = useState(1.0);
  const [muted, setMuted] = useState(false);

  const [phase, setPhase] = useState("ready"); // ready | countdown | playing | paused | gameover
  const [countdown, setCountdown] = useState(3);
  const [gameInstanceKey, setGameInstanceKey] = useState(1);

  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [moves, setMoves] = useState({
    jumps: 0,
    ducks: 0,
    leftMoves: 0,
    rightMoves: 0,
  });

  const [savingResult, setSavingResult] = useState(false);
  const [savedReport, setSavedReport] = useState(null);

  const movesRef = useRef(moves);
  movesRef.current = moves;
  const elapsedRef = useRef(elapsedSeconds);
  elapsedRef.current = elapsedSeconds;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const actionSubscribersRef = useRef(new Set());

  const registerActionHandler = useCallback((fn) => {
    actionSubscribersRef.current.add(fn);
    return () => {
      actionSubscribersRef.current.delete(fn);
    };
  }, []);

  const dispatchMoveAction = useCallback((action) => {
    if (phaseRef.current === "playing") {
      setMoves((prev) => {
        if (action === "JUMP") return { ...prev, jumps: prev.jumps + 1 };
        if (action === "DUCK") return { ...prev, ducks: prev.ducks + 1 };
        if (action === "LEFT")
          return { ...prev, leftMoves: prev.leftMoves + 1 };
        if (action === "RIGHT")
          return { ...prev, rightMoves: prev.rightMoves + 1 };
        return prev;
      });
    }
    actionSubscribersRef.current.forEach((cb) => cb(action));
  }, []);

  const {
    videoRef,
    canvasRef,
    cameraStatus,
    errorMessage,
    poseState,
    livePoseRef: cameraPoseRef,
    calibrate,
  } = usePoseTracker({
    enabled: inputMode === "camera",
    sensitivity,
    onMoveEvent: useCallback(
      (action) => {
        if (inputMode === "camera") {
          dispatchMoveAction(action);
        }
      },
      [inputMode, dispatchMoveAction]
    ),
  });

  // Unified pose ref read by 60fps canvas games
  const unifiedPoseRef = useRef({
    source: "camera",
    lane: "CENTER",
    stance: "STANDING",
    normalizedX: 0.5,
  });

  useEffect(() => {
    let rafId;
    const sync = () => {
      unifiedPoseRef.current = {
        ...cameraPoseRef.current,
        source: inputMode,
      };
      rafId = requestAnimationFrame(sync);
    };
    rafId = requestAnimationFrame(sync);
    return () => cancelAnimationFrame(rafId);
  }, [cameraPoseRef, inputMode]);

  // Keyboard support (active in keyboard mode OR as quick fallback)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (phaseRef.current !== "playing") return;
      if (
        ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)
      ) {
        e.preventDefault();
      }
      if (e.repeat) return;

      const k = e.key.toLowerCase();
      if (k === "arrowleft" || k === "a") dispatchMoveAction("LEFT");
      else if (k === "arrowright" || k === "d") dispatchMoveAction("RIGHT");
      else if (k === "arrowup" || k === "w" || k === " ")
        dispatchMoveAction("JUMP");
      else if (k === "arrowdown" || k === "s") dispatchMoveAction("DUCK");
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dispatchMoveAction]);

  // Active workout timer
  useEffect(() => {
    if (phase !== "playing") return;
    const id = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [phase]);

  // Countdown timer
  useEffect(() => {
    if (phase !== "countdown") return;
    if (countdown <= 0) {
      setPhase("playing");
      sfx.collect();
      return;
    }
    sfx.step();
    const id = setTimeout(() => setCountdown((c) => c - 1), 850);
    return () => clearTimeout(id);
  }, [phase, countdown]);

  const startNewGame = useCallback(() => {
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setElapsedSeconds(0);
    setMoves({ jumps: 0, ducks: 0, leftMoves: 0, rightMoves: 0 });
    setSavedReport(null);
    setGameInstanceKey((k) => k + 1);
    if (inputMode === "camera") {
      calibrate();
    }
    setCountdown(3);
    setPhase("countdown");
  }, [inputMode, calibrate]);

  const handleGameOver = useCallback(
    async ({ score: finalScore, maxCombo: finalCombo }) => {
      setPhase("gameover");
      setScore(finalScore);
      setMaxCombo((prev) => Math.max(prev, finalCombo || 0));

      const finalMoves = movesRef.current;
      const finalDuration = Math.max(1, elapsedRef.current);

      if (session?.user) {
        setSavingResult(true);
        try {
          const res = await fetch("/api/sessions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              gameSlug: game.slug,
              score: finalScore,
              durationSeconds: finalDuration,
              moves: finalMoves,
              maxCombo: finalCombo || 0,
              inputMode,
            }),
          });
          if (res.ok) {
            const data = await res.json();
            setSavedReport(data);
          }
        } catch (err) {
          console.error("Failed to save session:", err);
        } finally {
          setSavingResult(false);
        }
      }
    },
    [game.slug, inputMode, session?.user]
  );

  const handleTelemetry = useCallback((data) => {
    setScore(data.score);
    setCombo(data.combo || 0);
    setMaxCombo((prev) => Math.max(prev, data.maxCombo || 0));
  }, []);

  const calorieStats = useMemo(
    () =>
      calculateCalories({
        weightKg,
        durationSeconds: elapsedSeconds,
        moves,
        metValue: game.metValue,
      }),
    [weightKg, elapsedSeconds, moves, game.metValue]
  );

  const burnBadge = getBurnBadge(calorieStats.totalKcal);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    sfx.muted = next;
  };

  const renderGameCanvas = () => {
    const commonProps = {
      isPlaying: phase === "playing",
      isPaused: phase === "paused",
      livePoseRef: unifiedPoseRef,
      registerActionHandler,
      onTelemetry: handleTelemetry,
      onGameOver: handleGameOver,
    };

    switch (game.slug) {
      case "neon-runner":
        return <NeonRunnerGame key={gameInstanceKey} {...commonProps} />;
      case "meteor-dodge":
        return <MeteorDodgeGame key={gameInstanceKey} {...commonProps} />;
      case "rhythm-pulse":
        return <RhythmPulseGame key={gameInstanceKey} {...commonProps} />;
      case "sky-vault":
        return <SkyVaultGame key={gameInstanceKey} {...commonProps} />;
      default:
        return <NeonRunnerGame key={gameInstanceKey} {...commonProps} />;
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      {/* Top breadcrumb & controls */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/games"
            className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:border-slate-700 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            All Games
          </Link>
          <div>
            <h1 className="text-xl font-extrabold text-white sm:text-2xl">
              {game.title}
            </h1>
            <p className="text-xs text-slate-400">
              {game.subtitle} • {game.intensity} ({game.caloriesPerMinEst})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleMute}
            className="rounded-xl border border-slate-800 bg-slate-900/80 p-2.5 text-slate-300 transition hover:text-white"
            title={muted ? "Unmute sound" : "Mute sound"}
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-rose-400" />
            ) : (
              <Volume2 className="h-4 w-4 text-cyan-400" />
            )}
          </button>

          {phase === "playing" && (
            <button
              type="button"
              onClick={() => setPhase("paused")}
              className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800"
            >
              <Pause className="h-3.5 w-3.5" />
              Pause
            </button>
          )}

          {phase === "paused" && (
            <button
              type="button"
              onClick={() => setPhase("playing")}
              className="flex items-center gap-1.5 rounded-xl bg-lime-400 px-3.5 py-2 text-xs font-bold text-slate-950 hover:brightness-110"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              Resume
            </button>
          )}

          {(phase === "playing" || phase === "paused") && (
            <button
              type="button"
              onClick={() => handleGameOver({ score, maxCombo })}
              className="flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2 text-xs font-bold text-rose-300 hover:bg-rose-500/25"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              End & Save
            </button>
          )}
        </div>
      </div>

      {/* Live Metrics Strip */}
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-800 bg-[#0b1120] p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Score</span>
            <Trophy className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-1 text-2xl font-black text-white">
            {score.toLocaleString()}
          </div>
          <div className="text-[11px] text-cyan-400">
            {combo > 1 ? `${combo}x active combo` : `Best combo: ${maxCombo}x`}
          </div>
        </div>

        <div className="rounded-2xl border border-orange-500/30 bg-gradient-to-br from-orange-500/10 to-[#0b1120] p-3.5">
          <div className="flex items-center justify-between text-xs text-orange-300">
            <span>Calories Burned</span>
            <Flame className="h-4 w-4 text-orange-400" />
          </div>
          <div className="mt-1 text-2xl font-black text-orange-400">
            {calorieStats.totalKcal.toFixed(1)}{" "}
            <span className="text-sm font-bold text-orange-300">kcal</span>
          </div>
          <div className={`text-[11px] font-semibold ${burnBadge.color}`}>
            {burnBadge.label} • {calorieStats.kcalPerMinute} kcal/min
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0b1120] p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Workout Time</span>
            <Activity className="h-4 w-4 text-lime-400" />
          </div>
          <div className="mt-1 text-2xl font-black text-white">
            {formatDuration(elapsedSeconds)}
          </div>
          <div className="text-[11px] text-slate-400">
            Weight ref: {weightKg} kg
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0b1120] p-3.5">
          <div className="text-xs text-slate-400">Body Reps Tracked</div>
          <div className="mt-1.5 grid grid-cols-4 gap-1 text-center">
            <div className="rounded-lg bg-slate-900 py-1">
              <div className="text-xs font-bold text-lime-400">
                {moves.jumps}
              </div>
              <div className="text-[10px] text-slate-500">JMP</div>
            </div>
            <div className="rounded-lg bg-slate-900 py-1">
              <div className="text-xs font-bold text-orange-400">
                {moves.ducks}
              </div>
              <div className="text-[10px] text-slate-500">DCK</div>
            </div>
            <div className="rounded-lg bg-slate-900 py-1">
              <div className="text-xs font-bold text-cyan-400">
                {moves.leftMoves}
              </div>
              <div className="text-[10px] text-slate-500">LFT</div>
            </div>
            <div className="rounded-lg bg-slate-900 py-1">
              <div className="text-xs font-bold text-fuchsia-400">
                {moves.rightMoves}
              </div>
              <div className="text-[10px] text-slate-500">RGT</div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Split: Game Canvas + Live Webcam Pose HUD */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-slate-800 bg-[#040711] shadow-2xl lg:col-span-8">
          {renderGameCanvas()}

          {/* Ready / Start Overlay */}
          {phase === "ready" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/80 p-6 text-center backdrop-blur-sm">
              <span
                className={`mb-3 rounded-full border px-3 py-1 text-xs font-bold ${game.badgeColor}`}
              >
                {game.intensity} • Full Body Camera Game
              </span>
              <h2 className="text-3xl font-black text-white">{game.title}</h2>
              <p className="mt-2 max-w-md text-sm text-slate-300">
                {game.description}
              </p>

              <div className="mt-5 flex flex-wrap justify-center gap-2 text-xs text-slate-300">
                {game.controls.map((c) => (
                  <span
                    key={c}
                    className="rounded-lg border border-slate-700 bg-slate-900/90 px-3 py-1.5 font-semibold"
                  >
                    {c}
                  </span>
                ))}
              </div>

              <button
                type="button"
                onClick={startNewGame}
                className="mt-6 flex items-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 to-lime-400 px-8 py-3.5 text-base font-extrabold text-slate-950 shadow-xl shadow-cyan-500/25 transition hover:scale-105"
              >
                <Play className="h-5 w-5 fill-current" />
                Start Workout
              </button>
            </div>
          )}

          {/* 3-2-1 Countdown Overlay */}
          {phase === "countdown" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/75 backdrop-blur-sm">
              <p className="text-sm font-bold uppercase tracking-widest text-cyan-300">
                Stand Ready!
              </p>
              <div className="mt-2 text-7xl font-black text-lime-400">
                {countdown > 0 ? countdown : "GO!"}
              </div>
            </div>
          )}

          {/* Pause Overlay */}
          {phase === "paused" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/80 backdrop-blur-sm">
              <h3 className="text-3xl font-black text-white">Paused</h3>
              <div className="mt-5 flex gap-3">
                <button
                  type="button"
                  onClick={() => setPhase("playing")}
                  className="flex items-center gap-2 rounded-xl bg-lime-400 px-6 py-2.5 text-sm font-bold text-slate-950"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Resume
                </button>
                <button
                  type="button"
                  onClick={startNewGame}
                  className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-5 py-2.5 text-sm font-bold text-white"
                >
                  <RotateCcw className="h-4 w-4" />
                  Restart
                </button>
              </div>
            </div>
          )}

          {/* Game Over / Calorie Report Overlay */}
          {phase === "gameover" && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-md">
              <div className="w-full max-w-md rounded-2xl border border-slate-700/80 bg-[#0d1426] p-6 text-center shadow-2xl">
                <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-500/20 text-orange-400">
                  <Flame className="h-7 w-7" />
                </div>
                <h3 className="text-2xl font-black text-white">
                  Workout Complete!
                </h3>
                {savedReport?.isNewHighScore && (
                  <p className="mt-1 text-xs font-bold uppercase tracking-wider text-lime-400">
                    ★ New Personal High Score! ★
                  </p>
                )}

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-3">
                    <div className="text-xs text-slate-400">Final Score</div>
                    <div className="text-2xl font-black text-cyan-400">
                      {score.toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-xl border border-orange-500/30 bg-orange-500/10 p-3">
                    <div className="text-xs text-orange-300">
                      Calories Burned
                    </div>
                    <div className="text-2xl font-black text-orange-400">
                      {calorieStats.totalKcal.toFixed(1)} kcal
                    </div>
                  </div>
                </div>

                <div className="mt-3 rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-xs text-slate-300">
                  <div className="flex justify-between">
                    <span>Duration: {formatDuration(elapsedSeconds)}</span>
                    <span>Total Reps: {calorieStats.totalReps}</span>
                  </div>
                  <div className="mt-1 flex justify-between text-slate-400">
                    <span>Active MET: {calorieStats.baseKcal} kcal</span>
                    <span>Move Bonus: +{calorieStats.moveKcal} kcal</span>
                  </div>
                </div>

                {session?.user ? (
                  <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-lime-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {savingResult
                      ? "Saving workout to your profile..."
                      : "Saved to your Move It Dashboard!"}
                  </p>
                ) : (
                  <p className="mt-3 text-xs text-amber-300">
                    <Link href="/login" className="underline">
                      Sign in
                    </Link>{" "}
                    to save scores & calorie history.
                  </p>
                )}

                <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={startNewGame}
                    className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-lime-400 px-5 py-2.5 text-sm font-extrabold text-slate-950"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Play Again
                  </button>
                  <Link
                    href="/dashboard"
                    className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-700"
                  >
                    Dashboard
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Side: Live Camera & Pose HUD */}
        <div className="lg:col-span-4">
          <CameraPoseHUD
            videoRef={videoRef}
            canvasRef={canvasRef}
            cameraStatus={cameraStatus}
            errorMessage={errorMessage}
            poseState={poseState}
            calibrate={calibrate}
            inputMode={inputMode}
            onToggleInputMode={() =>
              setInputMode((m) => (m === "camera" ? "keyboard" : "camera"))
            }
            sensitivity={sensitivity}
            onChangeSensitivity={setSensitivity}
          />
        </div>
      </div>
    </div>
  );
}
