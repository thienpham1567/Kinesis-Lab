import type { Metadata } from "next";
import { readLocalStore } from "@/lib/local-store";
import { hasSupabase, supabase } from "@/lib/supabase/server";

// The parent clients layout sets a plain title, which ends the root template here.
// Each ?tab= change re-resolves metadata, so the name has to come from here, not the page.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const name = await clientName(id).catch(() => null);
  return { title: { absolute: `${name ?? "Chi tiết học viên"} | Kinesis Lab` } };
}

async function clientName(id: string) {
  if (!hasSupabase())
    return readLocalStore().clients.find((c) => c.id === id)?.name ?? null;
  const { data } = await supabase()
    .from("clients")
    .select("name")
    .eq("id", id)
    .maybeSingle();
  return (data?.name as string | undefined) ?? null;
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
