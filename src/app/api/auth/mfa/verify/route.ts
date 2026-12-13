import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { deriveDisplayNameFromEmail, setAuthCookies } from "@/lib/auth-cookies";
import { buildErrorJson, callGateway, extractGatewayError, normalizeGatewayEnvelope } from "@/lib/bff-proxy";
import { formatZodError } from "@/lib/validation";
import {
  isAuthorRole,
  MfaVerifySchema,
  type AuthSuccessResponse,
  type DashboardSessionUser,
  type UserProfileResponse,
} from "@/types/auth";

export async function POST(request: NextRequest) {
  const requestId = randomUUID();

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return buildErrorJson(400, "VALIDATION_ERROR", "Body JSON tidak valid.", undefined, requestId);
  }

  const parsed = MfaVerifySchema.safeParse(rawBody);
  if (!parsed.success) {
    return buildErrorJson(422, "VALIDATION_ERROR", "Data verifikasi MFA tidak valid.", formatZodError(parsed.error), requestId);
  }

  const verifyRes = await callGateway("/auth/mfa/verify", {
    method: "POST",
    body: { mfaToken: parsed.data.mfaToken, code: parsed.data.code },
    requestId,
  });

  if (!verifyRes.ok) {
    const err = extractGatewayError(verifyRes.json, verifyRes.status, requestId);
    return NextResponse.json(err.body, { status: err.status });
  }

  const envelope = normalizeGatewayEnvelope<AuthSuccessResponse>(verifyRes.json, requestId);
  const authData = envelope.data;

  if (!authData?.accessToken || !authData?.refreshToken) {
    return buildErrorJson(502, "GATEWAY_ERROR", "Respons verifikasi MFA dari API Gateway tidak lengkap.", undefined, requestId);
  }

  if (!isAuthorRole(authData.role)) {
    return buildErrorJson(
      403,
      "FORBIDDEN",
      "Akun ini tidak memiliki izin mengakses Dashboard Studio & CMS.",
      undefined,
      requestId,
    );
  }

  let profileData: Partial<UserProfileResponse> | null = null;
  const profileRes = await callGateway("/users/me", {
    method: "GET",
    accessToken: authData.accessToken,
    requestId,
  });

  if (profileRes.ok) {
    profileData = normalizeGatewayEnvelope<UserProfileResponse>(profileRes.json, requestId).data;
  }

  const email = parsed.data.email?.toLowerCase();
  const sessionUser: DashboardSessionUser = {
    userId: authData.userId,
    email,
    fullName: profileData?.fullName?.trim() || deriveDisplayNameFromEmail(email ?? "user@kabiru.id", authData.role),
    role: authData.role,
    avatarUrl: profileData?.avatarUrl ?? null,
    schoolName: profileData?.schoolName ?? null,
    isSimulated: false,
  };

  const response = NextResponse.json(
    { data: { user: sessionUser }, meta: { requestId } },
    { status: 200 },
  );

  setAuthCookies(response, authData, sessionUser);
  return response;
}
