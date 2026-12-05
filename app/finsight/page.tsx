import type { Metadata } from "next";
import FinSightWorkspace from "@/components/finsight/FinSightWorkspace";

export const metadata: Metadata = {
  title: "FinSight — AI-Powered FinTech & Financial Intelligence | Finsaar",
  description:
    "Research financial markets, fintech companies, banking developments, and regulatory changes through AI-powered research backed by real sources.",
};

export default function FinSightPage() {
  return <FinSightWorkspace />;
}

