import type { Metadata } from "next";
import { HANDBOOK } from "@/lib/clinical/movement-handbook";
import MovementHandbook from "./MovementHandbook";

// Each topic gets its own browser-tab title; the reading UI stays a client component.
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}): Promise<Metadata> {
  const { tab } = await searchParams;
  const topic = HANDBOOK.find((t) => t.id === tab) ?? HANDBOOK[0];
  return { title: { absolute: `${topic.tab} · Sổ tay vận động | Kinesis Lab` } };
}

export default function Page() {
  return <MovementHandbook />;
}
