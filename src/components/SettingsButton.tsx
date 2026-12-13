"use client";

import { useEffect, useId, useState } from "react";
import { updateSettings, useSettings } from "@/lib/settings";

export function SettingsButton() {
  const settings = useSettings();
  const [open, setOpen] = useState(false);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className="rounded-full px-3 py-2 text-sm text-[#7d6b58] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b8893d]"
      >
        Settings
      </button>
      {open ? (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-[#2c241c]/25 px-4 py-6 sm:items-center"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-sm rounded-[1.6rem] bg-[#fbf6ee] p-5 shadow-[0_18px_50px_rgba(70,40,20,0.18)]"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 id={titleId} className="font-serif text-xl text-[#2c241c]">
                Settings
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full px-3 py-1.5 text-sm text-[#7d6b58]"
              >
                Done
              </button>
            </div>
            <div className="mt-4 flex flex-col gap-2">
              <Switch
                on={settings.lockTubes}
                label="Lock tubes"
                detail="On, a full tube stays sealed. Off, you can lift a coin back off and keep sorting."
                onToggle={() => updateSettings({ lockTubes: !settings.lockTubes })}
              />
              <Switch
                on={settings.sound}
                label="Sound"
                detail="A metal tap when a coin moves, and a chime when a tube is full."
                onToggle={() => updateSettings({ sound: !settings.sound })}
              />
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

function Switch({
  on,
  label,
  detail,
  onToggle,
}: {
  on: boolean;
  label: string;
  detail: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onToggle}
      className="flex items-center justify-between gap-4 rounded-2xl bg-white/70 px-4 py-3 text-left"
    >
      <span>
        <span className="block text-sm font-medium text-[#2c241c]">{label}</span>
        <span className="mt-1 block text-xs leading-5 text-[#7d6b58]">{detail}</span>
      </span>
      <span
        className={`relative h-7 w-12 shrink-0 rounded-full ${on ? "bg-[#8c6424]" : "bg-[#e4d8c6]"}`}
      >
        <span
          className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow-sm ${on ? "left-5" : "left-0.5"}`}
        />
      </span>
    </button>
  );
}
