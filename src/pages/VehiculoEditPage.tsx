import { CargandoVialto } from "@/components/shared/CargandoVialto";
import { useAuth } from "@clerk/clerk-react";
import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useToast } from "@/lib/toast";
import { CrudDangerZone } from "@/components/crud/CrudDangerZone";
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
  vehiculoFormStateFromApi,
  vehiculoWritePayloadFromForm,
  type VehiculoFormState,
} from "@/lib/vehiculoForm";
import type { Vehiculo } from "@/types/api";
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

function vehiculoDetailUrl(id: string, tenantId: string): string {
  if (tenantId) {
    return `/api/platform/vehiculos/${encodeURIComponent(id)}?tenantId=${encodeURIComponent(tenantId)}`;
  }
  return `/api/vehiculos/${encodeURIComponent(id)}`;
}

export function VehiculoEditPage() {
  const { getToken } = useAuth();
  const { id } = useParams<{ id: string }>();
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

  const { showToast } = useToast();

  const [form, setForm] = useState<VehiculoFormState | null>(null);
  const [asignacionModo, setAsignacionModo] = useState<AsignacionModo>("propio");
  const [confirmDelete, setConfirmDelete] = useState("");
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const { isVisible } = useFieldConfig("vehiculos");
  const { flotaPropiaVisible, transportistaExternoVisible } =
    useTipoFlotaVisible(tenantId || undefined);
  // Pertenencia con la que vino el registro: si ya estaba en una opción que la
  // empresa después deshabilitó, se sigue mostrando para poder corregirla.
  const [modoOriginal, setModoOriginal] = useState<AsignacionModo | null>(null);

  function patch(p: Partial<VehiculoFormState>) {
    setForm((prev) => (prev ? { ...prev, ...p } : prev));
  }

  function applyAsignacionModo(modo: AsignacionModo) {
    setAsignacionModo(modo);
    if (modo === "propio") patch({ transportistaId: "" });
  }

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setInitialLoading(true);
    (async () => {
      try {
        const row = await apiJson<Vehiculo>(
          vehiculoDetailUrl(id, tenantId),
          () => getToken(),
        );
        if (!cancelled) {
          const next = vehiculoFormStateFromApi(row);
          setForm(next);
          const modo = next.transportistaId.trim() ? "externo" : "propio";
          setAsignacionModo(modo);
          setModoOriginal(modo);
          setError(null);
        }
      } catch (e) {
        if (!cancelled) setError(friendlyError(e, "vehiculos"));
      } finally {
        if (!cancelled) setInitialLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [getToken, id, tenantId]);

  async function onSave() {
    if (!id || !form) return;
    const errs: Record<string, string> = {};
    if (!form.patente.trim()) errs.patente = "Ingresá la patente.";
    if (asignacionModo === "externo" && !form.transportistaId.trim()) {
      errs.transportistaId = "Seleccioná un transportista o elegí flota propia.";
    }
    if (form.tara.trim() && vehiculoWritePayloadFromForm(form).tara == null)
      errs.tara = "La tara debe ser un número válido.";
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});
    setLoading(true);
    setError(null);
    try {
      await apiJson<Vehiculo>(
        vehiculoDetailUrl(id, tenantId),
        () => getToken(),
        {
          method: "PATCH",
          body: JSON.stringify(vehiculoWritePayloadFromForm(form)),
        },
      );
      if (!tenantId) void maestro.refreshVehiculos();

      showToast("Vehículo guardado exitosamente", "success");

      navigate(
        `/base-de-datos?tab=vehiculos${tenantId ? `&tenantId=${encodeURIComponent(tenantId)}` : ""}`,
        { replace: true },
      );
    } catch (e) {
      setError(friendlyError(e, "vehiculos"));
      showToast("No se pudo guardar el vehículo", "error");
    } finally {
      setLoading(false);
    }
  }

  const deleteConfirmWord = form?.patente.trim() || "ELIMINAR";

  async function onDelete() {
    if (
      !id ||
      !form ||
      confirmDelete.trim().toUpperCase() !== deleteConfirmWord.toUpperCase()
    ) {
      return;
    }
    setDeleting(true);
    setDeleteError(null);
    try {
      await apiJson(vehiculoDetailUrl(id, tenantId), () => getToken(), {
        method: "DELETE",
      });
      if (!tenantId) void maestro.refreshVehiculos();

      showToast("Vehículo eliminado correctamente", "success");

      navigate(
        `/base-de-datos?tab=vehiculos${tenantId ? `&tenantId=${encodeURIComponent(tenantId)}` : ""}`,
        { replace: true },
      );
    } catch (e) {
      setDeleteError(friendlyError(e, "vehiculos"));
      showToast("Ocurrió un error al intentar eliminar", "error");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <CrudPageLayout
      title="Editar vehículo"
      ayuda="vehiculo-editar"
    >
      {initialLoading ? (
        <CargandoVialto mensaje="Cargando el vehículo…" />
      ) : form ? (
        <>
          <form
            className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              onSave();
            }}
          >
            <label className="grid gap-1.5">
              <span className={LABEL}>
                Patente <span className="text-red-500">*</span>
              </span>
              <CrudInput
                value={form.patente}
                placeholder="Ej: AA123BB"
                error={fieldErrors.patente}
                onChange={(e) => patch({ patente: e.target.value })}
              />
              <CrudFieldError message={fieldErrors.patente} />
            </label>
            {isVisible("edicion_vehiculo", "tipo") && (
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
            {isVisible("edicion_vehiculo", "marca") && (
              <label className="grid gap-1.5">
                <span className={LABEL}>Marca</span>
                <CrudInput
                  value={form.marca}
                  placeholder="Ej: Scania"
                  onChange={(e) => patch({ marca: e.target.value })}
                />
              </label>
            )}
            {isVisible("edicion_vehiculo", "modelo") && (
              <label className="grid gap-1.5">
                <span className={LABEL}>Modelo</span>
                <CrudInput
                  value={form.modelo}
                  placeholder="Ej: R450"
                  onChange={(e) => patch({ modelo: e.target.value })}
                />
              </label>
            )}
            {isVisible("edicion_vehiculo", "anio") && (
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
            {isVisible("edicion_vehiculo", "nroChasis") && (
              <label className="grid gap-1.5">
                <span className={LABEL}>Nro. de chasis</span>
                <CrudInput
                  value={form.nroChasis}
                  placeholder="Ej: 9BM379182LB123456"
                  onChange={(e) => patch({ nroChasis: e.target.value })}
                />
              </label>
            )}
            {isVisible("edicion_vehiculo", "poliza") && (
              <label className="grid gap-1.5">
                <span className={LABEL}>Póliza</span>
                <CrudInput
                  value={form.poliza}
                  placeholder="Ej: POL-2024-001234"
                  onChange={(e) => patch({ poliza: e.target.value })}
                />
              </label>
            )}
            {isVisible("edicion_vehiculo", "vencimientoPoliza") && (
              <label className="grid gap-1.5">
                <span className={LABEL}>Vencimiento de póliza</span>
                <CrudInput
                  type="date"
                  value={form.vencimientoPoliza}
                  onChange={(e) => patch({ vencimientoPoliza: e.target.value })}
                />
              </label>
            )}
            {isVisible("edicion_vehiculo", "tara") && (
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
            {isVisible("edicion_vehiculo", "precinto") && (
              <label className="grid gap-1.5">
                <span className={LABEL}>Precinto</span>
                <CrudInput
                  value={form.precinto}
                  placeholder="Ej: 00123456"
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
                mostrarFlotaPropia={flotaPropiaVisible || modoOriginal === "propio"}
                mostrarTransportistaExterno={
                  transportistaExternoVisible || modoOriginal === "externo"
                }
              />
              {asignacionModo === "externo" && !transportistaExternoVisible && (
                <p className="text-xs text-amber-800/90">
                  La empresa no trabaja con transportistas externos. Pasá este
                  vehículo a flota propia si corresponde.
                </p>
              )}
              <CrudFieldError message={fieldErrors.transportistaId} />
            </div>
            <div className="md:col-span-2">
              <CrudFormErrorAlert message={error} />
            </div>
            <div className="md:col-span-2">
              <CrudSubmitButton loading={loading} label="Guardar cambios" />
            </div>
          </form>
          <CrudDangerZone
            message={
              form.patente.trim()
                ? "Escribí la patente para eliminar este vehículo."
                : "Escribí ELIMINAR para confirmar."
            }
            confirmValue={confirmDelete}
            onConfirmValueChange={setConfirmDelete}
            canDelete={
              confirmDelete.trim().toUpperCase() ===
              deleteConfirmWord.toUpperCase()
            }
            deleting={deleting}
            onDelete={onDelete}
            deleteLabel="Eliminar vehículo"
          />
          {deleteError && (
            <div className="mt-2">
              <CrudFormErrorAlert message={deleteError} />
            </div>
          )}
        </>
      ) : (
        <CrudFormErrorAlert
          message={error ?? "No se pudo cargar el vehículo."}
        />
      )}
    </CrudPageLayout>
  );
}
