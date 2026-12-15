"use client";

import { useEffect, useRef } from "react";
import { sfx } from "@/lib/soundEffects";

export default function MeteorDodgeGame({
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
    stateRef.current = {
      playerX: 0.5,
      targetX: 0.5,
      jumpY: 0,
      jumpVy: 0,
      isDucking: false,
      duckTimer: 0,
      score: 0,
      combo: 0,
      maxCombo: 0,
      lives: 3,
      wave: 1,
      elapsed: 0,
      spawnTimer: 0.6,
      waveTimer: 5.0,
      invulnTimer: 0,
      items: [],
      sweeps: [],
      particles: [],
      stars: Array.from({ length: 48 }, () => ({
        x: Math.random(),
        y: Math.random(),
        r: 1 + Math.random() * 1.8,
      })),
      ended: false,
    };
  }, [isPlaying]);

  useEffect(() => {
    const unsub = registerActionHandler((action) => {
      const st = stateRef.current;
      if (!st || !isPlaying || isPaused || st.ended) return;

      if (action === "JUMP" && st.jumpY <= 0.01) {
        st.jumpVy = 2.05;
        st.isDucking = false;
        st.duckTimer = 0;
        sfx.jump();
      } else if (action === "DUCK") {
        st.isDucking = true;
        st.duckTimer = 0.75;
        if (st.jumpY > 0) st.jumpVy = -2.4;
        sfx.duck();
      } else if (action === "LEFT") {
        st.targetX = Math.max(0.1, st.targetX - 0.18);
        sfx.step();
      } else if (action === "RIGHT") {
        st.targetX = Math.min(0.9, st.targetX + 0.18);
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
        st.elapsed += dt;
        st.wave = 1 + Math.floor(st.elapsed / 18);

        const pose = livePoseRef.current;
        if (pose.source === "camera") {
          st.targetX = pose.normalizedX;
          if (pose.stance === "DUCK") {
            st.isDucking = true;
            st.duckTimer = 0.2;
          }
        }

        st.playerX += (st.targetX - st.playerX) * Math.min(1, dt * 12);

        if (st.jumpY > 0 || st.jumpVy !== 0) {
          st.jumpY += st.jumpVy * dt;
          st.jumpVy -= 5.2 * dt;
          if (st.jumpY <= 0) {
            st.jumpY = 0;
            st.jumpVy = 0;
          }
        }

        if (st.duckTimer > 0) {
          st.duckTimer -= dt;
          if (st.duckTimer <= 0) st.isDucking = false;
        }
        if (st.invulnTimer > 0) st.invulnTimer -= dt;

        st.score += Math.round(dt * 15);

        // Spawn falling meteors & golden stars
        st.spawnTimer -= dt;
        if (st.spawnTimer <= 0) {
          st.spawnTimer = Math.max(0.28, 0.72 - st.wave * 0.06);
          const isStar = Math.random() < 0.28;
          st.items.push({
            type: isStar ? "STAR" : "METEOR",
            x: 0.08 + Math.random() * 0.84,
            y: -0.05,
            vy: (isStar ? 0.34 : 0.4 + st.wave * 0.05) + Math.random() * 0.12,
            r: isStar ? 16 : 20,
          });
        }

        // Spawn horizontal shockwaves (JUMP) or high plasma beams (DUCK)
        st.waveTimer -= dt;
        if (st.waveTimer <= 0) {
          st.waveTimer = Math.max(3.2, 6.0 - st.wave * 0.35);
          const fromLeft = Math.random() < 0.5;
          const isLow = Math.random() < 0.5;
          st.sweeps.push({
            kind: isLow ? "SHOCKWAVE" : "PLASMA_BEAM",
            x: fromLeft ? -0.15 : 1.15,
            vx: fromLeft ? 0.48 : -0.48,
            cleared: false,
          });
        }

        const pScreenX = st.playerX * w;
        const groundY = h * 0.87;
        const playerH = st.isDucking ? 34 : 68;
        const playerTop = groundY - st.jumpY * h * 0.38 - playerH;
        const playerBottom = groundY - st.jumpY * h * 0.38;

        // Update falling items
        const nextItems = [];
        for (const item of st.items) {
          item.y += item.vy * dt;
          const ix = item.x * w;
          const iy = item.y * h;
          const hitX = Math.abs(ix - pScreenX) < 26 + item.r;
          const hitY = iy + item.r > playerTop && iy - item.r < playerBottom;

          if (hitX && hitY) {
            if (item.type === "STAR") {
              st.combo += 1;
              st.maxCombo = Math.max(st.maxCombo, st.combo);
              st.score += 75 + st.combo * 12;
              sfx.collect();
              burst(st.particles, ix, iy, "#facc15");
              continue;
            } else if (st.invulnTimer <= 0) {
              st.lives -= 1;
              st.combo = 0;
              st.invulnTimer = 1.2;
              sfx.hit();
              burst(st.particles, ix, iy, "#fb7185");
              if (st.lives <= 0) {
                st.ended = true;
                sfx.gameOver();
                onGameOver({ score: st.score, maxCombo: st.maxCombo });
              }
              continue;
            }
          }

          if (item.y < 1.08) nextItems.push(item);
        }
        st.items = nextItems;

        // Update sweeping shockwaves / plasma beams
        const nextSweeps = [];
        for (const sw of st.sweeps) {
          sw.x += sw.vx * dt;
          const sx = sw.x * w;
          if (!sw.cleared && Math.abs(sx - pScreenX) < 26) {
            if (sw.kind === "SHOCKWAVE") {
              if (st.jumpY > 0.16) {
                sw.cleared = true;
                st.combo += 1;
                st.maxCombo = Math.max(st.maxCombo, st.combo);
                st.score += 60;
                sfx.perfect();
              } else if (st.invulnTimer <= 0) {
                sw.cleared = true;
                st.lives -= 1;
                st.combo = 0;
                st.invulnTimer = 1.2;
                sfx.hit();
                if (st.lives <= 0) {
                  st.ended = true;
                  sfx.gameOver();
                  onGameOver({ score: st.score, maxCombo: st.maxCombo });
                }
              }
            } else if (sw.kind === "PLASMA_BEAM") {
              if (st.isDucking) {
                sw.cleared = true;
                st.combo += 1;
                st.maxCombo = Math.max(st.maxCombo, st.combo);
                st.score += 60;
                sfx.perfect();
              } else if (st.invulnTimer <= 0) {
                sw.cleared = true;
                st.lives -= 1;
                st.combo = 0;
                st.invulnTimer = 1.2;
                sfx.hit();
                if (st.lives <= 0) {
                  st.ended = true;
                  sfx.gameOver();
                  onGameOver({ score: st.score, maxCombo: st.maxCombo });
                }
              }
            }
          }
          if (sw.x > -0.25 && sw.x < 1.25) nextSweeps.push(sw);
        }
        st.sweeps = nextSweeps;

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
            lives: st.lives,
          });
        }
      }

      renderMeteor(ctx, w, h, st, now);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, isPaused, livePoseRef, onTelemetry, onGameOver]);

  return (
    <canvas
      ref={canvasRef}
      className="h-full w-full rounded-2xl bg-[#050714]"
    />
  );
}

