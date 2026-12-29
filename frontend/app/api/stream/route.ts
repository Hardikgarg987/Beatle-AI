import type { NextRequest } from "next/server";
import { proxy } from "../proxy";

export function GET(req: NextRequest) {
  return proxy(req, "stream");
}

export function DELETE(req: NextRequest) {
  return proxy(req, "stream");
}
