"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ExternalLink, Heart, HardDrive, Cloud } from "lucide-react";

const NAV = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/messages", label: "Messages" },
  { href: "/admin/photos", label: "Photos" },
  { href: "/admin/music", label: "Music" },
  { href: "/admin/settings", label: "Settings" },
];

export function AdminShell({
  children,
  storage,
}: {
  children: ReactNode;
  storage: "local" | "blob";
}) {
  const pathname = usePathname();

  return (
    <div className="min-h-dvh bg-[#FFF5EE] text-[#4A2C2F]">
      <header className="sticky top-0 z-40 border-b border-black/5 bg-[#FFF5EE]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 pt-3">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#D94F55]/12 text-[#D94F55]">
              <Heart size={17} fill="currentColor" />
            </span>
            <div className="leading-tight">
              <p className="font-display text-[16px] font-semibold">Birthday Admin</p>
              <p className="flex items-center gap-1 text-[11px] text-[#4A2C2F]/50">
                {storage === "blob" ? (
                  <>
                    <Cloud size={11} /> Vercel Blob storage
                  </>
                ) : (
                  <>
                    <HardDrive size={11} /> Server disk storage
                  </>
                )}
              </p>
            </div>
          </div>
          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-black/10 bg-white px-3.5 text-[13.5px] font-medium transition-colors hover:bg-[#FCECEF]"
          >
            <ExternalLink size={15} /> Preview
          </a>
        </div>

        <nav className="no-scrollbar mx-auto mt-2.5 max-w-5xl overflow-x-auto px-4 pb-2.5">
          <ul className="flex w-max gap-1.5">
            {NAV.map((item) => {
              const active =
                item.href === "/admin"
                  ? pathname === "/admin"
                  : pathname.startsWith(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={`inline-flex min-h-[38px] items-center rounded-full px-4 text-[14px] font-medium transition-colors ${
                      active
                        ? "bg-[#D94F55] text-white shadow-[0_8px_20px_-12px_rgba(217,79,85,0.9)]"
                        : "bg-white text-[#4A2C2F]/75 hover:bg-[#FCECEF]"
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {storage === "local" && (
          <div className="border-t border-[#D9B875]/30 bg-[#D9B875]/12 px-4 py-2">
            <p className="mx-auto max-w-5xl text-[12.5px] leading-relaxed text-[#7A5C2E]">
              <strong className="font-semibold">Heads up:</strong> files are stored
              on the server disk. On Vercel, set{" "}
              <code className="rounded bg-white/70 px-1">BLOB_READ_WRITE_TOKEN</code>{" "}
              so photos, music and settings survive redeploys.
            </p>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 pb-16">{children}</main>
    </div>
  );
}
