import { redirect } from "next/navigation";

/** A Bancada do Engrena virou a página inicial do painel. Links e favoritos antigos continuam valendo. */
export default function EngrenaPage() {
  redirect("/dashboard");
}
