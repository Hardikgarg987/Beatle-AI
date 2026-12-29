import type { NextRequest } from "next/server";
import { proxy } from "../proxy";

export function POST(req: NextRequest) {
  return proxy(req, "feedback");
}
