"use client";

import { useEffect, useRef } from "react";
import { sfx } from "@/lib/soundEffects";

const TRACKS = [
  { key: "LEFT", label: "STEP LEFT", color: "#22d3ee", col: 0 },
  { key: "JUMP", label: "JUMP", color: "#a3e635", col: 1 },
  { key: "DUCK", label: "SQUAT / DUCK", color: "#fb923c", col: 2 },
  { key: "RIGHT", label: "STEP RIGHT", color: "#e879f9", col: 3 },
];

const SET_DURATION = 90; // 90 second HIIT rhythm set

export default function RhythmPulseGame({
  isPlaying,
  isPaused,
  registerActionHandler,
  onTelemetry,
  onGameOver,
}) {
  const canvasRef = useRef(null);
  const stateRef = useRef(null);

  useEffect(() => {
    stateRef.current = {
      score: 0,
      combo: 0,
      maxCombo: 0,
      hits: 0,
      misses: 0,
      elapsed: 0,
      spawnTimer: 0.8,
      notes: [],
      flashes: [0, 0, 0, 0],
      feedback: null,
      particles: [],
      ended: false,
    };
  }, [isPlaying]);

  useEffect(() => {
    const unsub = registerActionHandler((action) => {
      const st = stateRef.current;
      if (!st || !isPlaying || isPaused || st.ended) return;

      const trackIdx = TRACKS.findIndex((t) => t.key === action);
      if (trackIdx === -1) return;
      st.flashes[trackIdx] = 0.25;

      // Find closest unhit note on this track near hit zone (y ~ 0.80)
      let bestNote = null;
      let bestDist = Infinity;
      for (const note of st.notes) {
        if (!note.hit && note.col === trackIdx) {
          const dist = Math.abs(note.y - 0.8);
          if (dist < 0.14 && dist < bestDist) {
            bestDist = dist;
            bestNote = note;
          }
        }
      }

      if (bestNote) {
        bestNote.hit = true;
        const isPerfect = bestDist < 0.065;
        st.combo += 1;
        st.maxCombo = Math.max(st.maxCombo, st.combo);
        st.hits += 1;
        const pts = (isPerfect ? 120 : 75) + Math.min(200, st.combo * 15);
        st.score += pts;
        st.feedback = {
          text: isPerfect ? "PERFECT!" : "GOOD!",
          color: isPerfect ? "#a3e635" : "#22d3ee",
          life: 0.65,
        };
        sfx.perfect();
        const canvas = canvasRef.current;
        if (canvas) {
          const cx = ((trackIdx + 0.5) / 4) * canvas.width;
          const cy = canvas.height * 0.8;
          for (let i = 0; i < 12; i++) {
            const a = (Math.PI * 2 * i) / 12;
            st.particles.push({
              x: cx,
              y: cy,
              vx: Math.cos(a) * 140,
              vy: Math.sin(a) * 140,
              color: TRACKS[trackIdx].color,
              life: 0.4,
            });
          }
        }
      }
    });
    return unsub;
  }, [registerActionHandler, isPlaying, isPaused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    let rafId;
    let lastTime = performance.now();
    let lastTelemetry = 0;

    const loop = (now) => {
      rafId = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const w = (canvas.width = canvas.clientWidth || 720);
      const h = (canvas.height = canvas.clientHeight || 460);
      const st = stateRef.current;
      if (!st) return;

      if (isPlaying && !isPaused && !st.ended) {
        st.elapsed += dt;
        if (st.elapsed >= SET_DURATION) {
          st.ended = true;
          sfx.collect();
          onGameOver({ score: st.score, maxCombo: st.maxCombo });
        }

        const speed = 0.36 + (st.elapsed / SET_DURATION) * 0.22;
        st.spawnTimer -= dt;
        if (st.spawnTimer <= 0) {
          st.spawnTimer = Math.max(0.62, 1.15 - (st.elapsed / SET_DURATION) * 0.42);
          const col = Math.floor(Math.random() * 4);
          st.notes.push({ col, y: -0.05, hit: false });
        }

        const nextNotes = [];
        for (const n of st.notes) {
          n.y += speed * dt;
          if (!n.hit && n.y > 0.93) {
            n.hit = true;
            st.combo = 0;
            st.misses += 1;
            st.feedback = { text: "MISS", color: "#fb7185", life: 0.5 };
          }
          if (n.y < 1.05 && !n.hit) {
            nextNotes.push(n);
          }
        }
        st.notes = nextNotes;

        for (let i = 0; i < 4; i++) {
          if (st.flashes[i] > 0) st.flashes[i] = Math.max(0, st.flashes[i] - dt);
        }
        if (st.feedback) {
          st.feedback.life -= dt;
          if (st.feedback.life <= 0) st.feedback = null;
        }
        st.particles = st.particles.filter((p) => {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.life -= dt;
          return p.life > 0;
        });

        if (now - lastTelemetry > 120) {
          lastTelemetry = now;
          onTelemetry({
            score: st.score,
            combo: st.combo,
            maxCombo: st.maxCombo,
          });
        }
      }

      renderRhythm(ctx, w, h, st);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, isPaused, onTelemetry, onGameOver]);

  return (
    <canvas
      ref={canvasRef}
      className="h-full w-full rounded-2xl bg-[#070717]"
    />
  );
}

function renderRhythm(ctx, w, h, st) {
  ctx.clearRect(0, 0, w, h);

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "#09061a");
  grad.addColorStop(1, "#120c2c");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const colW = w / 4;
  const hitY = h * 0.8;

  // Lanes & hit rings
  for (let i = 0; i < 4; i++) {
    const tr = TRACKS[i];
    const x0 = i * colW;
    const cx = x0 + colW / 2;

    if (st.flashes[i] > 0) {
      ctx.fillStyle = tr.color + "28";
      ctx.fillRect(x0, 0, colW, h);
    }

    ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.lineTo(x0, h);
    ctx.stroke();

    // Target ring
    ctx.strokeStyle = tr.color;
    ctx.lineWidth = st.flashes[i] > 0 ? 4 : 2.5;
    ctx.beginPath();
    ctx.arc(cx, hitY, 32, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "bold 12px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(tr.label, cx, hitY + 54);
  }

  // Falling notes
  for (const n of st.notes) {
    const tr = TRACKS[n.col];
    const cx = (n.col + 0.5) * colW;
    const cy = n.y * h;
    ctx.save();
    ctx.fillStyle = tr.color;
    ctx.shadowColor = tr.color;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#060913";
    ctx.font = "bold 12px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(tr.key, cx, cy);
    ctx.restore();
  }

  // Particles
  for (const p of st.particles) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, p.life * 2.5);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Feedback banner
  if (st.feedback) {
    ctx.fillStyle = st.feedback.color;
    ctx.font = "900 28px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(st.feedback.text, w / 2, h * 0.42);
  }

  const remaining = Math.max(0, Math.ceil(SET_DURATION - st.elapsed));
  ctx.fillStyle = "#e2e8f0";
  ctx.font = "bold 14px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(`TIME LEFT: ${remaining}s`, 18, 28);

  if (st.combo > 1) {
    ctx.fillStyle = "#a3e635";
    ctx.textAlign = "right";
    ctx.fillText(`${st.combo}x COMBO`, w - 18, 28);
  }
}
