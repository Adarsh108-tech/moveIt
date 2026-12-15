import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/mongodb";
import User from "@/models/User";

export const authOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    CredentialsProvider({
      name: "Email & Password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Please enter both email and password.");
        }

        await connectDB();
        const email = credentials.email.trim().toLowerCase();
        const user = await User.findOne({ email }).select("+password");

        if (!user) {
          throw new Error("No account found with this email.");
        }

        const isValid = await bcrypt.compare(credentials.password, user.password);
        if (!isValid) {
          throw new Error("Invalid password. Please try again.");
        }

        return {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          weightKg: user.weightKg,
          dailyCalorieGoal: user.dailyCalorieGoal,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.weightKg = user.weightKg;
        token.dailyCalorieGoal = user.dailyCalorieGoal;
      }
      if (trigger === "update" && session) {
        if (session.name) token.name = session.name;
        if (session.weightKg) token.weightKg = session.weightKg;
        if (session.dailyCalorieGoal)
          token.dailyCalorieGoal = session.dailyCalorieGoal;
      }
      return token;
    },
    async session({ session, token }) {
      if (token && session.user) {
        session.user.id = token.id;
        session.user.weightKg = token.weightKg || 70;
        session.user.dailyCalorieGoal = token.dailyCalorieGoal || 300;
      }
      return session;
    },
  },
};
