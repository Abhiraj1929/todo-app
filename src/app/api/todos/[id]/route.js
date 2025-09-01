import { NextResponse } from "next/server";
import clientPromise from "../../../../../lib/mongodb";
import jwt from "jsonwebtoken";
import { ObjectId } from "mongodb";

// PUT - Update todo
export async function PUT(request, { params }) {
  console.log("=== PUT /api/todos/[id] START ===");
  console.log("Params received:", params);

  const { id } = params;

  // Validate ObjectId format first
  if (!id || !ObjectId.isValid(id)) {
    console.log("❌ Invalid ObjectId format:", id);
    return NextResponse.json(
      { message: "Invalid todo ID format" },
      { status: 400 }
    );
  }

  const authHeader = request.headers.get("authorization");
  const token = authHeader?.replace("Bearer ", "");

  if (!token) {
    console.log("❌ No token provided");
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  try {
    // Verify JWT token
    console.log("🔍 Verifying JWT token...");
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    console.log("✅ Token verified for user:", decoded.userId);

    // Validate user ID format
    if (!ObjectId.isValid(decoded.userId)) {
      console.log("❌ Invalid user ID in token:", decoded.userId);
      return NextResponse.json({ message: "Invalid token" }, { status: 401 });
    }

    // Parse request body
    console.log("📄 Parsing request body...");
    let body;
    try {
      body = await request.json();
      console.log("📦 Request body:", body);
    } catch (parseError) {
      console.log("❌ JSON parsing error:", parseError);
      return NextResponse.json(
        { message: "Invalid JSON in request body" },
        { status: 400 }
      );
    }

    // Extract fields
    const { title, description, completed, expired, dueDate, createdDate } =
      body;

    console.log("🔧 Extracted fields:", {
      id,
      title,
      description,
      completed,
      expired,
      dueDate,
      createdDate,
    });

    // Connect to MongoDB
    console.log("🔌 Connecting to MongoDB...");
    const client = await clientPromise;
    const db = client.db("todoapp");
    console.log("✅ MongoDB connected");

    // Build update object
    const updateData = {
      updatedAt: new Date(),
    };

    // Add fields only if they're provided in the request
    if (title !== undefined) updateData.title = title;
    if (description !== undefined) updateData.description = description;
    if (completed !== undefined) updateData.completed = completed;
    if (expired !== undefined) updateData.expired = expired;
    if (dueDate !== undefined) updateData.dueDate = dueDate;
    if (createdDate !== undefined) updateData.createdDate = createdDate;

    // Smart expiration logic
    if (completed === true) {
      updateData.expired = false;
    } else if (dueDate && completed !== true) {
      const today = new Date().toISOString().split("T")[0];
      if (dueDate < today) {
        updateData.expired = true;
      } else {
        updateData.expired = false;
      }
    }

    console.log("🎯 Final update data:", updateData);

    // Check if todo exists before updating
    console.log("🔍 Checking if todo exists...");
    const existingTodo = await db.collection("todos").findOne({
      _id: new ObjectId(id),
      userId: new ObjectId(decoded.userId),
    });

    if (!existingTodo) {
      console.log("❌ Todo not found or unauthorized");
      return NextResponse.json(
        { message: "Todo not found or unauthorized" },
        { status: 404 }
      );
    }

    console.log("✅ Todo exists, proceeding with update...");

    // Perform the update
    console.log("📝 Executing update...");
    const result = await db
      .collection("todos")
      .updateOne(
        { _id: new ObjectId(id), userId: new ObjectId(decoded.userId) },
        { $set: updateData }
      );

    console.log("📊 Update result:", {
      matchedCount: result.matchedCount,
      modifiedCount: result.modifiedCount,
      acknowledged: result.acknowledged,
    });

    if (result.matchedCount === 0) {
      console.log("❌ No documents matched the update criteria");
      return NextResponse.json(
        { message: "Todo not found or unauthorized" },
        { status: 404 }
      );
    }

    console.log("✅ Todo updated successfully");

    // Fetch and return the updated todo
    console.log("📥 Fetching updated todo...");
    const updatedTodo = await db.collection("todos").findOne({
      _id: new ObjectId(id),
      userId: new ObjectId(decoded.userId),
    });

    console.log("=== PUT /api/todos/[id] SUCCESS ===");
    return NextResponse.json({
      message: "Todo updated successfully",
      todo: updatedTodo,
    });
  } catch (error) {
    console.error("❌ PUT todo error:", error);
    console.error("Error name:", error.name);
    console.error("Error message:", error.message);
    console.error("Error stack:", error.stack);

    // Handle specific error types
    if (error.name === "JsonWebTokenError") {
      return NextResponse.json({ message: "Invalid token" }, { status: 401 });
    }
    if (error.name === "TokenExpiredError") {
      return NextResponse.json({ message: "Token expired" }, { status: 401 });
    }
    if (error.name === "BSONError" || error.message.includes("ObjectId")) {
      return NextResponse.json(
        { message: "Invalid ID format" },
        { status: 400 }
      );
    }
    if (error.name === "MongoError" || error.name === "MongoServerError") {
      return NextResponse.json(
        { message: "Database error", details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        message: "Internal server error",
        error: error.message,
        type: error.name,
      },
      { status: 500 }
    );
  }
}

// DELETE - Delete todo
export async function DELETE(request, { params }) {
  console.log("=== DELETE /api/todos/[id] START ===");
  console.log("Params received:", params);

  const { id } = params;

  // Validate ObjectId format
  if (!id || !ObjectId.isValid(id)) {
    console.log("❌ Invalid ObjectId format:", id);
    return NextResponse.json(
      { message: "Invalid todo ID format" },
      { status: 400 }
    );
  }

  const authHeader = request.headers.get("authorization");
  const token = authHeader?.replace("Bearer ", "");

  if (!token) {
    console.log("❌ No token provided");
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  try {
    console.log("🔍 Verifying JWT token...");
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    console.log("✅ Token verified for user:", decoded.userId);

    // Validate user ID format
    if (!ObjectId.isValid(decoded.userId)) {
      console.log("❌ Invalid user ID in token:", decoded.userId);
      return NextResponse.json({ message: "Invalid token" }, { status: 401 });
    }

    console.log("🔌 Connecting to MongoDB...");
    const client = await clientPromise;
    const db = client.db("todoapp");

    console.log("🔍 Checking if todo exists...");
    const todoToDelete = await db.collection("todos").findOne({
      _id: new ObjectId(id),
      userId: new ObjectId(decoded.userId),
    });

    if (!todoToDelete) {
      console.log("❌ Todo not found or unauthorized");
      return NextResponse.json(
        { message: "Todo not found or unauthorized" },
        { status: 404 }
      );
    }

    console.log("🗑️ Deleting todo...");
    const result = await db.collection("todos").deleteOne({
      _id: new ObjectId(id),
      userId: new ObjectId(decoded.userId),
    });

    console.log("📊 Delete result:", result);

    if (result.deletedCount === 0) {
      console.log("❌ Failed to delete todo");
      return NextResponse.json(
        { message: "Failed to delete todo" },
        { status: 500 }
      );
    }

    console.log("✅ Todo deleted successfully");
    console.log("=== DELETE /api/todos/[id] SUCCESS ===");

    return NextResponse.json({
      message: "Todo deleted successfully",
      deletedTodo: todoToDelete,
    });
  } catch (error) {
    console.error("❌ DELETE todo error:", error);
    console.error("Error name:", error.name);
    console.error("Error message:", error.message);

    if (error.name === "JsonWebTokenError") {
      return NextResponse.json({ message: "Invalid token" }, { status: 401 });
    }
    if (error.name === "BSONError" || error.message.includes("ObjectId")) {
      return NextResponse.json(
        { message: "Invalid ID format" },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        message: "Internal server error",
        error: error.message,
        type: error.name,
      },
      { status: 500 }
    );
  }
}

// GET - Get single todo
export async function GET(request, { params }) {
  console.log("=== GET /api/todos/[id] START ===");
  console.log("Params received:", params);

  const { id } = params;

  // Validate ObjectId format
  if (!id || !ObjectId.isValid(id)) {
    console.log("❌ Invalid ObjectId format:", id);
    return NextResponse.json(
      { message: "Invalid todo ID format" },
      { status: 400 }
    );
  }

  const authHeader = request.headers.get("authorization");
  const token = authHeader?.replace("Bearer ", "");

  if (!token) {
    console.log("❌ No token provided");
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  try {
    console.log("🔍 Verifying JWT token...");
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    console.log("✅ Token verified for user:", decoded.userId);

    // Validate user ID format
    if (!ObjectId.isValid(decoded.userId)) {
      console.log("❌ Invalid user ID in token:", decoded.userId);
      return NextResponse.json({ message: "Invalid token" }, { status: 401 });
    }

    console.log("🔌 Connecting to MongoDB...");
    const client = await clientPromise;
    const db = client.db("todoapp");

    console.log("📥 Fetching todo...");
    const todo = await db.collection("todos").findOne({
      _id: new ObjectId(id),
      userId: new ObjectId(decoded.userId),
    });

    if (!todo) {
      console.log("❌ Todo not found or unauthorized");
      return NextResponse.json(
        { message: "Todo not found or unauthorized" },
        { status: 404 }
      );
    }

    // Check if todo should be expired
    const today = new Date().toISOString().split("T")[0];
    if (
      !todo.completed &&
      !todo.expired &&
      todo.dueDate &&
      todo.dueDate < today
    ) {
      console.log("⚠️ Updating expired status for todo");
      await db.collection("todos").updateOne(
        { _id: new ObjectId(id) },
        {
          $set: {
            expired: true,
            updatedAt: new Date(),
          },
        }
      );
      todo.expired = true;
      todo.updatedAt = new Date();
    }

    console.log("✅ Todo fetched successfully");
    console.log("=== GET /api/todos/[id] SUCCESS ===");

    return NextResponse.json(todo);
  } catch (error) {
    console.error("❌ GET todo error:", error);
    console.error("Error name:", error.name);
    console.error("Error message:", error.message);

    if (error.name === "JsonWebTokenError") {
      return NextResponse.json({ message: "Invalid token" }, { status: 401 });
    }
    if (error.name === "BSONError" || error.message.includes("ObjectId")) {
      return NextResponse.json(
        { message: "Invalid ID format" },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        message: "Internal server error",
        error: error.message,
        type: error.name,
      },
      { status: 500 }
    );
  }
}
