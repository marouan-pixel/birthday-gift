import { getSettings } from "@/lib/settings/store";
import { MessagesForm } from "@/components/admin/MessagesForm";

export const dynamic = "force-dynamic";

export default async function MessagesPage() {
  const settings = await getSettings();
  return <MessagesForm initial={settings} />;
}
