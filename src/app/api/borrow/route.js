import corsHeaders from "@/lib/cors";
import { getClientPromise } from "@/lib/mongodb";
import { authenticate } from "@/lib/auth";
import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";

export async function OPTIONS(req) {
  return new Response(null, { status: 200, headers: corsHeaders });
}

export async function GET(req) {
  const user = await authenticate(req);
  if (!user) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401, headers: corsHeaders });
  }

  try {
    const client = await getClientPromise();
    const db = client.db("library");

    let query = {};
    if (user.role !== "ADMIN") {
      query.userId = user.id;
    }

    const requests = await db.collection("borrow_requests").find(query).toArray();
    return NextResponse.json(requests, { status: 200, headers: corsHeaders });
  } catch (error) {
    return NextResponse.json({ message: "Error fetching requests" }, { status: 500, headers: corsHeaders });
  }
}

export async function POST(req) {
  const user = await authenticate(req);
  if (!user) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401, headers: corsHeaders });
  }

  if (user.role !== "USER") {
    return NextResponse.json({ message: "Forbidden: Only USER can borrow books" }, { status: 403, headers: corsHeaders });
  }

  try {
    const data = await req.json();
    const { bookId, targetDate } = data;
    if (!bookId || !targetDate) {
      return NextResponse.json({ message: "Missing bookId or targetDate" }, { status: 400, headers: corsHeaders });
    }

    const client = await getClientPromise();
    const db = client.db("library");

    const book = await db.collection("books").findOne({ 
      _id: new ObjectId(bookId), 
      status: { $ne: "DELETED" } 
    });

    if (!book) {
      return NextResponse.json({ message: "Book not found or unavailable" }, { status: 404, headers: corsHeaders });
    }

    const newRequest = {
      userId: user.id,
      bookId: bookId,
      createdAt: new Date(),
      targetDate: new Date(targetDate),
      status: "INIT"
    };

    const result = await db.collection("borrow_requests").insertOne(newRequest);
    newRequest._id = result.insertedId;

    return NextResponse.json(newRequest, { status: 201, headers: corsHeaders });
  } catch (error) {
    return NextResponse.json({ message: "Error creating borrow request" }, { status: 500, headers: corsHeaders });
  }
}