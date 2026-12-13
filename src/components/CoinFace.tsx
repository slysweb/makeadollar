"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { Coin, Denomination } from "@/engine/types";
import { formatCoin } from "@/lib/format";

const LOOK: Record<
  Denomination,
  { background: string; ink: string; ring: string; shadow: string; scale: number }
> = {
  5: {
    background:
      "radial-gradient(circle at 32% 28%, #f8d7bb 0%, #e39a62 28%, #c4622d 60%, #8a3d1c 100%)",
    ink: "#5a2a12",
    ring: "rgba(255, 236, 220, 0.7)",
    shadow:
      "inset 0 1px 1px rgba(255,255,255,0.7), inset 0 -4px 6px rgba(90,30,10,0.28), 0 3px 4px rgba(70,40,20,0.18)",
    scale: 0.78,
  },
  10: {
    background:
      "radial-gradient(circle at 32% 28%, #ffffff 0%, #e7eef2 34%, #b4c2ca 66%, #7b8e99 100%)",
    ink: "#3c4b53",
    ring: "rgba(255,255,255,0.85)",
    shadow:
      "inset 0 1px 1px rgba(255,255,255,0.95), inset 0 -4px 6px rgba(40,60,70,0.22), 0 3px 4px rgba(70,40,20,0.16)",
    scale: 0.86,
  },
  20: {
    background:
      "radial-gradient(circle at 32% 28%, #fff6d8 0%, #f0d48a 32%, #d2a44a 64%, #8d6424 100%)",
    ink: "#68480f",
    ring: "rgba(255,248,220,0.75)",
    shadow:
      "inset 0 1px 1px rgba(255,255,255,0.75), inset 0 -4px 6px rgba(90,60,10,0.24), 0 3px 4px rgba(70,40,20,0.16)",
    scale: 0.92,
  },
  25: {
    background:
      "radial-gradient(circle at 32% 28%, #fbfcfd 0%, #d5e0e6 38%, #a9b7c0 68%, #6a7a84 100%)",
    ink: "#2c3940",
    ring: "rgba(255,255,255,0.8)",
    shadow:
      "inset 0 0 0 3px rgba(80,96,104,0.2), inset 0 1px 1px rgba(255,255,255,0.95), 0 3px 4px rgba(70,40,20,0.16)",
    scale: 0.96,
  },
  50: {
    background:
      "radial-gradient(circle at 32% 22%, rgba(255,255,255,0.85) 0%, rgba(255,255,255,0) 16%), radial-gradient(circle at 50% 50%, #f7f8f8 0%, #d7e0e6 27%, #e8c96b 31%, #f4e2a6 66%, #a67c2d 100%)",
    ink: "#5c4314",
    ring: "rgba(255,248,225,0.75)",
    shadow:
      "inset 0 1px 1px rgba(255,255,255,0.7), inset 0 -4px 6px rgba(90,60,10,0.28), 0 4px 6px rgba(70,40,20,0.2)",
    scale: 1,
  },
  100: {
    background:
      "radial-gradient(circle at 32% 28%, #fff4cc 0%, #f0d078 34%, #d7a441 68%, #8d6420 100%)",
    ink: "#5c4314",
    ring: "rgba(255,248,220,0.8)",
    shadow:
      "inset 0 1px 1px rgba(255,255,255,0.75), inset 0 -4px 6px rgba(90,60,10,0.24), 0 3px 4px rgba(70,40,20,0.16)",
    scale: 0.86,
  },
  200: {
    background:
      "radial-gradient(circle at 32% 28%, #fff8dc 0%, #e7c56a 32%, #c4922e 66%, #7a5416 100%)",
    ink: "#5a3d0c",
    ring: "rgba(255,246,214,0.8)",
    shadow:
      "inset 0 1px 1px rgba(255,255,255,0.75), inset 0 -4px 6px rgba(90,60,10,0.26), 0 3px 4px rgba(70,40,20,0.18)",
    scale: 0.92,
  },
  250: {
    background:
      "radial-gradient(circle at 32% 22%, rgba(255,255,255,0.8) 0%, rgba(255,255,255,0) 18%), radial-gradient(circle at 50% 50%, #f4efe4 0%, #d9c7a2 28%, #e2b84a 32%, #f3d98a 70%, #8d6a22 100%)",
    ink: "#5c4314",
    ring: "rgba(255,248,225,0.75)",
    shadow:
      "inset 0 1px 1px rgba(255,255,255,0.7), inset 0 -4px 6px rgba(90,60,10,0.28), 0 4px 6px rgba(70,40,20,0.2)",
    scale: 0.96,
  },
  500: {
    background:
      "radial-gradient(circle at 32% 26%, #fff6d2 0%, #f2d27a 30%, #c9842a 62%, #6e4a12 100%)",
    ink: "#4e340c",
    ring: "rgba(255,248,220,0.85)",
    shadow:
      "inset 0 1px 1px rgba(255,255,255,0.8), inset 0 -5px 7px rgba(80,50,8,0.3), 0 4px 6px rgba(70,40,20,0.22)",
    scale: 1,
  },
  1000: {
    background:
      "radial-gradient(circle at 32% 28%, #fff4cc 0%, #f0d078 34%, #d7a441 68%, #8d6420 100%)",
    ink: "#5c4314",
    ring: "rgba(255,248,220,0.8)",
    shadow:
      "inset 0 1px 1px rgba(255,255,255,0.75), inset 0 -4px 6px rgba(90,60,10,0.24), 0 3px 4px rgba(70,40,20,0.16)",
    scale: 0.86,
  },
  2000: {
    background:
      "radial-gradient(circle at 32% 28%, #fff8dc 0%, #e7c56a 32%, #c4922e 66%, #7a5416 100%)",
    ink: "#5a3d0c",
    ring: "rgba(255,246,214,0.8)",
    shadow:
      "inset 0 1px 1px rgba(255,255,255,0.75), inset 0 -4px 6px rgba(90,60,10,0.26), 0 3px 4px rgba(70,40,20,0.18)",
    scale: 0.92,
  },
  2500: {
    background:
      "radial-gradient(circle at 32% 22%, rgba(255,255,255,0.8) 0%, rgba(255,255,255,0) 18%), radial-gradient(circle at 50% 50%, #f4efe4 0%, #d9c7a2 28%, #e2b84a 32%, #f3d98a 70%, #8d6a22 100%)",
    ink: "#5c4314",
    ring: "rgba(255,248,225,0.75)",
    shadow:
      "inset 0 1px 1px rgba(255,255,255,0.7), inset 0 -4px 6px rgba(90,60,10,0.28), 0 4px 6px rgba(70,40,20,0.2)",
    scale: 0.96,
  },
  5000: {
    background:
      "radial-gradient(circle at 32% 26%, #fff6d2 0%, #f2d27a 30%, #c9842a 62%, #6e4a12 100%)",
    ink: "#4e340c",
    ring: "rgba(255,248,220,0.85)",
    shadow:
      "inset 0 1px 1px rgba(255,255,255,0.8), inset 0 -5px 7px rgba(80,50,8,0.3), 0 4px 6px rgba(70,40,20,0.22)",
    scale: 1,
  },
};

