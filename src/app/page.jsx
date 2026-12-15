import Link from "next/link";
import {
  Camera,
  Flame,
  Gamepad2,
  Zap,
  ArrowRight,
  MoveHorizontal,
  ArrowUp,
  ArrowDown,
  ShieldCheck,
} from "lucide-react";
import { GAMES_CATALOG } from "@/lib/gamesCatalog";

export default function HomePage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:py-16">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-800/80 bg-gradient-to-br from-[#0b1329] via-[#090f20] to-[#060913] p-8 sm:p-12 lg:p-16">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3.5 py-1.5 text-xs font-bold text-cyan-300">
              <Camera className="h-3.5 w-3.5" />
              Real-Time AI Webcam Body Tracking
            </div>

            <h1 className="mt-5 text-4xl font-black tracking-tight text-white sm:text-5xl lg:text-6xl">
              Your Body Is The{" "}
              <span className="bg-gradient-to-r from-cyan-400 to-lime-400 bg-clip-text text-transparent">
                Controller.
              </span>
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Welcome to <strong className="text-white">Move It</strong> —
              arcade fitness games that require real physical movement. Step{" "}
              <span className="text-cyan-300 font-semibold">Left</span>, step{" "}
              <span className="text-fuchsia-300 font-semibold">Right</span>,{" "}
              <span className="text-lime-300 font-semibold">Jump</span>, and{" "}
              <span className="text-orange-300 font-semibold">Duck</span> in
              front of your camera while every score tracks real{" "}
              <strong className="text-orange-400">calories burned</strong>.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/games"
                className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 to-lime-400 px-7 py-3.5 text-sm font-extrabold text-slate-950 shadow-xl shadow-cyan-500/20 transition hover:scale-[1.02]"
              >
                <Gamepad2 className="h-5 w-5" />
                Explore Movement Games
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/register"
                className="flex items-center gap-2 rounded-2xl border border-slate-700 bg-slate-900/70 px-6 py-3.5 text-sm font-bold text-white transition hover:border-cyan-500/50 hover:bg-slate-800"
              >
                Create Free Account
              </Link>
            </div>
          </div>

          {/* 4-Movement Visual Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-800 bg-[#060913]/90 p-5 shadow-2xl">
              <div className="mb-4 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Live Tracked Motions
                </span>
                <span className="flex items-center gap-1 text-xs font-bold text-lime-400">
                  <Zap className="h-3.5 w-3.5 fill-current" /> 60 FPS Pose AI
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-4">
                  <MoveHorizontal className="h-6 w-6 text-cyan-400" />
                  <div className="mt-2 text-sm font-bold text-white">
                    Step Left / Right
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Lateral lunges & lane dodging
                  </p>
                </div>

                <div className="rounded-xl border border-lime-500/30 bg-lime-500/10 p-4">
                  <ArrowUp className="h-6 w-6 text-lime-400" />
                  <div className="mt-2 text-sm font-bold text-white">
                    Jump High
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Clear hurdles & boost skyward
                  </p>
                </div>

                <div className="rounded-xl border border-orange-500/30 bg-orange-500/10 p-4">
                  <ArrowDown className="h-6 w-6 text-orange-400" />
                  <div className="mt-2 text-sm font-bold text-white">
                    Squat / Duck
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Slide under drones & laser beams
                  </p>
                </div>

                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4">
                  <Flame className="h-6 w-6 text-rose-400" />
                  <div className="mt-2 text-sm font-bold text-white">
                    Calorie Engine
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">
                    MET + rep-based live kcal burn
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/70 px-3.5 py-2.5 text-xs text-slate-300">
                <ShieldCheck className="h-4 w-4 shrink-0 text-lime-400" />
                <span>
                  100% private — all webcam pose processing runs locally in your
                  browser. Video never leaves your device.
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Games Showcase */}
      <section className="mt-14">
        <div className="mb-6 flex items-end justify-between">
          <div>
            <h2 className="text-2xl font-black text-white sm:text-3xl">
              4 Full-Body Arcade Workouts
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Every game converts your real-time physical effort into points and
              burned calories.
            </p>
          </div>
          <Link
            href="/games"
            className="hidden items-center gap-1 text-sm font-bold text-cyan-400 hover:text-cyan-300 sm:flex"
          >
            View All Games <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {GAMES_CATALOG.map((game) => (
            <Link
              key={game.slug}
              href={`/games/${game.slug}`}
              className="group flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#0b1120] p-5 transition hover:-translate-y-1 hover:border-cyan-500/40"
            >
              <div>
                <div
                  className={`inline-block rounded-lg border px-2.5 py-1 text-[11px] font-bold ${game.badgeColor}`}
                >
                  {game.intensity}
                </div>
                <h3 className="mt-3 text-lg font-extrabold text-white group-hover:text-cyan-300">
                  {game.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  {game.description}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-800/80 pt-3 text-xs">
                <span className="flex items-center gap-1 font-semibold text-orange-400">
                  <Flame className="h-3.5 w-3.5" />
                  {game.caloriesPerMinEst}
                </span>
                <span className="font-bold text-cyan-400 group-hover:translate-x-0.5 transition">
                  Play →
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
