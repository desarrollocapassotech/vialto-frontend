import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
  useCallback,
} from "react";
import { ErrorPieModal } from "@/components/shared/ErrorPieModal";
import { useConfirmarDescarte } from "@/hooks/useConfirmarDescarte";
import { ClienteSearchSelect } from "@/components/forms/MaestroSearchSelects";
import {
  FacturaTramosEditor,
  computeTotalesFacturaPorTramo,
  emptyFacturaTramoDraft,
  isFacturaTramoCompleto,
  toFacturaTramosPayload,
  validateFacturaTramosDraft,
  type FacturaTramoDraft,
} from "@/components/facturacion/FacturaTramosEditor";
import { ComprobanteAdjuntoField } from "@/components/shared/ComprobanteAdjuntoField";
import {
  FacturaObservacionesEditor,
  observacionesFacturaPayload,
} from "@/components/facturacion/FacturaObservacionesEditor";
import {
  ViajesSeleccionTabla,
  type CantidadTarifaColumnas,
  type IvaSubtotalColumnas,
} from "@/components/shared/ViajesSeleccionTabla";
import { Spinner } from "@/components/ui/Spinner";
import { AmbienteTestBadge } from "@/components/liquidaciones/AmbienteTestBadge";
import {
  formatViajeImporteForListado,
  monedaUnicaDeViajes,
  textoImporteFacturaSeleccion,
  textoMontoFacturarListado,
} from "@/lib/viajesFlota";
import { formatCurrencyArFromNumber, normalizeViajeMoneda } from "@/lib/currencyMask";
import {
  computeFacturaTotalesFromBases,
  importeNetoViajeParaFactura,
} from "@/lib/facturaTotales";
import { hoyArgentinaIso, vencimientoPorDefecto } from "@/lib/facturaFechaEmision";
import { esNumeroInterno } from "@/lib/numeroInterno";
import {
  conceptoDraftDesde,
  conceptosIncompletos,
  conceptosValidos,
  sincronizarConceptosConViajes,
  type FacturaConceptoDraft,
} from "@/lib/facturaConceptos";
import { FacturaConceptosEditor } from "@/components/facturacion/FacturaConceptosEditor";
import {
  numeroActualComprobanteManual,
  useAutocompletarNumeroComprobante,
} from "@/hooks/useAutocompletarNumeroComprobante";
import {
  comprobanteManualDraftDesde,
  emptyComprobanteManualDraft,
  numeroDesdeComprobanteManual,
  payloadComprobanteFactura,
  validarComprobanteManual,
  type ComprobanteManualDraft,
  type ComprobanteManualErrores,
} from "@/lib/comprobanteManual";
import { ComprobanteManualFields } from "@/components/shared/ComprobanteManualFields";
import type { Cliente, Factura, Viaje } from "@/types/api";
import { AyudaTarjeta } from "@/components/ayuda/AyudaTarjeta";

const ESTADO_LABEL: Record<string, string> = {
  borrador: "BORRADOR",
  esperando_afip: "ESPERANDO AFIP",
  facturado: "FACTURADO",
  error_afip: "ERROR DE AFIP",
  anulado: "ANULADO",
};

/** Badge adicional de cobro — se muestra junto al de ciclo de vida, nunca lo reemplaza. */
const COBRADO_BADGE_CLASS = "bg-emerald-200 text-emerald-950 border-emerald-600/90";
const VENCIDA_BADGE_CLASS = "bg-orange-100 text-orange-950 border-orange-400/80";

const ESTADO_BADGE: Record<string, string> = {
  borrador: "bg-zinc-100 text-zinc-800 border-zinc-300/90",
  esperando_afip: "bg-amber-50 text-amber-950 border-amber-200/95",
  facturado: "bg-emerald-100 text-emerald-950 border-emerald-500/80",
  error_afip: "bg-red-100 text-red-950 border-red-400/80",
  anulado: "bg-gray-100 text-gray-500 border-gray-300/80 line-through",
};

export type FacturaDraft = {
  numero: string;
  /** Siempre "cliente" — el pago a transportistas externos se gestiona en Liquidaciones, no como Factura. */
  tipo: "cliente";
  clienteId: string;
  transportistaId: string;
  viajeIds: string[];
  fechaEmision: string;
  fechaVencimiento: string;
  ivaPct: string;
  facturarPorTramo: boolean;
  tramos: FacturaTramoDraft[];
  /** Observaciones de la factura (texto sin importe, van en el PDF debajo de los viajes). */
  observaciones: string[];
  /** Conceptos que se suman además de los viajes (precargados con los gastos de los viajes). */
  conceptos?: FacturaConceptoDraft[];
  /** Letra AFIP elegida al facturar desde un viaje (A o B). */
  letraComprobante?: "a" | "b" | null;
  /** URL ya guardada (edición) o vacía si se quitó. */
  comprobanteUrl: string | null;
  /** Archivo local pendiente de subir. */
  comprobanteFile: File | null;
  /** Empresa con ARCA: factura hecha por fuera del sistema (no se emite; número + adjunto). */
  manual?: boolean;
  /** Factura manual: tipo + punto de venta + número por separado (obligatorios, Libro IVA). */
  comprobanteManual?: ComprobanteManualDraft;
  /**
   * Número interno ("Comprobante interno"): en el alta lo asigna el backend; en la edición
   * es el `INT-…` ya guardado. No lleva tipo/punto de venta por separado.
   */
  numeroInterno?: boolean;
};

