import {
  BadgeCheck,
  Boxes,
  Bug,
  Flag,
  FlaskConical,
  GraduationCap,
  Handshake,
  HeartHandshake,
  ListChecks,
  Mic,
  NotebookPen,
  Repeat2,
  Route,
  Search,
  Target,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { DocCategory, DocIcon } from "@/features/quickdoc/types";
import type { Tone } from "@/components/stage";

export const DOC_ICONS: Record<DocIcon, LucideIcon> = {
  flask: FlaskConical,
  bug: Bug,
  wrench: Wrench,
  repeat: Repeat2,
  notebook: NotebookPen,
  target: Target,
  graduation: GraduationCap,
  boxes: Boxes,
  search: Search,
  mic: Mic,
  badgeCheck: BadgeCheck,
  listChecks: ListChecks,
  flag: Flag,
  route: Route,
  heart: HeartHandshake,
  handshake: Handshake,
};

/** Tom da Stage UI por categoria (selo e ícone do card). */
export const CATEGORY_TONE: Record<DocCategory, Tone> = {
  engenharia: "primary",
  gestao: "secondary",
  pesquisa: "info",
  competicao: "warning",
  comunicacao: "success",
};
