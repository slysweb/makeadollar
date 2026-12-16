"use client";

import Link from "next/link";
import { DollarCoin } from "./DollarCoin";
import { useCoinStats } from "@/lib/stats";

const KINDS = [
  { label: "$1", key: "coins", size: "h-12 w-12" },
  { label: "$10", key: "tens", size: "h-16 w-16" },
  { label: "$100", key: "hundreds", size: "h-20 w-20" },
] as const;

export function CoinStats() {
  const stats = useCoinStats();
  const coins = KINDS.flatMap((kind) =>
    Array.from({ length: stats[kind.key] }, (_, index) => ({
      id: `${kind.key}-${index}`,
      label: kind.label,
      size: kind.size,
    })),
  );

  return (
    <section className="mt-8 rounded-[1.6rem] bg-white/55 px-5 py-5" aria-label="Backpack">
      <h2 className="text-sm font-medium text-[#2c241c]">Backpack</h2>
      {coins.length === 0 ? (
        <Link href="/play/daily" className="mt-3 block text-sm leading-6 text-[#7d6b58]">
          Play the Daily Challenge to win a coin.
        </Link>
      ) : (
        <div className="mt-4 flex flex-wrap items-end gap-3">
          {coins.map((coin) => (
            <div key={coin.id} className={`${coin.size} shrink-0`} role="img" aria-label={coin.label}>
              <DollarCoin label={coin.label} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
