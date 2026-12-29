import { liveEnabled } from "../../availability";
import { NextRequest } from "next/server";

/**
 * GET /api/stream?sessionId=xxx
 * SSE proxy to FastAPI backend — pipes live stage updates to the client.
 */
export async function GET(req: NextRequest) {
  if (!liveEnabled) {
    return Response.json({ detail: "Live requests are paused for maintenance." }, { status: 503 });
  }
  const sessionId = req.nextUrl.searchParams.get("sessionId");

  if (!sessionId) {
    return new Response("Missing sessionId", { status: 400 });
  }

  const backendUrl =
    process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8000";

  const backendStream = await fetch(
    `${backendUrl}/api/stream/${sessionId}`,
    {
      headers: { Accept: "text/event-stream" },
    }
  );

  if (!backendStream.ok || !backendStream.body) {
    return new Response("Failed to connect to backend stream", {
      status: 502,
    });
  }

  // Pipe the backend SSE stream directly to the client
  return new Response(backendStream.body, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
