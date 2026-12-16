import { CargandoVialto } from "@/components/shared/CargandoVialto";
import { useSearchParams } from "react-router-dom";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { ImportWizard } from "@/components/importacion/ImportWizard";
import { AyudaTarjeta } from "@/components/ayuda/AyudaTarjeta";

export function ImportarDatosTenantPage() {
  const { tenant, loading, error } = useCurrentTenant();
  const [searchParams] = useSearchParams();
  const backTo = searchParams.get("volverA") || "/base-de-datos";

  if (loading) {
    return (
      <CargandoVialto mensaje="Preparando la importación…" />
    );
  }

  if (error || !tenant) {
    return (
      <div className="py-12 text-center text-sm text-red-600">
        No se pudo cargar la información del tenant.
      </div>
    );
  }

  return (
    <ImportWizard
      tenantId={tenant.clerkOrgId}
      tenantModules={tenant.modules}
      backTo={backTo}
      viajesTo="/viajes"
      encabezado={
        <h1 className="font-[family-name:var(--font-display)] text-4xl tracking-wide text-vialto-charcoal">
          Importar datos
          <AyudaTarjeta id="importar" className="ml-1.5" />
        </h1>
      }
    />
  );
}
