import { redirect } from "next/navigation";

/** "Ligas e competições" virou uma aba das configurações; o endereço antigo continua valendo. */
export default function LeaguesPage() {
  redirect("/dashboard/settings?tab=ligas");
}
