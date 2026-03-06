import corsHeaders from "@/lib/cors";
import { getClientPromise } from "@/lib/mongodb";
import { authenticate } from "@/lib/auth";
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
    
    const url = new URL(req.url);
    const title = url.searchParams.get("title");
    const author = url.searchParams.get("author");

    let query = {};

    if (user.role !== "ADMIN") {
      query.status = { $ne: "DELETED" }; 
    }

    if (title) query.title = { $regex: title, $options: "i" };
    if (author) query.author = { $regex: author, $options: "i" };

    const books = await db.collection("books").find(query).toArray();
    return NextResponse.json(books, { status: 200, headers: corsHeaders });
  } catch (error) {
    return NextResponse.json({ message: "Error fetching books" }, { status: 500, headers: corsHeaders });
  }
}

export async function POST(req) {
  const user = await authenticate(req);
  if (!user) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401, headers: corsHeaders });
  }

  if (user.role !== "ADMIN") {
    return NextResponse.json({ message: "Forbidden" }, { status: 403, headers: corsHeaders });
  }

  try {
    const data = await req.json();
    const { title, author, quantity, location } = data;

    if (!title || !author || quantity === undefined || !location) {
      return NextResponse.json({ message: "Missing required fields" }, { status: 400, headers: corsHeaders });
    }

    const client = await getClientPromise();
    const db = client.db("library");
    
    const newBook = {
      title,
      author,
      quantity: Number(quantity),
      location,
      status: "ACTIVE",
      createdAt: new Date()
    };

    const result = await db.collection("books").insertOne(newBook);
    newBook._id = result.insertedId;

    return NextResponse.json(newBook, { status: 201, headers: corsHeaders });
  } catch (error) {
    return NextResponse.json({ message: "Error creating book" }, { status: 500, headers: corsHeaders });
  }
}