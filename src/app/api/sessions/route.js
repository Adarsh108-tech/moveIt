import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import User from "@/models/User";
import GameSession from "@/models/GameSession";
import { calculateCalories } from "@/lib/calories";
import { getGameBySlug } from "@/lib/gamesCatalog";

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

    const recentSessions = await GameSession.find({ userId: user._id })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const todaySessions = await GameSession.find({
      userId: user._id,
      createdAt: { $gte: startOfToday },
    }).lean();

    const todayCalories = Number(
      todaySessions
        .reduce((sum, s) => sum + (s.caloriesBurned || 0), 0)
        .toFixed(2)
    );
    const todaySeconds = todaySessions.reduce(
      (sum, s) => sum + (s.durationSeconds || 0),
      0
    );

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

    return NextResponse.json({
      user: {
        name: user.name,
        email: user.email,
        weightKg: user.weightKg,
        heightCm: user.heightCm,
        dailyCalorieGoal: user.dailyCalorieGoal,
        totalCaloriesBurned: Number((user.totalCaloriesBurned || 0).toFixed(2)),
        totalActiveSeconds: user.totalActiveSeconds || 0,
        totalGamesPlayed: user.totalGamesPlayed || 0,
        highScores: user.highScores || {},
      },
      today: {
        calories: todayCalories,
        seconds: todaySeconds,
        games: todaySessions.length,
      },
      moveTotals,
      recentSessions: recentSessions.map((s) => ({
        id: s._id.toString(),
        gameSlug: s.gameSlug,
        gameTitle: s.gameTitle,
        score: s.score,
        caloriesBurned: s.caloriesBurned,
        durationSeconds: s.durationSeconds,
        moves: s.moves,
        maxCombo: s.maxCombo,
        inputMode: s.inputMode,
        createdAt: s.createdAt,
      })),
    });
  } catch (err) {
    console.error("GET /api/sessions error:", err);
    return NextResponse.json(
      { error: "Failed to fetch sessions" },
      { status: 500 }
    );
  }
}

export async function POST(req) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const game = getGameBySlug(body.gameSlug);
    if (!game) {
      return NextResponse.json({ error: "Invalid game slug" }, { status: 400 });
    }

    await connectDB();
    const user = await User.findById(session.user.id);
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const durationSeconds = Math.max(0, Math.min(3600, Number(body.durationSeconds) || 0));
    const score = Math.max(0, Math.round(Number(body.score) || 0));
    const maxCombo = Math.max(0, Math.round(Number(body.maxCombo) || 0));
    const moves = {
      jumps: Math.max(0, Math.round(Number(body.moves?.jumps) || 0)),
      ducks: Math.max(0, Math.round(Number(body.moves?.ducks) || 0)),
      leftMoves: Math.max(0, Math.round(Number(body.moves?.leftMoves) || 0)),
      rightMoves: Math.max(0, Math.round(Number(body.moves?.rightMoves) || 0)),
    };
    const inputMode = body.inputMode === "keyboard" ? "keyboard" : "camera";

    const calorieSummary = calculateCalories({
      weightKg: user.weightKg,
      durationSeconds,
      moves,
      metValue: game.metValue,
    });

    const createdSession = await GameSession.create({
      userId: user._id,
      gameSlug: game.slug,
      gameTitle: game.title,
      score,
      caloriesBurned: calorieSummary.totalKcal,
      durationSeconds,
      moves,
      maxCombo,
      inputMode,
    });

    user.totalCaloriesBurned = Number(
      ((user.totalCaloriesBurned || 0) + calorieSummary.totalKcal).toFixed(2)
    );
    user.totalActiveSeconds = (user.totalActiveSeconds || 0) + durationSeconds;
    user.totalGamesPlayed = (user.totalGamesPlayed || 0) + 1;

    const currentHigh = user.highScores?.get(game.slug) || 0;
    const isNewHighScore = score > currentHigh;
    if (isNewHighScore) {
      user.highScores.set(game.slug, score);
    }

    await user.save();

    return NextResponse.json(
      {
        session: {
          id: createdSession._id.toString(),
          gameSlug: createdSession.gameSlug,
          gameTitle: createdSession.gameTitle,
          score: createdSession.score,
          caloriesBurned: createdSession.caloriesBurned,
          durationSeconds: createdSession.durationSeconds,
          moves: createdSession.moves,
          maxCombo: createdSession.maxCombo,
          createdAt: createdSession.createdAt,
        },
        calorieBreakdown: calorieSummary,
        isNewHighScore,
        userTotals: {
          totalCaloriesBurned: user.totalCaloriesBurned,
          totalGamesPlayed: user.totalGamesPlayed,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/sessions error:", err);
    return NextResponse.json(
      { error: "Failed to save game session" },
      { status: 500 }
    );
  }
}
