import { useTransportistaLabels } from "@/hooks/useTransportistaLabels";
import { transportistaEnFrase } from "@/lib/transportistaLabel";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  numeroActualComprobanteManual,
  useAutocompletarNumeroComprobante,
} from "@/hooks/useAutocompletarNumeroComprobante";
import { numeroDesdeComprobanteManual } from "@/lib/comprobanteManual";
import { ErrorPieModal } from "@/components/shared/ErrorPieModal";
import { FaltaCampo } from "@/components/shared/FaltaCampo";
import { conBordeError } from "@/lib/bordeError";
import { TEXTO_AYUDA_IVA_LIQUIDACION } from "@/lib/liquidacionConceptosIva";
import { fechaDiaYmd } from "@/lib/fmtDateUtc";
import { useConfirmarDescarte } from "@/hooks/useConfirmarDescarte";
import { HelpCircle } from "lucide-react"; // <-- Importamos HelpCircle
import { useFieldConfig } from "@/hooks/useFieldConfig";
import { useTenantPaisFijo } from "@/hooks/useTenantPaisFijo";
import { liquidacionConArca } from "@/lib/arcaCbteTipo";
import { ComprobanteManualFields } from "@/components/shared/ComprobanteManualFields";
import {
  comprobanteManualDraftDesde,
  payloadComprobanteLiquidacion,
  validarComprobanteManual,
  type ComprobanteManualDraft,
  type ComprobanteManualErrores,
} from "@/lib/comprobanteManual";
import { unidadCantidadViajes } from "@/lib/pdfDetalleViaje";
import {
  ConceptosLiquidacionLineasEditor,
  toConceptosLineasPayload,
  validateConceptosLineasDraft,
  type ConceptoLineaDraft,
  type ViajeOpcionDraft,
} from "@/components/liquidaciones/ConceptosLiquidacionLineasEditor";
import {
  FacturaObservacionesEditor,
  observacionesFacturaPayload,
} from "@/components/facturacion/FacturaObservacionesEditor";
import { ComprobanteAdjuntoField } from "@/components/shared/ComprobanteAdjuntoField";
import { ViajesSeleccionTabla } from "@/components/shared/ViajesSeleccionTabla";
import {
  ViewModalShell,
  viewModalBtnGhost,
  viewModalBtnPrimary,
} from "@/components/ui/ViewModalShell";
import { Spinner } from "@/components/ui/Spinner";
import { apiJson } from "@/lib/api";
import { apiJsonTodasLasPaginas } from "@/lib/listadoPaginacion";
import { uploadComprobante } from "@/lib/comprobanteUpload";
import {
  normalizeViajeMoneda,
  type ViajeMonedaCodigo,
} from "@/lib/currencyMask";
import { friendlyError } from "@/lib/friendlyError";
import { useToast } from "@/lib/toast";
import {
  formatViajeImporteForListado,
  numeroVisibleViaje,
} from "@/lib/viajesFlota";
import {
  viajeTieneLiquidacionActivaParaTransportista,
  viajeTieneMontoTransportista,
} from "@/lib/viajesComprobantes";
import type { LiquidacionConTransportista } from "@/components/liquidaciones/LiquidacionViewModal";
import type { Viaje } from "@/types/api";
import { ordenarAlfabetico } from "@/lib/ordenAlfabetico";

type ViajeItem = Pick<
  Viaje,
  | "id"
  | "numero"
  | "numeroIdentificacionPersonalizado"
  | "idPropio2"
  | "fechaCarga"
  | "etapa"
  | "origen"
  | "destino"
  | "precioTransportistaExterno"
  | "precioTransportistaIvaIncluidoPct"
  | "monedaPrecioTransportistaExterno"
  | "cantidadTransportista"
  | "precioUnitarioTransportista"
  | "liquidacionesViaje"
  | "liquidacionEstado"
  | "choferId"
  | "chofer"
  | "productosViaje"
>;

function monedaDeViaje(
  v: Pick<ViajeItem, "monedaPrecioTransportistaExterno">,
): ViajeMonedaCodigo {
  return normalizeViajeMoneda(v.monedaPrecioTransportistaExterno);
}

function fmtMontoViaje(
  n: number | null,
  moneda?: string | null,
  conMoneda = true,
): string {
  if (n == null) return "—";
  return formatViajeImporteForListado(n, moneda, conMoneda);
}

const INPUT =
  "h-9 w-full border border-black/15 bg-white px-2 text-sm text-vialto-charcoal focus:outline-none focus:border-vialto-fire";
const LABEL =
  "block text-xs font-[family-name:var(--font-ui)] uppercase tracking-[0.08em] text-vialto-steel mb-1";

