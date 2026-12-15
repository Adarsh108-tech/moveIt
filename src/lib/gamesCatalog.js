export const GAMES_CATALOG = [
  {
    slug: "neon-runner",
    title: "Neon Cyber Runner",
    subtitle: "3-Lane Full-Body Sprint",
    description:
      "Sprint through a high-speed cyber tunnel! Step left or right to switch lanes, jump over laser barriers, duck under hovering security drones, and grab energy orbs.",
    metValue: 8.0,
    intensity: "High Cardio",
    durationHint: "Endless / 2–5 min",
    accentFrom: "from-cyan-500",
    accentTo: "to-blue-600",
    badgeColor: "bg-cyan-500/20 text-cyan-300 border-cyan-500/30",
    controls: ["Move Left", "Move Right", "Jump", "Duck"],
    caloriesPerMinEst: "8–12 kcal/min",
  },
  {
    slug: "meteor-dodge",
    title: "Cosmic Meteor Dodge",
    subtitle: "360° Reflex & Agility Arena",
    description:
      "Survive an orbital meteor storm! Side-step falling fireballs, jump over ground shockwaves, duck beneath sweeping plasma beams, and snatch golden star cores.",
    metValue: 7.5,
    intensity: "Agility & Core",
    durationHint: "Endless / 2–4 min",
    accentFrom: "from-orange-500",
    accentTo: "to-rose-600",
    badgeColor: "bg-orange-500/20 text-orange-300 border-orange-500/30",
    controls: ["Move Left", "Move Right", "Jump", "Duck"],
    caloriesPerMinEst: "7–11 kcal/min",
  },
  {
    slug: "rhythm-pulse",
    title: "Beat Pulse Workout",
    subtitle: "Rhythm Squat, Jump & Step",
    description:
      "Match your body movements to incoming neon beat gates! Hit Left, Right, Jump, and Squat prompts right on the synth pulse to build huge multipliers.",
    metValue: 8.5,
    intensity: "HIIT Rhythm",
    durationHint: "90s Cardio Set",
    accentFrom: "from-fuchsia-500",
    accentTo: "to-purple-600",
    badgeColor: "bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-500/30",
    controls: ["Move Left", "Move Right", "Jump", "Squat / Duck"],
    caloriesPerMinEst: "9–14 kcal/min",
  },
  {
    slug: "sky-vault",
    title: "Sky Vault Climber",
    subtitle: "Vertical Jump & Dive Dash",
    description:
      "Jump physically to propel your cyber-jumper higher across sky platforms! Lean left and right to steer toward boost pads and duck to slam past storm hazards.",
    metValue: 7.4,
    intensity: "Explosive Legs",
    durationHint: "Endless Climb",
    accentFrom: "from-lime-500",
    accentTo: "to-emerald-600",
    badgeColor: "bg-lime-500/20 text-lime-300 border-lime-500/30",
    controls: ["Move Left", "Move Right", "Jump Boost", "Duck Slam"],
    caloriesPerMinEst: "7–10 kcal/min",
  },
];

export function getGameBySlug(slug) {
  return GAMES_CATALOG.find((g) => g.slug === slug) || null;
}
