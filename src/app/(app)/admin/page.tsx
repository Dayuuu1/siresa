import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/usuario";

export default async function AdminPage() {
  await requireAdmin();
  redirect("/admin/usuarios");
}
