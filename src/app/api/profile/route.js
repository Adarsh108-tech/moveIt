import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import User from "@/models/User";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await connectDB();
    const user = await User.findById(session.user.id).lean();
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json({
      name: user.name,
      email: user.email,
      weightKg: user.weightKg,
      heightCm: user.heightCm,
      dailyCalorieGoal: user.dailyCalorieGoal,
      totalCaloriesBurned: user.totalCaloriesBurned,
      totalActiveSeconds: user.totalActiveSeconds,
      totalGamesPlayed: user.totalGamesPlayed,
      highScores: user.highScores || {},
    });
  } catch (err) {
    console.error("GET /api/profile error:", err);
    return NextResponse.json(
      { error: "Failed to load profile" },
      { status: 500 }
    );
  }
}

export async function PATCH(req) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    await connectDB();

    const updates = {};
    if (typeof body.name === "string" && body.name.trim().length >= 2) {
      updates.name = body.name.trim().slice(0, 60);
    }
    if (body.weightKg !== undefined) {
      const w = Number(body.weightKg);
      if (!Number.isNaN(w)) {
        updates.weightKg = Math.max(25, Math.min(250, w));
      }
    }
    if (body.heightCm !== undefined) {
      const h = Number(body.heightCm);
      if (!Number.isNaN(h)) {
        updates.heightCm = Math.max(100, Math.min(240, h));
      }
    }
    if (body.dailyCalorieGoal !== undefined) {
      const g = Number(body.dailyCalorieGoal);
      if (!Number.isNaN(g)) {
        updates.dailyCalorieGoal = Math.max(50, Math.min(5000, g));
      }
    }

    const user = await User.findByIdAndUpdate(
      session.user.id,
      { $set: updates },
      { new: true }
    ).lean();

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json({
      name: user.name,
      email: user.email,
      weightKg: user.weightKg,
      heightCm: user.heightCm,
      dailyCalorieGoal: user.dailyCalorieGoal,
    });
  } catch (err) {
    console.error("PATCH /api/profile error:", err);
    return NextResponse.json(
      { error: "Failed to update profile" },
      { status: 500 }
    );
  }
}
