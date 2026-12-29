import { liveEnabled } from "../../availability";
import { NextRequest, NextResponse } from "next/server";

/**
 * POST /api/run
 * Proxy /api/run to the FastAPI backend.
 * Returns { session_id, direct_answer }.
 */
export async function POST(req: NextRequest) {
  if (!liveEnabled) {
    return Response.json({ detail: "Live requests are paused for maintenance." }, { status: 503 });
  }
  try {
    const body = await req.json();

    const backendUrl =
      process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8000";

    const res = await fetch(`${backendUrl}/api/run`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to start pipeline" },
      { status: 500 }
    );
  }
}
