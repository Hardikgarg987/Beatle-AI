import { liveEnabled } from "../../availability";
import { NextRequest, NextResponse } from "next/server";

/**
 * POST /api/feedback
 * Proxy feedback submissions to the FastAPI backend.
 */
export async function POST(req: NextRequest) {
  if (!liveEnabled) {
    return Response.json({ detail: "Live requests are paused for maintenance." }, { status: 503 });
  }
  try {
    const body = await req.json();

    const backendUrl =
      process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8000";

    const res = await fetch(`${backendUrl}/api/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to submit feedback" },
      { status: 500 }
    );
  }
}
