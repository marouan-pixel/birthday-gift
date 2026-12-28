import { getSettings } from "@/lib/settings/store";
import { getStorageMode } from "@/lib/storage";
import { MusicManager } from "@/components/admin/MusicManager";

export const dynamic = "force-dynamic";

export default async function MusicPage() {
  const settings = await getSettings();
  return <MusicManager initial={settings} storage={getStorageMode()} />;
}
