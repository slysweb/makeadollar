const METALS = {
  copper: {
    reed: "repeating-conic-gradient(from 0deg, #f4e2a6 0deg 7deg, #a67c2d 7deg 11deg)",
    face: "radial-gradient(circle at 32% 26%, #fff8dc 0%, #f6e2a8 34%, #e0b85a 62%, #a67c2d 100%)",
    shadow: "inset 0 1px 1px rgba(255,255,255,0.85), inset 0 -5px 7px rgba(90,60,10,0.28)",
    ink: "#6a4814",
    ring: "rgba(255,248,230,0.8)",
    inner: "rgba(141,100,36,0.3)",
  },
  silver: {
    reed: "repeating-conic-gradient(from 0deg, #ffffff 0deg 7deg, #c5d0d8 7deg 11deg)",
    face: "radial-gradient(circle at 32% 26%, #ffffff 0%, #f7fafb 40%, #e3ebf0 72%, #c5d2da 100%)",
    shadow: "inset 0 1px 1px rgba(255,255,255,0.95), inset 0 -4px 6px rgba(80,100,112,0.16)",
    ink: "#3c4e58",
    ring: "rgba(255,255,255,0.95)",
    inner: "rgba(120,140,152,0.4)",
  },
  gold: {
    reed: "repeating-conic-gradient(from 0deg, #ffe98a 0deg 7deg, #e6b000 7deg 11deg)",
    face: "radial-gradient(circle at 32% 26%, #fff8c4 0%, #ffe14a 34%, #f5c400 62%, #e0a800 100%)",
    shadow: "inset 0 1px 1px rgba(255,255,255,0.9), inset 0 -5px 7px rgba(150,110,0,0.28)",
    ink: "#6a5208",
    ring: "rgba(255,250,210,0.9)",
    inner: "rgba(180,130,0,0.35)",
  },
} as const;

function metalFor(label: string) {
  if (label === "$10") return METALS.silver;
  if (label === "$100") return METALS.gold;
  return METALS.copper;
}

export function DollarCoin({ label = "$1" }: { label?: string }) {
  const metal = metalFor(label);
  return (
    <div className="h-full w-full" style={{ containerType: "size" }}>
      <div className="h-full w-full rounded-full p-[4%]" style={{ background: metal.reed }}>
        <div
          className="relative flex h-full w-full items-center justify-center rounded-full"
          style={{ background: metal.face, boxShadow: metal.shadow, color: metal.ink }}
        >
          <span className="absolute inset-[12%] rounded-full border" style={{ borderColor: metal.ring }} />
          <span className="absolute inset-[20%] rounded-full border" style={{ borderColor: metal.inner }} />
          <span
            className="relative font-serif leading-none font-semibold"
            style={{ fontSize: label === "$100" ? "16cqw" : label === "$10" ? "22cqw" : "34cqw" }}
          >
            {label}
          </span>
        </div>
      </div>
    </div>
  );
}
