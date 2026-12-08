import { leagueOnlyLayout } from "@/features/leagues/shared/lib/route-guard";

// Páginas exclusivas da FLL: nas outras competições, 404 de verdade.
export default leagueOnlyLayout("fll");
