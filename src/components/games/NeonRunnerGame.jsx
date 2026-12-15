"use client";

import { useEffect, useRef } from "react";
import { sfx } from "@/lib/soundEffects";

export default function NeonRunnerGame({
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
      laneIndex: 1, // 0=LEFT, 1=CENTER, 2=RIGHT
      playerX: 0.5,
      jumpY: 0,
      jumpVy: 0,
      isDucking: false,
      duckTimer: 0,
      score: 0,
      combo: 0,
      maxCombo: 0,
      lives: 3,
      speed: 0.52, // depth progress per second
      distance: 0,
      spawnTimer: 0.7,
      invulnTimer: 0,
      entities: [],
      particles: [],
      ended: false,
    };
  }, [isPlaying]);

  useEffect(() => {
    const unsub = registerActionHandler((action) => {
      const st = stateRef.current;
      if (!st || !isPlaying || isPaused || st.ended) return;

      if (action === "JUMP" && st.jumpY <= 0.01) {
        st.jumpVy = 1.95;
        st.isDucking = false;
        st.duckTimer = 0;
        sfx.jump();
      } else if (action === "DUCK") {
        st.isDucking = true;
        st.duckTimer = 0.75;
        if (st.jumpY > 0) {
          st.jumpVy = -2.4; // fast slam down
        }
        sfx.duck();
      } else if (action === "LEFT") {
        st.laneIndex = Math.max(0, st.laneIndex - 1);
        sfx.step();
      } else if (action === "RIGHT") {
        st.laneIndex = Math.min(2, st.laneIndex + 1);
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
        // Sync lane directly to camera pose if using camera
        const pose = livePoseRef.current;
        if (pose.source === "camera") {
          const targetLane =
            pose.lane === "LEFT" ? 0 : pose.lane === "RIGHT" ? 2 : 1;
          st.laneIndex = targetLane;
          if (pose.stance === "DUCK") {
            st.isDucking = true;
            st.duckTimer = 0.2;
          }
        }

        const targetX = st.laneIndex === 0 ? 0.25 : st.laneIndex === 2 ? 0.75 : 0.5;
        st.playerX += (targetX - st.playerX) * Math.min(1, dt * 14);

        // Jump physics
        if (st.jumpY > 0 || st.jumpVy !== 0) {
          st.jumpY += st.jumpVy * dt;
          st.jumpVy -= 5.2 * dt;
          if (st.jumpY <= 0) {
            st.jumpY = 0;
            st.jumpVy = 0;
          }
        }

        // Duck timer
        if (st.duckTimer > 0) {
          st.duckTimer -= dt;
          if (st.duckTimer <= 0) st.isDucking = false;
        }

        if (st.invulnTimer > 0) st.invulnTimer -= dt;

        // Speed ramp & score distance
        st.speed = Math.min(1.15, st.speed + dt * 0.008);
        st.distance += st.speed * dt * 100;
        st.score += Math.round(dt * 18 * (1 + st.combo * 0.1));

        // Spawn obstacles & orbs
        st.spawnTimer -= dt;
        if (st.spawnTimer <= 0) {
          st.spawnTimer = Math.max(0.55, 1.25 - (st.speed - 0.52) * 0.85);
          const lane = Math.floor(Math.random() * 3);
          const roll = Math.random();
          if (roll < 0.32) {
            st.entities.push({ type: "ORB", lane, z: 0.04, hit: false });
          } else if (roll < 0.58) {
            st.entities.push({ type: "BARRIER", lane, z: 0.04, hit: false });
          } else if (roll < 0.82) {
            st.entities.push({ type: "DRONE", lane, z: 0.04, hit: false });
          } else {
            st.entities.push({ type: "WALL", lane, z: 0.04, hit: false });
          }
        }

        // Update entities moving toward camera (z: 0 -> 1)
        const nextEntities = [];
        for (const ent of st.entities) {
          ent.z += st.speed * dt * (0.45 + ent.z * 1.15);

          // Collision window near player (z between 0.84 and 0.96)
          if (!ent.hit && ent.z >= 0.84 && ent.z <= 0.96) {
            const laneMatch = ent.lane === st.laneIndex;
            if (laneMatch) {
              if (ent.type === "ORB") {
                ent.hit = true;
                st.combo += 1;
                st.maxCombo = Math.max(st.maxCombo, st.combo);
                st.score += 50 + st.combo * 10;
                sfx.collect();
                spawnBurst(st.particles, w * st.playerX, h * 0.72, "#a3e635");
              } else if (st.invulnTimer <= 0) {
                const clearedByJump =
                  ent.type === "BARRIER" && st.jumpY > 0.16;
                const clearedByDuck =
                  ent.type === "DRONE" && st.isDucking && st.jumpY < 0.08;

                if (clearedByJump || clearedByDuck) {
                  ent.hit = true;
                  st.combo += 1;
                  st.maxCombo = Math.max(st.maxCombo, st.combo);
                  st.score += 35;
                  sfx.perfect();
                  spawnBurst(st.particles, w * st.playerX, h * 0.78, "#22d3ee");
                } else {
                  ent.hit = true;
                  st.lives -= 1;
                  st.combo = 0;
                  st.invulnTimer = 1.2;
                  sfx.hit();
                  spawnBurst(st.particles, w * st.playerX, h * 0.76, "#fb7185");
                  if (st.lives <= 0) {
                    st.ended = true;
                    sfx.gameOver();
                    onGameOver({
                      score: st.score,
                      maxCombo: st.maxCombo,
                    });
                  }
                }
              }
            }
          }

          if (ent.z < 1.12 && !ent.hit) {
            nextEntities.push(ent);
          } else if (ent.hit && ent.type !== "ORB" && ent.z < 1.08) {
            // Keep dodged obstacle passing smoothly behind
            nextEntities.push(ent);
          }
        }
        st.entities = nextEntities;

        // Particles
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

      // Render 3D cyber corridor
      renderRunner(ctx, w, h, st, now);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, isPaused, livePoseRef, onTelemetry, onGameOver]);

  return (
    <canvas
      ref={canvasRef}
      className="h-full w-full rounded-2xl bg-[#040711]"
    />
  );
}

function spawnBurst(particles, x, y, color) {
  for (let i = 0; i < 14; i++) {
    const angle = (Math.PI * 2 * i) / 14;
    const spd = 90 + Math.random() * 140;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      color,
      life: 0.45,
    });
  }
}

