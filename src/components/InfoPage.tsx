import Link from "next/link";
import type { ReactNode } from "react";
import { SiteFooter } from "./SiteFooter";

export function InfoPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col px-6 py-8 sm:py-12">
      <header className="mb-6">
        <Link href="/" className="inline-flex rounded-full border border-[#e4d8c6] bg-white/70 px-4 py-2 text-sm font-medium text-[#70563f] hover:bg-white">
          Back to Make a Dollar
        </Link>
      </header>
      <main className="flex-1">
        <article className="rounded-[1.6rem] border border-[#e4d8c6] bg-white/65 p-6 sm:p-9">
          <h1 className="font-serif text-4xl leading-tight text-[#2c241c]">{title}</h1>
          <div className="mt-5 space-y-6 text-sm leading-7 text-[#624e3d] [&_a]:font-medium [&_a]:underline [&_a]:underline-offset-4 [&_h2]:mb-1 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-[#2c241c]">
            {children}
          </div>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
