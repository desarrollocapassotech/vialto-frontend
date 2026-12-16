import { useAuth } from "@clerk/clerk-react";
import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

// ---> IMPORTAMOS EL HOOK (Ajustá la ruta según tu estructura)
import { useToast } from "@/lib/toast";

import { CrudFieldError } from "@/components/crud/CrudFieldError";
import { CrudInput, CrudSelect } from "@/components/crud/CrudFields";
import { CrudPageLayout } from "@/components/crud/CrudPageLayout";
import { CrudFormErrorAlert } from "@/components/crud/CrudFormErrorAlert";
import { CrudSubmitButton } from "@/components/crud/CrudSubmitButton";
import {
  TransportistaAsignacionFields,
  type AsignacionModo,
} from "@/components/crud/TransportistaAsignacionFields";
import { apiJson } from "@/lib/api";
import { friendlyError } from "@/lib/friendlyError";
import { useMaestroData } from "@/hooks/useMaestroData";
import { useTransportistasList } from "@/hooks/useTransportistasList";
import {
  vehiculoCreatePayloadFromForm,
  type VehiculoFormState,
} from "@/lib/vehiculoForm";
import { useFieldConfig } from "@/hooks/useFieldConfig";
import { useTipoFlotaVisible } from "@/hooks/useTipoFlotaVisible";

const TIPOS = [
  "acoplado",
  "camion",
  "semirremolque",
  "tractor",
  "utilitario",
  "otro",
] as const;

const LABEL =
  "font-[family-name:var(--font-ui)] text-sm uppercase tracking-[0.08em] text-vialto-steel";

const emptyForm = (): VehiculoFormState => ({
  patente: "",
  tipo: "camion",
  marca: "",
  modelo: "",
  anio: "",
  nroChasis: "",
  poliza: "",
  vencimientoPoliza: "",
  tara: "",
  precinto: "",
  transportistaId: "",
});

