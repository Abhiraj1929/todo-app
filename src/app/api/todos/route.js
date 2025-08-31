import { NextRequest, NextResponse } from "next/server";
import clientPromise from "../../../../lib/mongodb";
import jwt from "jsonwebtoken";
import { ObjectId } from "mongodb";

// Handle GET request
export async function GET(request) {
  console.log("GET /api/todos called");

  const authHeader = request.headers.get("authorization");
  const token = authHeader?.replace("Bearer ", "");

  if (!token) {
    console.log("No token provided");
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    console.log("Token decoded successfully:", decoded.userId);

    const client = await clientPromise;
    const db = client.db("todoapp");

    const todos = await db
      .collection("todos")
      .find({ userId: new ObjectId(decoded.userId) })
      .sort({ createdAt: -1 })
      .toArray();

    console.log(`Found ${todos.length} todos`);
    return NextResponse.json(todos);
  } catch (error) {
    console.error("GET /api/todos error:", error);
    return NextResponse.json(
      { message: "Server error", error: error.message },
      { status: 500 }
    );
  }
}

// Handle POST request
export async function POST(request) {
  console.log("POST /api/todos called");

  const authHeader = request.headers.get("authorization");
  const token = authHeader?.replace("Bearer ", "");

  if (!token) {
    console.log("No token provided");
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const body = await request.json();
    const { title, description } = body;

    console.log("Creating todo:", {
      title,
      description,
      userId: decoded.userId,
    });

    const client = await clientPromise;
    const db = client.db("todoapp");

    const result = await db.collection("todos").insertOne({
      userId: new ObjectId(decoded.userId),
      title: title || "",
      description: description || "",
      completed: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    console.log("Todo created with ID:", result.insertedId);
    return NextResponse.json(
      {
        message: "Todo created successfully",
        todoId: result.insertedId,
        todo: {
          _id: result.insertedId,
          title,
          description,
          completed: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/todos error:", error);
    return NextResponse.json(
      { message: "Server error", error: error.message },
      { status: 500 }
    );
  }
}
