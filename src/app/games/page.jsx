import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { GAMES_CATALOG } from "@/lib/gamesCatalog";
import { connectDB } from "@/lib/mongodb";
import User from "@/models/User";
import { Camera, Flame, Play, Trophy, Clock } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function GamesPage() {
  const session = await getServerSession(authOptions);
  let highScores = {};

  if (session?.user?.id) {
    try {
      await connectDB();
      const user = await User.findById(session.user.id).lean();
      if (user?.highScores) {
        highScores = user.highScores;
      }
    } catch (err) {
      console.error("Failed loading high scores:", err);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-lime-500/30 bg-lime-500/10 px-3 py-1 text-xs font-bold text-lime-300">
            <Camera className="h-3.5 w-3.5" />
            Real-Time Webcam Movement Games
          </div>
          <h1 className="mt-3 text-3xl font-black text-white sm:text-4xl">
            Choose Your Physical Workout
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-400">
            Every game tracks your real-time body position — move left, move
            right, jump, and duck to score points and burn calories.
          </p>
        </div>

        {!session && (
          <Link
            href="/login"
            className="rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 py-2 text-xs font-bold text-cyan-300 hover:bg-cyan-500/20"
          >
            Sign in to save calorie history →
          </Link>
        )}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {GAMES_CATALOG.map((game) => {
          const best = highScores?.[game.slug] || 0;
          return (
            <div
              key={game.slug}
              className="flex flex-col justify-between rounded-3xl border border-slate-800 bg-[#0b1120] p-6 shadow-xl transition hover:border-slate-700"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${game.badgeColor}`}
                  >
                    {game.intensity}
                  </span>
                  {best > 0 && (
                    <span className="flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-bold text-amber-400">
                      <Trophy className="h-3.5 w-3.5" />
                      Best: {best.toLocaleString()}
                    </span>
                  )}
                </div>

                <h2 className="mt-4 text-2xl font-black text-white">
                  {game.title}
                </h2>
                <p className="text-xs font-semibold text-cyan-400">
                  {game.subtitle}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-slate-300">
                  {game.description}
                </p>

                <div className="mt-4 flex flex-wrap gap-2">
                  {game.controls.map((ctrl) => (
                    <span
                      key={ctrl}
                      className="rounded-lg border border-slate-800 bg-slate-900/90 px-2.5 py-1 text-xs font-medium text-slate-300"
                    >
                      {ctrl}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-4">
                <div className="flex items-center gap-4 text-xs text-slate-400">
                  <span className="flex items-center gap-1 font-semibold text-orange-400">
                    <Flame className="h-4 w-4" />
                    {game.caloriesPerMinEst}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="h-4 w-4 text-slate-500" />
                    {game.durationHint}
                  </span>
                </div>

                <Link
                  href={`/games/${game.slug}`}
                  className={`flex items-center gap-2 rounded-xl bg-gradient-to-r ${game.accentFrom} ${game.accentTo} px-5 py-2.5 text-sm font-extrabold text-white shadow-lg transition hover:brightness-110`}
                >
                  <Play className="h-4 w-4 fill-current" />
                  Launch Arena
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