export function comprobanteManualDeDraft(draft: FacturaDraft): ComprobanteManualDraft {
  return draft.comprobanteManual ?? emptyComprobanteManualDraft();
}

/**
 * Errores del comprobante de una factura manual (vacío si no es manual o está completo).
 * Solo existe en empresas con ARCA: `draft.manual` nunca es true sin ARCA.
 */
export function erroresComprobanteFacturaManual(
  draft: FacturaDraft,
): ComprobanteManualErrores {
  return draft.manual && !draft.numeroInterno
    ? validarComprobanteManual(comprobanteManualDeDraft(draft), false)
    : {};
}

// Hoy en Argentina, no en UTC (desde las 21 h el UTC ya es el día siguiente).
const todayIso = hoyArgentinaIso;

function isoToDate(iso: string | null | undefined) {
  if (!iso) return "";
  return iso.slice(0, 10);
}

export function emptyFacturaDraft(): FacturaDraft {
  return {
    numero: "",
    tipo: "cliente",
    clienteId: "",
    transportistaId: "",
    viajeIds: [],
    fechaEmision: todayIso(),
    fechaVencimiento: vencimientoPorDefecto(todayIso()),
    ivaPct: "21",
    facturarPorTramo: false,
    tramos: [],
    observaciones: [],
    conceptos: [],
    letraComprobante: null,
    comprobanteUrl: null,
    comprobanteFile: null,
    comprobanteManual: emptyComprobanteManualDraft(),
  };
}

/** Filtra tramos huérfanos al cambiar los viajes vinculados. */
export function filterFacturaTramosByViajeIds(
  tramos: FacturaTramoDraft[],
  viajeIds: string[],
): FacturaTramoDraft[] {
  const allowed = new Set(viajeIds);
  return tramos.filter((t) => !t.viajeId || allowed.has(t.viajeId));
}

export function validateFacturaDraftTramos(
  draft: FacturaDraft,
): { ok: true } | { ok: false; message: string; indices: number[] } {
  if (!draft.facturarPorTramo) return { ok: true };
  return validateFacturaTramosDraft(draft.tramos, draft.viajeIds);
}

/** Payload para POST/PATCH de factura a partir del draft del formulario (crear y editar). */
export function facturaPayloadFromDraft(
  draft: FacturaDraft,
  comprobanteUrl?: string | null,
) {
  // Campo de IVA vacío = 0% (no el default del backend).
  const ivaN = draft.ivaPct.trim() !== "" ? Number(draft.ivaPct) : 0;
  const facturarPorTramo =
    draft.facturarPorTramo && draft.viajeIds.length > 0;
  const base: Record<string, unknown> = {
    numero: draft.numero.trim() || undefined,
    tipo: "cliente",
    viajeIds: draft.viajeIds,
    fechaEmision: draft.fechaEmision,
    fechaVencimiento: draft.fechaVencimiento || undefined,
    ivaPct: ivaN,
    facturarPorTramo,
    tramos: facturarPorTramo
      ? toFacturaTramosPayload(draft.tramos)
      : [],
    observaciones: observacionesFacturaPayload(draft.observaciones ?? []),
    conceptos: conceptosValidos(draft.conceptos ?? [], ivaN),
  };
  if (comprobanteUrl !== undefined) {
    base.comprobanteUrl = comprobanteUrl ?? "";
  }
  if (draft.numeroInterno) {
    // Alta: el backend asigna el número. Edición: se conserva el `INT-…` guardado.
    if (draft.numero.trim()) base.numero = draft.numero.trim();
    else {
      delete base.numero;
      base.numeroAutomatico = true;
    }
    if (draft.manual) base.manual = true;
  } else if (draft.manual) {
    base.manual = true;
    // El backend arma `numero` con estos tres campos.
    const cbte = comprobanteManualDeDraft(draft);
    Object.assign(base, payloadComprobanteFactura(cbte), {
      numero: numeroDesdeComprobanteManual(cbte) || undefined,
    });
  }
  return {
    ...base,
    clienteId: draft.clienteId || undefined,
    transportistaId: undefined,
  };
}

export function facturaToEditDraft(f: Factura): FacturaDraft {
  const ivaPct = f.ivaPct != null ? String(f.ivaPct) : "21";
  const ivaDefault = f.ivaPct ?? 21;
  const tramos: FacturaTramoDraft[] = (f.tramos ?? [])
    .slice()
    .sort((a, b) => a.orden - b.orden)
    .map((t) => ({
      viajeId: t.viajeId,
      detalle: t.detalle,
      monto: t.monto,
      montoStr: t.monto > 0 ? formatCurrencyArFromNumber(t.monto) : "",
      ivaPct: t.ivaPct,
      ivaPctStr: String(t.ivaPct),
    }));
  return {
    numero: f.numero ?? "",
    tipo: f.tipo,
    clienteId: f.clienteId ?? "",
    transportistaId: f.transportistaId ?? "",
    viajeIds: f.viajeIds,
    fechaEmision: isoToDate(f.fechaEmision),
    fechaVencimiento: isoToDate(f.fechaVencimiento),
    ivaPct,
    facturarPorTramo: Boolean(f.facturarPorTramo),
    tramos:
      f.facturarPorTramo && tramos.length > 0
        ? tramos
        : f.facturarPorTramo
          ? [emptyFacturaTramoDraft(ivaDefault)]
          : [],
    observaciones: f.observaciones ?? [],
    conceptos: (f.conceptos ?? []).map(conceptoDraftDesde),
    comprobanteUrl: f.comprobanteUrl ?? null,
    comprobanteFile: null,
    manual: Boolean(f.manual),
    numeroInterno: esNumeroInterno(f.numero),
    comprobanteManual: comprobanteManualDraftDesde({
      cbteTipo: f.manualCbteTipo,
      ptoVenta: f.manualPtoVenta,
      cbteNro: f.manualCbteNro,
      numero: f.numero,
    }),
  };
}

