import type { ReactNode } from "react";

/** Transición de entrada sin atributos HTML experimentales ni cambios de layout. */
export function PageTransition({ children }: { children: ReactNode }) {
  return <div className="route-entry">{children}</div>;
}
