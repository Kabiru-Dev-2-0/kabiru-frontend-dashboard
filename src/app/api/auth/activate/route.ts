import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { buildErrorJson, callGateway, extractGatewayError, normalizeGatewayEnvelope } from "@/lib/bff-proxy";

export async function POST(request: NextRequest) {
  const requestId = randomUUID();

  let rawBody: Record<string, unknown>;
  try {
    rawBody = (await request.json()) as Record<string, unknown>;
  } catch {
    return buildErrorJson(400, "VALIDATION_ERROR", "Body JSON tidak valid.", undefined, requestId);
  }

  const token = typeof rawBody.token === "string" ? rawBody.token.trim() : "";
  const password = typeof rawBody.password === "string" ? rawBody.password : "";

  if (!token || password.length < 8) {
    return buildErrorJson(
      422,
      "VALIDATION_ERROR",
      "Token aktivasi dan password minimal 8 karakter wajib diisi.",
      undefined,
      requestId,
    );
  }

  const res = await callGateway("/auth/activate", {
    method: "POST",
    body: { token, password },
    requestId,
  });

  if (!res.ok) {
    const err = extractGatewayError(res.json, res.status, requestId);
    return NextResponse.json(err.body, { status: err.status });
  }

  return NextResponse.json(normalizeGatewayEnvelope(res.json, requestId), { status: 200 });
}
