"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const POSE_CONNECTIONS = [
  [11, 12], // shoulders
  [11, 13],
  [13, 15], // left arm
  [12, 14],
  [14, 16], // right arm
  [11, 23],
  [12, 24], // torso
  [23, 24], // hips
  [23, 25],
  [25, 27], // left leg
  [24, 26],
  [26, 28], // right leg
];

/**
 * Real-time webcam pose tracking hook powered by MediaPipe PoseLandmarker.
 * Detects physical LEFT, RIGHT, JUMP, and DUCK movements in real time.
 */
export function usePoseTracker({
  enabled = true,
  sensitivity = 1.0,
  onMoveEvent,
} = {}) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const landmarkerRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const onMoveEventRef = useRef(onMoveEvent);
  onMoveEventRef.current = onMoveEvent;

  const sensitivityRef = useRef(sensitivity);
  sensitivityRef.current = sensitivity;

  const [cameraStatus, setCameraStatus] = useState("idle"); // idle | loading | ready | error
  const [errorMessage, setErrorMessage] = useState("");
  const [poseState, setPoseState] = useState({
    lane: "CENTER",
    stance: "STANDING",
    confidence: 0,
    calibrated: false,
    fps: 0,
    normalizedX: 0.5,
  });

  // Live mutable pose ref for 60fps canvas games without React re-render lag
  const livePoseRef = useRef({
    lane: "CENTER",
    stance: "STANDING",
    normalizedX: 0.5,
    deltaY: 0,
    confidence: 0,
    calibrated: false,
    lastJumpAt: 0,
    lastDuckAt: 0,
  });

  // Calibration baseline & smoothing state
  const calibRef = useRef({
    calibrated: false,
    centerX: 0.5,
    baseY: 0.42,
    baseScale: 0.22,
    autoSamples: [],
    smoothX: 0.5,
    smoothY: 0.42,
    prevY: 0.42,
    lastLane: "CENTER",
    lastStance: "STANDING",
    lastJumpTrigger: 0,
    lastDuckTrigger: 0,
    lastFpsTime: 0,
    frameCount: 0,
    currentFps: 0,
  });

  const calibrate = useCallback(() => {
    const c = calibRef.current;
    c.centerX = c.smoothX;
    c.baseY = c.smoothY;
    c.calibrated = true;
    c.autoSamples = [];
    livePoseRef.current.calibrated = true;
    setPoseState((prev) => ({ ...prev, calibrated: true }));
  }, []);

  const stopCamera = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      stopCamera();
      setCameraStatus("idle");
      return;
    }

    let cancelled = false;

    async function initCameraAndPose() {
      try {
        setCameraStatus("loading");
        setErrorMessage("");

        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error(
            "Camera API is unavailable in this browser. You can use Keyboard Mode."
          );
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 640 },
            height: { ideal: 480 },
            facingMode: "user",
          },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        // Load MediaPipe PoseLandmarker dynamically on client
        const vision = await import("@mediapipe/tasks-vision");
        const { FilesetResolver, PoseLandmarker } = vision;

        const fileset = await FilesetResolver.forVisionTasks(
          "/mediapipe/wasm"
        );

        let landmarker;
        try {
          landmarker = await PoseLandmarker.createFromOptions(fileset, {
            baseOptions: {
              modelAssetPath:
                "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
              delegate: "GPU",
            },
            runningMode: "VIDEO",
            numPoses: 1,
            minPoseDetectionConfidence: 0.45,
            minPosePresenceConfidence: 0.45,
            minTrackingConfidence: 0.45,
          });
        } catch {
          // Fallback to CPU delegate if WebGL/GPU delegate is unavailable
          landmarker = await PoseLandmarker.createFromOptions(fileset, {
            baseOptions: {
              modelAssetPath:
                "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
              delegate: "CPU",
            },
            runningMode: "VIDEO",
            numPoses: 1,
            minPoseDetectionConfidence: 0.45,
            minPosePresenceConfidence: 0.45,
            minTrackingConfidence: 0.45,
          });
        }

        if (cancelled) {
          landmarker.close();
          return;
        }

        landmarkerRef.current = landmarker;
        setCameraStatus("ready");

        let lastVideoTime = -1;
        let lastUiSync = 0;

        const detectLoop = (now) => {
          if (cancelled) return;
          const video = videoRef.current;
          const canvas = canvasRef.current;

          if (
            video &&
            video.readyState >= 2 &&
            landmarkerRef.current &&
            video.currentTime !== lastVideoTime
          ) {
            lastVideoTime = video.currentTime;
            const result = landmarkerRef.current.detectForVideo(video, now);

            const c = calibRef.current;
            c.frameCount += 1;
            if (now - c.lastFpsTime >= 1000) {
              c.currentFps = c.frameCount;
              c.frameCount = 0;
              c.lastFpsTime = now;
            }

            if (canvas) {
              if (
                canvas.width !== video.videoWidth ||
                canvas.height !== video.videoHeight
              ) {
                canvas.width = video.videoWidth || 640;
                canvas.height = video.videoHeight || 480;
              }
            }

            const ctx = canvas?.getContext("2d");
            if (ctx && canvas) {
              ctx.clearRect(0, 0, canvas.width, canvas.height);
            }

            if (result?.landmarks?.length > 0) {
              const lm = result.landmarks[0];
              const nose = lm[0];
              const lShoulder = lm[11];
              const rShoulder = lm[12];
              const lHip = lm[23];
              const rHip = lm[24];

              const shoulderVisible =
                (lShoulder?.visibility ?? 0) > 0.35 &&
                (rShoulder?.visibility ?? 0) > 0.35;

              if (shoulderVisible) {
                // Mirror X so moving physically LEFT goes LEFT on screen
                const rawShoulderX = 1 - (lShoulder.x + rShoulder.x) / 2;
                const rawShoulderY = (lShoulder.y + rShoulder.y) / 2;
                const shoulderW = Math.abs(lShoulder.x - rShoulder.x);

                const hipVisible =
                  (lHip?.visibility ?? 0) > 0.35 &&
                  (rHip?.visibility ?? 0) > 0.35;
                const rawHipX = hipVisible
                  ? 1 - (lHip.x + rHip.x) / 2
                  : rawShoulderX;

                const bodyX = rawShoulderX * 0.65 + rawHipX * 0.35;
                const noseY = nose?.visibility > 0.35 ? nose.y : rawShoulderY - 0.12;
                const bodyY = rawShoulderY * 0.65 + noseY * 0.35;

                // Exponential smoothing for rock-steady tracking
                c.prevY = c.smoothY;
                c.smoothX = c.smoothX * 0.62 + bodyX * 0.38;
                c.smoothY = c.smoothY * 0.58 + bodyY * 0.42;
                c.baseScale = Math.max(
                  0.12,
                  Math.min(0.45, c.baseScale * 0.9 + shoulderW * 0.1)
                );

                // Auto-calibrate during initial 12 frames
                if (!c.calibrated) {
                  c.autoSamples.push({ x: c.smoothX, y: c.smoothY });
                  if (c.autoSamples.length >= 12) {
                    const avgX =
                      c.autoSamples.reduce((s, p) => s + p.x, 0) /
                      c.autoSamples.length;
                    const avgY =
                      c.autoSamples.reduce((s, p) => s + p.y, 0) /
                      c.autoSamples.length;
                    c.centerX = avgX;
                    c.baseY = avgY;
                    c.calibrated = true;
                  }
                }

                const sens = sensitivityRef.current || 1.0;
                const threshX = Math.max(0.085, c.baseScale * 0.46) / sens;
                const hystX = threshX * 0.68;

                const dx = c.smoothX - c.centerX;
                let lane = c.lastLane;
                if (c.lastLane === "CENTER") {
                  if (dx < -threshX) lane = "LEFT";
                  else if (dx > threshX) lane = "RIGHT";
                } else if (c.lastLane === "LEFT") {
                  if (dx > -hystX) lane = dx > threshX ? "RIGHT" : "CENTER";
                } else if (c.lastLane === "RIGHT") {
                  if (dx < hystX) lane = dx < -threshX ? "LEFT" : "CENTER";
                }

                const dy = c.smoothY - c.baseY;
                const velY = c.smoothY - c.prevY; // negative means moving UP quickly
                const jumpThresh = Math.max(0.055, c.baseScale * 0.28) / sens;
                const duckThresh = Math.max(0.075, c.baseScale * 0.36) / sens;

                let stance = "STANDING";
                if (dy < -jumpThresh || (velY < -0.022 / sens && dy < -jumpThresh * 0.45)) {
                  stance = "JUMP";
                } else if (dy > duckThresh) {
                  stance = "DUCK";
                }

                // Emit discrete events on state transitions
                if (lane !== c.lastLane) {
                  if (lane === "LEFT") {
                    onMoveEventRef.current?.("LEFT");
                  } else if (lane === "RIGHT") {
                    onMoveEventRef.current?.("RIGHT");
                  }
                  c.lastLane = lane;
                }

                if (stance === "JUMP" && c.lastStance !== "JUMP") {
                  if (now - c.lastJumpTrigger > 320) {
                    c.lastJumpTrigger = now;
                    livePoseRef.current.lastJumpAt = now;
                    onMoveEventRef.current?.("JUMP");
                  }
                }

                if (stance === "DUCK" && c.lastStance !== "DUCK") {
                  if (now - c.lastDuckTrigger > 300) {
                    c.lastDuckTrigger = now;
                    livePoseRef.current.lastDuckAt = now;
                    onMoveEventRef.current?.("DUCK");
                  }
                }
                c.lastStance = stance;

                // Continuous normalized X centered around calibrated centerX
                const normalizedX = Math.max(
                  0.05,
                  Math.min(0.95, 0.5 + (c.smoothX - c.centerX) * (1.85 * sens))
                );

                const confidence = Math.round(
                  ((lShoulder.visibility + rShoulder.visibility) / 2) * 100
                );

                livePoseRef.current = {
                  ...livePoseRef.current,
                  lane,
                  stance,
                  normalizedX,
                  deltaY: dy,
                  confidence,
                  calibrated: c.calibrated,
                };

                // Draw mirrored skeleton & calibration reticle on overlay canvas
                if (ctx && canvas) {
                  drawOverlay(
                    ctx,
                    canvas.width,
                    canvas.height,
                    lm,
                    c,
                    threshX,
                    jumpThresh,
                    duckThresh,
                    lane,
                    stance
                  );
                }

                if (now - lastUiSync > 90) {
                  lastUiSync = now;
                  setPoseState({
                    lane,
                    stance,
                    confidence,
                    calibrated: c.calibrated,
                    fps: c.currentFps,
                    normalizedX,
                  });
                }
              }
            }
          }

          rafRef.current = requestAnimationFrame(detectLoop);
        };

        rafRef.current = requestAnimationFrame(detectLoop);
      } catch (err) {
        if (!cancelled) {
          console.error("Camera / Pose init error:", err);
          setCameraStatus("error");
          setErrorMessage(
            err?.message ||
              "Could not access webcam. Allow camera permissions or switch to Keyboard Mode."
          );
        }
      }
    }

    initCameraAndPose();

    return () => {
      cancelled = true;
      stopCamera();
      if (landmarkerRef.current) {
        try {
          landmarkerRef.current.close();
        } catch {}
        landmarkerRef.current = null;
      }
    };
  }, [enabled, stopCamera]);

  return {
    videoRef,
    canvasRef,
    cameraStatus,
    errorMessage,
    poseState,
    livePoseRef,
    calibrate,
  };
}

