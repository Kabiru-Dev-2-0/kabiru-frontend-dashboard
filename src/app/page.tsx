import { redirect } from "next/navigation";
import { decodeJwtClaims, readAuthCookies } from "@/lib/auth-cookies";

/**
 * Entrypoint Root (`/`):
 * - Berjalan murni sebagai Server Component ringan (~1-2ms, 0 KB client JS).
 * - Mengecek keberadaan cookie sesi httpOnly (masa berlaku 7 hari pada `refreshToken` / `sessionMeta`).
 * - Jika sesi masih aktif (belum melewati batas 7 hari), langsung masuk ke `/dashboard`.
 * - Jika belum login atau cookie 7 hari sudah kedaluwarsa, arahkan ke `/login`.
 */
export default async function RootEntryPage() {
  const { accessToken, refreshToken, sessionMeta } = await readAuthCookies();

  if (sessionMeta?.isSimulated || refreshToken) {
    redirect("/dashboard");
  }

  if (accessToken) {
    const claims = decodeJwtClaims(accessToken);
    const isExpired = claims?.exp ? claims.exp * 1000 <= Date.now() : false;
    if (!isExpired) {
      redirect("/dashboard");
    }
    redirect("/login?reason=session_expired");
  }

  redirect("/login");
}
