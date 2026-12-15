import mongoose from "mongoose";

const MONGO_URI = process.env.MONGOURI || process.env.MONGODB_URI;

if (!MONGO_URI) {
  throw new Error(
    "Please define the MONGOURI environment variable inside .env"
  );
}

let cached = global._mongooseCache;

if (!cached) {
  cached = global._mongooseCache = { conn: null, promise: null };
}

/**
 * Connect to MongoDB using a cached Mongoose connection for Next.js hot reloads.
 * @returns {Promise<typeof mongoose>}
 */
export async function connectDB() {
  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    const opts = {
      bufferCommands: false,
      dbName: "moveit",
    };

    cached.promise = mongoose.connect(MONGO_URI, opts).then((mongooseInstance) => {
      return mongooseInstance;
    });
  }

  try {
    cached.conn = await cached.promise;
  } catch (err) {
    cached.promise = null;
    throw err;
  }

  return cached.conn;
}
