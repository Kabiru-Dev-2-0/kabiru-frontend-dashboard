import type { NextRequest } from "next/server";
import { buildErrorJson, proxyAuthenticatedGateway } from "@/lib/bff-proxy";

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{8,64}$/;

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ userId: string }> },
) {
  const { userId } = await context.params;
  if (!SAFE_ID_REGEX.test(userId)) {
    return buildErrorJson(400, "VALIDATION_ERROR", "userId tidak valid.");
  }

  return proxyAuthenticatedGateway(`/users/${encodeURIComponent(userId)}/resend-activation`, {
    method: "POST",
  });
}
