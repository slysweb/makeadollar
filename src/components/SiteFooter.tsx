import Link from "next/link";

const links = [
  { href: "/about", label: "About" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms of Use" },
];

export function SiteFooter() {
  return (
    <footer className="mt-6 border-t border-[#e4d8c6] pt-3">
      <nav aria-label="Site information" className="flex flex-wrap justify-center gap-x-6 text-sm text-[#70563f]">
        {links.map(({ href, label }) => (
          <Link key={href} href={href} className="rounded px-1 py-2 underline-offset-4 hover:underline focus-visible:outline-2">
            {label}
          </Link>
        ))}
      </nav>
    </footer>
  );
}
