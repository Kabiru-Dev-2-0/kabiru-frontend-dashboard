import { redirect } from "next/navigation";

export default async function KurikulumIndexPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const params = await searchParams;
  const rawTab = Array.isArray(params.tab) ? params.tab[0] : params.tab;

  if (rawTab === "quiz") redirect("/kurikulum/quiz");
  if (rawTab === "practice") redirect("/kurikulum/practice");
  if (rawTab === "sidequest") redirect("/kurikulum/sidequest");
  redirect("/kurikulum/materi");
}
