import { useState, type ReactNode } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import {
  Bell,
  ChevronDown,
  KeyRound,
  Landmark,
  SlidersHorizontal,
  type LucideIcon,
} from "lucide-react";
import {
  SelectorOpcionesSheet,
  selectorTriggerClass,
  type SelectorOpcion,
} from "@/components/ui/SelectorOpcionesSheet";
import { ArcaConfigTenantPage } from "./ArcaConfigTenantPage";
import { ConceptosConfigTenantPage } from "./ConceptosConfigTenatPage";
import { ConfiguracionNotificacionesTenantPage } from "./ConfiguracionNotificacionesTenantPage";
import { SuperadminArcaPage } from "./SuperadminArcaPage";
import { SuperadminNotificacionesPage } from "./SuperadminNotificacionesPage";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import {
  rutaConfiguracion,
  seccionesConfiguracion,
  type SeccionConfiguracion,
} from "@/lib/configuracionSecciones";

type GrupoSeccion = "facturacion" | "avisos";

type SeccionDef<Id extends string> = {
  id: Id;
  label: string;
  icon: LucideIcon;
  grupo: GrupoSeccion;
};

// Las pestañas de ARCA (General / Ambiente y certificados / Conceptos de liquidación)
// son subsecciones propias. "Conceptos de liquidación" es la misma pantalla que la
// vieja "Configuración de conceptos" (empresas sin ARCA).
const SECCIONES: SeccionDef<SeccionConfiguracion>[] = [
  { id: "arca", label: "Datos de facturación", icon: Landmark, grupo: "facturacion" },
  {
    id: "ambiente",
    label: "Ambiente y certificados",
    icon: KeyRound,
    grupo: "facturacion",
  },
  {
    id: "conceptos",
    label: "Conceptos de liquidación",
    icon: SlidersHorizontal,
    grupo: "facturacion",
  },
  { id: "notificaciones", label: "Notificaciones", icon: Bell, grupo: "avisos" },
];

const GRUPOS: { id: GrupoSeccion; label: string }[] = [
  { id: "facturacion", label: "Facturación" },
  { id: "avisos", label: "Avisos" },
];

/**
 * Armado de "Configuración", igual que Agenda (`BaseDeDatosPage`): menú vertical a la
 * izquierda en desktop, selector en mobile, sección en `?tab=`. Al cambiar de sección
 * conserva `?tenantId=` (empresa elegida en las pantallas del superadmin).
 */
function ConfiguracionLayout<Id extends string>({
  secciones,
  loading,
  children,
}: {
  secciones: SeccionDef<Id>[];
  loading: boolean;
  children: (activa: Id) => ReactNode;
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [sectionSheetOpen, setSectionSheetOpen] = useState(false);

  const rawTab = searchParams.get("tab") as Id | null;
  const activa: Id | undefined =
    rawTab && secciones.some((s) => s.id === rawTab) ? rawTab : secciones[0]?.id;
  const activaDef = secciones.find((s) => s.id === activa);
  const ActiveIcon = activaDef?.icon;

  const opcionesMobile: SelectorOpcion[] = GRUPOS.flatMap((grupo) =>
    secciones
      .filter((s) => s.grupo === grupo.id)
      .map((s) => ({
        id: s.id,
        label: s.label,
        trailing: (
          <span className="text-[10px] uppercase tracking-[0.15em] text-vialto-steel/70">
            {grupo.label}
          </span>
        ),
      })),
  );

  function setTab(tab: Id) {
    const next = new URLSearchParams({ tab });
    const tenantId = searchParams.get("tenantId");
    if (tenantId) next.set("tenantId", tenantId);
    setSearchParams(next, { replace: true });
    setSectionSheetOpen(false);
  }

  if (!loading && secciones.length === 0) {
    return (
      <div className="w-full">
        <h1 className="font-[family-name:var(--font-display)] text-4xl tracking-wide text-vialto-charcoal">
          Configuración
        </h1>
        <p className="mt-2 text-vialto-steel">
          Tu empresa no tiene nada para configurar acá.
        </p>
      </div>
    );
  }

  return (
    // Secciones en un menú vertical a la izquierda (desktop); en mobile, el selector.
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-8">
      {loading ? (
        <>
          <div className="lg:hidden" aria-hidden>
            <div className="h-11 w-full animate-pulse rounded-lg bg-black/[0.06]" />
          </div>
          <div className="hidden w-60 shrink-0 flex-col gap-1 lg:flex" aria-hidden>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-10 animate-pulse rounded-sm bg-black/[0.06]" />
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="lg:hidden">
            <button
              type="button"
              onClick={() => setSectionSheetOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={sectionSheetOpen}
              className={selectorTriggerClass}
            >
              <span className="font-[family-name:var(--font-ui)] text-[10px] uppercase tracking-[0.22em] text-vialto-steel">
                Sección
              </span>
              <span className="flex min-w-0 flex-1 items-center justify-end gap-2">
                {ActiveIcon && (
                  <ActiveIcon
                    className="h-4 w-4 shrink-0 text-vialto-steel"
                    strokeWidth={1.75}
                    aria-hidden
                  />
                )}
                <span className="truncate font-[family-name:var(--font-ui)] text-sm uppercase tracking-wider text-vialto-charcoal">
                  {activaDef?.label}
                </span>
                <ChevronDown
                  className="h-4 w-4 shrink-0 text-vialto-steel"
                  strokeWidth={2}
                  aria-hidden
                />
              </span>
            </button>
            <SelectorOpcionesSheet
              open={sectionSheetOpen}
              onClose={() => setSectionSheetOpen(false)}
              title="Elegir sección"
              options={opcionesMobile}
              activeId={activa ?? ""}
              onSelect={(id) => setTab(id as Id)}
            />
          </div>

          <nav
            className="hidden w-60 shrink-0 flex-col gap-0.5 border-r border-black/10 pr-3 lg:sticky lg:top-4 lg:flex"
            aria-label="Secciones de configuración"
          >
            {GRUPOS.map((grupo) => {
              const seccionesGrupo = secciones.filter((s) => s.grupo === grupo.id);
              if (seccionesGrupo.length === 0) return null;
              return (
                <div key={grupo.id} className="mb-3 flex flex-col gap-0.5 last:mb-0">
                  <p className="px-3 pb-1 pt-1 font-[family-name:var(--font-ui)] text-[10px] uppercase tracking-[0.2em] text-vialto-steel/70">
                    {grupo.label}
                  </p>
                  {seccionesGrupo.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setTab(s.id)}
                      aria-current={activa === s.id ? "page" : undefined}
                      className={[
                        "flex w-full items-center gap-2.5 rounded-sm border-l-2 px-3 py-2.5 text-left font-[family-name:var(--font-ui)] text-xs font-semibold uppercase tracking-[0.14em] transition-colors",
                        activa === s.id
                          ? "border-l-vialto-fire bg-vialto-mist text-vialto-charcoal"
                          : "border-l-transparent text-vialto-steel hover:bg-black/[0.04] hover:text-vialto-charcoal",
                      ].join(" ")}
                    >
                      <s.icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                      <span className="min-w-0 leading-snug">{s.label}</span>
                    </button>
                  ))}
                </div>
              );
            })}
          </nav>
        </>
      )}

      <div className="min-w-0 flex-1">{activa && children(activa)}</div>
    </div>
  );
}

