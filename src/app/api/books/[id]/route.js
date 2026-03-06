import corsHeaders from "@/lib/cors";
import { getClientPromise } from "@/lib/mongodb";
import { authenticate } from "@/lib/auth"; 
import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";

export async function OPTIONS(req) {
  return new Response(null, { status: 200, headers: corsHeaders });
}

export async function GET(req, { params }) {
  const user = await authenticate(req);
  if (!user) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401, headers: corsHeaders });
  }

  try {
    const { id } = await params;
    const client = await getClientPromise();
    const db = client.db("library");
    const book = await db.collection("books").findOne({ _id: new ObjectId(id) });

    if (!book) {
      return NextResponse.json({ message: "Book not found" }, { status: 404, headers: corsHeaders });
    }

    if (book.status === "DELETED" && user.role !== "ADMIN") {
      return NextResponse.json({ message: "Book not found" }, { status: 404, headers: corsHeaders });
    }

    return NextResponse.json(book, { status: 200, headers: corsHeaders });
  } catch (error) {
    return NextResponse.json({ message: "Invalid ID format or Server Error" }, { status: 500, headers: corsHeaders });
  }
}

export async function PATCH(req, { params }) {
  const user = await authenticate(req);
  if (!user) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401, headers: corsHeaders });
  }

  if (user.role !== "ADMIN") {
    return NextResponse.json({ message: "Forbidden" }, { status: 403, headers: corsHeaders });
  }

  try {
    const { id } = await params;
    const data = await req.json();
    const client = await getClientPromise();
    const db = client.db("library");

    const updateFields = {};
    if (data.title) updateFields.title = data.title;
    if (data.author) updateFields.author = data.author;
    if (data.quantity !== undefined) updateFields.quantity = Number(data.quantity);
    if (data.location) updateFields.location = data.location;
    if (data.status) updateFields.status = data.status;

    const result = await db.collection("books").updateOne(
      { _id: new ObjectId(id) },
      { $set: updateFields }
    );

    if (result.matchedCount === 0) {
      return NextResponse.json({ message: "Book not found" }, { status: 404, headers: corsHeaders });
    }

    return NextResponse.json({ message: "Book updated successfully" }, { status: 200, headers: corsHeaders });
  } catch (error) {
    return NextResponse.json({ message: "Error updating book" }, { status: 500, headers: corsHeaders });
  }
}

export async function DELETE(req, { params }) {
  const user = await authenticate(req);
  if (!user) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401, headers: corsHeaders });
  }

  if (user.role !== "ADMIN") {
    return NextResponse.json({ message: "Forbidden" }, { status: 403, headers: corsHeaders });
  }

  try {
    const { id } = await params;
    const client = await getClientPromise();
    const db = client.db("library");

    const result = await db.collection("books").updateOne(
      { _id: new ObjectId(id) },
      { $set: { status: "DELETED" } }
    );

    if (result.matchedCount === 0) {
      return NextResponse.json({ message: "Book not found" }, { status: 404, headers: corsHeaders });
    }

    return NextResponse.json({ message: "Book soft-deleted successfully" }, { status: 200, headers: corsHeaders });
  } catch (error) {
    return NextResponse.json({ message: "Error deleting book" }, { status: 500, headers: corsHeaders });
  }
}