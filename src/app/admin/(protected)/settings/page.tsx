import { getSettings } from "@/lib/settings/store";
import { GeneralSettingsForm } from "@/components/admin/GeneralSettingsForm";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const settings = await getSettings();
  return <GeneralSettingsForm initial={settings} />;
}
