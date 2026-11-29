import type { ReactNode } from "react";
import "./notebook.css";

/**
 * QuickBrick Studio usa a tipografia e os tokens da Stage UI, como o resto do
 * dashboard. `qb-studio` liga a ponte de botões/campos do notebook.css.
 */
export default function QuickBrickStudioLayout({ children }: { children: ReactNode }) {
  return <div className="qb-studio">{children}</div>;
}
