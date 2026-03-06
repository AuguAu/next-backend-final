import corsHeaders from "@/lib/cors";
import { getClientPromise } from "@/lib/mongodb";
import { authenticate } from "@/lib/auth";
import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";

export async function OPTIONS(req) {
  return new Response(null, { status: 200, headers: corsHeaders });
}

export async function PATCH(req, { params }) {
  const user = await authenticate(req);
  if (!user) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401, headers: corsHeaders });
  }

  try {
    const { id } = await params;
    const data = await req.json();
    const { status } = data;

    if (!status) {
      return NextResponse.json({ message: "Missing status" }, { status: 400, headers: corsHeaders });
    }

    const client = await getClientPromise();
    const db = client.db("library");

    if (user.role === "USER" && status !== "CANCEL-USER") {
      return NextResponse.json({ message: "Forbidden: Users can only cancel their own requests" }, { status: 403, headers: corsHeaders });
    }

    const validStatuses = ["INIT", "CLOSE-NO-AVAILABLE-BOOK", "ACCEPTED", "CANCEL-ADMIN", "CANCEL-USER"];
    if (!validStatuses.includes(status)) {
      return NextResponse.json({ message: "Invalid status value" }, { status: 400, headers: corsHeaders });
    }

    const query = { _id: new ObjectId(id) };
    if (user.role === "USER") {
      query.userId = user.id;
    }

    const result = await db.collection("borrow_requests").updateOne(
      query,
      { $set: { status: status } }
    );

    if (result.matchedCount === 0) {
      return NextResponse.json({ message: "Request not found or unauthorized to update" }, { status: 404, headers: corsHeaders });
    }

    return NextResponse.json({ message: "Status updated successfully" }, { status: 200, headers: corsHeaders });
  } catch (error) {
    return NextResponse.json({ message: "Error updating status" }, { status: 500, headers: corsHeaders });
  }
}