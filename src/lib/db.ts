import mongoose from "mongoose";

const mongoUri =
  process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017/pagerduty_ref";

type MongooseCache = {
  connection: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
};

declare global {
  var mongooseCache: MongooseCache | undefined;
}

const cache = (global.mongooseCache ??= { connection: null, promise: null });

export async function connectToDatabase() {
  if (cache.connection) return cache.connection;
  if (!cache.promise) {
    cache.promise = mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });
  }
  try {
    cache.connection = await cache.promise;
  } catch (error) {
    cache.promise = null;
    throw error;
  }
  return cache.connection;
}
