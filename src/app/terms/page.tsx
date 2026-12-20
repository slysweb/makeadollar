import type { Metadata } from "next";
import Link from "next/link";
import { InfoPage } from "@/components/InfoPage";

export const metadata: Metadata = {
  title: "Terms of Use · Make a Dollar",
  description: "Terms for playing the Make a Dollar website.",
};

export default function TermsPage() {
  return (
    <InfoPage title="Terms of Use">
      <p>Last updated December 20, 2026. These terms cover the Make a Dollar website.</p>
      <section>
        <h2>Playing the game</h2>
        <p>
          Make a Dollar is a puzzle game for entertainment. The dollar amounts are puzzle targets. Coins earned during
          play are virtual game rewards with no cash value and cannot be redeemed or transferred.
        </p>
      </section>
      <section>
        <h2>Availability and progress</h2>
        <p>
          Game features and puzzles may change as the site is updated. Your progress is saved in your browser.
          Clearing site data removes that browser&apos;s progress. Each browser keeps its own save.
          See the <Link href="/privacy">Privacy Policy</Link> for details.
        </p>
      </section>
      <section>
        <h2>Questions</h2>
        <p>Use the <Link href="/about#contact">contact details</Link> for questions about the website or these terms.</p>
      </section>
    </InfoPage>
  );
}
