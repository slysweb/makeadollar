import type { Metadata } from "next";
import { GameScreen } from "@/components/GameScreen";
import { readDailyChallenge } from "@/lib/daily-challenge";

export const metadata: Metadata = {
  title: "Daily Challenge · Make a Dollar",
};

export default async function DailyPage({ searchParams }: {
  searchParams: Promise<{ date?: string | string[]; tier?: string | string[] }>;
}) {
  const { date, tier } = await searchParams;
  const challenge = readDailyChallenge(date, tier);
  return <GameScreen key={challenge ? `${challenge.dateKey}:${challenge.tier}` : "daily"} mode="daily" challenge={challenge} />;
}
