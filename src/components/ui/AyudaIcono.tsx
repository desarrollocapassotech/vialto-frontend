import { CircleHelp } from "lucide-react";

/**
 * Ícono "?" de ayuda: la explicación va en el tooltip, nunca como texto suelto en
 * pantalla. El tooltip lo dibuja `TooltipsDelegados` a partir del `title` (o el
 * tooltip nativo del navegador si la pantalla no lo monta).
 */
export function AyudaIcono({ texto }: { texto: string }) {
  return (
    <button
      type="button"
      title={texto}
      aria-label={texto}
      className="inline-flex shrink-0 cursor-help text-vialto-steel/60 transition-colors hover:text-vialto-charcoal"
    >
      <CircleHelp className="h-3.5 w-3.5" aria-hidden />
    </button>
  );
}
