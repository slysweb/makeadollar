import type { Metadata } from "next";
import Link from "next/link";
import { InfoPage } from "@/components/InfoPage";

export const metadata: Metadata = {
  title: "Privacy Policy · Make a Dollar",
  description: "How the Make a Dollar website stores progress and handles data when you play or share.",
};

export default function PrivacyPage() {
  return (
    <InfoPage title="Privacy Policy">
      <p>Last updated December 20, 2026. This policy covers the Make a Dollar website.</p>
      <section>
        <h2>Game data in your browser</h2>
        <p>
          You can play without an account. The game uses browser local storage to remember your progress, tutorial
          status, settings, coin totals, and daily records. Those records stay in your browser and do not sync across
          devices. You can remove them by clearing site data for Make a Dollar in your browser. This also resets your progress.
        </p>
      </section>
      <section>
        <h2>Website hosting</h2>
        <p>
          Cloudflare hosts and delivers the site. When you visit, Cloudflare processes request information such as your IP
          address, browser details, and the requested page to deliver and protect the site.
          See <a href="https://www.cloudflare.com/privacypolicy/">Cloudflare&apos;s Privacy Policy</a>.
        </p>
      </section>
      <section>
        <h2>Sharing and external links</h2>
        <p>
          When you share or copy a daily result, the game prepares the date, tier, move count, elapsed time, and a
          challenge link. You choose where to send it. If you follow an external link or send a result through another
          service, that service handles the information under its own privacy policy.
        </p>
      </section>
      <section>
        <h2>Contact</h2>
        <p>If you contact the creator, the details you choose to send can be used to respond to your request.</p>
        <p>For privacy questions, use the <Link href="/about#contact">contact details</Link>.</p>
      </section>
    </InfoPage>
  );
}
