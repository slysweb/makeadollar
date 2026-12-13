import type { Metadata } from "next";
import { GameScreen } from "@/components/GameScreen";

export const metadata: Metadata = {
  title: "Daily Challenge · Make a Dollar",
};

export default function DailyPage() {
  return <GameScreen mode="daily" />;
}
