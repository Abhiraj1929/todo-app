import { MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI;

// Updated options - removed deprecated bufferMaxEntries and bufferCommands
const options = {
  maxPoolSize: 10,
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
  maxIdleTimeMS: 30000,
  family: 4,
};

let client;
let clientPromise;

if (!process.env.MONGODB_URI) {
  throw new Error("Please add your Mongo URI to .env.local");
}

if (process.env.NODE_ENV === "development") {
  if (!global._mongoClientPromise) {
    client = new MongoClient(uri, options);
    global._mongoClientPromise = client.connect();

    // Add connection event listeners for development debugging
    client.on("open", () => {
      console.log("✅ MongoDB connected successfully");
    });
    client.on("error", (error) => {
      console.error("❌ MongoDB connection error:", error);
    });
    client.on("close", () => {
      console.log("🔌 MongoDB connection closed");
    });
  }
  clientPromise = global._mongoClientPromise;
} else {
  client = new MongoClient(uri, options);
  clientPromise = client.connect();
}

// Graceful shutdown handler
process.on("SIGINT", async () => {
  try {
    if (client) {
      await client.close();
      console.log("MongoDB connection closed due to app termination");
    }
    process.exit(0);
  } catch (error) {
    console.error("Error during MongoDB disconnect:", error);
    process.exit(1);
  }
});

// Export a function to test the connection
export async function testConnection() {
  try {
    const client = await clientPromise;
    await client.db().admin().ping();
    console.log("✅ MongoDB connection test successful");
    return true;
  } catch (error) {
    console.error("❌ MongoDB connection test failed:", error);
    return false;
  }
}

// Export a function to get database stats
export async function getDatabaseStats() {
  try {
    const client = await clientPromise;
    const db = client.db("todoapp");
    const stats = await db.stats();
    return stats;
  } catch (error) {
    console.error("Error getting database stats:", error);
    return null;
  }
}

export default clientPromise;
