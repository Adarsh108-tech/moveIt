import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import User from "@/models/User";
import GameSession from "@/models/GameSession";
import { GAMES_CATALOG } from "@/lib/gamesCatalog";
import { formatDuration } from "@/lib/calories";
import {
  Flame,
  Trophy,
  Clock,
  Gamepad2,
  Activity,
  ArrowUpRight,
  Target,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/dashboard");
  }

  await connectDB();
  const user = await User.findById(session.user.id).lean();
  if (!user) {
    redirect("/login");
  }

  const recentSessions = await GameSession.find({ userId: user._id })
    .sort({ createdAt: -1 })
    .limit(15)
    .lean();

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const todaySessions = recentSessions.filter(
    (s) => new Date(s.createdAt) >= startOfToday
  );
  const todayCalories = Number(
    todaySessions
      .reduce((sum, s) => sum + (s.caloriesBurned || 0), 0)
      .toFixed(1)
  );
  const dailyGoal = user.dailyCalorieGoal || 300;
  const goalPct = Math.min(100, Math.round((todayCalories / dailyGoal) * 100));

  const moveTotals = recentSessions.reduce(
    (acc, s) => {
      acc.jumps += s.moves?.jumps || 0;
      acc.ducks += s.moves?.ducks || 0;
      acc.leftMoves += s.moves?.leftMoves || 0;
      acc.rightMoves += s.moves?.rightMoves || 0;
      return acc;
    },
    { jumps: 0, ducks: 0, leftMoves: 0, rightMoves: 0 }
  );

  const highScores = user.highScores || {};

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-white">
            Welcome back, {user.name}
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Track your real-time physical movement stats, high scores, and
            calories burned.
          </p>
        </div>

        <Link
          href="/games"
          className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-lime-400 px-5 py-2.5 text-sm font-extrabold text-slate-950 shadow-lg shadow-cyan-500/20 hover:brightness-110"
        >
          <Gamepad2 className="h-4 w-4" />
          Start Workout
        </Link>
      </div>

      {/* Top KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-orange-500/30 bg-gradient-to-br from-orange-500/15 to-[#0b1120] p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-orange-300">
            <span>Today&apos;s Burn</span>
            <Target className="h-4 w-4 text-orange-400" />
          </div>
          <div className="mt-2 text-3xl font-black text-white">
            {todayCalories}{" "}
            <span className="text-sm font-bold text-orange-300">
              / {dailyGoal} kcal
            </span>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-orange-400 to-lime-400 transition-all"
              style={{ width: `${goalPct}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-slate-400">
            {goalPct}% of daily calorie target
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0b1120] p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
            <span>Lifetime Calories</span>
            <Flame className="h-4 w-4 text-orange-400" />
          </div>
          <div className="mt-2 text-3xl font-black text-orange-400">
            {Number(user.totalCaloriesBurned || 0).toFixed(1)}{" "}
            <span className="text-sm font-bold text-orange-300">kcal</span>
          </div>
          <p className="mt-2 text-xs text-slate-400">
            Weight calibrated at {user.weightKg || 70} kg
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0b1120] p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
            <span>Active Time</span>
            <Clock className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 text-3xl font-black text-white">
            {formatDuration(user.totalActiveSeconds || 0)}
          </div>
          <p className="mt-2 text-xs text-slate-400">
            Across {user.totalGamesPlayed || 0} completed sessions
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0b1120] p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
            <span>Recent Body Reps</span>
            <Activity className="h-4 w-4 text-lime-400" />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-lg bg-slate-900 px-2.5 py-1.5">
              <span className="text-slate-400">Jumps: </span>
              <strong className="text-lime-400">{moveTotals.jumps}</strong>
            </div>
            <div className="rounded-lg bg-slate-900 px-2.5 py-1.5">
              <span className="text-slate-400">Ducks: </span>
              <strong className="text-orange-400">{moveTotals.ducks}</strong>
            </div>
            <div className="rounded-lg bg-slate-900 px-2.5 py-1.5">
              <span className="text-slate-400">Left: </span>
              <strong className="text-cyan-400">{moveTotals.leftMoves}</strong>
            </div>
            <div className="rounded-lg bg-slate-900 px-2.5 py-1.5">
              <span className="text-slate-400">Right: </span>
              <strong className="text-fuchsia-400">
                {moveTotals.rightMoves}
              </strong>
            </div>
          </div>
        </div>
      </div>

      {/* Personal High Scores */}
      <div className="mt-8">
        <h2 className="mb-4 text-lg font-extrabold text-white">
          Personal Bests by Game
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {GAMES_CATALOG.map((g) => (
            <Link
              key={g.slug}
              href={`/games/${g.slug}`}
              className="group flex items-center justify-between rounded-2xl border border-slate-800 bg-[#0b1120] p-4 transition hover:border-cyan-500/40"
            >
              <div>
                <div className="text-xs font-semibold text-slate-400">
                  {g.title}
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-xl font-black text-white">
                  <Trophy className="h-4 w-4 text-amber-400" />
                  {(highScores[g.slug] || 0).toLocaleString()}
                </div>
              </div>
              <ArrowUpRight className="h-5 w-5 text-slate-500 transition group-hover:text-cyan-400" />
            </Link>
          ))}
        </div>
      </div>

      {/* Recent Workout Sessions */}
      <div className="mt-8 rounded-2xl border border-slate-800 bg-[#0b1120] p-5">
        <h2 className="mb-4 text-lg font-extrabold text-white">
          Recent Workout Sessions
        </h2>

        {recentSessions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 py-10 text-center">
            <p className="text-sm text-slate-400">
              No workouts recorded yet. Launch a game to start burning calories!
            </p>
            <Link
              href="/games"
              className="mt-3 inline-block rounded-xl bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950"
            >
              Browse Games
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-xs uppercase text-slate-400">
                  <th className="pb-3 pr-4">Game</th>
                  <th className="pb-3 pr-4">Score</th>
                  <th className="pb-3 pr-4">Calories</th>
                  <th className="pb-3 pr-4">Duration</th>
                  <th className="pb-3 pr-4">Moves (J/D/L/R)</th>
                  <th className="pb-3">Mode</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {recentSessions.map((s) => (
                  <tr key={s._id.toString()} className="text-slate-300">
                    <td className="py-3 pr-4 font-bold text-white">
                      {s.gameTitle}
                    </td>
                    <td className="py-3 pr-4 font-semibold text-cyan-400">
                      {(s.score || 0).toLocaleString()}
                    </td>
                    <td className="py-3 pr-4 font-bold text-orange-400">
                      {Number(s.caloriesBurned || 0).toFixed(1)} kcal
                    </td>
                    <td className="py-3 pr-4">
                      {formatDuration(s.durationSeconds || 0)}
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-400">
                      {s.moves?.jumps || 0} / {s.moves?.ducks || 0} /{" "}
                      {s.moves?.leftMoves || 0} / {s.moves?.rightMoves || 0}
                    </td>
                    <td className="py-3">
                      <span className="rounded-md bg-slate-800 px-2 py-0.5 text-xs capitalize text-slate-300">
                        {s.inputMode || "camera"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
