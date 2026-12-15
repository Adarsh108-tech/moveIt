/**
 * Real-time calorie calculation combining MET (Metabolic Equivalent of Task)
 * baseline expenditure with per-rep physical movement energy cost.
 *
 * Formula:
 * - Baseline active kcal/min = (MET * 3.5 * weightKg) / 200
 * - Additional rep cost scaled by (weightKg / 70):
 *     Jump: 0.18 kcal | Squat/Duck: 0.16 kcal | Side step/lunge: 0.07 kcal
 */
export function calculateCalories({
  weightKg = 70,
  durationSeconds = 0,
  moves = {},
  metValue = 7.5,
}) {
  const safeWeight = Math.max(25, Math.min(250, Number(weightKg) || 70));
  const safeSeconds = Math.max(0, Number(durationSeconds) || 0);
  const weightFactor = safeWeight / 70;

  const jumps = Number(moves.jumps || 0);
  const ducks = Number(moves.ducks || 0);
  const leftMoves = Number(moves.leftMoves || 0);
  const rightMoves = Number(moves.rightMoves || 0);
  const totalReps = jumps + ducks + leftMoves + rightMoves;

  // Only award full MET burn if player is actively moving, otherwise gentler standing baseline
  const movementDensity =
    safeSeconds > 0 ? Math.min(1, totalReps / Math.max(1, safeSeconds * 0.35)) : 0;
  const effectiveMet = 2.2 + (metValue - 2.2) * (0.35 + 0.65 * movementDensity);

  const activeMinutes = safeSeconds / 60;
  const baseKcal = ((effectiveMet * 3.5 * safeWeight) / 200) * activeMinutes;

  const moveKcal =
    (jumps * 0.18 + ducks * 0.16 + (leftMoves + rightMoves) * 0.07) *
    weightFactor;

  const totalKcal = Number((baseKcal + moveKcal).toFixed(2));
  const kcalPerMinute =
    activeMinutes > 0.05 ? Number((totalKcal / activeMinutes).toFixed(1)) : 0;

  return {
    totalKcal,
    baseKcal: Number(baseKcal.toFixed(2)),
    moveKcal: Number(moveKcal.toFixed(2)),
    kcalPerMinute,
    totalReps,
  };
}

export function formatDuration(totalSeconds) {
  const sec = Math.max(0, Math.floor(totalSeconds || 0));
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${mins}:${String(rem).padStart(2, "0")}`;
}

export function getBurnBadge(kcal) {
  if (kcal >= 150) return { label: "Inferno Burn", color: "text-orange-400" };
  if (kcal >= 75) return { label: "Cardio Surge", color: "text-lime-400" };
  if (kcal >= 25) return { label: "Active Spark", color: "text-cyan-400" };
  return { label: "Warm Up", color: "text-slate-300" };
}
