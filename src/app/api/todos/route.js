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

    // Update expired todos before fetching
    const today = new Date().toISOString().split("T")[0];
    await db.collection("todos").updateMany(
      {
        userId: new ObjectId(decoded.userId),
        completed: false,
        expired: { $ne: true },
        dueDate: { $lt: today },
      },
      {
        $set: {
          expired: true,
          updatedAt: new Date(),
        },
      }
    );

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

    // Extract all the new fields including date fields
    const {
      title,
      description,
      dueDate,
      createdDate,
      completed = false,
      expired = false,
    } = body;

    console.log("Creating todo:", {
      title,
      description,
      dueDate,
      createdDate,
      completed,
      expired,
      userId: decoded.userId,
    });

    // Validate required fields
    if (!title || !title.trim()) {
      return NextResponse.json(
        { message: "Title is required" },
        { status: 400 }
      );
    }

    // Set default dates if not provided
    const today = new Date().toISOString().split("T")[0];
    const finalDueDate = dueDate || today;
    const finalCreatedDate = createdDate || today;

    // Check if the task should be expired (due date is before today)
    const shouldBeExpired = !completed && finalDueDate < today;

    const client = await clientPromise;
    const db = client.db("todoapp");

    const todoData = {
      userId: new ObjectId(decoded.userId),
      title: title.trim(),
      description: description || "",
      dueDate: finalDueDate,
      createdDate: finalCreatedDate,
      completed: completed,
      expired: shouldBeExpired || expired,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await db.collection("todos").insertOne(todoData);

    console.log("Todo created with ID:", result.insertedId);

    // Return the created todo with all fields
    const createdTodo = {
      _id: result.insertedId,
      ...todoData,
    };

    return NextResponse.json(
      {
        message: "Todo created successfully",
        todoId: result.insertedId,
        todo: createdTodo,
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

// Handle PUT request for updating todos
export async function PUT(request) {
  console.log("PUT /api/todos called");

  const authHeader = request.headers.get("authorization");
  const token = authHeader?.replace("Bearer ", "");

  if (!token) {
    console.log("No token provided");
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const body = await request.json();
    const { todoId, ...updates } = body;

    console.log("Updating todo:", { todoId, updates });

    if (!todoId) {
      return NextResponse.json(
        { message: "Todo ID is required" },
        { status: 400 }
      );
    }

    const client = await clientPromise;
    const db = client.db("todoapp");

    // Prepare update data
    const updateData = {
      ...updates,
      updatedAt: new Date(),
    };

    // If marking as completed, remove expired status
    if (updates.completed === true) {
      updateData.expired = false;
    }

    // If changing due date, check if it should be expired
    if (updates.dueDate && !updates.completed) {
      const today = new Date().toISOString().split("T")[0];
      if (updates.dueDate < today) {
        updateData.expired = true;
      }
    }

    const result = await db.collection("todos").updateOne(
      {
        _id: new ObjectId(todoId),
        userId: new ObjectId(decoded.userId),
      },
      { $set: updateData }
    );

    if (result.matchedCount === 0) {
      return NextResponse.json(
        { message: "Todo not found or unauthorized" },
        { status: 404 }
      );
    }

    console.log("Todo updated successfully");
    return NextResponse.json(
      { message: "Todo updated successfully" },
      { status: 200 }
    );
  } catch (error) {
    console.error("PUT /api/todos error:", error);
    return NextResponse.json(
      { message: "Server error", error: error.message },
      { status: 500 }
    );
  }
}

// Handle DELETE request
export async function DELETE(request) {
  console.log("DELETE /api/todos called");

  const authHeader = request.headers.get("authorization");
  const token = authHeader?.replace("Bearer ", "");

  if (!token) {
    console.log("No token provided");
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const url = new URL(request.url);
    const todoId = url.pathname.split("/").pop(); // Extract ID from URL

    console.log("Deleting todo:", { todoId });

    if (!todoId || todoId === "todos") {
      return NextResponse.json(
        { message: "Todo ID is required" },
        { status: 400 }
      );
    }

    const client = await clientPromise;
    const db = client.db("todoapp");

    const result = await db.collection("todos").deleteOne({
      _id: new ObjectId(todoId),
      userId: new ObjectId(decoded.userId),
    });

    if (result.deletedCount === 0) {
      return NextResponse.json(
        { message: "Todo not found or unauthorized" },
        { status: 404 }
      );
    }

    console.log("Todo deleted successfully");
    return NextResponse.json(
      { message: "Todo deleted successfully" },
      { status: 200 }
    );
  } catch (error) {
    console.error("DELETE /api/todos error:", error);
    return NextResponse.json(
      { message: "Server error", error: error.message },
      { status: 500 }
    );
  }
}