/**
 * Empresa con ARCA: tilde para registrar una factura hecha por fuera del sistema. Con el
 * tilde el formulario queda como en una empresa sin ARCA (número + comprobante adjunto)
 * y la factura no se emite.
 */
export function FacturaManualCheckbox({
  checked,
  disabled,
  onChange,
}: {
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="mb-4 space-y-1.5">
      <label className="inline-flex items-center gap-2 text-sm text-vialto-charcoal">
        <input
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          className="h-4 w-4 border-black/20"
        />
        Factura hecha por fuera del sistema
      </label>
      {checked && (
        <p className="rounded border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900">
          No se emite en ARCA: la factura queda registrada como facturada. Cargá su número y
          adjuntá el comprobante.
        </p>
      )}
    </div>
  );
}

function fmtTotalesMoney(n: number) {
  return `$${n.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Neto (sin IVA) + total con IVA para modo simple o por tramo. */
export function FacturaTotalesPreview({
  draft,
  viajes,
}: {
  draft: FacturaDraft;
  viajes: Viaje[];
}) {
  const ivaN = draft.ivaPct.trim() !== "" ? Number(draft.ivaPct) : 0;
  const pct = Number.isFinite(ivaN) ? ivaN : 0;
  // Conceptos además de los viajes: cada uno con su IVA.
  const conceptos = conceptosValidos(draft.conceptos ?? [], pct);
  const totalesViajes = (() => {
    if (draft.facturarPorTramo && draft.viajeIds.length > 0) {
      return computeTotalesFacturaPorTramo(draft.viajeIds, viajes, draft.tramos, pct);
    }
    const neto =
      draft.viajeIds.length > 0
        ? draft.viajeIds.reduce((sum, id) => {
            const v = viajes.find((x) => x.id === id);
            return sum + (v ? importeNetoViajeParaFactura(v) : 0);
          }, 0)
        : 0;
    return computeFacturaTotalesFromBases([{ importe: neto, ivaPct: pct }]);
  })();
  const totalesConceptos = computeFacturaTotalesFromBases(
    conceptos.map((c) => ({ importe: c.importe, ivaPct: c.ivaPct })),
  );
  const totales = {
    neto: totalesViajes.neto + totalesConceptos.neto,
    total: totalesViajes.total + totalesConceptos.total,
  };

  if (totales.neto <= 0 && totales.total <= 0) return null;

  return (
    <div className="mt-3 space-y-1 text-xs text-right text-vialto-steel">
      <p>
        Neto (sin IVA):{" "}
        <span className="font-medium tabular-nums text-vialto-charcoal">
          {fmtTotalesMoney(totales.neto)}
        </span>
      </p>
      <p>
        Total con IVA:{" "}
        <span className="font-medium tabular-nums text-vialto-charcoal">
          {fmtTotalesMoney(totales.total)}
        </span>
      </p>
    </div>
  );
}

const clienteInputClass =
  "h-9 w-full border border-black/15 bg-white px-2 text-sm";

const compactInputClass =
  "h-8 w-full border border-black/15 bg-white px-2 text-sm";

const compactLabelClass =
  "text-[10px] font-[family-name:var(--font-ui)] uppercase tracking-[0.18em] text-vialto-steel";

function FacturaContraparteField({
  clienteId,
  clientes,
  onClienteChange,
  compact = false,
}: {
  clienteId: string;
  clientes: Cliente[];
  onClienteChange: (id: string) => void;
  compact?: boolean;
}) {
  const labelClass = compact
    ? compactLabelClass
    : "text-sm font-[family-name:var(--font-ui)] uppercase tracking-[0.08em] text-vialto-steel";
  const inputClass = compact ? compactInputClass : clienteInputClass;

  return (
    <div className="flex flex-col gap-1">
      <label className={labelClass}>Cliente</label>
      <ClienteSearchSelect
        clientes={clientes}
        value={clienteId}
        onChange={onClienteChange}
        inputClassName={inputClass}
        allowEmptyValue
        emptyListChoiceLabel="— Sin cliente —"
        placeholderCerrado="— Sin cliente —"
        aria-label="Cliente"
      />
    </div>
  );
}

// ─── viajes vinculados editor ─────────────────────────────────────────────────

export function ViajesVinculadosEditor({
  viajes,
  disponibles,
  selected,
  onChange,
  loading,
  clienteId,
  viajesTablaFillHeight = false,
  idSistemaHabilitado = true,
  idPropio1Habilitado = true,
  idPropio1Label = "ID personalizado",
  idPropio2Habilitado = false,
  idPropio2Label = "ID Propio 2",
  unidadCantidad = "TN",
  ivaPct,
  tramos,
}: {
  viajes: Viaje[];
  disponibles: Viaje[];
  selected: string[];
  onChange: (ids: string[]) => void;
  loading?: boolean;
  clienteId: string;
  viajesTablaFillHeight?: boolean;
  /** true = el tenant muestra la columna dedicada "ID Sistema" (default true). */
  idSistemaHabilitado?: boolean;
  idPropio1Habilitado?: boolean;
  /** Label configurable de la columna "ID Propio 1". */
  idPropio1Label?: string;
  /** true = el tenant habilitó "ID Propio 2" — muestra una columna adicional en la tabla de selección. */
  idPropio2Habilitado?: boolean;
  /** Label configurable de la columna "ID Propio 2". */
  idPropio2Label?: string;
  /** Encabezado de la columna de cantidad ("TN"/"UD", ver `unidadCantidadViajes`). */
  unidadCantidad?: string;
  /** % de IVA de la factura: con él la tabla suma las columnas IVA y Subtotal. */
  ivaPct?: number;
  /** Tramos de "Facturar por tramo" (solo si está tildado): esos viajes muestran el total de sus tramos. */
  tramos?: FacturaTramoDraft[];
}) {
  const showContraparteHint = !clienteId.trim();
  const tramosCompletos = (tramos ?? []).filter(isFacturaTramoCompleto);
  const ivaSubtotal: IvaSubtotalColumnas<Viaje> | undefined =
    ivaPct == null
      ? undefined
      : {
          importeDe: (v) =>
            (v.cantidadFactura != null && v.precioUnitarioFactura != null) || v.monto != null
              ? importeNetoViajeParaFactura(v)
              : null,
          ivaPctDe: () => ivaPct,
          formatMonto: (n, v, conMoneda) => formatViajeImporteForListado(n, v.monedaMonto, conMoneda),
          tramosDe: (v) =>
            selected.includes(v.id) ? tramosCompletos.filter((t) => t.viajeId === v.id) : null,
        };
  const cantidadTarifa: CantidadTarifaColumnas<Viaje> = {
    unidad: unidadCantidad,
    cantidadDe: (v) => v.cantidadFactura,
    renderTarifa: (v, conMoneda) =>
      v.precioUnitarioFactura == null
        ? "—"
        : formatViajeImporteForListado(v.precioUnitarioFactura, v.monedaMonto, conMoneda),
  };

  // Candidatos filtrados + los ya seleccionados que hayan quedado fuera del filtro actual.
  const pool = useMemo(() => {
    const porId = new Map<string, Viaje>();
    for (const v of disponibles) porId.set(v.id, v);
    for (const id of selected) {
      if (!porId.has(id)) {
        const v = viajes.find((x) => x.id === id);
        if (v) porId.set(id, v);
      }
    }
    return Array.from(porId.values());
  }, [disponibles, selected, viajes]);

  function toggle(id: string) {
    onChange(
      selected.includes(id)
        ? selected.filter((x) => x !== id)
        : [...selected, id],
    );
  }

  if (showContraparteHint) {
    return (
      <p className="text-[11px] text-vialto-steel">
        Elegí un cliente para poder vincular viajes.
      </p>
    );
  }

  if (viajesTablaFillHeight) {
    return (
      <div className="flex h-full min-h-0 flex-col">
        <ViajesSeleccionTabla
          viajes={pool}
          selectedIds={selected}
          onToggle={toggle}
          montoSinIva
          renderMonto={(v, conMoneda) => textoMontoFacturarListado(v, conMoneda)}
          monedaDe={(v) => normalizeViajeMoneda(v.monedaMonto)}
          cantidadTarifa={cantidadTarifa}
          ivaSubtotal={ivaSubtotal}
          loading={loading}
          fillHeight
          emptyMessage="No hay viajes disponibles para vincular."
          idSistemaHabilitado={idSistemaHabilitado}
          idPropio1Habilitado={idPropio1Habilitado}
          idPropio1Label={idPropio1Label}
          idPropio2Habilitado={idPropio2Habilitado}
          idPropio2Label={idPropio2Label}
        />
      </div>
    );
  }

  return (
    <ViajesSeleccionTabla
      viajes={pool}
      selectedIds={selected}
      onToggle={toggle}
      montoSinIva
      renderMonto={(v, conMoneda) => textoMontoFacturarListado(v, conMoneda)}
      monedaDe={(v) => normalizeViajeMoneda(v.monedaMonto)}
      cantidadTarifa={cantidadTarifa}
      ivaSubtotal={ivaSubtotal}
      loading={loading}
      maxHeightClass="max-h-72"
      emptyMessage="No hay viajes disponibles para vincular."
      idSistemaHabilitado={idSistemaHabilitado}
      idPropio1Habilitado={idPropio1Habilitado}
      idPropio1Label={idPropio1Label}
      idPropio2Habilitado={idPropio2Habilitado}
      idPropio2Label={idPropio2Label}
    />
  );
}

// ─── shared hook ─────────────────────────────────────────────────────────────

function useEscapeKey(active: boolean, disabled: boolean, onClose: () => void) {
  const handler = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape" && !disabled) {
        e.preventDefault();
        onClose();
      }
    },
    [disabled, onClose],
  );
  useEffect(() => {
    if (!active) return;
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [active, handler]);
}

// ─── create modal ─────────────────────────────────────────────────────────────

// ─── edit modal ───────────────────────────────────────────────────────────────

export type FacturaEditModalProps = {
  open: boolean;
  draft: FacturaDraft;
  setDraft: Dispatch<SetStateAction<FacturaDraft | null>>;
  snapshotFactura: Factura;
  clientes: Cliente[];
  /** Listado completo de viajes (para sumar importes de los seleccionados). */
  viajes: Viaje[];
  /** Viajes mostrados en los checkboxes (filtrados por cliente/tipo/edición). */
  viajesEdicion: Viaje[];
  viajesLoading: boolean;
  onClose: () => void;
  onSave: () => void;
  saving: boolean;
  error: string | null;
  showComprobanteAdjunto?: boolean;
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
  /** Encabezado de la columna de cantidad ("TN"/"UD", ver `unidadCantidadViajes`). */
  unidadCantidad?: string;
  /**
   * Tenant con ARCA: el número lo asigna AFIP al emitir, no se edita a mano. Excepción:
   * factura manual (`draft.manual`), que se edita como sin ARCA.
   */
  hasArca?: boolean;
};

export function FacturaEditModal({
  open,
  draft,
  setDraft,
  snapshotFactura,
  clientes,
  viajes,
  viajesEdicion,
  viajesLoading,
  onClose,
  onSave,
  saving,
  error,
  hasArca = false,
  showComprobanteAdjunto = false,
  idSistemaHabilitado = true,
  idPropio1Habilitado = true,
  idPropio1Label = "ID personalizado",
  idPropio2Habilitado = false,
  idPropio2Label = "ID Propio 2",
  unidadCantidad = "TN",
}: FacturaEditModalProps) {
  const descarte = useConfirmarDescarte(onClose, open);
  useEscapeKey(open, saving, descarte.solicitarCierre);
  const [tramosIncomplete, setTramosIncomplete] = useState<number[]>([]);
  const [tramosLocalError, setTramosLocalError] = useState<string | null>(null);
  const [cbteManualErrores, setCbteManualErrores] = useState<ComprobanteManualErrores>({});
  const [conceptosIncompletosIdx, setConceptosIncompletos] = useState<number[]>([]);
  // Factura de ARCA adjunta: completa el número (o tipo + punto de venta + número en una
  // factura manual) leyéndolo del archivo. Draft vigente en un ref (la lectura es async).
  const autocompletarNumero = useAutocompletarNumeroComprobante();
  const draftRef = useRef(draft);
  draftRef.current = draft;
  function autocompletarNumeroDesdeAdjunto(file: File) {
    void autocompletarNumero(file, {
      vigente: () =>
        draftRef.current?.comprobanteFile === file && !draftRef.current?.numeroInterno,
      numeroActual: () => {
        const d = draftRef.current;
        if (!d) return "";
        if (!d.manual) return d.numero;
        const cbte = comprobanteManualDeDraft(d);
        return numeroActualComprobanteManual(cbte, numeroDesdeComprobanteManual(cbte));
      },
      aplicar: (leido, numero) => {
        const d = draftRef.current;
        if (!d) return;
        if (d.manual) {
          setDraft((prev) =>
            prev
              ? {
                  ...prev,
                  comprobanteManual: {
                    ...comprobanteManualDeDraft(prev),
                    cbteTipo: String(leido.cbteTipo),
                    ptoVenta: String(leido.ptoVenta),
                    cbteNro: String(leido.cbteNro),
                  },
                }
              : prev,
          );
          setCbteManualErrores({});
        } else {
          setDraft((prev) => (prev ? { ...prev, numero } : prev));
        }
      },
    });
  }

  useEffect(() => {
    if (!open) {
      setTramosIncomplete([]);
      setTramosLocalError(null);
    }
  }, [open]);

  const allowedClienteIds = useMemo(() => {
    if (draft.viajeIds.length === 0) return null;
    
    const activeTrips = viajes.filter(v => draft.viajeIds.includes(v.id));
    const ids = new Set<string>();
    activeTrips.forEach(v => {
      ids.add(v.clienteId);
      v.clientesViaje?.forEach(cv => ids.add(cv.clienteId));
    });
    return ids;
  }, [draft.viajeIds, viajes]);

  const filteredClientes = useMemo(() => {
    if (!allowedClienteIds) return clientes;
    return clientes.filter(c => allowedClienteIds.has(c.id));
  }, [clientes, allowedClienteIds]);

  const derivedViajes = useMemo(() => {
    return viajes.map(v => {
      if (draft.clienteId && v.clientesViaje) {
        const vc = v.clientesViaje.find(x => x.clienteId === draft.clienteId);
        if (vc) {
          return {
            ...v,
            monto: vc.monto,
            cantidadFactura: vc.cantidad,
            precioUnitarioFactura: vc.precioUnitario,
            monedaMonto: vc.monedaMonto,
            destinosViaje: vc.destinosCliente,
            origen: vc.origen,
            destino: vc.destino,
          };
        }
      }
      return v;
    });
  }, [viajes, draft.clienteId]);

  const derivedViajesEdicion = useMemo(() => {
    return viajesEdicion.map(v => {
      if (draft.clienteId && v.clientesViaje) {
        const vc = v.clientesViaje.find(x => x.clienteId === draft.clienteId);
        if (vc) {
          return {
            ...v,
            monto: vc.monto,
            cantidadFactura: vc.cantidad,
            precioUnitarioFactura: vc.precioUnitario,
            monedaMonto: vc.monedaMonto,
            destinosViaje: vc.destinosCliente,
            origen: vc.origen,
            destino: vc.destino,
          };
        }
      }
      return v;
    });
  }, [viajesEdicion, draft.clienteId]);

  if (!open) return null;

  function patch(p: Partial<FacturaDraft>) {
    setDraft((prev) => (prev ? { ...prev, ...p } : prev));
  }

  /** IVA con el que entran los conceptos (los gastos precargados y los nuevos). */
  const ivaDraft = draft.ivaPct.trim() !== "" ? Number(draft.ivaPct) : 0;
  const ivaPctConceptos = Number.isFinite(ivaDraft) ? ivaDraft : 21;

  function patchViajeIds(ids: string[]) {
    const tramos = filterFacturaTramosByViajeIds(draft.tramos, ids);
    const facturarPorTramo =
      ids.length === 0 ? false : draft.facturarPorTramo;
    patch({
      viajeIds: ids,
      facturarPorTramo,
      tramos: facturarPorTramo ? tramos : [],
      // Los gastos de los viajes que se agregan entran como conceptos; los de los quitados se van.
      conceptos: sincronizarConceptosConViajes(
        draft.conceptos ?? [],
        draft.viajeIds,
        ids,
        derivedViajes,
        draft.clienteId,
        ivaPctConceptos,
      ),
    });
    setTramosIncomplete([]);
    setConceptosIncompletos([]);
    setTramosLocalError(null);
  }

  function handleToggleFacturarPorTramo(checked: boolean) {
    const ivaDefault =
      draft.ivaPct.trim() !== "" ? Number(draft.ivaPct) : 0;
    patch({
      facturarPorTramo: checked,
      tramos: checked
        ? draft.tramos.length > 0
          ? draft.tramos
          : [emptyFacturaTramoDraft(Number.isFinite(ivaDefault) ? ivaDefault : 21)]
        : [],
    });
    setTramosIncomplete([]);
    setTramosLocalError(null);
  }

  function handleSave() {
    const errsCbte = erroresComprobanteFacturaManual(draft);
    setCbteManualErrores(errsCbte);
    const primerErrorCbte = Object.values(errsCbte)[0];
    if (primerErrorCbte) {
      setTramosLocalError(primerErrorCbte);
      return;
    }
    const check = validateFacturaDraftTramos(draft);
    if (!check.ok) {
      setTramosIncomplete(check.indices);
      setTramosLocalError(check.message);
      return;
    }
    // Conceptos a medio cargar (los renglones vacíos se descartan al guardar).
    const incompletos = conceptosIncompletos(draft.conceptos ?? [], ivaPctConceptos);
    setConceptosIncompletos(incompletos);
    if (incompletos.length > 0) {
      setTramosLocalError("Completá el concepto, la cantidad y el monto unitario en los conceptos marcados.");
      return;
    }
    setTramosIncomplete([]);
    setTramosLocalError(null);
    onSave();
  }

  const ivaLabel = draft.facturarPorTramo
    ? "IVA (%) viajes sin tramo"
    : "IVA (%)";
  const displayError = tramosLocalError || error;
  // Factura manual (hecha por fuera del sistema): número y adjunto, como sin ARCA.
  const conArca = hasArca && !draft.manual;

  return (
    <div
      className="fixed inset-0 z-[110] flex items-stretch justify-center sm:items-center sm:p-4 md:p-6"
      role="presentation"
    >
      <div className="absolute inset-0 bg-black/40" aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="factura-edit-modal-title"
        className="relative flex h-full max-h-[100dvh] w-full max-w-[min(90rem,calc(100vw-1rem))] flex-col overflow-hidden bg-white shadow-2xl sm:h-auto sm:max-h-[92vh] sm:rounded-lg sm:border sm:border-black/15"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-black/10 px-4 py-4 sm:px-6">
          <div className="min-w-0">
            <div className="flex min-w-0 items-center gap-1">
              <h2
                id="factura-edit-modal-title"
                className="truncate text-base font-semibold text-vialto-charcoal"
              >
                Editar factura {draft.numero}
              </h2>
              <AyudaTarjeta id="factura-editar" />
            </div>
            <p className="mt-1 text-xs text-vialto-steel">
              Estado de cobro según los viajes vinculados. Los demás datos se
              guardan al confirmar.
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-1">
              <span
                className={[
                  "inline-block rounded border px-2 py-0.5 text-xs font-medium",
                  ESTADO_BADGE[snapshotFactura.estado] ?? "",
                ].join(" ")}
              >
                {ESTADO_LABEL[snapshotFactura.estado] ?? snapshotFactura.estado}
              </span>
              {snapshotFactura.cobrado ? (
                <span
                  className={[
                    "inline-block rounded border px-2 py-0.5 text-xs font-medium",
                    COBRADO_BADGE_CLASS,
                  ].join(" ")}
                >
                  COBRADO
                </span>
              ) : snapshotFactura.vencida ? (
                <span
                  className={[
                    "inline-block rounded border px-2 py-0.5 text-xs font-medium",
                    VENCIDA_BADGE_CLASS,
                  ].join(" ")}
                >
                  VENCIDA
                </span>
              ) : null}
              <AmbienteTestBadge ambiente={snapshotFactura.ambiente} />
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={descarte.solicitarCierre}
            className="inline-flex h-9 shrink-0 items-center justify-center border border-black/15 bg-white px-3 text-sm text-vialto-steel hover:bg-vialto-mist disabled:opacity-50"
            aria-label="Cerrar"
          >
            ✕
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {/* Borrador con ARCA: se puede pasar a factura hecha por fuera del sistema. */}
          {hasArca && !snapshotFactura.manual && (
            <FacturaManualCheckbox
              checked={Boolean(draft.manual)}
              disabled={saving}
              onChange={(manual) => patch({ manual })}
            />
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Mismo orden que Nueva factura: cliente + fechas · archivo + número + IVA. */}
            <div className="col-span-full grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
              <div className="sm:col-span-2 lg:col-span-1">
                <FacturaContraparteField
                  clienteId={draft.clienteId}
                  clientes={filteredClientes}
                  onClienteChange={(id) =>
                    patch({
                      clienteId: id,
                      viajeIds: [],
                      facturarPorTramo: false,
                      tramos: [],
                      // Sin viajes se van sus gastos; quedan los conceptos cargados a mano.
                      conceptos: (draft.conceptos ?? []).filter((c) => !c.viajeId),
                    })
                  }
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-sm font-[family-name:var(--font-ui)] uppercase tracking-[0.08em] text-vialto-steel">
                  Fecha de emisión <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  value={draft.fechaEmision}
                  onChange={(e) => patch({ fechaEmision: e.target.value })}
                  className="h-9 border border-black/20 bg-white px-3 text-sm"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-sm font-[family-name:var(--font-ui)] uppercase tracking-[0.08em] text-vialto-steel">
                  Fecha de vencimiento
                </label>
                <input
                  type="date"
                  value={draft.fechaVencimiento}
                  onChange={(e) => patch({ fechaVencimiento: e.target.value })}
                  className="h-9 border border-black/20 bg-white px-3 text-sm"
                />
              </div>
            </div>

            <div
              className={`col-span-full grid grid-cols-1 items-start gap-4 ${
                showComprobanteAdjunto
                  ? conArca
                    ? "sm:grid-cols-[auto_minmax(0,12rem)]"
                    : "sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,12rem)]"
                  : conArca
                    ? "sm:grid-cols-[minmax(0,12rem)]"
                    : "sm:grid-cols-[minmax(0,1fr)_minmax(0,12rem)]"
              }`}
            >
              {showComprobanteAdjunto && (
                <div className="min-w-0 sm:max-w-[16rem]">
                  <ComprobanteAdjuntoField
                    file={draft.comprobanteFile}
                    existingUrl={draft.comprobanteUrl}
                    onFileChange={(file) => {
                      patch(
                        file
                          ? { comprobanteFile: file, comprobanteUrl: null }
                          : { comprobanteFile: null },
                      );
                      if (file) autocompletarNumeroDesdeAdjunto(file);
                    }}
                    onClearExisting={() =>
                      patch({ comprobanteUrl: null, comprobanteFile: null })
                    }
                    disabled={saving}
                  />
                </div>
              )}
              {draft.manual && !draft.numeroInterno ? (
                <ComprobanteManualFields
                  value={comprobanteManualDeDraft(draft)}
                  onChange={(comprobanteManual) => patch({ comprobanteManual })}
                  errores={cbteManualErrores}
                  disabled={saving}
                  labelClassName="text-sm font-[family-name:var(--font-ui)] uppercase tracking-[0.08em] text-vialto-steel"
                  inputClassName="h-9 w-full border border-black/20 bg-white px-3 text-sm"
                  className="grid grid-cols-1 gap-4 sm:grid-cols-3"
                />
              ) : (
                !conArca && (
                  <div className="flex flex-col gap-1">
                    <label className="text-sm font-[family-name:var(--font-ui)] uppercase tracking-[0.08em] text-vialto-steel">
                      Número de comprobante
                    </label>
                    {/* Número interno: lo asignó el sistema, no se edita. */}
                    <input
                      type="text"
                      value={draft.numero}
                      readOnly={draft.numeroInterno}
                      title={draft.numeroInterno ? "Numeración interna" : undefined}
                      onChange={(e) => patch({ numero: e.target.value })}
                      placeholder="0001-00000001"
                      className={
                        draft.numeroInterno
                          ? "h-9 cursor-default border border-dashed border-black/20 bg-vialto-mist/60 px-3 text-sm tabular-nums text-vialto-steel"
                          : "h-9 border border-black/20 bg-white px-3 text-sm"
                      }
                    />
                  </div>
                )
              )}
              <div className="flex flex-col gap-1">
                <label className="text-sm font-[family-name:var(--font-ui)] uppercase tracking-[0.08em] text-vialto-steel">
                  {ivaLabel}
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={draft.ivaPct}
                  onChange={(e) => patch({ ivaPct: e.target.value })}
                  placeholder="0"
                  className="h-9 border border-black/20 bg-white px-3 text-sm"
                />
              </div>
            </div>

            <div className="col-span-full flex flex-col gap-1">
              <div className="flex items-baseline justify-between gap-2">
                <label className="text-sm font-[family-name:var(--font-ui)] uppercase tracking-[0.08em] text-vialto-steel">
                  Viajes vinculados{" "}
                  {draft.viajeIds.length > 0 && `(${draft.viajeIds.length})`}
                </label>
                {draft.viajeIds.length > 0 && (
                  <span className="text-sm font-medium tabular-nums text-vialto-charcoal">
                    {textoImporteFacturaSeleccion(draft.viajeIds, derivedViajes)}
                  </span>
                )}
              </div>
              <ViajesVinculadosEditor
                viajes={derivedViajes}
                disponibles={derivedViajesEdicion}
                selected={draft.viajeIds}
                onChange={patchViajeIds}
                loading={viajesLoading}
                clienteId={draft.clienteId}
                idSistemaHabilitado={idSistemaHabilitado}
                idPropio1Habilitado={idPropio1Habilitado}
                idPropio1Label={idPropio1Label}
                idPropio2Habilitado={idPropio2Habilitado}
                idPropio2Label={idPropio2Label}
                unidadCantidad={unidadCantidad}
                ivaPct={draft.ivaPct.trim() !== "" ? Number(draft.ivaPct) : 0}
                tramos={draft.facturarPorTramo ? draft.tramos : undefined}
              />
            </div>

            {draft.viajeIds.length > 0 && (
              <div className="col-span-full">
                <label className="inline-flex items-center gap-2 text-sm text-vialto-charcoal">
                  <input
                    type="checkbox"
                    checked={draft.facturarPorTramo}
                    disabled={saving}
                    onChange={(e) =>
                      handleToggleFacturarPorTramo(e.target.checked)
                    }
                    className="h-4 w-4 border-black/20"
                  />
                  Facturar por tramo
                </label>
              </div>
            )}

            {draft.facturarPorTramo && draft.viajeIds.length > 0 && (
              <div className="col-span-full">
                <FacturaTramosEditor
                  tramos={draft.tramos}
                  onChange={(tramos) => {
                    patch({ tramos });
                    setTramosIncomplete([]);
                    setTramosLocalError(null);
                  }}
                  viajeIds={draft.viajeIds}
                  viajes={viajes}
                  ivaPctDefault={
                    draft.ivaPct.trim() !== "" ? Number(draft.ivaPct) : 0
                  }
                  disabled={saving}
                  incompleteIndices={tramosIncomplete}
                />
              </div>
            )}

            <div className="col-span-full">
              <FacturaConceptosEditor
                conceptos={draft.conceptos ?? []}
                onChange={(conceptos) => {
                  patch({ conceptos });
                  setConceptosIncompletos([]);
                  setTramosLocalError(null);
                }}
                ivaPctDefault={ivaPctConceptos}
                incompletos={conceptosIncompletosIdx}
                onIncompletos={(indices) => {
                  setConceptosIncompletos(indices);
                  setTramosLocalError(
                    "Completá el concepto, la cantidad y el monto unitario antes de agregar otro.",
                  );
                }}
                disabled={saving}
              />
            </div>

            <div className="col-span-full">
              <FacturaObservacionesEditor
                observaciones={draft.observaciones ?? []}
                onChange={(observaciones) => patch({ observaciones })}
                disabled={saving}
              />
            </div>
          </div>

          <FacturaTotalesPreview draft={draft} viajes={derivedViajes} />

          {draft.viajeIds.length > 0 &&
            monedaUnicaDeViajes(draft.viajeIds, derivedViajes) === null && (
              <p className="mt-3 rounded border border-red-300/80 bg-red-50 px-3 py-2 text-xs text-red-700">
                Los viajes seleccionados tienen distintas monedas. Una factura
                no puede contener viajes en distintas monedas. Generá una
                factura por moneda.
              </p>
            )}
        </div>

        <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-black/10 bg-vialto-mist/40 px-4 py-3 sm:px-6">
          <ErrorPieModal error={displayError} />
          <button
            type="button"
            onClick={descarte.solicitarCierre}
            disabled={saving}
            className="text-xs uppercase tracking-wider px-4 py-2 border border-black/20 bg-white hover:bg-vialto-mist disabled:opacity-60"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={
              saving ||
              (draft.viajeIds.length > 0 &&
                monedaUnicaDeViajes(draft.viajeIds, viajes) === null)
            }
            className="inline-flex items-center gap-2 text-xs uppercase tracking-wider px-4 py-2 border border-black/20 bg-vialto-charcoal text-white hover:bg-vialto-graphite disabled:opacity-60"
          >
            {saving && <Spinner className="h-3.5 w-3.5" />}
            {saving ? "Guardando…" : "Guardar cambios"}
          </button>
        </footer>
      </div>
      {descarte.dialogo}
    </div>
  );
}