/**
 * "Configuración" de la empresa (dic 2026): una sola entrada del menú lateral con
 * subsecciones (ARCA, ambiente, conceptos, notificaciones), cada una con la misma
 * condición que tenía su ítem suelto. Las rutas viejas
 * (`/configuracion/arca|conceptos|notificaciones`) redirigen acá.
 */
export function ConfiguracionPage() {
  const { tenant, loading } = useCurrentTenant();
  const disponibles = seccionesConfiguracion(tenant?.modules ?? []);
  const visibles = SECCIONES.filter((s) => disponibles.includes(s.id));

  return (
    <ConfiguracionLayout secciones={visibles} loading={loading}>
      {(activa) => (
        <>
          {activa === "arca" && <ArcaConfigTenantPage key="arca" seccion="general" />}
          {activa === "ambiente" && (
            <ArcaConfigTenantPage key="ambiente" seccion="ambiente" />
          )}
          {activa === "conceptos" && <ConceptosConfigTenantPage />}
          {activa === "notificaciones" && <ConfiguracionNotificacionesTenantPage />}
        </>
      )}
    </ConfiguracionLayout>
  );
}

type SeccionConfiguracionSuperadmin = "arca" | "notificaciones";

const SECCIONES_SUPERADMIN: SeccionDef<SeccionConfiguracionSuperadmin>[] = [
  { id: "arca", label: "ARCA / AFIP", icon: Landmark, grupo: "facturacion" },
  { id: "notificaciones", label: "Notificaciones", icon: Bell, grupo: "avisos" },
];

/**
 * "Configuración" del superadmin (dic 2026): ARCA / AFIP y Notificaciones, antes
 * ítems sueltos de "Ajustes". `/superadmin/arca` y `/superadmin/notificaciones`
 * redirigen acá.
 */
export function SuperadminConfiguracionPage() {
  return (
    <ConfiguracionLayout secciones={SECCIONES_SUPERADMIN} loading={false}>
      {(activa) => (
        <>
          {activa === "arca" && <SuperadminArcaPage />}
          {activa === "notificaciones" && <SuperadminNotificacionesPage />}
        </>
      )}
    </ConfiguracionLayout>
  );
}

/**
 * Rutas viejas de configuración → subsección de `/configuracion`. Las usan links
 * guardados y los mails de notificaciones (`/#/configuracion/notificaciones`).
 * `/configuracion/arca?tab=ambiente|conceptos` iba a esa pestaña de ARCA.
 */
export function RedirigirConfiguracion({
  seccion,
}: {
  seccion: SeccionConfiguracion;
}) {
  const [searchParams] = useSearchParams();
  let destino = seccion;
  if (seccion === "arca") {
    const tabArca = searchParams.get("tab");
    if (tabArca === "ambiente" || tabArca === "conceptos") destino = tabArca;
  }
  return <Navigate to={rutaConfiguracion(destino)} replace />;
}

/** `/superadmin/arca|notificaciones` → subsección de `/superadmin/configuracion` (conserva `?tenantId=`). */
export function RedirigirConfiguracionSuperadmin({
  seccion,
}: {
  seccion: SeccionConfiguracionSuperadmin;
}) {
  const [searchParams] = useSearchParams();
  const next = new URLSearchParams({ tab: seccion });
  const tenantId = searchParams.get("tenantId");
  if (tenantId) next.set("tenantId", tenantId);
  return <Navigate to={`/superadmin/configuracion?${next.toString()}`} replace />;
}
