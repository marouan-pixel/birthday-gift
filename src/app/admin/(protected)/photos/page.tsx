import { getSettings } from "@/lib/settings/store";
import { getStorageMode } from "@/lib/storage";
import { PhotosManager } from "@/components/admin/PhotosManager";

export const dynamic = "force-dynamic";

export default async function PhotosPage() {
  const settings = await getSettings();
  return <PhotosManager initial={settings} storage={getStorageMode()} />;
}
