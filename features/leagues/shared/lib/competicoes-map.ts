import FLLHome  from "@/features/leagues/fll/components/FLLHome";
import FTCHome from "@/features/leagues/ftc/components/FTCHome";
import OBRHome from "@/features/leagues/obr/components/OBRHome";
import FRCHome from "@/features/leagues/frc/components/FRCHome";
import WROHome from "@/features/leagues/wro/components/WROHome";

export const COMPETICOES_COMPONENTES = {
  fll: {
    Home: FLLHome,
  },
  ftc: {
    Home: FTCHome,
  },
  obr: {
    Home: OBRHome,
  },
  wro: {
    Home: WROHome,
  },
  frc: {
    Home: FRCHome,
  },
};
