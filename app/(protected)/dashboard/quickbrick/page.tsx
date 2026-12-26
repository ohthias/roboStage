import { unavailable } from "@/features/account/components/UnavailableArea";
import { NotebookShelf } from "@/features/quickbrick/notebook/components/NotebookShelf";
import { listNotebooks, listQuickbrickLeagues } from "@/features/quickbrick/shared/actions";
import { PersonalTransferButton } from "@/features/stagebook/components/transfer/personal-transfer-button";

export const metadata = { title: "QuickBrick Studio · RoboStage" };

export default async function QuickBrickStudioPage() {
  const blocked = await unavailable("quickbrick");
  if (blocked) return blocked;

  const [notebooks, leagues] = await Promise.all([listNotebooks(), listQuickbrickLeagues()]);
  return <NotebookShelf notebooks={notebooks} leagues={leagues} headerAction={<PersonalTransferButton kind="quickbrick" />} />;
}
