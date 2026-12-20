import type { Metadata } from "next";
import Link from "next/link";
import { InfoPage } from "@/components/InfoPage";

export const metadata: Metadata = {
  title: "About · Make a Dollar",
  description: "Learn about the Make a Dollar coin-sorting puzzle and its creator.",
};

export default function AboutPage() {
  return (
    <InfoPage title="About Make a Dollar">
      <p>
        Make a Dollar is an indie coin-sorting puzzle. Move the top coin between tubes until four tubes hold
        exactly the target amount. The $10 and $100 tiers use deeper stacks and different amounts of room to move coins.
      </p>
      <section>
        <h2>Daily challenges and practice</h2>
        <p>
          Everyone gets the same daily puzzle for a given date and tier. You can replay it to improve your time
          or move count, share your result with a friend, or play a fresh puzzle in Practice Mode.
        </p>
      </section>
      <section id="contact">
        <h2>Creator and contact</h2>
        <p>Make a Dollar is made by Sly Liu. For feedback, bug reports, or privacy questions, reach out on X.</p>
        <ul className="mt-2 space-y-1">
          <li><a href="https://x.com/sly_liu">@sly_liu on X</a></li>
          <li><a href="https://slysweb.com/">SLY&apos;s WEB</a></li>
        </ul>
      </section>
      <p><Link href="/play/daily">Play the Daily Challenge</Link></p>
    </InfoPage>
  );
}
