"use client";

import { useEffect, useRef } from "react";
import { sfx } from "@/lib/soundEffects";

export default function SkyVaultGame({
  isPlaying,
  isPaused,
  livePoseRef,
  registerActionHandler,
  onTelemetry,
  onGameOver,
}) {
  const canvasRef = useRef(null);
  const stateRef = useRef(null);

  useEffect(() => {
    const platforms = [];
    for (let i = 0; i < 8; i++) {
      platforms.push({
        x: 0.15 + Math.random() * 0.7,
        y: 0.88 - i * 0.12,
        w: 0.2,
        boost: i % 4 === 2,
      });
    }

    stateRef.current = {
      px: 0.5,
      targetX: 0.5,
      py: 0.72,
      vy: -0.65,
      isDucking: false,
      duckTimer: 0,
      score: 0,
      combo: 0,
      maxCombo: 0,
      lives: 3,
      platforms,
      gems: [{ x: 0.5, y: 0.45 }],
      birds: [],
      particles: [],
      invuln: 0,
      ended: false,
    };
  }, [isPlaying]);

  useEffect(() => {
    const unsub = registerActionHandler((action) => {
      const st = stateRef.current;
      if (!st || !isPlaying || isPaused || st.ended) return;

      if (action === "JUMP") {
        // Physical jump grants a super air-vault boost!
        st.vy = -0.95;
        st.combo += 1;
        st.maxCombo = Math.max(st.maxCombo, st.combo);
        st.score += 30;
        sfx.jump();
      } else if (action === "DUCK") {
        st.isDucking = true;
        st.duckTimer = 0.65;
        st.vy = Math.max(st.vy, 0.75); // fast dive
        sfx.duck();
      } else if (action === "LEFT") {
        st.targetX = Math.max(0.08, st.targetX - 0.18);
        sfx.step();
      } else if (action === "RIGHT") {
        st.targetX = Math.min(0.92, st.targetX + 0.18);
        sfx.step();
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
        const pose = livePoseRef.current;
        if (pose.source === "camera") {
          st.targetX = pose.normalizedX;
          if (pose.stance === "DUCK") {
            st.isDucking = true;
            st.duckTimer = 0.2;
          }
        }

        st.px += (st.targetX - st.px) * Math.min(1, dt * 11);

        if (st.duckTimer > 0) {
          st.duckTimer -= dt;
          if (st.duckTimer <= 0) st.isDucking = false;
        }
        if (st.invuln > 0) st.invuln -= dt;

        // Gravity
        st.vy += 1.45 * dt;
        st.py += st.vy * dt;

        // Bounce off platforms when falling
        if (st.vy > 0) {
          for (const plat of st.platforms) {
            if (
              Math.abs(st.px - plat.x) < plat.w * 0.58 &&
              Math.abs(st.py - plat.y) < 0.038
            ) {
              st.vy = plat.boost ? -1.15 : -0.78;
              st.score += plat.boost ? 60 : 20;
              if (plat.boost) {
                st.combo += 1;
                st.maxCombo = Math.max(st.maxCombo, st.combo);
                sfx.collect();
              } else {
                sfx.step();
              }
            }
          }
        }

        // Scroll world down when climbing above 0.42
        if (st.py < 0.42) {
          const shift = 0.42 - st.py;
          st.py = 0.42;
          st.score += Math.round(shift * 450);

          for (const plat of st.platforms) {
            plat.y += shift;
            if (plat.y > 1.02) {
              plat.y = -0.04;
              plat.x = 0.14 + Math.random() * 0.72;
              plat.boost = Math.random() < 0.25;
              if (Math.random() < 0.45) {
                st.gems.push({ x: plat.x, y: plat.y - 0.07 });
              }
              if (Math.random() < 0.22) {
                st.birds.push({
                  x: Math.random() < 0.5 ? -0.08 : 1.08,
                  y: 0.2 + Math.random() * 0.35,
                  vx: Math.random() < 0.5 ? 0.32 : -0.32,
                });
              }
            }
          }

          for (const g of st.gems) g.y += shift;
          for (const b of st.birds) b.y += shift;
        }

        // Collect gems
        st.gems = st.gems.filter((g) => {
          if (Math.hypot(g.x - st.px, g.y - st.py) < 0.075) {
            st.combo += 1;
            st.maxCombo = Math.max(st.maxCombo, st.combo);
            st.score += 90;
            sfx.collect();
            return false;
          }
          return g.y < 1.05;
        });

        // Storm birds (ducking avoids them!)
        st.birds = st.birds.filter((b) => {
          b.x += b.vx * dt;
          if (
            !st.isDucking &&
            st.invuln <= 0 &&
            Math.hypot(b.x - st.px, b.y - st.py) < 0.07
          ) {
            st.lives -= 1;
            st.combo = 0;
            st.invuln = 1.2;
            sfx.hit();
            if (st.lives <= 0) {
              st.ended = true;
              sfx.gameOver();
              onGameOver({ score: st.score, maxCombo: st.maxCombo });
            }
            return false;
          }
          return b.x > -0.2 && b.x < 1.2 && b.y < 1.05;
        });

        // Safety jetpack if fallen off bottom
        if (st.py > 1.02) {
          st.lives -= 1;
          st.combo = 0;
          if (st.lives <= 0) {
            st.ended = true;
            sfx.gameOver();
            onGameOver({ score: st.score, maxCombo: st.maxCombo });
          } else {
            st.py = 0.65;
            st.vy = -0.95;
            st.invuln = 1.2;
            sfx.hit();
          }
        }

        if (now - lastTelemetry > 120) {
          lastTelemetry = now;
          onTelemetry({
            score: st.score,
            combo: st.combo,
            maxCombo: st.maxCombo,
            lives: st.lives,
          });
        }
      }

      renderSky(ctx, w, h, st, now);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, isPaused, livePoseRef, onTelemetry, onGameOver]);

  return (
    <canvas
      ref={canvasRef}
      className="h-full w-full rounded-2xl bg-[#04101d]"
    />
  );
}

function renderSky(ctx, w, h, st, now) {
  ctx.clearRect(0, 0, w, h);

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "#04101f");
  grad.addColorStop(1, "#0b253c");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Platforms
  for (const plat of st.platforms) {
    const px = plat.x * w;
    const py = plat.y * h;
    const pw = plat.w * w;
    ctx.fillStyle = plat.boost ? "#a3e635" : "#22d3ee";
    ctx.beginPath();
    ctx.roundRect(px - pw / 2, py, pw, 12, 6);
    ctx.fill();
  }

  // Gems
  for (const g of st.gems) {
    ctx.save();
    ctx.fillStyle = "#facc15";
    ctx.shadowColor = "#facc15";
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(g.x * w, g.y * h, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Storm birds
  for (const b of st.birds) {
    ctx.fillStyle = "#fb7185";
    ctx.beginPath();
    ctx.ellipse(b.x * w, b.y * h, 20, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 10px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("DUCK!", b.x * w, b.y * h - 16);
  }

  // Player
  const blink = st.invuln > 0 && Math.floor(now / 80) % 2 === 0;
  if (!blink) {
    const x = st.px * w;
    const y = st.py * h;
    const ph = st.isDucking ? 26 : 44;
    const pw = st.isDucking ? 40 : 30;
    ctx.save();
    ctx.fillStyle = st.isDucking ? "#fb923c" : "#a3e635";
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.roundRect(x - pw / 2, y - ph, pw, ph, 10);
    ctx.fill();
    ctx.restore();
  }

  ctx.fillStyle = "#e2e8f0";
  ctx.font = "bold 14px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(`JETPACKS: ${"⚡ ".repeat(Math.max(0, st.lives))}`, 18, 28);
  if (st.combo > 1) {
    ctx.fillStyle = "#a3e635";
    ctx.textAlign = "right";
    ctx.fillText(`${st.combo}x COMBO`, w - 18, 28);
  }
}
