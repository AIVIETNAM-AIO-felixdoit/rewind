import type { Metadata } from "next";
import LiveApp from "@/components/LiveApp";

export const metadata: Metadata = { title: "Rewind · Live session" };

export default function LivePage() {
  return <LiveApp />;
}
