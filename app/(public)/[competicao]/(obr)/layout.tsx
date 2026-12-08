import { leagueOnlyLayout } from "@/features/leagues/shared/lib/route-guard";

// Páginas exclusivas da OBR: nas outras competições, 404 de verdade.
export default leagueOnlyLayout("obr");
