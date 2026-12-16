import { useAuth } from "@clerk/clerk-react";
import { useState, useEffect } from "react";
import { Spinner } from "@/components/ui/Spinner";
import { AyudaTarjeta } from "@/components/ayuda/AyudaTarjeta";
import type { Viaje, Chofer } from "@/types/api";
import { viajePermiteGenerarMicCrt } from "@/lib/viajesIndicadores";
import { viajeUsaFlotaPropia } from "@/lib/viajesGananciaBruta";
import { apiFetch, apiJson } from "@/lib/api";
import { MicCrtExportModal } from "@/components/viajes/MicCrtExportModal";
import { ViajeExportMissingFieldsPanel } from "@/components/viajes/ViajeExportMissingFieldsPanel";
import {
  mensajeBloqueoMicCrt,
  missingGroupsMicCrtDesdeViaje,
  type ViajeExportMissingGroup,
  VIAJE_EXPORT_VEHICULO_FIELDS,
} from "@/lib/viajeExportMissingFields";
import { numeroVisibleViaje } from "@/lib/viajesFlota";
import { useFieldConfig } from "@/hooks/useFieldConfig";

type Props = {
  viaje: Viaje;
  onClose: () => void;
  tenantId?: string;
};

type DescargaError = {
  message: React.ReactNode;
  groups?: Record<string, ViajeExportMissingGroup>;
  endpoint: string;
  filename: string;
};

