import Link from "next/link";
import {
  Images,
  Music4,
  Type,
  Palette,
  ArrowRight,
} from "lucide-react";
import { getSettings } from "@/lib/settings/store";
import { getStorageMode } from "@/lib/storage";

export const dynamic = "force-dynamic";

const SECTIONS = [
  {
    href: "/admin/messages",
    icon: Type,
    title: "Messages",
    desc: "Edit every message and letter — envelope, letter, Arabic text, final words",
  },
  {
    href: "/admin/photos",
    icon: Images,
    title: "Album Photos",
    desc: "Upload, caption, reorder, replace and preview album photographs",
  },
  {
    href: "/admin/music",
    icon: Music4,
    title: "Music",
    desc: "MP3 library, per-stage tracks, sound effects, preview & volume",
  },
  {
    href: "/admin/settings",
    icon: Palette,
    title: "General Settings",
    desc: "Colors, gift reveal, stage flow, album timing and animations",
  },
];

export default async function AdminDashboard() {
  const settings = await getSettings();
  const photoCount = settings.photos.length;
  const trackCount = settings.music.library.length;
  const activeStages = Object.values(settings.stages).filter(Boolean).length;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[26px] font-semibold">Welcome back ❤️</h1>
          <p className="mt-1 text-[14px] text-[#4A2C2F]/60">
            Everything you change here is saved on the server and shows up in the
            experience immediately.
          </p>
        </div>
        <a
          href="/"
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#D94F55] px-6 text-[15px] font-semibold text-white shadow-[0_12px_28px_-16px_rgba(217,79,85,0.95)] transition-all hover:brightness-105 active:scale-[0.98]"
        >
          Preview experience <ArrowRight size={16} />
        </a>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Photos", value: photoCount },
          { label: "Audio tracks", value: trackCount },
          { label: "Active stages", value: `${activeStages}/8` },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl border border-black/5 bg-white px-4 py-4 text-center shadow-[0_10px_30px_-22px_rgba(74,44,47,0.4)]"
          >
            <p className="font-display text-[26px] font-bold text-[#D94F55]">
              {stat.value}
            </p>
            <p className="mt-0.5 text-[12.5px] text-[#4A2C2F]/60">{stat.label}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {SECTIONS.map((s) => {
          const Icon = s.icon;
          return (
            <Link
              key={s.href}
              href={s.href}
              className="group flex items-start gap-3.5 rounded-2xl border border-black/5 bg-white p-5 shadow-[0_10px_30px_-22px_rgba(74,44,47,0.4)] transition-all hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-24px_rgba(74,44,47,0.5)]"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FCECEF] text-[#D94F55]">
                <Icon size={20} />
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 font-display text-[16.5px] font-semibold">
                  {s.title}
                  <ArrowRight
                    size={15}
                    className="opacity-0 transition-opacity group-hover:opacity-70"
                  />
                </span>
                <span className="mt-1 block text-[13.5px] leading-relaxed text-[#4A2C2F]/60">
                  {s.desc}
                </span>
              </span>
            </Link>
          );
        })}
      </div>

      <p className="text-center text-[12.5px] text-[#4A2C2F]/45">
        Storage: {getStorageMode() === "blob" ? "Vercel Blob" : "server disk"} ·
        Settings persist across restarts
      </p>
    </div>
  );
}
