import corsHeaders from "@/lib/cors";
import { getClientPromise } from "@/lib/mongodb";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { NextResponse } from "next/server";

const JWT_SECRET = process.env.JWT_SECRET || "mydefaulyjwtsecret";

export async function OPTIONS(req) {
  return new Response(null, { status: 200, headers: corsHeaders });
}

export async function POST(req) {
  try {
    const data = await req.json();
    const { email, password } = data;

    if (!email || !password) {
      return NextResponse.json({ message: "Missing email or password" }, { status: 400, headers: corsHeaders });
    }

    const client = await getClientPromise();
    const db = client.db("library");
    const user = await db.collection("users").findOne({ email });

    if (!user) {
      return NextResponse.json({ message: "Invalid email or password" }, { status: 401, headers: corsHeaders });
    }

    const passwordMatch = await bcrypt.compare(password, user.password);
    const isMatch = passwordMatch || password === user.password;

    if (!isMatch) {
      return NextResponse.json({ message: "Invalid email or password" }, { status: 401, headers: corsHeaders });
    }

    // MODIFIED: [BUG FIX] Added 'role' to JWT Payload
    // Role-Based Access Control was not possible because the source code did not include it.
    const token = jwt.sign({
      id: user._id,
      email: user.email,
      role: user.role,
      username: user.username
    }, JWT_SECRET, { expiresIn: "7d" });

    // MODIFIED: Added a 'role' attachment to the Response so the Frontend can manage the UI based on the user's permissions.
    const response = NextResponse.json({ message: "Login successful", role: user.role }, { status: 200, headers: corsHeaders });
    response.cookies.set("token", token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
      secure: process.env.NODE_ENV === "production"
    });

    return response;
  } catch (exception) {
    console.error(exception);
    return NextResponse.json({ message: "Internal server error" }, { status: 500, headers: corsHeaders });
  }
}