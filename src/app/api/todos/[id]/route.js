import { NextResponse } from "next/server";
import clientPromise from "../../../../../lib/mongodb";
import jwt from "jsonwebtoken";
import { ObjectId } from "mongodb";

// PUT - Update todo
export async function PUT(request, { params }) {
  console.log("PUT /api/todos/[id] called with id:", params.id);

  const { id } = params;
  const authHeader = request.headers.get("authorization");
  const token = authHeader?.replace("Bearer ", "");

  if (!token) {
    console.log("No token provided");
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const { title, description, completed } = await request.json();

    console.log("Updating todo:", { id, title, description, completed });

    const client = await clientPromise;
    const db = client.db("todoapp");

    const result = await db.collection("todos").updateOne(
      { _id: new ObjectId(id), userId: new ObjectId(decoded.userId) },
      {
        $set: {
          title,
          description,
          completed,
          updatedAt: new Date(),
        },
      }
    );

    if (result.matchedCount === 0) {
      console.log("Todo not found or unauthorized");
      return NextResponse.json(
        { message: "Todo not found or unauthorized" },
        { status: 404 }
      );
    }

    console.log("Todo updated successfully");
    return NextResponse.json({ message: "Todo updated successfully" });
  } catch (error) {
    console.error("PUT todo error:", error);
    if (error.name === "JsonWebTokenError") {
      return NextResponse.json({ message: "Invalid token" }, { status: 401 });
    }
    return NextResponse.json(
      { message: "Server error", error: error.message },
      { status: 500 }
    );
  }
}

// DELETE - Delete todo
export async function DELETE(request, { params }) {
  console.log("DELETE /api/todos/[id] called with id:", params.id);

  const { id } = params;
  const authHeader = request.headers.get("authorization");
  const token = authHeader?.replace("Bearer ", "");

  if (!token) {
    console.log("No token provided");
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const client = await clientPromise;
    const db = client.db("todoapp");

    console.log("Deleting todo:", { id, userId: decoded.userId });

    const result = await db.collection("todos").deleteOne({
      _id: new ObjectId(id),
      userId: new ObjectId(decoded.userId),
    });

    if (result.deletedCount === 0) {
      console.log("Todo not found or unauthorized");
      return NextResponse.json(
        { message: "Todo not found or unauthorized" },
        { status: 404 }
      );
    }

    console.log("Todo deleted successfully");
    return NextResponse.json({ message: "Todo deleted successfully" });
  } catch (error) {
    console.error("DELETE todo error:", error);
    if (error.name === "JsonWebTokenError") {
      return NextResponse.json({ message: "Invalid token" }, { status: 401 });
    }
    return NextResponse.json(
      { message: "Server error", error: error.message },
      { status: 500 }
    );
  }
}
