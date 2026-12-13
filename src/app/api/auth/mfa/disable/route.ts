import type { NextRequest } from "next/server";
import { buildErrorJson, proxyAuthenticatedGateway } from "@/lib/bff-proxy";
import { formatZodError } from "@/lib/validation";
import { MfaDisableSchema } from "@/types/auth";

export async function POST(request: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return buildErrorJson(400, "VALIDATION_ERROR", "Body JSON tidak valid.");
  }

  const parsed = MfaDisableSchema.safeParse(rawBody);
  if (!parsed.success) {
    return buildErrorJson(422, "VALIDATION_ERROR", "Password dan kode OTP 6 digit wajib diisi.", formatZodError(parsed.error));
  }

  return proxyAuthenticatedGateway("/auth/mfa/disable", {
    method: "POST",
    body: parsed.data,
  });
}
