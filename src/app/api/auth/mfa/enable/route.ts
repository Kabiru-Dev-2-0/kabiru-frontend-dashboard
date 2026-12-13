import type { NextRequest } from "next/server";
import { buildErrorJson, proxyAuthenticatedGateway } from "@/lib/bff-proxy";
import { formatZodError } from "@/lib/validation";
import { MfaCodeSchema } from "@/types/auth";

export async function POST(request: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return buildErrorJson(400, "VALIDATION_ERROR", "Body JSON tidak valid.");
  }

  const parsed = MfaCodeSchema.safeParse(rawBody);
  if (!parsed.success) {
    return buildErrorJson(422, "VALIDATION_ERROR", "Kode OTP tidak valid.", formatZodError(parsed.error));
  }

  return proxyAuthenticatedGateway("/auth/mfa/enable", {
    method: "POST",
    body: parsed.data,
  });
}
