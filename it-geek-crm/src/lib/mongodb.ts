import mongoose from "mongoose";

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  // eslint-disable-next-line no-var
  var mongooseCache: MongooseCache | undefined;
}

let cached: MongooseCache = global.mongooseCache || { conn: null, promise: null };

if (!global.mongooseCache) {
  global.mongooseCache = cached;
}

/**
 * Mask sensitive connection strings for secure logging
 */
export function maskMongoUri(uri: string): string {
  try {
    return uri.replace(/\/\/[^:]+:[^@]+@/, "//***:***@");
  } catch {
    return "[MASKED_URI]";
  }
}

export async function connectToDatabase(): Promise<typeof mongoose> {
  const MONGODB_URI = process.env.MONGODB_URI;
  const MONGODB_DB_NAME = process.env.MONGODB_DB_NAME || "it_geek_crm";

  if (!MONGODB_URI) {
    const errorMsg = "FATAL: MONGODB_URI environment variable is not defined in environment.";
    console.error(errorMsg);
    throw new Error(errorMsg);
  }

  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    const opts: mongoose.ConnectOptions = {
      bufferCommands: false,
      dbName: MONGODB_DB_NAME,
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 8000,
      socketTimeoutMS: 45000,
      autoIndex: process.env.NODE_ENV !== "production",
    };

    const masked = maskMongoUri(MONGODB_URI);

    cached.promise = mongoose
      .connect(MONGODB_URI, opts)
      .then((mongooseInstance) => {
        const stateMap: Record<number, string> = {
          0: "disconnected",
          1: "connected",
          2: "connecting",
          3: "disconnecting",
        };
        const stateNum = mongooseInstance.connection.readyState;
        const stateName = stateMap[stateNum] || `unknown(${stateNum})`;

        console.log(`[Database] MongoDB connection successful.`);
        console.log(`[Database] Target database: ${mongooseInstance.connection.name}`);
        console.log(`[Database] Connection state: ${stateName} (${stateNum})`);
        console.log(`[Database] Host cluster: ${masked}`);

        return mongooseInstance;
      })
      .catch((err: unknown) => {
        cached.promise = null;
        const errMessage = err instanceof Error ? err.message : String(err);
        console.error(`[Database Error] Failed to establish MongoDB connection to ${masked}: ${errMessage}`);
        throw new Error(`MongoDB Connection Error: ${errMessage}`);
      });
  }

  try {
    cached.conn = await cached.promise;
    return cached.conn;
  } catch (error) {
    cached.promise = null;
    throw error;
  }
}

export async function disconnectDatabase(): Promise<void> {
  if (cached.conn) {
    await cached.conn.disconnect();
    cached.conn = null;
    cached.promise = null;
    console.log("[Database] Disconnected from MongoDB.");
  }
}

export default connectToDatabase;
