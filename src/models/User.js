import mongoose from "mongoose";

const UserSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      minlength: 2,
      maxlength: 60,
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: 6,
      select: false,
    },
    weightKg: {
      type: Number,
      default: 70,
      min: 25,
      max: 250,
    },
    heightCm: {
      type: Number,
      default: 170,
      min: 100,
      max: 240,
    },
    dailyCalorieGoal: {
      type: Number,
      default: 300,
      min: 50,
      max: 5000,
    },
    totalCaloriesBurned: {
      type: Number,
      default: 0,
    },
    totalActiveSeconds: {
      type: Number,
      default: 0,
    },
    totalGamesPlayed: {
      type: Number,
      default: 0,
    },
    highScores: {
      type: Map,
      of: Number,
      default: {},
    },
  },
  { timestamps: true }
);

export default mongoose.models.User || mongoose.model("User", UserSchema);