export function VehiculoCreatePage() {
  const { getToken } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tenantId = searchParams.get("tenantId")?.trim() ?? "";
  const maestro = useMaestroData();
  const transportistasPlatform = useTransportistasList(
    tenantId || undefined,
    !tenantId,
  );
  const transportistas = tenantId
    ? (transportistasPlatform ?? [])
    : maestro.transportistas;
  const loadingTransportistas = tenantId
    ? transportistasPlatform === null
    : maestro.loading;

  // ---> INICIALIZAMOS EL TOAST
  const { showToast } = useToast();

  const [form, setForm] = useState<VehiculoFormState>(emptyForm);
  const [asignacionModo, setAsignacionModo] = useState<AsignacionModo>("propio");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const { isVisible } = useFieldConfig("vehiculos");
  const {
    flotaPropiaVisible,
    transportistaExternoVisible,
    defaultCreacion: defaultFlotaCreacion,
    tenantCargado: tenantFlotaCargado,
  } = useTipoFlotaVisible(tenantId || undefined);

  function patch(p: Partial<VehiculoFormState>) {
    setForm((prev) => ({ ...prev, ...p }));
  }

  function applyAsignacionModo(modo: AsignacionModo) {
    setAsignacionModo(modo);
    if (modo === "propio") patch({ transportistaId: "" });
  }

  // Mismo criterio que el alta de chofer: si el superadmin dejó una sola
  // opción de pertenencia habilitada, el modo queda forzado a esa opción.
  useEffect(() => {
    if (!transportistaExternoVisible && asignacionModo !== "propio") {
      applyAsignacionModo("propio");
    } else if (!flotaPropiaVisible && asignacionModo !== "externo") {
      applyAsignacionModo("externo");
    }
  }, [flotaPropiaVisible, transportistaExternoVisible, asignacionModo]);

  // Flota mixta con default de creación configurado (Tenant.tipoFlotaDefault):
  // se aplica una sola vez, cuando carga el tenant, para no pisar lo que elija el usuario.
  const defaultFlotaAplicado = useRef(false);
  useEffect(() => {
    if (defaultFlotaAplicado.current || !tenantFlotaCargado) return;
    defaultFlotaAplicado.current = true;
    if (defaultFlotaCreacion === "externa") applyAsignacionModo("externo");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantFlotaCargado, defaultFlotaCreacion]);

  async function onSubmit() {
    const errs: Record<string, string> = {};
    if (!form.patente.trim()) errs.patente = "Ingresá la patente.";
    if (asignacionModo === "externo" && !form.transportistaId.trim()) {
      errs.transportistaId = "Seleccioná un transportista o elegí flota propia.";
    }
    if (form.tara.trim() && vehiculoCreatePayloadFromForm(form).tara == null)
      errs.tara = "La tara debe ser un número válido.";
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});
    setLoading(true);
    setError(null);
    try {
      const path = tenantId
        ? `/api/platform/vehiculos?tenantId=${encodeURIComponent(tenantId)}`
        : "/api/vehiculos";
      await apiJson(path, () => getToken(), {
        method: "POST",
        body: JSON.stringify(vehiculoCreatePayloadFromForm(form)),
      });
      if (!tenantId) void maestro.refreshVehiculos();

      // ---> FEEDBACK DE ÉXITO
      showToast("Vehículo creado exitosamente", "success");

      // Arranque de la prueba gratis: después del camión, directo a cargar combustible.
      if (searchParams.get("volver") === "combustible" && !tenantId) {
        navigate("/combustible?nuevaCarga=1", { replace: true });
        return;
      }
      navigate(
        `/base-de-datos?tab=vehiculos${tenantId ? `&tenantId=${encodeURIComponent(tenantId)}` : ""}`,
        { replace: true },
      );
    } catch (e) {
      setError(friendlyError(e, "vehiculos"));

      // ---> FEEDBACK DE ERROR
      showToast("No se pudo crear el vehículo", "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <CrudPageLayout
      title="Crear vehículo"
      ayuda="vehiculo-crear"
    >
      <form
        className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
      >
        <label className="grid gap-1.5">
          <span className={LABEL}>
            Patente <span className="text-red-500">*</span>
          </span>
          <CrudInput
            placeholder="Ej: AA123BB"
            value={form.patente}
            error={fieldErrors.patente}
            onChange={(e) => patch({ patente: e.target.value })}
          />
          <CrudFieldError message={fieldErrors.patente} />
        </label>
        {isVisible("alta_vehiculo", "tipo") && (
          <label className="grid gap-1.5">
            <span className={LABEL}>Tipo</span>
            <CrudSelect
              value={form.tipo}
              onChange={(e) => patch({ tipo: e.target.value })}
            >
              {TIPOS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </CrudSelect>
          </label>
        )}
        {isVisible("alta_vehiculo", "marca") && (
          <label className="grid gap-1.5">
            <span className={LABEL}>Marca</span>
            <CrudInput
              placeholder="Ej: Scania"
              value={form.marca}
              onChange={(e) => patch({ marca: e.target.value })}
            />
          </label>
        )}
        {isVisible("alta_vehiculo", "modelo") && (
          <label className="grid gap-1.5">
            <span className={LABEL}>Modelo</span>
            <CrudInput
              placeholder="Ej: R450"
              value={form.modelo}
              onChange={(e) => patch({ modelo: e.target.value })}
            />
          </label>
        )}
        {isVisible("alta_vehiculo", "anio") && (
          <label className="grid gap-1.5">
            <span className={LABEL}>Año</span>
            <CrudInput
              type="number"
              placeholder="Ej: 2020"
              value={form.anio}
              onChange={(e) => patch({ anio: e.target.value })}
            />
          </label>
        )}
        {isVisible("alta_vehiculo", "nroChasis") && (
          <label className="grid gap-1.5">
            <span className={LABEL}>Nro. de chasis</span>
            <CrudInput
              placeholder="Ej: 9BM379182LB123456"
              value={form.nroChasis}
              onChange={(e) => patch({ nroChasis: e.target.value })}
            />
          </label>
        )}
        {isVisible("alta_vehiculo", "poliza") && (
          <label className="grid gap-1.5">
            <span className={LABEL}>Póliza</span>
            <CrudInput
              placeholder="Ej: POL-2024-001234"
              value={form.poliza}
              onChange={(e) => patch({ poliza: e.target.value })}
            />
          </label>
        )}
        {isVisible("alta_vehiculo", "vencimientoPoliza") && (
          <label className="grid gap-1.5">
            <span className={LABEL}>Vencimiento de póliza</span>
            <CrudInput
              type="date"
              value={form.vencimientoPoliza}
              onChange={(e) => patch({ vencimientoPoliza: e.target.value })}
            />
          </label>
        )}
        {isVisible("alta_vehiculo", "tara") && (
          <label className="grid gap-1.5">
            <span className={LABEL}>Tara (kg)</span>
            <CrudInput
              type="number"
              placeholder="Ej: 8500"
              value={form.tara}
              error={fieldErrors.tara}
              onChange={(e) => patch({ tara: e.target.value })}
            />
            <CrudFieldError message={fieldErrors.tara} />
          </label>
        )}
        {isVisible("alta_vehiculo", "precinto") && (
          <label className="grid gap-1.5">
            <span className={LABEL}>Precinto</span>
            <CrudInput
              placeholder="Ej: 00123456"
              value={form.precinto}
              onChange={(e) => patch({ precinto: e.target.value })}
            />
          </label>
        )}
        <div className="md:col-span-2 grid gap-1.5">
          <TransportistaAsignacionFields
            modo={asignacionModo}
            onModoChange={applyAsignacionModo}
            transportistaId={form.transportistaId}
            onTransportistaIdChange={(id) => {
              patch({ transportistaId: id });
              if (id) setFieldErrors((p) => ({ ...p, transportistaId: "" }));
            }}
            transportistas={transportistas}
            loadingTransportistas={loadingTransportistas}
            mostrarFlotaPropia={flotaPropiaVisible}
            mostrarTransportistaExterno={transportistaExternoVisible}
          />
          <CrudFieldError message={fieldErrors.transportistaId} />
        </div>
        <div className="md:col-span-2">
          <CrudFormErrorAlert message={error} />
        </div>
        <div className="md:col-span-2">
          <CrudSubmitButton loading={loading} label="Crear vehículo" />
        </div>
      </form>
    </CrudPageLayout>
  );
}