function renderRunner(ctx, w, h, st, now) {
  ctx.clearRect(0, 0, w, h);

  // Sky / grid gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "#050816");
  grad.addColorStop(0.36, "#0d1633");
  grad.addColorStop(1, "#030712");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const horizonY = h * 0.28;
  const centerX = w * 0.5;

  // Perspective lanes
  const laneTop = [centerX - w * 0.08, centerX, centerX + w * 0.08];
  const laneBot = [w * 0.16, centerX, w * 0.84];

  // Track floor
  ctx.fillStyle = "rgba(14, 24, 52, 0.7)";
  ctx.beginPath();
  ctx.moveTo(centerX - w * 0.14, horizonY);
  ctx.lineTo(centerX + w * 0.14, horizonY);
  ctx.lineTo(w * 0.96, h);
  ctx.lineTo(w * 0.04, h);
  ctx.closePath();
  ctx.fill();

  // Horizontal speed grid lines
  const offset = ((st.distance * 0.03) % 1);
  ctx.strokeStyle = "rgba(34, 211, 238, 0.22)";
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 10; i++) {
    const t = Math.pow((i + offset) / 10, 1.8);
    const y = horizonY + t * (h - horizonY);
    const halfW = w * 0.14 + t * (w * 0.46 - w * 0.14);
    ctx.beginPath();
    ctx.moveTo(centerX - halfW, y);
    ctx.lineTo(centerX + halfW, y);
    ctx.stroke();
  }

  // Lane dividers
  const divTop = [
    centerX - w * 0.14,
    centerX - w * 0.045,
    centerX + w * 0.045,
    centerX + w * 0.14,
  ];
  const divBot = [w * 0.04, w * 0.34, w * 0.66, w * 0.96];
  ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(divTop[i], horizonY);
    ctx.lineTo(divBot[i], h);
    ctx.stroke();
  }

  // Draw entities sorted back-to-front
  const sorted = [...st.entities].sort((a, b) => a.z - b.z);
  for (const ent of sorted) {
    const t = Math.pow(Math.max(0.01, ent.z), 1.45);
    const y = horizonY + t * (h * 0.88 - horizonY);
    const x =
      laneTop[ent.lane] + t * (laneBot[ent.lane] - laneTop[ent.lane]);
    const scale = 0.18 + t * 0.95;

    if (ent.type === "ORB") {
      const r = 16 * scale;
      ctx.save();
      ctx.fillStyle = "#a3e635";
      ctx.shadowColor = "#a3e635";
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(x, y - 24 * scale, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (ent.type === "BARRIER") {
      // Low laser hurdle -> JUMP!
      const bw = 90 * scale;
      const bh = 28 * scale;
      ctx.fillStyle = "rgba(249, 115, 22, 0.9)";
      ctx.fillRect(x - bw / 2, y - bh, bw, bh);
      ctx.strokeStyle = "#fed7aa";
      ctx.lineWidth = 2;
      ctx.strokeRect(x - bw / 2, y - bh, bw, bh);
      if (t > 0.35) {
        ctx.fillStyle = "#fff";
        ctx.font = `bold ${Math.round(11 * scale)}px sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText("JUMP!", x, y - bh - 6 * scale);
      }
    } else if (ent.type === "DRONE") {
      // High hovering drone -> DUCK!
      const dw = 92 * scale;
      const dh = 32 * scale;
      const droneY = y - 66 * scale;
      ctx.fillStyle = "rgba(236, 72, 153, 0.88)";
      ctx.beginPath();
      ctx.roundRect(x - dw / 2, droneY, dw, dh, 8 * scale);
      ctx.fill();
      ctx.strokeStyle = "#fbcfe8";
      ctx.lineWidth = 2;
      ctx.stroke();
      if (t > 0.35) {
        ctx.fillStyle = "#fbcfe8";
        ctx.font = `bold ${Math.round(11 * scale)}px sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText("DUCK!", x, droneY - 6 * scale);
      }
    } else if (ent.type === "WALL") {
      // Full wall -> STEP LEFT / RIGHT
      const ww = 92 * scale;
      const wh = 82 * scale;
      ctx.fillStyle = "rgba(239, 68, 68, 0.85)";
      ctx.fillRect(x - ww / 2, y - wh, ww, wh);
      ctx.strokeStyle = "#fecaca";
      ctx.lineWidth = 2;
      ctx.strokeRect(x - ww / 2, y - wh, ww, wh);
      if (t > 0.35) {
        ctx.fillStyle = "#fff";
        ctx.font = `bold ${Math.round(11 * scale)}px sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText("DODGE!", x, y - wh - 6 * scale);
      }
    }
  }

  // Draw Runner Avatar
  const px =
    st.playerX < 0.38
      ? w * 0.16 + ((st.playerX - 0.25) / 0.25) * (w * 0.34)
      : st.playerX > 0.62
      ? w * 0.5 + ((st.playerX - 0.5) / 0.25) * (w * 0.34)
      : w * 0.5 + ((st.playerX - 0.5) / 0.25) * (w * 0.34);
  const groundY = h * 0.86;
  const py = groundY - st.jumpY * h * 0.36;

  // Shadow
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.beginPath();
  ctx.ellipse(px, groundY + 6, 30 - st.jumpY * 22, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  const blink = st.invulnTimer > 0 && Math.floor(now / 80) % 2 === 0;
  if (!blink) {
    ctx.save();
    const avatarH = st.isDucking ? 34 : 70;
    const avatarW = st.isDucking ? 54 : 42;
    ctx.shadowColor = "#22d3ee";
    ctx.shadowBlur = 18;
    ctx.fillStyle = st.isDucking ? "#fb923c" : st.jumpY > 0.05 ? "#a3e635" : "#22d3ee";
    ctx.beginPath();
    ctx.roundRect(px - avatarW / 2, py - avatarH, avatarW, avatarH, 12);
    ctx.fill();

    // Visor
    ctx.fillStyle = "#060913";
    ctx.fillRect(px - avatarW * 0.32, py - avatarH + 10, avatarW * 0.64, 10);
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

  // Top-left Lives & Combo inside canvas
  ctx.fillStyle = "#e2e8f0";
  ctx.font = "bold 14px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(`SHIELDS: ${"♥ ".repeat(Math.max(0, st.lives))}`, 18, 28);
  if (st.combo > 1) {
    ctx.fillStyle = "#a3e635";
    ctx.textAlign = "right";
    ctx.fillText(`${st.combo}x COMBO`, w - 18, 28);
  }
}