const TEN_SCALE: Partial<Record<Denomination, number>> = {
  50: 0.78,
  100: 0.86,
  200: 0.92,
  250: 0.96,
  500: 1,
};

const HUNDRED_SCALE: Partial<Record<Denomination, number>> = {
  500: 0.78,
  1000: 0.86,
  2000: 0.92,
  2500: 0.96,
  5000: 1,
};

/** Make 10 Dollar only. The $1 game keeps the shared looks, including the half-dollar. */
const TEN_LOOK: Partial<Record<Denomination, (typeof LOOK)[Denomination]>> = {
  50: {
    background:
      "radial-gradient(circle at 32% 28%, #f8d7bb 0%, #e39a62 28%, #c4622d 60%, #8a3d1c 100%)",
    ink: "#5a2a12",
    ring: "rgba(255, 236, 220, 0.75)",
    shadow:
      "inset 0 1px 1px rgba(255,255,255,0.7), inset 0 -4px 6px rgba(90,30,10,0.28), 0 3px 4px rgba(70,40,20,0.18)",
    scale: 0.78,
  },
  100: {
    background:
      "radial-gradient(circle at 32% 28%, #ffffff 0%, #e8eef3 32%, #b7c6d0 66%, #6d808c 100%)",
    ink: "#243038",
    ring: "rgba(255,255,255,0.9)",
    shadow:
      "inset 0 0 0 3px rgba(70,90,102,0.18), inset 0 1px 1px rgba(255,255,255,0.95), inset 0 -4px 6px rgba(40,60,70,0.22), 0 3px 4px rgba(70,40,20,0.16)",
    scale: 0.86,
  },
  200: {
    background:
      "radial-gradient(circle at 32% 28%, #e9f8ec 0%, #8fce9c 30%, #2f8a5b 64%, #145238 100%)",
    ink: "#0f3d28",
    ring: "rgba(230, 255, 236, 0.8)",
    shadow:
      "inset 0 0 0 5px rgba(15,70,42,0.18), inset 0 1px 1px rgba(255,255,255,0.7), inset 0 -4px 6px rgba(10,50,30,0.28), 0 3px 4px rgba(20,50,30,0.18)",
    scale: 0.92,
  },
  250: {
    background:
      "radial-gradient(circle at 32% 24%, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0) 22%), radial-gradient(circle at 50% 50%, #f7f8f8 0%, #d5e0e8 40%, #c4622d 44%, #e8a06a 72%, #8a3d1c 100%)",
    ink: "#243038",
    ring: "rgba(255, 236, 220, 0.7)",
    shadow:
      "inset 0 1px 1px rgba(255,255,255,0.75), inset 0 -4px 6px rgba(90,40,20,0.28), 0 4px 6px rgba(70,40,20,0.2)",
    scale: 0.96,
  },
  500: {
    background:
      "radial-gradient(circle at 32% 26%, #fff8dc 0%, #f6e2a8 28%, #e0b85a 58%, #a67c2d 100%)",
    ink: "#5c4314",
    ring: "rgba(255,248,220,0.85)",
    shadow:
      "inset 0 1px 1px rgba(255,255,255,0.85), inset 0 -5px 7px rgba(90,60,10,0.3), 0 4px 6px rgba(70,40,20,0.22)",
    scale: 1,
  },
};

