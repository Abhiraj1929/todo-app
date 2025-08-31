import clientPromise from "../../../../../lib/mongodb";
import bcrypt from "bcryptjs";

export async function POST(request) {
  try {
    const { username, password } = await request.json();

    // Validation
    if (!username || !password) {
      return new Response(
        JSON.stringify({ message: "Username and password are required" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    if (username.length < 3) {
      return new Response(
        JSON.stringify({
          message: "Username must be at least 3 characters long",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    if (password.length < 6) {
      return new Response(
        JSON.stringify({
          message: "Password must be at least 6 characters long",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // Remove extra spaces and convert to lowercase
    const cleanUsername = username.trim().toLowerCase();

    const client = await clientPromise;
    const db = client.db("todoapp");

    // Check if user exists (case-insensitive)
    const existingUser = await db.collection("users").findOne({
      username: { $regex: new RegExp(`^${cleanUsername}$`, "i") },
    });

    if (existingUser) {
      return new Response(
        JSON.stringify({ message: "Username already exists" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Create user
    const result = await db.collection("users").insertOne({
      username: cleanUsername,
      password: hashedPassword,
      createdAt: new Date(),
    });

    return new Response(
      JSON.stringify({
        message: "User created successfully",
        userId: result.insertedId,
        username: cleanUsername,
      }),
      { status: 201, headers: { "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Registration error:", error);
    return new Response(
      JSON.stringify({ message: "Error creating user. Please try again." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
