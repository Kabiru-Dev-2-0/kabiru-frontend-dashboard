import type { NextRequest } from "next/server";
import { buildErrorJson, proxyAuthenticatedGateway } from "@/lib/bff-proxy";

const SAFE_SEGMENT_REGEX = /^[a-zA-Z0-9._-]+$/;

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

function resolveGatewayLearningPath(segments: string[], search: string): string | null {
  if (!Array.isArray(segments) || segments.length === 0 || segments.length > 6) {
    return null;
  }

  for (const segment of segments) {
    if (!SAFE_SEGMENT_REGEX.test(segment) || segment === "." || segment === "..") {
      return null;
    }
  }

  return `/learning/${segments.join("/")}${search}`;
}

async function handleLearningProxy(
  request: NextRequest,
  context: RouteContext,
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE",
) {
  const { path } = await context.params;
  const gatewayPath = resolveGatewayLearningPath(path, request.nextUrl.search);

  if (!gatewayPath) {
    return buildErrorJson(400, "VALIDATION_ERROR", "Path endpoint Learning / Kurikulum tidak valid.");
  }

  let body: unknown = undefined;
  if (method === "POST" || method === "PATCH" || method === "PUT") {
    try {
      const text = await request.text();
      body = text ? JSON.parse(text) : {};
    } catch {
      return buildErrorJson(400, "VALIDATION_ERROR", "Payload JSON request tidak valid.");
    }
  }

  const isAuthoringOnlyGet =
    method === "GET" && path.length === 3 && path[0] === "materials" && path[2] === "authoring";

  return proxyAuthenticatedGateway(gatewayPath, {
    method,
    body,
    allowAnonymous: method === "GET" && !isAuthoringOnlyGet,
  });
}

export async function GET(request: NextRequest, context: RouteContext) {
  return handleLearningProxy(request, context, "GET");
}

export async function POST(request: NextRequest, context: RouteContext) {
  return handleLearningProxy(request, context, "POST");
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  return handleLearningProxy(request, context, "PATCH");
}

export async function PUT(request: NextRequest, context: RouteContext) {
  return handleLearningProxy(request, context, "PUT");
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  return handleLearningProxy(request, context, "DELETE");
}
