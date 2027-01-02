import type { ComponentProps } from "react";
import { Section as StageSection, cn } from "@robostage/stageui";

/** A `Section` da Stage UI sem textura e com respiro menor no celular. Textura, só quando a página pedir. */
export function Section({ texture = "none", innerClassName, ...props }: ComponentProps<typeof StageSection>) {
  return <StageSection texture={texture} innerClassName={cn("py-14 sm:py-20 lg:py-24", innerClassName)} {...props} />;
}
