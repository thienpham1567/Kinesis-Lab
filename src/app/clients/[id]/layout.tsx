import type { Metadata } from "next";

// The parent clients layout sets a plain title, which ends the root template here.
export const metadata: Metadata = { title: { absolute: "Chi tiết học viên | Kinesis Lab" } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
