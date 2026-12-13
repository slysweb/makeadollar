export type GameTier = "dollar" | "ten" | "hundred";

export type Stake = "dollar" | "ten" | "hundred";

export const GAME_TIERS: {
  id: GameTier;
  label: string;
  unlock: number;
  salt: number;
  stake: Stake;
  target: number;
}[] = [
  { id: "dollar", label: "Make a Dollar", unlock: 0, salt: 0, stake: "dollar", target: 100 },
  { id: "ten", label: "Make 10 Dollar", unlock: 10, salt: 10, stake: "ten", target: 1000 },
  { id: "hundred", label: "Make 100 Dollar", unlock: 100, salt: 100, stake: "hundred", target: 10000 },
];

export function tierById(id: GameTier) {
  return GAME_TIERS.find((tier) => tier.id === id) ?? GAME_TIERS[0];
}
