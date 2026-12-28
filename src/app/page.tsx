import { getSettings } from "@/lib/settings/store";
import ExperienceRoot from "@/components/experience/ExperienceRoot";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const settings = await getSettings();
  return <ExperienceRoot settings={settings} />;
}
