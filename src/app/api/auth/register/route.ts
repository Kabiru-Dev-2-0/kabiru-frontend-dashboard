import { buildErrorJson } from "@/lib/bff-proxy";

/**
 * Pendaftaran mandiri (self-registration) pada Dashboard dinonaktifkan sementara (OWASP Broken Access Control).
 * Akun Guru dan Developer dibuatkan melalui persetujuan Admin LMS dengan password awal.
 */
export async function POST() {
  return buildErrorJson(
    403,
    "FORBIDDEN",
    "Pendaftaran mandiri dinonaktifkan. Silakan hubungi Admin LMS untuk pembuatan akun Guru atau Developer.",
  );
}
