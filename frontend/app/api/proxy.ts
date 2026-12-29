import { createHmac } from "node:crypto";
import type { NextRequest } from "next/server";
import { liveEnabled } from "../availability";

const unavailable = (detail: string, status = 503) =>
  Response.json({ detail }, { status });

export async function proxy(req: NextRequest, route: "run" | "feedback" | "stream") {
  if (!liveEnabled) return unavailable("Live requests are paused for maintenance.");
  const origin = req.headers.get("origin");
  if (origin && origin !== req.nextUrl.origin) return unavailable("Access denied.", 403);

  const token = process.env.BEATLE_PROXY_TOKEN ?? "";
  const base = process.env.BEATLE_BACKEND_URL || process.env.NEXT_PUBLIC_BACKEND_URL ||
    "http://127.0.0.1:8000";
  const url = new URL(base);
  const local = process.env.NODE_ENV === "development" &&
    ["localhost", "127.0.0.1"].includes(url.hostname);
  if (!local && (url.protocol !== "https:" || token.length < 32))
    return unavailable("Service unavailable.");

  const headers = new Headers();
  if (token) {
    const visitor = process.env.VERCEL === "1"
      ? req.headers.get("x-vercel-forwarded-for") || "shared" : "shared";
    headers.set("x-beatle-token", token);
    headers.set("x-beatle-visitor", createHmac("sha256", token).update(visitor).digest("hex"));
  }
  if (url.origin === "https://hardikgarg987-beatle-api.hf.space" && process.env.BEATLE_SPACE_READ_TOKEN)
    headers.set("Authorization", "Bearer " + process.env.BEATLE_SPACE_READ_TOKEN);

  let path = "/api/" + route;
  let body: string | undefined;
  if (route === "stream") {
    const id = req.nextUrl.searchParams.get("sessionId") || "";
    if (!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))
      return unavailable("Invalid session.", 400);
    path += "/" + id;
    headers.set("Accept", "text/event-stream");
  } else {
    if (!req.headers.get("content-type")?.startsWith("application/json"))
      return unavailable("Expected JSON.", 415);
    const reader = req.body?.getReader();
    if (!reader) return unavailable("Missing request.", 400);
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 32768) {
        await reader.cancel();
        return unavailable("Request too large.", 413);
      }
      chunks.push(value);
    }
    body = Buffer.concat(chunks).toString();
    headers.set("Content-Type", "application/json");
  }

  try {
    const res = await fetch(url.origin + path, {
      method: req.method, headers, body, signal: req.signal, cache: "no-store", redirect: "error",
    });
    if (!res.ok) {
      const messages: Record<number, string> = {
        422: "Check the prompt and conversation length.",
        429: "Run limit reached. Please try again later.",
        404: "The session has expired.",
      };
      return unavailable(messages[res.status] || "Service unavailable.", res.status);
    }
    if (req.method === "GET") {
      if (!res.headers.get("content-type")?.includes("text/event-stream"))
        return unavailable("Stream unavailable.", 502);
      return new Response(res.body, { headers: {
        "Content-Type": "text/event-stream", "Cache-Control": "no-store, no-transform",
      }});
    }
    return Response.json(await res.json());
  } catch {
    return unavailable("Connection to the private service failed.", 502);
  }
}
