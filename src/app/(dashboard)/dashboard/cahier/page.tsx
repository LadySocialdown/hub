import { redirect } from "next/navigation";

// Le tableau de bord arrive à l'étape suivante : en attendant, on ouvre la stratégie.
export default function CahierPage() {
  redirect("/dashboard/cahier/strategie");
}