function fmtFecha(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function ExportarViajeModal({
  viaje: viajeProp,
  onClose,
  tenantId,
}: Props) {
  const { getToken } = useAuth();
  const tid = tenantId?.trim() ?? "";
  const platform = Boolean(tid);

  const [viaje, setViaje] = useState(viajeProp);
  useEffect(() => {
    setViaje(viajeProp);
  }, [viajeProp]);

  function maestroPatchUrl(apiModule: string, entityId: string) {
    if (platform) {
      return `/api/platform/${apiModule}/${encodeURIComponent(entityId)}?tenantId=${encodeURIComponent(tid)}`;
    }
    return `/api/${apiModule}/${encodeURIComponent(entityId)}`;
  }

  function viajeDetailUrl() {
    if (platform) {
      return `/api/platform/viajes/${encodeURIComponent(viaje.id)}?tenantId=${encodeURIComponent(tid)}`;
    }
    return `/api/viajes/${encodeURIComponent(viaje.id)}`;
  }

  // Modificado para aceptar opcionalmente el ID del transportista emisor
  function viajePdfUrl(suffix: "paut" | "mic-crt", emisorId?: string | null) {
    let url = platform
      ? `/api/platform/viajes/${encodeURIComponent(viaje.id)}/${suffix}?tenantId=${encodeURIComponent(tid)}`
      : `/api/viajes/${encodeURIComponent(viaje.id)}/${suffix}`;

    if (emisorId) {
      url +=
        (url.includes("?") ? "&" : "?") +
        `emisorId=${encodeURIComponent(emisorId)}`;
    }

    return url;
  }

  const [generandoPaut, setGenerandoPaut] = useState(false);
  const [micCrtValidando, setMicCrtValidando] = useState(false);
  const [micCrtAbierto, setMicCrtAbierto] = useState(false);
  const [micCrtBloqueo, setMicCrtBloqueo] = useState<Record<
    string,
    ViajeExportMissingGroup
  > | null>(null);
  const [error, setError] = useState<DescargaError | null>(null);
  const [guardando, setGuardando] = useState(false);

  const [habilitarExportacionPautMicCrt, setHabilitarExportacionPautMicCrt] = useState<boolean | null>(null);
  useEffect(() => {
    let cancelled = false;
    const fetchId = tid || viaje.tenantId; // usamos viaje.tenantId si tid no está presente
    if (!fetchId) return;
    
    (async () => {
      try {
        const url = platform 
           ? `/api/platform/tenants/${encodeURIComponent(fetchId)}` 
           : `/api/tenants/${encodeURIComponent(fetchId)}`;
        const data = await apiJson<any>(url, getToken);
        if (!cancelled) {
          setHabilitarExportacionPautMicCrt(data.habilitarExportacionPautMicCrt ?? false);
        }
      } catch (e) {
        if (!cancelled) setHabilitarExportacionPautMicCrt(false);
      }
    })();
    return () => { cancelled = true; };
  }, [tid, viaje.tenantId, platform, getToken]);

  // Nuevo estado para la vista de selección de transportista de Nómina
  const [selectorNominaAbierto, setSelectorNominaAbierto] = useState(false);

  const permiteMicCrt = viajePermiteGenerarMicCrt(viaje.etapa);
  const ocupado = generandoPaut || guardando || micCrtValidando;

  const { isVisible: isTransportistaVisible } = useFieldConfig("transportistas");
  const isHiddenAnywhere = (field: string) => !isTransportistaVisible("edicion_transportista", field);
  // Si el tenant ocultó el campo N° PAUT en la configuración de campos de
  // Transportistas, es porque no trabaja con PAUT — no tiene sentido
  // ofrecerle emitir la Nómina (mismo criterio que ya oculta el botón por
  // completo cuando el viaje es de flota propia, no un disabled con aviso).
  const permitePaut = !viajeUsaFlotaPropia(viaje) && !isHiddenAnywhere("paut");

  const { isVisible: isVehiculoVisible } = useFieldConfig("vehiculos");
  
  function getVehiculoHiddenAndMissing(groups: Record<string, ViajeExportMissingGroup> | undefined) {
    if (!groups) return [];
    const faltantesTotales: string[] = [];
    const faltantesOcultos: string[] = [];
    for (const [groupName, entry] of Object.entries(groups)) {
      if (groupName === "Camión" || groupName === "Semirremolque") {
        for (const label of entry.fields) {
          const def = VIAJE_EXPORT_VEHICULO_FIELDS[label];
          if (def) {
            faltantesTotales.push(label);
            if (!isVehiculoVisible("edicion_vehiculo", def.key)) {
              faltantesOcultos.push(label);
            }
          }
        }
      }
    }
    return faltantesOcultos.length > 0 ? Array.from(new Set(faltantesTotales)) : [];
  }

  function getVehiculoSincronoFaltantesOcultos(vj: Viaje): string[] {
    const faltantesTotales: string[] = [];
    const faltantesOcultos: string[] = [];
    for (const vv of vj.vehiculosViaje || []) {
      const v = vv.vehiculo;
      if (!v) continue;
      for (const [label, def] of Object.entries(VIAJE_EXPORT_VEHICULO_FIELDS)) {
        const val = v[def.key as keyof typeof v];
        if (val == null || val === "") {
          faltantesTotales.push(label);
          if (!isVehiculoVisible("edicion_vehiculo", def.key)) {
            faltantesOcultos.push(label);
          }
        }
      }
    }
    return faltantesOcultos.length > 0 ? Array.from(new Set(faltantesTotales)) : [];
  }

  function getPautHiddenAndMissing(t: Viaje["transportista"]) {
    if (!t) return [];
    const tFull = t as any; // Casteo para evitar el error de TS con las propiedades extendidas
    const faltantesTotales: string[] = [];
    const faltantesOcultos: string[] = [];

    if (!tFull.paut?.trim()) {
      faltantesTotales.push("N° PAUT");
      if (isHiddenAnywhere("paut")) faltantesOcultos.push("N° PAUT");
    }
    if (!tFull.permisoInternacional?.trim()) {
      faltantesTotales.push("Permiso Internacional");
      if (isHiddenAnywhere("permisoInternacional")) faltantesOcultos.push("Permiso Internacional");
    }
    if (!tFull.fechaVencimientoPermiso?.trim()) {
      faltantesTotales.push("Vencimiento del Permiso Internacional");
      if (isHiddenAnywhere("fechaVencimientoPermiso")) faltantesOcultos.push("Vencimiento del Permiso Internacional");
    }
    if (!tFull.domicilio?.trim()) {
      faltantesTotales.push("Domicilio");
      if (isHiddenAnywhere("domicilio")) faltantesOcultos.push("Domicilio");
    }
    
    return faltantesOcultos.length > 0 ? faltantesTotales : [];
  }

  async function refetchViaje(): Promise<Viaje> {
    const v = await apiJson<Viaje>(viajeDetailUrl(), getToken);
    setViaje(v);
    return v;
  }

  async function validarRequisitosMicCrt(
    v: Viaje,
  ): Promise<Record<string, ViajeExportMissingGroup> | null> {
    const groups = missingGroupsMicCrtDesdeViaje(v);
    if (groups) return groups;

    const choferId = v.choferId?.trim();
    if (choferId && !v.chofer?.dni?.trim()) {
      if (v.chofer) {
        return { Chofer: { fields: ["DNI"], entityId: choferId } };
      }
      try {
        const chofer = await apiJson<Chofer>(
          maestroPatchUrl("choferes", choferId),
          getToken,
        );
        if (!chofer.dni?.trim()) {
          return { Chofer: { fields: ["DNI"], entityId: choferId } };
        }
      } catch {
        /* si no se puede verificar, dejar pasar y el backend validará */
      }
    }
    return null;
  }

  async function abrirMicCrt() {
    const faltantes = getPautHiddenAndMissing(viaje.transportista);
    if (faltantes.length > 0) {
      setError({
        message: (
          <div className="space-y-1">
            <span className="font-semibold block text-red-900">No se puede emitir el documento.</span>
            <span className="block font-normal">Faltan los siguientes datos del transportista: {faltantes.join(", ")}.</span>
            <span className="font-semibold block text-red-900 mt-2">Hay campos ocultos que no se pueden editar. Por favor contactá al administrador para habilitarlos.</span>
          </div>
        ) as unknown as string,
        endpoint: "",
        filename: "",
      });
      return;
    }

    const vehiculoFaltantes = getVehiculoSincronoFaltantesOcultos(viaje);
    if (vehiculoFaltantes.length > 0) {
      setError({
        message: (
          <div className="space-y-1">
            <span className="font-semibold block text-red-900">No se puede emitir el documento.</span>
            <span className="block font-normal">Faltan los siguientes datos de los vehículos: {vehiculoFaltantes.join(", ")}.</span>
            <span className="font-semibold block text-red-900 mt-2">Hay campos ocultos que no se pueden editar. Por favor contactá al administrador para habilitarlos.</span>
          </div>
        ) as unknown as string,
        endpoint: "",
        filename: "",
      });
      return;
    }

    setMicCrtBloqueo(null);
    setMicCrtValidando(true);
    try {
      const groups = await validarRequisitosMicCrt(viaje);
      if (groups) {
        setMicCrtBloqueo(groups);
        return;
      }
      setMicCrtAbierto(true);
    } finally {
      setMicCrtValidando(false);
    }
  }

  async function descargarPdf(
    endpoint: string,
    filename: string,
  ): Promise<DescargaError | null> {
    try {
      const res = await apiFetch(endpoint, getToken, { cache: "no-store" });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as {
          message?: string;
          missingGroups?: Record<string, ViajeExportMissingGroup>;
        };

        const vehiculoFaltantes = getVehiculoHiddenAndMissing(data.missingGroups);
        if (vehiculoFaltantes.length > 0) {
          return {
            message: (
              <div className="space-y-1">
                <span className="font-semibold block text-red-900">No se puede emitir el documento.</span>
                <span className="block font-normal">Faltan los siguientes datos de los vehículos: {vehiculoFaltantes.join(", ")}.</span>
                <span className="font-semibold block text-red-900 mt-2">Hay campos ocultos que no se pueden editar. Por favor contactá al administrador para habilitarlos.</span>
              </div>
            ) as unknown as string,
            groups: undefined, // Ignoramos los groups para que no renderice el form
            endpoint,
            filename,
          };
        }

        return {
          message: data.message ?? "No se pudo generar el documento",
          groups: data.missingGroups,
          endpoint,
          filename,
        };
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      return null;
    } catch (e) {
      return {
        message:
          e instanceof Error
            ? e.message
            : "Error de red al generar el documento.",
        endpoint,
        filename,
      };
    }
  }

  async function ejecutarDescarga(
    endpoint: string,
    filename: string,
    setGenerando: (v: boolean) => void,
  ) {
    setError(null);
    setGenerando(true);
    const err = await descargarPdf(endpoint, filename);
    setGenerando(false);
    if (err) setError(err);
  }

  // --- NUEVAS FUNCIONES PARA NÓMINA ---
  function handleClickNominaInit() {
    // Si existe el objeto transportistaEfectivo, significa que el flete
    // lo realiza una empresa distinta al contratante.
    const fleteTercerizado = Boolean(viaje.transportistaEfectivo?.id);

    if (!fleteTercerizado) {
      const faltantes = getPautHiddenAndMissing(viaje.transportista);
      if (faltantes.length > 0) {
        setError({
          message: (
            <div className="space-y-1">
              <span className="font-semibold block text-red-900">No se puede emitir la Nómina.</span>
              <span className="block font-normal">Faltan los siguientes datos del transportista: {faltantes.join(", ")}.</span>
              <span className="font-semibold block text-red-900 mt-2">Hay campos ocultos que no se pueden editar. Por favor contactá al administrador para habilitarlos.</span>
            </div>
          ) as unknown as string,
          endpoint: "",
          filename: "",
        });
        return;
      }
    }

    const vehiculoFaltantes = getVehiculoSincronoFaltantesOcultos(viaje);
    if (vehiculoFaltantes.length > 0) {
      setError({
        message: (
          <div className="space-y-1">
            <span className="font-semibold block text-red-900">No se puede emitir la Nómina.</span>
            <span className="block font-normal">Faltan los siguientes datos de los vehículos: {vehiculoFaltantes.join(", ")}.</span>
            <span className="font-semibold block text-red-900 mt-2">Hay campos ocultos que no se pueden editar. Por favor contactá al administrador para habilitarlos.</span>
          </div>
        ) as unknown as string,
        endpoint: "",
        filename: "",
      });
      return;
    }

    if (fleteTercerizado) {
      setSelectorNominaAbierto(true);
      setError(null); // Limpiamos errores previos si los hubiera
    } else {
      emitirNomina(); // Flujo normal
    }
  }

  function emitirNomina(emisorId?: string | null) {
    const t = emisorId === viaje.transportistaEfectivo?.id ? viaje.transportistaEfectivo : viaje.transportista;
    const faltantes = getPautHiddenAndMissing(t);
    if (faltantes.length > 0) {
      setError({
        message: (
          <div className="space-y-1">
            <span className="font-semibold block text-red-900">No se puede emitir la Nómina.</span>
            <span className="block font-normal">Faltan los siguientes datos del transportista: {faltantes.join(", ")}.</span>
            <span className="font-semibold block text-red-900 mt-2">Hay campos ocultos que no se pueden editar. Por favor contactá al administrador para habilitarlos.</span>
          </div>
        ) as unknown as string,
        endpoint: "",
        filename: "",
      });
      return;
    }

    void ejecutarDescarga(
      viajePdfUrl("paut", emisorId),
      `NOMINA-${numeroVisibleViaje(viaje)}.pdf`,
      setGenerandoPaut,
    );
  }
  // ------------------------------------

  async function reintentarPautTrasCorreccion() {
    if (!error) return;
    setGuardando(true);
    try {
      await refetchViaje();
      setError(null);
      setGenerandoPaut(true);
      // Acá reusa el error.endpoint que YA TIENE el ?emisorId=... guardado en la URL
      const retryErr = await descargarPdf(error.endpoint, error.filename);
      setGenerandoPaut(false);
      if (retryErr) setError(retryErr);
    } finally {
      setGuardando(false);
    }
  }

  async function reintentarMicTrasCorreccion() {
    setMicCrtBloqueo(null);
    const v = await refetchViaje();
    const groups = await validarRequisitosMicCrt(v);
    if (groups) {
      setMicCrtBloqueo(groups);
      return;
    }
    setMicCrtAbierto(true);
  }

  return (
    <>
      <div
        className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="exportar-title"
      >
        <div className="w-full max-w-sm border border-black/15 bg-white p-5 shadow-lg overflow-y-auto max-h-[90vh]">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2
                id="exportar-title"
                className="text-sm font-semibold text-vialto-charcoal"
              >
                Exportar
                <AyudaTarjeta id="viaje-exportar" className="ml-1.5" />
              </h2>
              <p className="mt-0.5 text-xs text-vialto-steel">
                Viaje #{numeroVisibleViaje(viaje)}
              </p>
              {(viaje.origen || viaje.destino) && (
                <p className="mt-1 text-xs text-vialto-steel">
                  {[viaje.origen, viaje.destino].filter(Boolean).join(" → ")}
                </p>
              )}
              {(viaje.fechaCarga || viaje.fechaDescarga) && (
                <p className="mt-0.5 text-xs text-vialto-steel">
                  {fmtFecha(viaje.fechaCarga)}
                  {viaje.fechaCarga && viaje.fechaDescarga && " – "}
                  {fmtFecha(viaje.fechaDescarga)}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={ocupado}
              className="shrink-0 text-vialto-steel hover:text-vialto-charcoal disabled:opacity-40"
              aria-label="Cerrar"
            >
              ✕
            </button>
          </div>

          {selectorNominaAbierto ? (
            /* --- VISTA DE SELECCIÓN DE TRANSPORTISTA PARA NÓMINA --- */
            <div className="mt-5 flex flex-col gap-3">
              <p className="text-sm font-medium text-vialto-charcoal">
                ¿Con qué transportista emitir la nómina?
              </p>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={() => emitirNomina(viaje.transportistaId)}
                  className="flex flex-col border border-black/15 px-4 py-3 text-left hover:bg-vialto-mist disabled:opacity-50"
                >
                  <span className="text-sm font-medium text-vialto-charcoal">
                    {viaje.transportista?.nombre || "Transportista contratante"}
                  </span>
                  <span className="text-xs text-vialto-steel">Contratante</span>
                </button>
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={() => emitirNomina(viaje.transportistaEfectivo?.id)}
                  className="flex flex-col border border-black/15 px-4 py-3 text-left hover:bg-vialto-mist disabled:opacity-50"
                >
                  <span className="text-sm font-medium text-vialto-charcoal">
                    {viaje.transportistaEfectivo?.nombre ||
                      "Transportista ejecutor"}
                  </span>
                  <span className="text-xs text-vialto-steel">
                    Realiza el flete
                  </span>
                </button>
              </div>
              <div className="mt-2 flex justify-start">
                <button
                  type="button"
                  onClick={() => setSelectorNominaAbierto(false)}
                  className="text-xs uppercase tracking-wider text-vialto-steel hover:text-vialto-charcoal"
                >
                  ← Volver
                </button>
              </div>
            </div>
          ) : (
            /* --- VISTA NORMAL DE BOTONES --- */
            <div className="mt-5 flex flex-col gap-2">
              {habilitarExportacionPautMicCrt === null ? (
                <div className="flex justify-center p-4">
                  <Spinner className="h-6 w-6 text-vialto-steel" />
                </div>
              ) : !habilitarExportacionPautMicCrt ? (
                <div className="border border-yellow-200 bg-yellow-50 px-4 py-3 text-sm text-yellow-800 rounded">
                  La exportación de Nómina y MIC/CRT no está habilitada para esta empresa.
                </div>
              ) : (
                <>
                  {permitePaut ? (
                    <button
                      type="button"
                      disabled={ocupado}
                      onClick={handleClickNominaInit}
                      className="flex items-center justify-between border border-black/15 px-4 py-3 text-left hover:bg-vialto-mist disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <span className="text-sm font-medium text-vialto-charcoal">
                        {generandoPaut ? "Generando…" : "NOMINA"}
                      </span>
                      {!generandoPaut && (
                        <span className="text-xs text-vialto-steel">↓ PDF</span>
                      )}
                    </button>
                  ) : null}

                  <button
                    type="button"
                    disabled={ocupado || !permiteMicCrt}
                    onClick={() => void abrirMicCrt()}
                    className="flex items-center justify-between border border-black/15 px-4 py-3 text-left hover:bg-vialto-mist disabled:opacity-50 disabled:cursor-not-allowed"
                    title={
                      !permiteMicCrt
                        ? "No disponible para viajes cancelados"
                        : undefined
                    }
                  >
                    <span className="text-sm font-medium text-vialto-charcoal">
                      {micCrtValidando ? "Verificando…" : "MIC/CRT"}
                    </span>
                    <span className="text-xs text-vialto-steel">
                      {permiteMicCrt ? (
                        micCrtValidando ? (
                          <Spinner className="h-3.5 w-3.5" />
                        ) : (
                          "Formulario"
                        )
                      ) : (
                        "No disponible"
                      )}
                    </span>
                  </button>
                </>
              )}
            </div>
          )}

          {micCrtBloqueo && (
            <div className="mt-4">
              <ViajeExportMissingFieldsPanel
                viaje={viaje}
                tenantId={tenantId}
                message={mensajeBloqueoMicCrt(micCrtBloqueo)}
                groups={micCrtBloqueo}
                disabled={ocupado}
                saveLabel="Guardar y continuar"
                onSaved={() => void reintentarMicTrasCorreccion()}
              />
            </div>
          )}

          {error?.groups && Object.keys(error.groups).length > 0 ? (
            <div className="mt-4">
              <ViajeExportMissingFieldsPanel
                viaje={viaje}
                tenantId={tenantId}
                message={error.message}
                groups={error.groups}
                disabled={ocupado}
                onSaved={() => void reintentarPautTrasCorreccion()}
              />
            </div>
          ) : error ? (
            <div className="mt-4 border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800">
              <div className="font-semibold">{error.message}</div>
            </div>
          ) : null}

          {!selectorNominaAbierto && (
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                disabled={ocupado}
                onClick={onClose}
                className="text-xs uppercase tracking-wider px-3 py-1.5 border border-black/20 hover:bg-vialto-mist disabled:opacity-50"
              >
                Cerrar
              </button>
            </div>
          )}
        </div>
      </div>

      {micCrtAbierto && (
        <MicCrtExportModal
          viaje={viaje}
          tenantId={tenantId}
          onClose={() => setMicCrtAbierto(false)}
          onViajeUpdated={() => void refetchViaje()}
        />
      )}
    </>
  );
}