/** Make 100 Dollar only. $5 here is not the Make 10 Dollar $5. */
const HUNDRED_LOOK: Partial<Record<Denomination, (typeof LOOK)[Denomination]>> = {
  500: {
    background:
      "radial-gradient(circle at 32% 28%, #f8d7bb 0%, #e39a62 28%, #c4622d 60%, #8a3d1c 100%)",
    ink: "#5a2a12",
    ring: "rgba(255, 236, 220, 0.75)",
    shadow:
      "inset 0 1px 1px rgba(255,255,255,0.7), inset 0 -4px 6px rgba(90,30,10,0.28), 0 3px 4px rgba(70,40,20,0.18)",
    scale: 0.78,
  },
  1000: {
    background:
      "radial-gradient(circle at 32% 28%, #ffffff 0%, #e8eef3 32%, #b7c6d0 66%, #6d808c 100%)",
    ink: "#243038",
    ring: "rgba(255,255,255,0.9)",
    shadow:
      "inset 0 0 0 3px rgba(70,90,102,0.18), inset 0 1px 1px rgba(255,255,255,0.95), inset 0 -4px 6px rgba(40,60,70,0.22), 0 3px 4px rgba(70,40,20,0.16)",
    scale: 0.86,
  },
  2000: {
    background:
      "radial-gradient(circle at 32% 28%, #e7f2ff 0%, #8eb7e8 30%, #2f6fbe 64%, #163e78 100%)",
    ink: "#0e2a52",
    ring: "rgba(230, 242, 255, 0.85)",
    shadow:
      "inset 0 0 0 5px rgba(20,50,100,0.18), inset 0 1px 1px rgba(255,255,255,0.75), inset 0 -4px 6px rgba(10,30,70,0.28), 0 3px 4px rgba(20,40,70,0.18)",
    scale: 0.92,
  },
  2500: {
    background:
      "radial-gradient(circle at 32% 24%, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0) 22%), radial-gradient(circle at 50% 50%, #f7f8f8 0%, #d5e0e8 40%, #c4622d 44%, #e8a06a 72%, #8a3d1c 100%)",
    ink: "#243038",
    ring: "rgba(255, 236, 220, 0.7)",
    shadow:
      "inset 0 1px 1px rgba(255,255,255,0.75), inset 0 -4px 6px rgba(90,40,20,0.28), 0 4px 6px rgba(70,40,20,0.2)",
    scale: 0.96,
  },
  5000: {
    background:
      "radial-gradient(circle at 32% 26%, #fff8dc 0%, #f6e2a8 28%, #e0b85a 58%, #a67c2d 100%)",
    ink: "#5c4314",
    ring: "rgba(255,248,220,0.85)",
    shadow:
      "inset 0 1px 1px rgba(255,255,255,0.85), inset 0 -5px 7px rgba(90,60,10,0.3), 0 4px 6px rgba(70,40,20,0.22)",
    scale: 1,
  },
};

