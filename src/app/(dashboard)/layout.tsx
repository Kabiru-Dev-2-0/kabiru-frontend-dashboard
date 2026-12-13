import DashboardShell from "@/components/layout/DashboardShell";
import { readAuthCookies } from "@/lib/auth-cookies";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { sessionMeta } = await readAuthCookies();
  return <DashboardShell initialUser={sessionMeta}>{children}</DashboardShell>;
}