function drawOverlay(
  ctx,
  w,
  h,
  lm,
  calib,
  threshX,
  jumpThresh,
  duckThresh,
  lane,
  stance
) {
  // Draw lane threshold guides (mirrored space)
  const leftLineX = (calib.centerX - threshX) * w;
  const rightLineX = (calib.centerX + threshX) * w;
  const jumpLineY = (calib.baseY - jumpThresh) * h;
  const duckLineY = (calib.baseY + duckThresh) * h;

  ctx.save();
  ctx.strokeStyle = "rgba(34, 211, 238, 0.28)";
  ctx.setLineDash([6, 6]);
  ctx.lineWidth = 1.5;

  // Vertical lane guides
  ctx.beginPath();
  ctx.moveTo(leftLineX, 0);
  ctx.lineTo(leftLineX, h);
  ctx.moveTo(rightLineX, 0);
  ctx.lineTo(rightLineX, h);
  ctx.stroke();

  // Horizontal jump / duck lines
  ctx.strokeStyle = "rgba(163, 230, 53, 0.35)";
  ctx.beginPath();
  ctx.moveTo(0, jumpLineY);
  ctx.lineTo(w, jumpLineY);
  ctx.stroke();

  ctx.strokeStyle = "rgba(251, 146, 60, 0.35)";
  ctx.beginPath();
  ctx.moveTo(0, duckLineY);
  ctx.lineTo(w, duckLineY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Skeleton connections (mirrored X = (1 - pt.x) * w)
  const activeColor =
    stance === "JUMP"
      ? "#a3e635"
      : stance === "DUCK"
      ? "#fb923c"
      : lane !== "CENTER"
      ? "#22d3ee"
      : "#38bdf8";

  ctx.strokeStyle = activeColor;
  ctx.lineWidth = 3;
  for (const [i, j] of POSE_CONNECTIONS) {
    const a = lm[i];
    const b = lm[j];
    if (a && b && (a.visibility ?? 0) > 0.3 && (b.visibility ?? 0) > 0.3) {
      ctx.beginPath();
      ctx.moveTo((1 - a.x) * w, a.y * h);
      ctx.lineTo((1 - b.x) * w, b.y * h);
      ctx.stroke();
    }
  }

  // Key joints
  for (const idx of [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26]) {
    const pt = lm[idx];
    if (pt && (pt.visibility ?? 0) > 0.35) {
      ctx.fillStyle = idx === 0 ? "#f472b6" : "#ffffff";
      ctx.beginPath();
      ctx.arc((1 - pt.x) * w, pt.y * h, idx === 0 ? 6 : 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Tracked body anchor dot
  ctx.fillStyle = activeColor;
  ctx.beginPath();
  ctx.arc(calib.smoothX * w, calib.smoothY * h, 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
