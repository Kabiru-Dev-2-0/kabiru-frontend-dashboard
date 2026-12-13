import type { NextRequest } from "next/server";
import { buildErrorJson, proxyAuthenticatedGateway } from "@/lib/bff-proxy";

const SAFE_SEGMENT_REGEX = /^[a-zA-Z0-9._-]+$/;

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

function resolveGatewayProgressPath(segments: string[], search: string): string | null {
  if (!Array.isArray(segments) || segments.length === 0 || segments.length > 5) {
    return null;
  }

  for (const segment of segments) {
    if (!SAFE_SEGMENT_REGEX.test(segment) || segment === "." || segment === "..") {
      return null;
    }
  }

  return `/progress/${segments.join("/")}${search}`;
}

async function handleProgressProxy(
  request: NextRequest,
  context: RouteContext,
  method: "GET" | "POST",
) {
  const { path } = await context.params;
  const gatewayPath = resolveGatewayProgressPath(path, request.nextUrl.search);

  if (!gatewayPath) {
    return buildErrorJson(400, "VALIDATION_ERROR", "Path endpoint Progress / Gamifikasi tidak valid.");
  }

  let body: unknown = undefined;
  if (method === "POST") {
    try {
      const text = await request.text();
      body = text ? JSON.parse(text) : {};
    } catch {
      return buildErrorJson(400, "VALIDATION_ERROR", "Payload JSON submission tidak valid.");
    }
  }

  return proxyAuthenticatedGateway(gatewayPath, {
    method,
    body,
    allowAnonymous: method === "GET" && path[0] === "leaderboard",
  });
}

export async function GET(request: NextRequest, context: RouteContext) {
  return handleProgressProxy(request, context, "GET");
}

export async function POST(request: NextRequest, context: RouteContext) {
  return handleProgressProxy(request, context, "POST");
}