function CoinDisc({ coin, target = 100 }: { coin: Coin; target?: number }) {
  const look =
    (target === 10000 ? HUNDRED_LOOK[coin.value] : target === 1000 ? TEN_LOOK[coin.value] : undefined) ??
    LOOK[coin.value];
  const dollars = coin.value >= 100;
  const label = formatCoin(coin.value);
  return (
    <div className="h-full w-full" style={{ containerType: "size" }}>
      <div
        className="relative flex h-full w-full items-center justify-center rounded-full"
        style={{ background: look.background, boxShadow: look.shadow, color: look.ink }}
      >
        <span
          className="absolute inset-[13%] rounded-full border"
          style={{ borderColor: look.ring }}
        />
        {(target === 1000 && coin.value === 100) || (target === 10000 && coin.value === 1000) ? (
          <span className="absolute inset-[24%] rounded-full border border-[#6d808c]/35" />
        ) : null}
        {dollars ? (
          <span
            className="relative leading-none font-semibold"
            style={{ fontSize: label.length > 3 ? "20cqw" : "28cqw" }}
          >
            {label}
          </span>
        ) : (
          <span className="relative flex items-start leading-none font-semibold">
            <span style={{ fontSize: "30cqw" }}>{coin.value}</span>
            <span className="mt-[0.35em] font-medium" style={{ fontSize: "14cqw" }}>
              ¢
            </span>
          </span>
        )}
      </div>
    </div>
  );
}

export function CoinFace({
  coin,
  lifted = false,
  layout = false,
  target = 100,
}: {
  coin: Coin;
  lifted?: boolean;
  layout?: boolean;
  target?: number;
}) {
  const reduceMotion = useReducedMotion() ?? false;
  const scale =
    target >= 10_000
      ? (HUNDRED_SCALE[coin.value] ?? LOOK[coin.value].scale)
      : target >= 1000
        ? (TEN_SCALE[coin.value] ?? LOOK[coin.value].scale)
        : LOOK[coin.value].scale;
  const disc = (
    <div className="aspect-square" style={{ width: `${scale * 100}%` }}>
      <CoinDisc coin={coin} target={target} />
    </div>
  );

  if (!layout) {
    return <div className="flex h-full w-full items-center justify-center">{disc}</div>;
  }

  return (
    <motion.div
      layout
      layoutId={coin.id}
      className="flex h-full w-full items-center justify-center"
      animate={{ y: lifted ? -10 : 0 }}
      transition={
        reduceMotion
          ? { duration: 0 }
          : {
              layout: { type: "spring", stiffness: 460, damping: 36, mass: 0.8 },
              y: { type: "spring", stiffness: 500, damping: 28 },
            }
      }
    >
      {disc}
    </motion.div>
  );
}
