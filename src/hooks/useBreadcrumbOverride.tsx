import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import type { Crumb } from "@/lib/breadcrumbs";

type SetterCtx = {
  setOverride: (crumbs: Crumb[] | null) => void;
  /** Contenedor a la derecha del breadcrumb (ver `BreadcrumbExtras`). */
  extrasEl: HTMLElement | null;
  /** Lugar del "¿Cómo se usa?" de la pantalla, al lado del breadcrumb (ver `BreadcrumbAyuda`). */
  ayudaEl: HTMLElement | null;
};

const BreadcrumbSetterContext = createContext<SetterCtx | null>(null);

/**
 * Sostiene el override de breadcrumb activo y lo expone a `AppShell` vía render-prop,
 * mientras que el setter se expone a las pantallas hijas (`Outlet`) vía contexto.
 * El segundo argumento del render-prop es el ref del contenedor de extras del breadcrumb.
 */
export function BreadcrumbOverrideProvider({
  children,
}: {
  children: (
    override: Crumb[] | null,
    extrasRef: (el: HTMLElement | null) => void,
    ayudaRef: (el: HTMLElement | null) => void,
  ) => ReactNode;
}) {
  const [override, setOverride] = useState<Crumb[] | null>(null);
  const [extrasEl, setExtrasEl] = useState<HTMLElement | null>(null);
  const [ayudaEl, setAyudaEl] = useState<HTMLElement | null>(null);
  const value = useMemo(() => ({ setOverride, extrasEl, ayudaEl }), [extrasEl, ayudaEl]);

  return (
    <BreadcrumbSetterContext.Provider value={value}>
      {children(override, setExtrasEl, setAyudaEl)}
    </BreadcrumbSetterContext.Provider>
  );
}

/**
 * Indicadores chicos de la pantalla (ej. "Emisión vía ARCA") en la misma línea que el
 * breadcrumb, alineados a la derecha. Sin breadcrumb montado, se renderizan en el lugar.
 */
export function BreadcrumbExtras({ children }: { children: ReactNode }) {
  const ctx = useContext(BreadcrumbSetterContext);
  if (!ctx?.extrasEl) return <>{children}</>;
  return createPortal(children, ctx.extrasEl);
}

/**
 * El "¿Cómo se usa?" de la pantalla, arriba, en la línea del breadcrumb (dic 2026). Sin breadcrumb
 * montado (fuera de AppShell) se renderiza en el lugar; mientras el lugar se monta, no se muestra.
 */
export function BreadcrumbAyuda({ children }: { children: ReactNode }) {
  const ctx = useContext(BreadcrumbSetterContext);
  if (!ctx) return <>{children}</>;
  if (!ctx.ayudaEl) return null;
  return createPortal(children, ctx.ayudaEl);
}

/**
 * Escape hatch para pantallas cuyo trail depende de datos que no están en la URL
 * (ej. un dato recién cargado por fetch). Pasar `null` deja el trail calculado
 * automáticamente a partir de la ruta.
 */
export function useBreadcrumbOverride(crumbs: Crumb[] | null) {
  const ctx = useContext(BreadcrumbSetterContext);
  const key = crumbs ? crumbs.map((c) => `${c.label}|${c.to ?? ""}`).join(">>") : "";

  useEffect(() => {
    if (!ctx) return;
    ctx.setOverride(crumbs);
    return () => ctx.setOverride(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ctx]);
}
