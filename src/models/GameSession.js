import mongoose from "mongoose";

const GameSessionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    gameSlug: {
      type: String,
      required: true,
      index: true,
    },
    gameTitle: {
      type: String,
      required: true,
    },
    score: {
      type: Number,
      required: true,
      default: 0,
    },
    caloriesBurned: {
      type: Number,
      required: true,
      default: 0,
    },
    durationSeconds: {
      type: Number,
      required: true,
      default: 0,
    },
    moves: {
      jumps: { type: Number, default: 0 },
      ducks: { type: Number, default: 0 },
      leftMoves: { type: Number, default: 0 },
      rightMoves: { type: Number, default: 0 },
    },
    maxCombo: {
      type: Number,
      default: 0,
    },
    inputMode: {
      type: String,
      enum: ["camera", "keyboard"],
      default: "camera",
    },
  },
  { timestamps: true }
);

export default mongoose.models.GameSession ||
  mongoose.model("GameSession", GameSessionSchema);
