import { proxyAuthenticatedGateway } from "@/lib/bff-proxy";

export async function POST() {
  return proxyAuthenticatedGateway("/auth/mfa/setup", {
    method: "POST",
  });
}
