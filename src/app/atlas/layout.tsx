import type { Metadata } from "next";

export const metadata: Metadata = { title: "Atlas giải phẫu" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