function burst(particles, x, y, color) {
  for (let i = 0; i < 12; i++) {
    const a = (Math.PI * 2 * i) / 12;
    const s = 80 + Math.random() * 140;
    particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      color,
      life: 0.45,
    });
  }
}

function renderMeteor(ctx, w, h, st, now) {
  ctx.clearRect(0, 0, w, h);

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "#050714");
  grad.addColorStop(1, "#120d26");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Stars
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  for (const s of st.stars) {
    ctx.beginPath();
    ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ground floor
  const groundY = h * 0.87;
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0, groundY, w, h - groundY);
  ctx.strokeStyle = "#f97316";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.lineTo(w, groundY);
  ctx.stroke();

  // Falling items
  for (const item of st.items) {
    const x = item.x * w;
    const y = item.y * h;
    if (item.type === "STAR") {
      ctx.save();
      ctx.fillStyle = "#facc15";
      ctx.shadowColor = "#facc15";
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(x, y, item.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      ctx.save();
      ctx.fillStyle = "#f97316";
      ctx.shadowColor = "#ef4444";
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(x, y, item.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.arc(x - 4, y + 4, item.r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Sweeps
  for (const sw of st.sweeps) {
    const x = sw.x * w;
    if (sw.kind === "SHOCKWAVE") {
      ctx.save();
      ctx.fillStyle = "#ef4444";
      ctx.shadowColor = "#ef4444";
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(x, groundY - 16, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("JUMP!", x, groundY - 40);
      ctx.restore();
    } else {
      ctx.save();
      ctx.fillStyle = "#ec4899";
      ctx.shadowColor = "#ec4899";
      ctx.shadowBlur = 14;
      ctx.fillRect(x - 26, groundY - 68, 52, 24);
      ctx.fillStyle = "#fff";
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("DUCK!", x, groundY - 76);
      ctx.restore();
    }
  }

  // Player
  const px = st.playerX * w;
  const py = groundY - st.jumpY * h * 0.38;
  const blink = st.invulnTimer > 0 && Math.floor(now / 80) % 2 === 0;
  if (!blink) {
    const ph = st.isDucking ? 34 : 68;
    const pw = st.isDucking ? 52 : 38;
    ctx.save();
    ctx.fillStyle = st.isDucking ? "#fb923c" : st.jumpY > 0.05 ? "#a3e635" : "#22d3ee";
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.roundRect(px - pw / 2, py - ph, pw, ph, 11);
    ctx.fill();
    ctx.restore();
  }

  // Particles
  for (const p of st.particles) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, p.life * 2);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // HUD overlay
  ctx.fillStyle = "#e2e8f0";
  ctx.font = "bold 14px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(
    `WAVE ${st.wave}  •  SHIELDS: ${"♥ ".repeat(Math.max(0, st.lives))}`,
    18,
    28
  );
  if (st.combo > 1) {
    ctx.fillStyle = "#facc15";
    ctx.textAlign = "right";
    ctx.fillText(`${st.combo}x COMBO`, w - 18, 28);
  }
}
