import Link from "next/link";
import { CoinStats } from "./CoinStats";
import { DollarCoin } from "./DollarCoin";
import { SettingsButton } from "./SettingsButton";
import { SiteFooter } from "./SiteFooter";

export function HomeScreen() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-6 py-8">
      <div className="flex justify-end">
        <SettingsButton />
      </div>
      <div className="flex flex-1 flex-col items-center justify-center">
        <div className="h-28 w-28" aria-hidden="true">
          <DollarCoin />
        </div>
        <h1 className="font-serif mt-6 text-center text-[2.6rem] leading-none text-[#2c241c]">
          Make a Dollar
        </h1>
        <p className="mt-2 text-sm tracking-[0.18em] text-[#7d6b58] uppercase">Coin Sort Puzzle</p>
        <div className="mt-8 flex w-full flex-col gap-3">
          <Link
            href="/play/daily"
            className="flex h-14 items-center justify-center rounded-full bg-[#8c6424] text-base font-medium text-[#fffaf2] shadow-[0_10px_24px_rgba(140,100,36,0.18)]"
          >
            Daily Challenge
          </Link>
          <Link
            href="/play/practice"
            className="flex h-14 items-center justify-center rounded-full border border-[#e4d8c6] bg-white/75 text-base font-medium text-[#2c241c]"
          >
            Practice Mode
          </Link>
        </div>
      </div>
      <CoinStats />
      <section className="mt-4 rounded-[1.6rem] bg-white/55 px-5 py-5">
        <h2 className="text-sm font-medium text-[#2c241c]">How to play</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-4 text-sm leading-6 text-[#7d6b58]">
          <li>Tap a tube to lift its top coin, then tap another tube to set it down.</li>
          <li>A tube can hold any number of coins. The total cannot go over $1.00.</li>
          <li>A tube shows $1 at exactly $1.00. Locking, on by default, keeps those coins in place.</li>
          <li>Fill four tubes to the goal and leave the remaining tubes empty.</li>
          <li>
            Win 10 coins to unlock the deeper stacks in Make 10 Dollar. Win 100 coins to unlock Make 100 Dollar,
            which uses five tubes and starts with every tube occupied.
          </li>
        </ol>
      </section>
      <SiteFooter />
    </main>
  );
}
