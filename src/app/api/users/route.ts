import type { NextRequest } from "next/server";
import { buildErrorJson, proxyAuthenticatedGateway } from "@/lib/bff-proxy";
import { formatZodError } from "@/lib/validation";
import { AdminCreateUserSchema } from "@/types/auth";

export async function GET(request: NextRequest) {
  const search = request.nextUrl.search;
  return proxyAuthenticatedGateway(`/users${search}`, {
    method: "GET",
  });
}

export async function POST(request: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return buildErrorJson(400, "VALIDATION_ERROR", "Body JSON tidak valid.");
  }

  const parsed = AdminCreateUserSchema.safeParse(rawBody);
  if (!parsed.success) {
    return buildErrorJson(
      422,
      "VALIDATION_ERROR",
      "Data pembuatan akun tidak valid.",
      formatZodError(parsed.error),
    );
  }

  return proxyAuthenticatedGateway("/users", {
    method: "POST",
    body: parsed.data,
  });
}
