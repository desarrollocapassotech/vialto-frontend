import { ChevronRight } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { resolveBreadcrumbs, type Crumb } from "@/lib/breadcrumbs";

export function Breadcrumbs({
  override,
  extrasRef,
  ayudaRef,
  superadmin,
  stockViewer,
  stockOperator,
}: {
  override: Crumb[] | null;
  /** Contenedor a la derecha donde las pantallas portalean indicadores (`BreadcrumbExtras`). */
  extrasRef?: (el: HTMLElement | null) => void;
  /** Lugar del "¿Cómo se usa?" de la pantalla (`BreadcrumbAyuda`), pegado al breadcrumb. */
  ayudaRef?: (el: HTMLElement | null) => void;
  superadmin: boolean;
  stockViewer: boolean;
  stockOperator: boolean;
}) {
  const location = useLocation();
  const crumbs =
    override ??
    resolveBreadcrumbs(location.pathname, new URLSearchParams(location.search), {
      superadmin,
      stockViewer,
      stockOperator,
    });

  const extras = (
    <div ref={extrasRef} className="ml-auto flex flex-wrap items-center justify-end gap-3 empty:hidden" />
  );

  const ayuda = <div ref={ayudaRef} className="flex items-center empty:hidden" />;

  if (crumbs.length <= 1) {
    // Se oculta si ni el "¿Cómo se usa?" ni los indicadores tienen nada.
    return (
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 [&:not(:has(>:not(:empty)))]:hidden">
        {ayuda}
        {extras}
      </div>
    );
  }

  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1">
    <nav data-ayuda-fuera aria-label="Ruta de navegación" className="flex flex-wrap items-center gap-1 text-sm">
      {crumbs.map((crumb, i) => {
        const isLast = i === crumbs.length - 1;
        return (
          <span key={`${crumb.label}-${i}`} className="flex items-center gap-1">
            {i > 0 && (
              <ChevronRight
                className="h-3.5 w-3.5 shrink-0 text-vialto-steel/50"
                strokeWidth={2}
                aria-hidden
              />
            )}
            {!isLast && crumb.to ? (
              <Link to={crumb.to} className="text-vialto-fire hover:text-vialto-bright">
                {crumb.label}
              </Link>
            ) : (
              <span className={isLast ? "font-medium text-vialto-charcoal" : "text-vialto-steel"}>
                {crumb.label}
              </span>
            )}
          </span>
        );
      })}
    </nav>
    {ayuda}
    {extras}
    </div>
  );
}