function toDateInput(iso: string | null | undefined) {
  if (!iso) return "";
  return iso.slice(0, 10);
}

function fmtMoney(n: number) {
  return `$${n.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/**
 * Extrae los viajes de una liquidación soportando tanto array directo ("viajes")
 * como tabla intermedia de Prisma ("liquidacionesViaje").
 */
function extraerViajesDeLiquidacion(data: any): ViajeOpcionDraft[] {
  if (!data) return [];

  // Buscamos el array donde vengan los viajes (ya sea "viajes" o "liquidacionesViaje")
  const lista =
    Array.isArray(data.viajes) && data.viajes.length > 0
      ? data.viajes
      : Array.isArray(data.liquidacionesViaje) &&
          data.liquidacionesViaje.length > 0
        ? data.liquidacionesViaje
        : [];

  if (lista.length === 0) return [];

  return lista
    .map((item: any) => {
      // Si viene anidado dentro de ".viaje" (tabla intermedia de Prisma), lo desenvolvemos:
      const v = item.viaje ?? item;

      // El ID real del viaje está en v.id o en item.viajeId
      const id = v.id ?? item.viajeId ?? item.id;
      // El número real del viaje está en v.numero (o el ID personalizado, si está cargado)
      const numero =
        v.numeroIdentificacionPersonalizado?.trim?.() ||
        (v.numero ?? item.numero ?? "Sin Nº");

      return id ? { id, numero } : null;
    })
    .filter((x: any): x is ViajeOpcionDraft => Boolean(x));
}

export function LiquidacionEditModal({
  liq,
  hasArca: hasArcaTenant,
  getToken,
  onClose,
  onSaved,
  tenantId,
  idSistemaHabilitado = true,
  idPropio1Habilitado = true,
  idPropio1Label = "ID personalizado",
  idPropio2Habilitado = false,
  idPropio2Label = "ID Propio 2",
  opcionesProveedor = [],
}: {
  liq: LiquidacionConTransportista;
  hasArca: boolean;
  getToken: () => Promise<string | null>;
  onClose: () => void;
  onSaved: (updated: LiquidacionConTransportista) => void;
  tenantId?: string;
  /** true = el tenant muestra la columna dedicada "ID Sistema" (default true). */
  idSistemaHabilitado?: boolean;
  /** true = el tenant muestra la columna dedicada "ID Propio 1" (default true). */
  idPropio1Habilitado?: boolean;
  /** Label configurable de la columna "ID Propio 1". */
  idPropio1Label?: string;
  /** true = el tenant habilitó "ID Propio 2" — muestra una columna adicional al elegir viajes. */
  idPropio2Habilitado?: boolean;
  /** Label configurable de la columna "ID Propio 2". */
  idPropio2Label?: string;
  /** Opciones configuradas de entidades/proveedores para el contrato PDF. */
  opcionesProveedor?: string[];
}) {
  // Nombre que la empresa le da al transportista (superadmin, ej. "Fletero").
  const tl = useTransportistaLabels(tenantId || undefined);
  const tFrase = transportistaEnFrase(tl.singular);
  const { showToast } = useToast();
  const { tenant: tenantEfectivo } = useTenantPaisFijo(tenantId);
  // Liquidación manual (monotributista): se edita como en una empresa sin ARCA.
  const hasArca = liquidacionConArca(hasArcaTenant, liq);
  const canEditDatos =
    liq.estado === "borrador" ||
    liq.estado === "error" ||
    liq.estado === "pendiente_cae";
  // Agregar/quitar viajes solo se permite en borrador: una vez que la liquidación
  // entra al circuito de emisión, el conjunto de viajes ya se comunicó a ARCA.
  const canEditViajes = liq.estado === "borrador";
  const showComprobante = !hasArca;
  // Liquidación manual: la factura del transportista va por separado, obligatoria (Libro IVA).
  const liquidacionManual = Boolean(liq.manual);

  const { isVisible, isLoading: isFieldConfigLoading } = useFieldConfig("liquidaciones");
  const showFechaDesde = isVisible("edicion_liquidacion", "fechaDesde");
  const showFechaHasta = isVisible("edicion_liquidacion", "fechaHasta");

  const [periodoDesde, setPeriodoDesde] = useState(
    toDateInput(liq.periodoDesde),
  );
  const [periodoHasta, setPeriodoHasta] = useState(
    toDateInput(liq.periodoHasta),
  );
  const [comisionPct, setComisionPct] = useState(String(liq.comisionPct ?? ""));
  const [ivaPct, setIvaPct] = useState(
    liq.ivaPct != null ? String(liq.ivaPct) : "",
  );

  const opcionesSelect = useMemo(() => {
    if (liq.proveedorContrato && !opcionesProveedor.includes(liq.proveedorContrato)) {
      return [liq.proveedorContrato, ...opcionesProveedor];
    }
    return opcionesProveedor;
  }, [liq.proveedorContrato, opcionesProveedor]);

  const [proveedorContrato, setProveedorContrato] = useState(
    liq.proveedorContrato ?? (opcionesSelect?.[0] ?? ""),
  );
  // N° de la factura que emitió el proveedor (sin ARCA): es el que muestra Cuenta corriente.
  const [numeroComprobanteProveedor, setNumeroComprobanteProveedor] = useState(
    liq.numeroComprobanteProveedor ?? "",
  );
  const [cbteProveedor, setCbteProveedor] = useState<ComprobanteManualDraft>(() =>
    comprobanteManualDraftDesde({
      cbteTipo: liq.proveedorCbteTipo,
      ptoVenta: liq.proveedorPtoVenta,
      cbteNro: liq.proveedorCbteNro,
      numero: liq.numeroComprobanteProveedor,
      fecha: liq.proveedorCbteFecha,
    }),
  );
  const [cbteProveedorErrores, setCbteProveedorErrores] =
    useState<ComprobanteManualErrores>({});
  // Fecha del comprobante del proveedor (sin ARCA, no manual): fecha de la liquidación en
  // Cuenta corriente, obligatoria. Las anteriores a este campo arrancan vacías.
  const conFechaComprobante = showComprobante && !liquidacionManual;
  const [fechaComprobante, setFechaComprobante] = useState(
    () => fechaDiaYmd(liq.proveedorCbteFecha) ?? "",
  );

  const [viajesDisponibles, setViajesDisponibles] = useState<
    ViajeOpcionDraft[]
  >(() => extraerViajesDeLiquidacion(liq));

  // — Agregar/quitar viajes (solo borrador) —
  const [viajesTransportista, setViajesTransportista] = useState<ViajeItem[]>(
    [],
  );
  const [viajesTransportistaLoading, setViajesTransportistaLoading] =
    useState(canEditViajes);
  const [selectedViajeIds, setSelectedViajeIds] = useState<Set<string>>(
    () => new Set(extraerViajesDeLiquidacion(liq).map((v) => v.id)),
  );
  const [viajesFieldError, setViajesFieldError] = useState<string | null>(
    null,
  );

  const [conceptosLineas, setConceptosLineas] = useState<ConceptoLineaDraft[]>(
    () =>
      (liq.conceptosLineas ?? [])
        .filter((l) => l.conceptoLiquidacionId)
        .map((l) => ({
          conceptoLiquidacionId: l.conceptoLiquidacionId as string,
          monto: l.monto,
          cantidad: l.cantidad ?? 1,
          montoUnitario: l.montoUnitario ?? undefined,
          nombre: l.nombreSnapshot,
          signo: l.signo,
          ivaPct: l.ivaPct ?? undefined,
          modoAplicacion: l.modoAplicacion ?? 'GENERAL',
          viajeId: l.viajeId ?? null,
          detalle: l.detalle ?? undefined,
        })),
  );
  const [conceptosIncomplete, setConceptosIncomplete] = useState<number[]>([]);
  const [observaciones, setObservaciones] = useState<string[]>(
    () => liq.observaciones ?? [],
  );
  const [lineasLoading, setLineasLoading] = useState(canEditDatos);
  const [comprobanteFile, setComprobanteFile] = useState<File | null>(null);
  const [comprobanteUrl, setComprobanteUrl] = useState<string | null>(
    liq.comprobanteUrl ?? null,
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  // Factura de ARCA adjunta: completa el número (o la factura del transportista, con fecha,
  // en la liquidación manual) leyéndolo del archivo. Estado vigente en un ref (lectura async).
  const autocompletarNumero = useAutocompletarNumeroComprobante();
  const estadoAdjuntoRef = useRef({
    comprobanteFile,
    numeroComprobanteProveedor,
    cbteProveedor,
    fechaComprobante,
  });
  estadoAdjuntoRef.current = {
    comprobanteFile,
    numeroComprobanteProveedor,
    cbteProveedor,
    fechaComprobante,
  };

  function autocompletarNumeroDesdeAdjunto(file: File) {
    const est = () => estadoAdjuntoRef.current;
    void autocompletarNumero(file, {
      vigente: () => est().comprobanteFile === file,
      numeroActual: () =>
        liquidacionManual
          ? numeroActualComprobanteManual(
              est().cbteProveedor,
              numeroDesdeComprobanteManual(est().cbteProveedor),
            )
          : est().numeroComprobanteProveedor,
      // En la manual la fecha va en los campos de la factura del transportista (`aplicar`).
      ...(conFechaComprobante
        ? { fechaActual: () => est().fechaComprobante, aplicarFecha: setFechaComprobante }
        : {}),
      aplicar: (leido, numero) => {
        if (liquidacionManual) {
          const cbte = est().cbteProveedor;
          setCbteProveedor({
            ...cbte,
            cbteTipo: String(leido.cbteTipo),
            ptoVenta: String(leido.ptoVenta),
            cbteNro: String(leido.cbteNro),
            fecha: cbte.fecha || leido.fecha || "",
          });
          setCbteProveedorErrores({});
        } else {
          setNumeroComprobanteProveedor(numero);
        }
      },
    });
  }
  // Errores de validación (campos con borde rojo + viajes): el texto va al pie del modal.
  const erroresPie = useMemo(
    () => ({ ...fieldErrors, viajes: viajesFieldError }),
    [fieldErrors, viajesFieldError],
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!canEditDatos) {
      setLineasLoading(false);
      return;
    }
    let cancelled = false;
    setLineasLoading(true);

    void (async () => {
      try {
        const full = await apiJson<LiquidacionConTransportista>(
          `/api/integracion-arca/liquidaciones/${encodeURIComponent(liq.id)}`,
          () => getToken(),
        );
        if (cancelled) return;
        if (full.ivaPct != null) setIvaPct(String(full.ivaPct));

        const viajesExtraidos = extraerViajesDeLiquidacion(full);
        if (viajesExtraidos.length > 0) {
          setViajesDisponibles(viajesExtraidos);
        }

        setConceptosLineas(
          (full.conceptosLineas ?? [])
            .filter((l) => l.conceptoLiquidacionId)
            .map((l) => ({
              conceptoLiquidacionId: l.conceptoLiquidacionId as string,
              monto: l.monto,
              cantidad: l.cantidad ?? 1,
              montoUnitario: l.montoUnitario ?? undefined,
              nombre: l.nombreSnapshot,
              signo: l.signo,
              ivaPct: l.ivaPct ?? undefined,
              modoAplicacion: l.modoAplicacion ?? 'GENERAL',
              viajeId: l.viajeId ?? null,
              detalle: l.detalle ?? undefined,
            })),
        );
      } catch {
        // se edita con lo que haya en el listado si falla la carga
      } finally {
        if (!cancelled) setLineasLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [canEditDatos, getToken, liq.id]);

  // Trae los viajes del transportista incluidos en esta liquidación y los disponibles para agregar
  // para poder armar la tabla de selección con datos en vivo (moneda, precio).
  useEffect(() => {
    if (!canEditViajes) {
      setViajesTransportistaLoading(false);
      return;
    }
    let cancelled = false;
    setViajesTransportistaLoading(true);
    void (async () => {
      try {
        // Solo los pendientes del transportista + los de esta liquidación (no todo su
        // historial). Todas las páginas (de a 100, el máximo del backend): con una sola,
        // los viajes que pasaban de 100 no aparecían, sin ningún aviso.
        const items = await apiJsonTodasLasPaginas<ViajeItem>(
          `/api/viajes/paginated?transportistaId=${encodeURIComponent(liq.transportistaId)}&sinLiquidacionActiva=1&incluirLiquidacionId=${encodeURIComponent(liq.id)}`,
          () => getToken(),
        );
        if (!cancelled) setViajesTransportista(items);
      } catch {
        if (!cancelled) setViajesTransportista([]);
      } finally {
        if (!cancelled) setViajesTransportistaLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [canEditViajes, liq.transportistaId, getToken]);

  // Si se quita un viaje que tenía un concepto "por viaje puntual" asociado,
  // el concepto se degrada a GENERAL en vez de perder el monto cargado.
  useEffect(() => {
    if (!canEditViajes) return;
    setConceptosLineas((prev) =>
      prev.map((linea) => {
        if (
          linea.modoAplicacion === "VIAJE_PUNTUAL" &&
          linea.viajeId &&
          !selectedViajeIds.has(linea.viajeId)
        ) {
          return { ...linea, viajeId: null, modoAplicacion: "GENERAL" };
        }
        return linea;
      }),
    );
  }, [selectedViajeIds, canEditViajes]);

  // Viajes elegibles en la tabla: los ya incluidos + los del transportista que no
  // tengan otra liquidación activa, no estén cancelados y tengan monto cargado.
  const viajesParaTabla = useMemo(() => {
    return viajesTransportista.filter(
      (v) =>
        selectedViajeIds.has(v.id) ||
        (v.etapa !== "cancelado" &&
          viajeTieneMontoTransportista(v) &&
          !viajeTieneLiquidacionActivaParaTransportista(v, liq.transportistaId)),
    );
  }, [viajesTransportista, selectedViajeIds]);

  const monedaSeleccionadaViajes = useMemo<ViajeMonedaCodigo | null>(() => {
    const primero = viajesTransportista.find((v) => selectedViajeIds.has(v.id));
    return primero ? monedaDeViaje(primero) : null;
  }, [viajesTransportista, selectedViajeIds]);

  function toggleViaje(id: string) {
    setViajesFieldError(null);
    setSelectedViajeIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
        return next;
      }
      const candidato = viajesTransportista.find((v) => v.id === id);
      if (!candidato) return prev;
      if (
        monedaSeleccionadaViajes &&
        monedaDeViaje(candidato) !== monedaSeleccionadaViajes
      ) {
        return prev;
      }
      next.add(id);
      return next;
    });
  }

  // Lista de viajes para el selector "por viaje puntual" de conceptos: mientras se
  // pueden agregar/quitar viajes, refleja la selección en vivo en vez del snapshot inicial.
  const viajesDisponiblesConceptos = useMemo<ViajeOpcionDraft[]>(() => {
    if (!canEditViajes) return viajesDisponibles;
    return viajesTransportista
      .filter((v) => selectedViajeIds.has(v.id))
      .map((v) => ({ id: v.id, numero: numeroVisibleViaje(v) }));
  }, [canEditViajes, viajesTransportista, selectedViajeIds, viajesDisponibles]);

  const descarte = useConfirmarDescarte(onClose);
  const { solicitarCierre } = descarte;

  useEffect(() => {
    function handler(e: KeyboardEvent) {
      if (e.key === "Escape" && !saving) solicitarCierre();
    }
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [solicitarCierre, saving]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (canEditDatos) {
      if (showFechaDesde && !periodoDesde) errs.periodoDesde = "Ingresá la fecha desde.";
      if (showFechaHasta && !periodoHasta) errs.periodoHasta = "Ingresá la fecha hasta.";
      if (showFechaDesde && showFechaHasta && periodoDesde && periodoHasta && periodoHasta < periodoDesde) {
        errs.periodoHasta =
          "La fecha hasta debe ser posterior o igual a desde.";
      }
      const pct = Number(comisionPct);
      if (comisionPct.trim() !== "" && (isNaN(pct) || pct < 0 || pct > 100)) {
        errs.comisionPct = "La comisión debe ser un número entre 0 y 100.";
      }
      const iva = Number(ivaPct);
      if (ivaPct.trim() !== "" && (isNaN(iva) || iva < 0 || iva > 100)) {
        errs.ivaPct = "El IVA debe ser un número entre 0 y 100.";
      }
    }
    const errsCbte = liquidacionManual ? validarComprobanteManual(cbteProveedor, true) : {};
    setCbteProveedorErrores(errsCbte);
    Object.assign(errs, errsCbte);
    if (conFechaComprobante && !fechaComprobante) {
      errs.fechaComprobante = "Ingresá la fecha del comprobante.";
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});
    if (canEditDatos && lineasLoading) {
      setError("Esperá a que terminen de cargar los conceptos.");
      return;
    }
    if (canEditViajes && viajesTransportistaLoading) {
      setError("Esperá a que terminen de cargar los viajes.");
      return;
    }
    if (canEditViajes && selectedViajeIds.size === 0) {
      setViajesFieldError("Seleccioná al menos un viaje.");
      return;
    }
    setViajesFieldError(null);
    if (canEditDatos) {
      const conceptosCheck = validateConceptosLineasDraft(conceptosLineas);
      if (!conceptosCheck.ok) {
        setConceptosIncomplete(conceptosCheck.indices);
        setError(conceptosCheck.message);
        return;
      }
      setConceptosIncomplete([]);
    }
    setSaving(true);
    setError(null);

    try {
      let nextComprobanteUrl: string | null | undefined = comprobanteUrl;
      if (showComprobante) {
        if (comprobanteFile) {
          nextComprobanteUrl = await uploadComprobante(
            () => getToken(),
            comprobanteFile,
            "facturacion",
          );
        }
      }

      const body: Record<string, unknown> = {};
      if (canEditDatos) {
        body.periodoDesde = periodoDesde;
        body.periodoHasta = periodoHasta;
        body.comisionPct = comisionPct.trim() !== "" ? Number(comisionPct) : 0;
        // Siempre enviar IVA explícito cuando se editan datos (incluye 0 = sin IVA).
        body.ivaPct =
          ivaPct.trim() !== "" ? Number(ivaPct) : (liq.ivaPct ?? 21);
        body.conceptosLineas = toConceptosLineasPayload(conceptosLineas);
        body.observaciones = observacionesFacturaPayload(observaciones);
        body.proveedorContrato = proveedorContrato?.trim() || null;
      }
      if (canEditViajes) {
        body.viajeIds = Array.from(selectedViajeIds);
      }
      if (showComprobante) {
        body.comprobanteUrl = nextComprobanteUrl ?? null;
        if (!liquidacionManual) {
          body.numeroComprobanteProveedor = numeroComprobanteProveedor.trim() || null;
          body.proveedorCbteFecha = fechaComprobante;
        }
      }
      if (liquidacionManual) {
        // El backend arma `numeroComprobanteProveedor` con tipo + punto de venta + número.
        Object.assign(body, payloadComprobanteLiquidacion(cbteProveedor));
      }

      const updated = await apiJson<LiquidacionConTransportista>(
        `/api/integracion-arca/liquidaciones/${encodeURIComponent(liq.id)}`,
        () => getToken(),
        { method: "PATCH", body: JSON.stringify(body) },
      );

      showToast("Liquidación actualizada", "success");
      onSaved({
        ...updated,
        transportista: updated.transportista ?? liq.transportista,
      });
    } catch (err) {
      setError(friendlyError(err, "liquidaciones"));
      showToast("No se pudo actualizar la liquidación", "error");
    } finally {
      setSaving(false);
    }
  }

  const transportistaNombre = liq.transportista?.nombre ?? liq.transportistaId;
  const cargandoDependencias =
    lineasLoading || (canEditViajes && viajesTransportistaLoading) || isFieldConfigLoading;

  return (
    <ViewModalShell
      ayuda="liquidacion-editar"
      title="Editar liquidación"
      onClose={saving ? () => {} : solicitarCierre}
      descarte={descarte}
      scrollBody
      maxWidthClass={canEditViajes ? "sm:max-w-4xl" : "sm:max-w-xl"}
      footer={
        <>
          <ErrorPieModal error={error} fieldErrors={erroresPie} />
          <button
            type="button"
            disabled={saving}
            onClick={solicitarCierre}
            className={viewModalBtnGhost}
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="liquidacion-edit-form"
            disabled={saving || cargandoDependencias}
            className={viewModalBtnPrimary}
          >
            {saving ? (
              <span className="inline-flex items-center gap-2">
                <Spinner className="h-3.5 w-3.5" />
                Guardando…
              </span>
            ) : cargandoDependencias ? (
              "Cargando…"
            ) : (
              "Guardar cambios"
            )}
          </button>
        </>
      }
    >
      <form
        id="liquidacion-edit-form"
        onSubmit={(e) => void handleSubmit(e)}
        className="space-y-5"
      >
        <div className="rounded border border-black/10 bg-vialto-mist px-4 py-3">
          <p className="text-xs uppercase tracking-[0.08em] text-vialto-steel">
            {tl.singular}
          </p>
          <p className="mt-1 text-sm font-medium text-vialto-charcoal">
            {transportistaNombre}
          </p>
          <p className="mt-2 text-xs text-vialto-steel">
            Bruto {fmtMoney(liq.bruto)} · Líquido {fmtMoney(liq.liquido)} ·{" "}
            {liq.cantViajes} viaje{liq.cantViajes !== 1 ? "s" : ""}
          </p>
        </div>

        {canEditDatos ? (
          <>
            {(showFechaDesde || showFechaHasta) && (
              <div className={`grid grid-cols-1 gap-4 ${showFechaDesde && showFechaHasta ? "sm:grid-cols-2" : ""}`}>
                {showFechaDesde && (
                  <div>
                    <label htmlFor="liq-periodo-desde" className={LABEL}>
                      Desde <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="liq-periodo-desde"
                      type="date"
                      value={periodoDesde}
                      onChange={(e) => setPeriodoDesde(e.target.value)}
                      disabled={saving}
                      className={`${INPUT} ${fieldErrors.periodoDesde ? "border-red-400" : ""}`}
                    />
                    {fieldErrors.periodoDesde && (
                      <p className="mt-1 text-xs font-medium text-red-600">
                        {fieldErrors.periodoDesde}
                      </p>
                    )}
                  </div>
                )}
                {showFechaHasta && (
                  <div>
                    <label htmlFor="liq-periodo-hasta" className={LABEL}>
                      Hasta <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="liq-periodo-hasta"
                      type="date"
                      value={periodoHasta}
                      min={periodoDesde || undefined}
                      onChange={(e) => setPeriodoHasta(e.target.value)}
                      disabled={saving}
                      className={`${INPUT} ${fieldErrors.periodoHasta ? "border-red-400" : ""}`}
                    />
                    {fieldErrors.periodoHasta && (
                      <p className="mt-1 text-xs font-medium text-red-600">
                        {fieldErrors.periodoHasta}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            {opcionesSelect && opcionesSelect.length > 0 && (
              <div>
                <label htmlFor="liq-proveedor-contrato" className={LABEL}>
                  Proveedor para contrato
                </label>
                <select
                  id="liq-proveedor-contrato"
                  value={proveedorContrato}
                  onChange={(e) => setProveedorContrato(e.target.value)}
                  disabled={saving}
                  className={INPUT}
                >
                  {ordenarAlfabetico(opcionesSelect, (opt) => opt).map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {canEditViajes && (
              <div>
                <p className={LABEL}>
                  Viajes incluidos <span className="text-red-500">*</span>
                  {selectedViajeIds.size > 0 && (
                    <span className="ml-1 normal-case text-vialto-charcoal">
                      ({selectedViajeIds.size} seleccionado
                      {selectedViajeIds.size !== 1 ? "s" : ""})
                    </span>
                  )}
                </p>
                <ViajesSeleccionTabla
                  viajes={viajesParaTabla}
                  selectedIds={Array.from(selectedViajeIds)}
                  onToggle={toggleViaje}
                  idSistemaHabilitado={idSistemaHabilitado}
                  idPropio1Habilitado={idPropio1Habilitado}
                  idPropio1Label={idPropio1Label}
                  idPropio2Habilitado={idPropio2Habilitado}
                  idPropio2Label={idPropio2Label}
                  renderMonto={(v, conMoneda) =>
                    fmtMontoViaje(
                      v.precioTransportistaExterno,
                      v.monedaPrecioTransportistaExterno,
                      conMoneda,
                    )
                  }
                  cantidadTarifa={{
                    unidad: unidadCantidadViajes(tenantEfectivo),
                    cantidadDe: (v) => v.cantidadTransportista,
                    renderTarifa: (v, conMoneda) =>
                      fmtMontoViaje(
                        v.precioUnitarioTransportista ?? null,
                        v.monedaPrecioTransportistaExterno,
                        conMoneda,
                      ),
                  }}
                  monedaDe={monedaDeViaje}
                  montoSinIva
                  ivaSubtotal={{
                    importeDe: (v) => v.precioTransportistaExterno,
                    ivaPctDe: (v) =>
                      v.precioTransportistaIvaIncluidoPct ||
                      (ivaPct.trim() !== "" ? Number(ivaPct) : 0),
                    formatMonto: (n, v, conMoneda) =>
                      fmtMontoViaje(n, v.monedaPrecioTransportistaExterno, conMoneda),
                  }}
                  disabledCheck={(v) => {
                    const moneda = monedaDeViaje(v);
                    const disabled =
                      monedaSeleccionadaViajes != null &&
                      moneda !== monedaSeleccionadaViajes;
                    return {
                      disabled,
                      title: disabled
                        ? `Este viaje está en ${moneda}. La liquidación ya tiene viajes en ${monedaSeleccionadaViajes}.`
                        : undefined,
                    };
                  }}
                  loading={viajesTransportistaLoading}
                  maxHeightClass="max-h-56"
                  emptyMessage={`No hay viajes disponibles para este ${tFrase}.`}
                />
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="liq-comision" className={LABEL}>
                  Comisión (%)
                </label>
                <input
                  id="liq-comision"
                  type="number"
                  min={0}
                  max={100}
                  step="0.01"
                  value={comisionPct}
                  onChange={(e) => setComisionPct(e.target.value)}
                  disabled={saving}
                  className={`${INPUT} ${fieldErrors.comisionPct ? "border-red-400" : ""}`}
                />
                {fieldErrors.comisionPct && (
                  <p className="mt-1 text-xs font-medium text-red-600">
                    {fieldErrors.comisionPct}
                  </p>
                )}
              </div>
              <div>
                <label
                  htmlFor="liq-iva"
                  className="flex items-center gap-1.5 text-xs font-[family-name:var(--font-ui)] uppercase tracking-[0.08em] text-vialto-steel mb-1"
                >
                  <span>IVA (%)</span>
                  <div className="group relative flex items-center">
                    <HelpCircle className="h-3.5 w-3.5 cursor-help text-vialto-steel transition-colors hover:text-vialto-charcoal" />
                    <div className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 w-max max-w-[260px] -translate-x-1/2 whitespace-normal rounded bg-vialto-charcoal px-2.5 py-1.5 text-[11px] normal-case leading-tight tracking-normal text-white opacity-0 transition-opacity group-hover:opacity-100">
                      {TEXTO_AYUDA_IVA_LIQUIDACION}
                      <span className="absolute left-1/2 top-full -mt-[1px] -translate-x-1/2 border-[5px] border-transparent border-t-vialto-charcoal"></span>
                    </div>
                  </div>
                </label>
                <input
                  id="liq-iva"
                  type="number"
                  min={0}
                  max={100}
                  step="0.01"
                  value={ivaPct}
                  onChange={(e) => setIvaPct(e.target.value)}
                  disabled={saving}
                  className={`${INPUT} ${fieldErrors.ivaPct ? "border-red-400" : ""}`}
                />
                <p className="mt-1 text-[11px] leading-snug text-vialto-steel">
                  Por defecto se aplica 21%. Para liquidar sin IVA ingresá 0.
                </p>
                {fieldErrors.ivaPct && (
                  <p className="mt-1 text-xs font-medium text-red-600">
                    {fieldErrors.ivaPct}
                  </p>
                )}
              </div>
            </div>

            <ConceptosLiquidacionLineasEditor
              getToken={getToken}
              lineas={conceptosLineas}
              viajesDisponibles={viajesDisponiblesConceptos}
              onChange={(next) => {
                setConceptosLineas(next);
                setConceptosIncomplete([]);
              }}
              disabled={saving || cargandoDependencias}
              incompleteIndices={conceptosIncomplete}
            />

            <FacturaObservacionesEditor
              observaciones={observaciones}
              onChange={setObservaciones}
              disabled={saving || cargandoDependencias}
              entidadLabel="liquidación"
              labelClassName={LABEL}
              inputClassName={INPUT}
            />
          </>
        ) : (
          <p className="text-sm text-vialto-steel">
            Los montos y el período de una liquidación emitida no se pueden
            modificar. Podés actualizar el comprobante adjunto.
          </p>
        )}

        {/* Archivo a la izquierda del número (o de la factura del transportista), como en
            Nueva factura. */}
        <div
          className={
            showComprobante
              ? "grid grid-cols-1 items-start gap-3 sm:grid-cols-[auto_minmax(0,1fr)]"
              : ""
          }
        >
        {showComprobante && (
          <div className="min-w-0 sm:max-w-[14rem]">
            <ComprobanteAdjuntoField
              file={comprobanteFile}
              existingUrl={comprobanteUrl}
              onFileChange={(file) => {
                setComprobanteFile(file);
                if (file) {
                  setComprobanteUrl(null);
                  autocompletarNumeroDesdeAdjunto(file);
                }
              }}
              onClearExisting={() => {
                setComprobanteUrl(null);
                setComprobanteFile(null);
              }}
              disabled={saving}
              label="Comprobante"
              labelClassName={LABEL}
            />
          </div>
        )}
        {liquidacionManual && (
          <div>
            <p className={LABEL}>Factura del {tFrase}</p>
            <ComprobanteManualFields
              value={cbteProveedor}
              onChange={(v) => {
                setCbteProveedor(v);
                setCbteProveedorErrores({});
              }}
              errores={cbteProveedorErrores}
              conFecha
              disabled={saving}
              labelClassName={LABEL}
              inputClassName={INPUT}
              className="grid grid-cols-1 gap-3 sm:grid-cols-2"
            />
          </div>
        )}

        {showComprobante && !liquidacionManual && (
          <div>
            <label htmlFor="liq-numero-comprobante-proveedor" className={LABEL}>
              Número de comprobante
            </label>
            <input
              id="liq-numero-comprobante-proveedor"
              type="text"
              maxLength={64}
              value={numeroComprobanteProveedor}
              onChange={(e) => setNumeroComprobanteProveedor(e.target.value)}
              placeholder="Ej. 0001-00001234"
              disabled={saving}
              className={INPUT}
            />
          </div>
        )}
        {conFechaComprobante && (
          <div className="grid gap-0.5">
            <label htmlFor="liq-fecha-comprobante-proveedor" className={LABEL}>
              Fecha del comprobante <span className="text-red-500">*</span>
            </label>
            <input
              id="liq-fecha-comprobante-proveedor"
              type="date"
              value={fechaComprobante}
              onChange={(e) => {
                setFechaComprobante(e.target.value);
                if (e.target.value && fieldErrors.fechaComprobante) {
                  const resto = { ...fieldErrors };
                  delete resto.fechaComprobante;
                  setFieldErrors(resto);
                }
              }}
              disabled={saving}
              className={conBordeError(INPUT, Boolean(fieldErrors.fechaComprobante))}
            />
            <FaltaCampo show={Boolean(fieldErrors.fechaComprobante)} />
          </div>
        )}
        </div>
      </form>
    </ViewModalShell>
  );
}
