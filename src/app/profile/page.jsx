"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Flame, Ruler, Save, Scale, User } from "lucide-react";

export default function ProfilePage() {
  const { data: session, status, update } = useSession();
  const router = useRouter();

  const [form, setForm] = useState({
    name: "",
    weightKg: "70",
    heightCm: "170",
    dailyCalorieGoal: "300",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login?callbackUrl=/profile");
    }
  }, [status, router]);

  useEffect(() => {
    if (status !== "authenticated") return;
    fetch("/api/profile")
      .then((res) => res.json())
      .then((data) => {
        if (!data.error) {
          setForm({
            name: data.name || "",
            weightKg: String(data.weightKg || 70),
            heightCm: String(data.heightCm || 170),
            dailyCalorieGoal: String(data.dailyCalorieGoal || 300),
          });
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [status]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg("");
    setErrorMsg("");

    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          weightKg: Number(form.weightKg),
          heightCm: Number(form.heightCm),
          dailyCalorieGoal: Number(form.dailyCalorieGoal),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not update profile.");
      } else {
        await update({
          name: data.name,
          weightKg: data.weightKg,
          dailyCalorieGoal: data.dailyCalorieGoal,
        });
        setSavedMsg("Profile & calorie calibration updated!");
      }
    } catch {
      setErrorMsg("Network error saving profile.");
    } finally {
      setSaving(false);
    }
  };

  if (status === "loading" || loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-slate-400">
        Loading profile...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-10 sm:px-6">
      <div className="rounded-3xl border border-slate-800 bg-[#0b1120] p-7 shadow-2xl">
        <h1 className="text-2xl font-black text-white">
          Athlete Profile & Calorie Calibration
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Your body weight directly tunes the real-time MET calorie calculator
          during every Move It game.
        </p>

        {savedMsg && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-lime-500/40 bg-lime-500/10 px-4 py-2.5 text-xs font-bold text-lime-300">
            <CheckCircle2 className="h-4 w-4" />
            {savedMsg}
          </div>
        )}

        {errorMsg && (
          <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs font-bold text-rose-300">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSave} className="mt-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-400">
              Email
            </label>
            <input
              type="text"
              disabled
              value={session?.user?.email || ""}
              className="w-full cursor-not-allowed rounded-xl border border-slate-800 bg-slate-900/50 px-4 py-2.5 text-sm text-slate-500"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-400">
              Display Name
            </label>
            <div className="relative">
              <User className="absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
              <input
                type="text"
                required
                minLength={2}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-xl border border-slate-800 bg-slate-950 py-2.5 pl-10 pr-4 text-sm text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-400">
                Weight (kg)
              </label>
              <div className="relative">
                <Scale className="absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
                <input
                  type="number"
                  min={25}
                  max={250}
                  required
                  value={form.weightKg}
                  onChange={(e) =>
                    setForm({ ...form, weightKg: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 py-2.5 pl-10 pr-3 text-sm text-white focus:border-cyan-400 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-400">
                Height (cm)
              </label>
              <div className="relative">
                <Ruler className="absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
                <input
                  type="number"
                  min={100}
                  max={240}
                  required
                  value={form.heightCm}
                  onChange={(e) =>
                    setForm({ ...form, heightCm: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 py-2.5 pl-10 pr-3 text-sm text-white focus:border-cyan-400 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-400">
                Daily Goal (kcal)
              </label>
              <div className="relative">
                <Flame className="absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
                <input
                  type="number"
                  min={50}
                  max={5000}
                  required
                  value={form.dailyCalorieGoal}
                  onChange={(e) =>
                    setForm({ ...form, dailyCalorieGoal: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 py-2.5 pl-10 pr-3 text-sm text-white focus:border-cyan-400 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-lime-400 py-3 text-sm font-extrabold text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:brightness-110 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save Profile"}
          </button>
        </form>
      </div>
    </div>
  );
}
