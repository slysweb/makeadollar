import type { Metadata } from "next";
import { GameScreen } from "@/components/GameScreen";

export const metadata: Metadata = {
  title: "Practice · Make a Dollar",
};

export default function PracticePage() {
  return <GameScreen mode="practice" />;
}
