import { getStorageMode } from "@/lib/storage";
import { AdminShell } from "@/components/admin/AdminShell";

export const dynamic = "force-dynamic";

export default async function ProtectedLayout({
  children,
}: LayoutProps<"/admin">) {
  return <AdminShell storage={getStorageMode()}>{children}</AdminShell>;
}
