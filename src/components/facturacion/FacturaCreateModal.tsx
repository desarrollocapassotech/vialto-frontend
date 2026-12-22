import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@clerk/clerk-react";
import { Receipt } from "lucide-react";
import { useHiddenFiscalFields } from "@/hooks/useHiddenFiscalFields";
import { ErrorPieModal } from "@/components/shared/ErrorPieModal";
import { BloqueoModal } from "@/components/ui/BloqueoModal";
import {
  FacturaArcaPreviewPanel,
  totalesResumenFactura,
} from "@/components/facturacion/FacturaArcaPreviewPanel";
import {
  DetalleComprobanteEncabezado,
  ResumenTotalesBarra,
  VerDetalleButton,
} from "@/components/facturacion/ResumenDetalleColapsable";
import { DatosFiscalesFaltantesModal } from "@/components/shared/DatosFiscalesFaltantesModal";
import { AvisoFaltantesEmision } from "@/components/shared/AvisoFaltantesEmision";
import { useZumbidoAviso } from "@/hooks/useZumbidoAviso";
import { useConfirmarDescarte } from "@/hooks/useConfirmarDescarte";
import { useReceptorPadronBloqueado } from "@/hooks/useReceptorPadronBloqueado";
import {
  aplicarCambiosPadronCliente,
  useValidacionPadronRegistro,
} from "@/hooks/useValidacionPadronRegistro";
import { useTenantPaisFijo } from "@/hooks/useTenantPaisFijo";
import { PadronValidacionEstado } from "@/components/shared/PadronValidacionEstado";
import { AmbienteTestBadge } from "@/components/liquidaciones/AmbienteTestBadge";
import {
  FacturaManualCheckbox,
  facturaPayloadFromDraft,
  filterFacturaTramosByViajeIds,
  validateFacturaDraftTramos,
  ViajesVinculadosEditor,
  erroresComprobanteFacturaManual,
  comprobanteManualDeDraft,
  type FacturaDraft,
} from "@/components/facturacion/FacturaEditModal";
import { ComprobanteManualFields } from "@/components/shared/ComprobanteManualFields";
import { NumeroComprobanteField } from "@/components/shared/NumeroComprobanteField";
import { URL_NUMERO_INTERNO } from "@/lib/numeroInterno";
import { FacturaConceptosEditor } from "@/components/facturacion/FacturaConceptosEditor";
import { FaltaCampo } from "@/components/shared/FaltaCampo";
import { conBordeError } from "@/lib/bordeError";
import {
  conceptosIncompletos as indicesConceptosIncompletos,
  sincronizarConceptosConViajes,
  type FacturaConceptoDraft,
} from "@/lib/facturaConceptos";
import { numeroDesdeComprobanteManual } from "@/lib/comprobanteManual";
import {
  numeroActualComprobanteManual,
  useAutocompletarNumeroComprobante,
} from "@/hooks/useAutocompletarNumeroComprobante";
import type { ComprobanteManualErrores } from "@/lib/comprobanteManual";
import {
  roundMoney2,
} from "@/lib/facturaTotales";
import {
  FacturaTramosEditor,
  emptyFacturaTramoDraft,
} from "@/components/facturacion/FacturaTramosEditor";
import {
  computeFacturaTotales,
  defaultFacturaLineasFromDraft,
  toFacturaLineasPayload,
  validateFacturaLineasDraft,
  type FacturaLineaDraft,
} from "@/components/facturacion/FacturaLineasEditor";
import { FacturaObservacionesEditor } from "@/components/facturacion/FacturaObservacionesEditor";
import { ClienteSearchSelect } from "@/components/forms/MaestroSearchSelects";
import { ComprobanteAdjuntoField } from "@/components/shared/ComprobanteAdjuntoField";
import { Spinner } from "@/components/ui/Spinner";
import { ApiError, apiFetch, apiJson } from "@/lib/api";
import {
  facturaLetraFromCbteTipo,
  facturaLetraFromCondicionIva,
  facturaLetraLabel,
} from "@/lib/arcaCbteTipo";
import {
  collectFacturaEmitMissingFields,
  formatFacturaEmitMissingMessage,
} from "@/lib/facturaEmitValidation";
import { uploadComprobante } from "@/lib/comprobanteUpload";
import { friendlyError } from "@/lib/friendlyError";
import {
  MSG_ARCA_NO_FACTURA_USD,
  arcaBloqueaFacturarUsd,
} from "@/lib/arcaUsdRestriction";
import { MSG_EMITIR_MONTO_CERO } from "@/lib/arcaMontoCero";
import {
  errorFechaEmisionArca,
  rangoFechaEmisionArca,
  vencimientoAlCambiarEmision,
} from "@/lib/facturaFechaEmision";
import { fmtDateUtc } from "@/lib/fmtDateUtc";
import { unidadCantidadViajes } from "@/lib/pdfDetalleViaje";
import { useToast } from "@/lib/toast";
import { ConfirmarEmisionArcaDialog } from "@/components/shared/ConfirmarEmisionArcaDialog";
import {
  clientesConViajesPendientesFactura,
  clientesFacturablesDeViaje,
  monedaUnicaDeViajes,
  textoImporteFacturaSeleccion,
} from "@/lib/viajesFlota";
import type { ArcaConfig, Cliente, Factura, Viaje } from "@/types/api";
import { AyudaTarjeta } from "@/components/ayuda/AyudaTarjeta";

const compactInputClass =
  "h-8 w-full border border-black/15 bg-white px-2 text-sm";

const compactLabelClass =
  "text-[10px] font-[family-name:var(--font-ui)] uppercase tracking-[0.18em] text-vialto-steel";

const standardInputClass =
  "h-9 w-full border border-black/15 bg-white px-2 text-sm";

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

function validateFacturaDraft(
  draft: FacturaDraft,
  viajes: Viaje[],
  hasArca: boolean,
): string | null {
  // Sin ARCA el número es obligatorio (con ARCA lo asigna AFIP al emitir).
  if (!hasArca && !draft.numeroInterno && !draft.numero.trim()) {
    return "Ingresá el número de comprobante.";
  }
  if (!draft.fechaEmision) return "Ingresá la fecha de emisión.";
  if (monedaUnicaDeViajes(draft.viajeIds, viajes) === null) {
    return "Una factura no puede contener viajes en distintas monedas. Generá una factura por moneda.";
  }
  if (
    hasArca &&
    draft.viajeIds.some((id) => {
      const v = viajes.find((x) => x.id === id);
      return v ? arcaBloqueaFacturarUsd(true, v.monedaMonto) : false;
    })
  ) {
    return MSG_ARCA_NO_FACTURA_USD;
  }
  return null;
}

function fmtPreviewDate(iso: string) {
  return fmtDateUtc(iso);
}

function fmtPreviewMoney(n: number) {
  return `$${n.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ARS`;
}

function FacturaContraparteField({
  clienteId,
  clientes,
  onClienteChange,
  compact = false,
  loading = false,
  error = false,
  bloqueado = false,
  clienteNombreBloqueado = "—",
}: {
  clienteId: string;
  clientes: Cliente[];
  onClienteChange: (id: string) => void;
  compact?: boolean;
  /** Deshabilita el select mientras los viajes todavía no cargaron — evita que se
   * pueda elegir un cliente de la lista sin filtrar (ver `allAvailableClientes`) que
   * un instante después queda excluido por no tener nada disponible para facturar. */
  loading?: boolean;
  /** Se intentó guardar sin cliente: borde rojo + "Falta completar". */
  error?: boolean;
  /** Viaje de un solo cliente (o lote con cliente fijo): muestra recuadro de solo lectura. */
  bloqueado?: boolean;
  clienteNombreBloqueado?: string;
}) {
  const labelClass = compact
    ? compactLabelClass
    : "text-sm font-[family-name:var(--font-ui)] uppercase tracking-[0.08em] text-vialto-steel";
  const inputClass = compact ? compactInputClass : standardInputClass;

  // Obligatorio, como en Nueva liquidación: los viajes se eligen recién con el cliente.
  return (
    <div className="flex flex-col gap-1">
      <label className={labelClass}>
        Cliente <span className="text-red-500">*</span>
      </label>
      {bloqueado ? (
        <div
          className={`${compact ? "h-8" : "h-9"} flex w-full items-center border border-black/10 bg-vialto-mist px-2.5 text-sm text-vialto-charcoal`}
          title={clienteNombreBloqueado}
          aria-label="Cliente"
        >
          <span className="truncate">{clienteNombreBloqueado}</span>
        </div>
      ) : (
        <ClienteSearchSelect
          clientes={clientes}
          value={clienteId}
          onChange={onClienteChange}
          inputClassName={conBordeError(inputClass, error)}
          placeholderCerrado="Elegí un cliente…"
          loading={loading}
          aria-label="Cliente"
        />
      )}
      <FaltaCampo show={error} />
    </div>
  );
}

export type FacturaCreateModalProps = {
  open: boolean;
  draft: FacturaDraft;
  setDraft: Dispatch<SetStateAction<FacturaDraft>>;
  /** Viaje origen al abrir desde la acción "Facturar" de un viaje: acota o bloquea el selector de cliente. */
  viajeOrigen?: Viaje | null;
  /** Bloquea el selector de cliente (ej. facturación en lote sobre un cliente ya filtrado). */
  clienteBloqueado?: boolean;
  clientes: Cliente[];
  viajes: Viaje[];
  viajesNueva: Viaje[];
  viajesLoading: boolean;
  onClose: () => void;
  onSave?: () => void;
  saving?: boolean;
  error?: string | null;
  showComprobanteAdjunto?: boolean;
  hasArca?: boolean;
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
  getToken?: () => Promise<string | null>;
  facturasCreateUrl?: string;
  onFacturaGuardada?: (factura: Factura) => void;
  onFacturaEmitida?: (factura: Factura) => void;
  onDataSaved?: () => void;
};

export function FacturaCreateModal({
  open,
  draft,
  setDraft,
  viajeOrigen = null,
  clienteBloqueado: clienteBloqueadoProp = false,
  clientes,
  viajes,
  viajesNueva,
  viajesLoading,
  onClose,
  onSave,
  saving = false,
  error = null,
  showComprobanteAdjunto = false,
  hasArca = false,
  tenantId,
  idSistemaHabilitado = true,
  idPropio1Habilitado = true,
  idPropio1Label = "ID personalizado",
  idPropio2Habilitado = false,
  idPropio2Label = "ID Propio 2",
  getToken: getTokenProp,
  facturasCreateUrl,
  onFacturaGuardada,
  onFacturaEmitida,
  onDataSaved,
}: FacturaCreateModalProps) {
  const auth = useAuth();
  const getToken = getTokenProp ?? auth.getToken;
  const navigate = useNavigate();
  const { showToast } = useToast();
  const platform = Boolean(tenantId?.trim());
  // Factura hecha por fuera del sistema (empresa con ARCA): el formulario queda como sin
  // ARCA (número + comprobante adjunto) y se guarda sin emitir.
  const conArca = hasArca && !draft.manual;
  const unifiedArca =
    conArca && Boolean(getToken) && Boolean(facturasCreateUrl);
  const adjuntoVisible =
    !conArca && (showComprobanteAdjunto || (Boolean(draft.manual) && !platform));

  const [submitAction, setSubmitAction] = useState<
    "borrador" | "emitir" | null
  >(null);
  const [localError, setLocalError] = useState<string | null>(null);
  /** Diálogo "¿Emitir la factura en ARCA?" antes de emitir. */
  const [confirmarEmision, setConfirmarEmision] = useState(false);
  const [step, setStep] = useState<"form" | "autorizada">("form");
  const [clienteDetalle, setClienteDetalle] = useState<Cliente | null>(null);

  // Clientes con al menos un viaje disponible para vincular a esta factura nueva — mismo
  // criterio que la tabla de viajes (`viajesNueva`), incluido el bloqueo de USD con ARCA.
  // Mientras los viajes cargan no se filtra (el select queda deshabilitado con `loading`).
  // Ya cargados y sin ninguno pendiente, la lista queda vacía: las líneas de la factura
  // salen solo de los viajes, así que un cliente sin viajes no tiene nada que facturar.
  // Todos los hosts (Facturación, Inicio, Viajes) cargan los viajes al abrir el modal.
  // Sin este filtro acá, un `clientes` prop ya filtrado por el caller quedaba pisado
  // igual: este memo vuelve a sumar clientes referenciados por `viajes`.
  const allAvailableClientes = useMemo(() => {
    const facturables = viajesLoading
      ? null
      : clientesConViajesPendientesFactura(viajes, { hasArca });
    const map = new Map<string, Cliente>();
    for (const c of clientes ?? []) {
      if (c && c.id && (!facturables || facturables.has(c.id))) map.set(c.id, c);
    }
    for (const v of viajes ?? []) {
      if (
        v.cliente &&
        v.cliente.id &&
        (!facturables || facturables.has(v.cliente.id)) &&
        !map.has(v.cliente.id)
      ) {
        map.set(v.cliente.id, v.cliente as Cliente);
      }
      for (const cv of v.clientesViaje ?? []) {
        if (
          cv.cliente &&
          cv.cliente.id &&
          (!facturables || facturables.has(cv.cliente.id)) &&
          !map.has(cv.cliente.id)
        ) {
          map.set(cv.cliente.id, cv.cliente as Cliente);
        }
      }
    }
    return Array.from(map.values());
  }, [clientes, viajes, viajesLoading, hasArca]);

  const derivedViajes = useMemo(() => {
    return viajes.map((v) => {
      if (draft.clienteId && v.clientesViaje) {
        const vc = v.clientesViaje.find((x) => x.clienteId === draft.clienteId);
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

  // `viajesNueva` (prop) ya viene filtrado por cliente/disponibilidad/ARCA-USD —
  // ver `viajesFiltradosParaFactura` (lib/viajesFlota.ts), que evalúa el tramo
  // correcto (principal o adicional) para `draft.clienteId`. Re-filtrar acá por
  // `v.facturacionEstado` (el estado de la CABECERA/cliente principal, no el del
  // tramo elegido) rompía un viaje multi-cliente ya facturado a un cliente pero no
  // al otro: el tramo pendiente del segundo cliente desaparecía igual del listado
  // ("no hay viajes disponibles") aunque el backend sí lo aceptaba — bug real
  // detectado en QA. Este memo solo remapea monto/destino al tramo del cliente
  // elegido; no vuelve a decidir disponibilidad.
  const derivedViajesNueva = useMemo(() => {
    if (!draft.clienteId) return [];
    return viajesNueva.map((v) => {
      if (draft.clienteId && v.clientesViaje) {
        const vc = v.clientesViaje.find((x) => x.clienteId === draft.clienteId);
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
  }, [viajesNueva, draft.clienteId]);

  // Las líneas ahora son derivadas y estrictamente de solo lectura
  const lineas = useMemo(
    () => defaultFacturaLineasFromDraft(draft, derivedViajes),
    [draft, derivedViajes],
  );

  const [lineasIncomplete, setLineasIncomplete] = useState<number[]>([]);
  const [tramosIncomplete, setTramosIncomplete] = useState<number[]>([]);
  const [cbteManualErrores, setCbteManualErrores] = useState<ComprobanteManualErrores>({});
  const autocompletarNumero = useAutocompletarNumeroComprobante();
  /** Draft vigente, para decidir después de leer el adjunto (async) con el estado actual. */
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const [arcaConfig, setArcaConfig] = useState<ArcaConfig | null>(null);

  const clientesViajeOrigen = useMemo(
    () =>
      viajeOrigen
        ? clientesFacturablesDeViaje(viajeOrigen, clientes, { hasArca })
        : null,
    [viajeOrigen, clientes, hasArca],
  );
  const esClienteBloqueado =
    clienteBloqueadoProp ||
    (clientesViajeOrigen != null && clientesViajeOrigen.length <= 1);

  // Cuando se factura desde un viaje, la lista queda acotada a los clientes elegibles de ese
  // viaje (independiente de `draft.viajeIds`, para no perder el filtro al cambiar entre ellos).
  // Sin viaje origen ("Nueva factura"), se ofrece el catálogo completo con viajes pendientes.
  const filteredClientes = useMemo(() => {
    if (clientesViajeOrigen && clientesViajeOrigen.length > 0) {
      return clientesViajeOrigen;
    }
    if (viajeOrigen) {
      const actual =
        (clienteDetalle && clienteDetalle.id === draft.clienteId
          ? clienteDetalle
          : null) ?? clientes.find((c) => c.id === draft.clienteId);
      return actual ? [actual] : [];
    }

    const base = allAvailableClientes;

    if (draft.clienteId && !base.some((c) => c.id === draft.clienteId)) {
      const fallback =
        (clienteDetalle && clienteDetalle.id === draft.clienteId
          ? clienteDetalle
          : null) ?? allAvailableClientes.find((c) => c.id === draft.clienteId);
      if (fallback) return [...base, fallback];
    }

    return base;
  }, [
    clientesViajeOrigen,
    viajeOrigen,
    clientes,
    allAvailableClientes,
    draft.clienteId,
    clienteDetalle,
  ]);

  const clienteBloqueadoNombre = useMemo(() => {
    if (!esClienteBloqueado) return "";
    const encontrado =
      filteredClientes.find((c) => c.id === draft.clienteId) ??
      clientes.find((c) => c.id === draft.clienteId) ??
      (clienteDetalle && clienteDetalle.id === draft.clienteId
        ? clienteDetalle
        : null);
    if (encontrado?.nombre?.trim()) return encontrado.nombre.trim();
    if (
      viajeOrigen?.clienteId === draft.clienteId &&
      viajeOrigen.cliente?.nombre?.trim()
    ) {
      return viajeOrigen.cliente.nombre.trim();
    }
    const stubAdicional = viajeOrigen?.clientesViaje
      ?.find((vc) => vc.clienteId === draft.clienteId)
      ?.cliente?.nombre?.trim();
    return stubAdicional || "—";
  }, [
    esClienteBloqueado,
    filteredClientes,
    clientes,
    clienteDetalle,
    draft.clienteId,
    viajeOrigen,
  ]);

  // Si un viaje multi-cliente se abrió directo (ej. desde Inicio) con un cliente ya facturado
  // y solo queda otro elegible, alinea el draft al primer cliente disponible del viaje.
  useEffect(() => {
    if (!open || step !== "form" || !clientesViajeOrigen?.length || !viajeOrigen) return;
    if (clientesViajeOrigen.some((c) => c.id === draft.clienteId)) return;
    const primero = clientesViajeOrigen[0];
    setDraft((prev) => ({
      ...prev,
      clienteId: primero.id,
      viajeIds: [viajeOrigen.id],
      ...(hasArca
        ? {
            letraComprobante: facturaLetraFromCondicionIva(
              primero.condicionIva ?? null,
            ),
          }
        : {}),
    }));
  }, [
    open,
    step,
    clientesViajeOrigen,
    viajeOrigen,
    draft.clienteId,
    hasArca,
    setDraft,
  ]);

  // Si el cliente elegido queda sin ningún viaje disponible una vez que `viajes` ya
  // terminó de cargar (p. ej. se lo seleccionó durante la ventana de carga inicial, o el
  // draft quedó de una sesión anterior con datos que después se facturaron), se limpia la
  // selección en vez de dejarlo "pegado" por el fallback de `filteredClientes` — ese
  // fallback existe para no perder la selección mientras `clienteDetalle` todavía no
  // resolvió o mientras `viajes` sigue cargando, no para sostener indefinidamente un
  // cliente sin nada para facturar. Con la factura ya emitida no se toca: el refetch de
  // viajes deja al cliente sin pendientes y el resumen perdía cliente y letra (NyM).
  useEffect(() => {
    if (step !== "form") return;
    if (viajeOrigen || clienteBloqueadoProp) return;
    if (viajesLoading || viajes.length === 0) return;
    if (!draft.clienteId) return;
    if (allAvailableClientes.some((c) => c.id === draft.clienteId)) return;
    setDraft((d) =>
      d.clienteId ? { ...d, clienteId: "", viajeIds: [] } : d,
    );
  }, [
    step,
    viajeOrigen,
    clienteBloqueadoProp,
    viajesLoading,
    viajes.length,
    allAvailableClientes,
    draft.clienteId,
    setDraft,
  ]);

  const [datosReady, setDatosReady] = useState(false);
  const [arcaConfigMissing, setArcaConfigMissing] = useState(false);
  const [facturaEmitida, setFacturaEmitida] = useState<Factura | null>(null);
  const [downloading, setDownloading] = useState(false);
  const feedbackRef = useRef<HTMLDivElement>(null);

  const busy = saving || submitAction != null;
  const displayError = unifiedArca ? localError : localError || error;

  const descarte = useConfirmarDescarte(onClose, open);

  const configUrl = platform
    ? `/api/platform/arca/config?tenantId=${encodeURIComponent(tenantId!)}`
    : "/api/integracion-arca/config";

  // Campo vacío = 0%. El valor por defecto se precarga en el campo al abrir (ver
  // `ivaPrecargadoRef`); si el usuario lo borra, se factura sin IVA.
  const ivaPctDefault =
    draft.ivaPct.trim() !== "" ? Number(draft.ivaPct) : 0;
  /** IVA con el que entran los conceptos (los gastos precargados y los nuevos). */
  const ivaPctConceptos = Number.isFinite(ivaPctDefault) ? ivaPctDefault : 21;
  const [conceptosIncompletos, setConceptosIncompletos] = useState<number[]>([]);
  /** Se intentó guardar sin cliente (obligatorio): se marca hasta que se elija uno. */
  const [marcarCliente, setMarcarCliente] = useState(false);
  const faltaCliente = marcarCliente && !draft.clienteId;

  const bloqueadoUsd = useMemo(() => {
    if (!conArca) return false;
    const moneda = monedaUnicaDeViajes(draft.viajeIds, viajes);
    return moneda != null && arcaBloqueaFacturarUsd(true, moneda);
  }, [conArca, draft.viajeIds, viajes]);

  const missingEmitFields = useMemo(() => {
    if (!clienteDetalle) return [];
    return collectFacturaEmitMissingFields({
      emisor: arcaConfig,
      cliente: clienteDetalle,
    });
  }, [arcaConfig, clienteDetalle]);
  const missingEmitMessage = formatFacturaEmitMissingMessage(missingEmitFields);
  const datosEmitIncompletos = datosReady && missingEmitFields.length > 0;
  const sinConfigArca = datosReady && !arcaConfig;

  // Panel de detalle oculto por defecto (debajo queda la barra de totales). Si aparece
  // un aviso que solo vive en el panel, se abre solo para que no pase desapercibido.
  const [detalleAbierto, setDetalleAbierto] = useState(false);
  /** Moneda de los viajes elegidos (para el detalle y los totales; ARS si no hay). */
  const monedaFactura = monedaUnicaDeViajes(draft.viajeIds, derivedViajes) ?? "ARS";
  const avisoEnPanel = bloqueadoUsd || sinConfigArca || arcaConfigMissing;
  useEffect(() => {
    if (avisoEnPanel) setDetalleAbierto(true);
  }, [avisoEnPanel]);
  useEffect(() => {
    if (open) setDetalleAbierto(false);
  }, [open]);

  // Al elegir un cliente sin los datos fiscales que ARCA exige, se abre un modal para
  // completarlos — una sola vez por cliente; después se reabre desde el aviso del panel.
  const missingClienteFields = useMemo(
    () => missingEmitFields.filter((f) => f.startsWith("Cliente:")),
    [missingEmitFields],
  );
  const missingHiddenClienteFields = useHiddenFiscalFields(missingClienteFields);
  const [datosClienteModalOpen, setDatosClienteModalOpen] = useState(false);
  // Con un modal anidado abierto, Escape lo cierra a él (no a este).
  useEscapeKey(
    open && !datosClienteModalOpen && !confirmarEmision,
    busy,
    descarte.solicitarCierre,
  );
  const datosClienteAvisadoRef = useRef<string | null>(null);

  // Al elegir el cliente se valida su CUIT contra el padrón de ARCA (opt-in por empresa,
  // mismo circuito que el transportista en "Nueva liquidación"): si ARCA informa otra
  // razón social / condición IVA / domicilio, el backend la guarda sola (sin confirmación,
  // el CUIT no se toca) y acá se refresca el cliente. Solo un CUIT rechazado abre el modal.
  const { tenant: tenantEfectivo } = useTenantPaisFijo(tenantId);
  const validacionPadronHabilitada =
    unifiedArca && tenantEfectivo?.validacionCuitArcaHabilitada === true;
  const clienteElegidoId =
    clienteDetalle && clienteDetalle.id === draft.clienteId ? clienteDetalle.id : null;
  const padronCliente = useValidacionPadronRegistro({
    entidad: "clientes",
    id: open ? clienteElegidoId : null,
    habilitado: validacionPadronHabilitada,
    tenantId,
    getToken,
    onActualizado: ({ padron, cambios }) => {
      setClienteDetalle((c) => (c ? aplicarCambiosPadronCliente(c, padron, cambios) : c));
      onDataSaved?.();
    },
  });
  const padronClienteAviso =
    padronCliente.resultado?.resultado === "rechazado" ? padronCliente.resultado : null;
  // Se actualizó solo: parpadeo suave en el receptor + "Ver datos" para revisarlo/editarlo.
  const padronClienteActualizado = padronCliente.resultado?.resultado === "actualizado";

  // CUIT del cliente (receptor de la factura) dado de baja / apócrifo en ARCA: no se
  // puede emitir. Se avisa en el pie, igual que los datos faltantes.
  const receptorCliente = useReceptorPadronBloqueado({
    entidad: "clientes",
    id: open ? clienteElegidoId : null,
    habilitado: unifiedArca,
    tenantId,
    getToken,
    datosKey: clienteDetalle?.idFiscal ?? null,
  });
  const emisionBloqueada = datosEmitIncompletos || receptorCliente.bloqueado;

  // Zumbido del aviso del pie al tocar "Emitir a ARCA" con datos faltantes.
  const zumbidoAviso = useZumbidoAviso();
  useEffect(() => {
    if (!open) {
      datosClienteAvisadoRef.current = null;
      setDatosClienteModalOpen(false);
      return;
    }
    if (!unifiedArca || !datosReady || !clienteElegidoId) return;
    // Se espera la respuesta de ARCA para abrir el modal ya precargado.
    if (padronCliente.pendiente) return;
    if (missingClienteFields.length === 0 && !padronClienteAviso) return;
    // La marca distingue el motivo: avisar de datos faltantes no consume el aviso de
    // "ARCA informa otros datos" que puede llegar después (ej. abriendo desde Viajes).
    const key = `${clienteElegidoId}:${padronClienteAviso ? "arca" : "faltan"}`;
    if (datosClienteAvisadoRef.current === key) return;
    datosClienteAvisadoRef.current = key;
    setDatosClienteModalOpen(true);
  }, [
    open,
    unifiedArca,
    datosReady,
    clienteElegidoId,
    missingClienteFields.length,
    padronCliente.pendiente,
    padronClienteAviso,
  ]);

  const [frozenLineas, setFrozenLineas] = useState<FacturaLineaDraft[] | null>(null);

  const totales = useMemo(
    () => computeFacturaTotales(frozenLineas ?? lineas, ivaPctDefault),
    [lineas, frozenLineas, ivaPctDefault],
  );
  // ARCA no admite un comprobante por $0: no se deja emitir (el borrador sí se puede guardar).
  const montoCero = totales.total <= 0;
  // Con ARCA la fecha de emisión se informa tal cual: tiene que caer en el rango que
  // ARCA admite (el backend vuelve a validar, ver `resolveFechaCbteFactura`).
  const rangoFechaArca = unifiedArca ? rangoFechaEmisionArca() : null;
  const errorFechaArca = unifiedArca
    ? errorFechaEmisionArca(draft.fechaEmision)
    : null;

  const condicionIva = clienteDetalle?.condicionIva ?? null;
  const letra = facturaLetraFromCondicionIva(condicionIva);

  useEffect(() => {
    if (!open) {
      setStep("form");
      setSubmitAction(null);
      setLocalError(null);
      setLineasIncomplete([]);
      setTramosIncomplete([]);
      setArcaConfigMissing(false);
      setFrozenLineas(null);
      setFacturaEmitida(null);
      setDatosReady(false);
      return;
    }

    if (draft.clienteId) {
      const known =
        (clientesViajeOrigen ?? allAvailableClientes).find(
          (c) => c.id === draft.clienteId,
        ) ??
        clientes.find((c) => c.id === draft.clienteId) ??
        null;
      setClienteDetalle((prev) => (prev?.id === draft.clienteId ? prev : known));
    } else {
      setClienteDetalle(null);
    }

    if (!unifiedArca) {
      setDatosReady(true);
      return;
    }

    let cancelled = false;
    setDatosReady(false);

    void (async () => {
      try {
        const cfg = await apiJson<ArcaConfig | null>(configUrl, () =>
          getToken(),
        );
        if (!cancelled) setArcaConfig(cfg);
      } catch {
        if (!cancelled) setArcaConfig(null);
      }

      if (draft.clienteId) {
        try {
          const url = platform
            ? `/api/platform/clientes/${encodeURIComponent(draft.clienteId)}?tenantId=${encodeURIComponent(tenantId!)}`
            : `/api/clientes/${encodeURIComponent(draft.clienteId)}`;
          const c = await apiJson<Cliente>(url, () => getToken());
          if (!cancelled) setClienteDetalle(c);
        } catch {
          /* se valida con lo disponible */
        }
      }

      if (!cancelled) setDatosReady(true);
    })();

    return () => {
      cancelled = true;
    };
  }, [
    open,
    unifiedArca,
    configUrl,
    draft.clienteId,
    clientesViajeOrigen,
    clientes,
    allAvailableClientes,
    getToken,
    platform,
    tenantId,
  ]);

  // IVA (%) precargado con el valor por defecto (el mismo que ya se usa para calcular,
  // `ivaPctDefault`), en vez de dejar el campo vacío con solo el placeholder. Se espera
  // a `datosReady` para que con ARCA ya esté la config del tenant (`ivaGastosAdmin`).
  // Una vez por apertura: si el usuario lo borra, no se vuelve a completar solo.
  const ivaPrecargadoRef = useRef(false);
  useEffect(() => {
    if (!open) {
      ivaPrecargadoRef.current = false;
      return;
    }
    if (!datosReady || ivaPrecargadoRef.current) return;
    ivaPrecargadoRef.current = true;
    const sugerido = String(arcaConfig?.ivaGastosAdmin ?? 21);
    setDraft((d) => (d.ivaPct.trim() === "" ? { ...d, ivaPct: sugerido } : d));
  }, [open, datosReady, arcaConfig, setDraft]);

  // Limpiar errores de línea cuando cambian las líneas derivadas
  useEffect(() => {
    setLineasIncomplete([]);
  }, [lineas]);

  // Borrador que llega con viajes ya elegidos (ej. "Facturar" desde la grilla de Viajes) y sin
  // conceptos (`undefined`): se precargan los gastos cuando ya están los viajes y el IVA inicial.
  useEffect(() => {
    if (!open || !datosReady || draft.conceptos !== undefined || viajesLoading) return;
    setDraft((prev) => {
      if (prev.conceptos !== undefined) return prev;
      const ivaNum = prev.ivaPct.trim() !== "" ? Number(prev.ivaPct) : 0;
      const ivaEfectivo = Number.isFinite(ivaNum) ? ivaNum : 21;
      return {
        ...prev,
        conceptos: sincronizarConceptosConViajes(
          [],
          [],
          prev.viajeIds,
          derivedViajes,
          prev.clienteId,
          ivaEfectivo,
        ),
      };
    });
  }, [open, datosReady, draft.conceptos, viajesLoading, derivedViajes, setDraft]);

  if (!open) return null;

  function patch(p: Partial<FacturaDraft>) {
    setDraft((prev) => ({ ...prev, ...p }));
  }

  /**
   * Factura de ARCA adjunta: completa el número (o tipo + punto de venta + número en una
   * factura manual) leyéndolo del PDF/QR. Solo si el campo está vacío o lo había completado
   * el sistema: nunca pisa lo que escribió el usuario ni un comprobante interno.
   */
  function autocompletarNumeroDesdeAdjunto(file: File) {
    return autocompletarNumero(file, {
      // Ya cambiaron el archivo o pasaron a comprobante interno mientras se leía.
      vigente: () =>
        draftRef.current.comprobanteFile === file && !draftRef.current.numeroInterno,
      numeroActual: () => {
        const d = draftRef.current;
        if (!d.manual) return d.numero;
        const cbte = comprobanteManualDeDraft(d);
        return numeroActualComprobanteManual(cbte, numeroDesdeComprobanteManual(cbte));
      },
      aplicar: (leido, numero) => {
        if (draftRef.current.manual) {
          patch({
            comprobanteManual: {
              ...comprobanteManualDeDraft(draftRef.current),
              cbteTipo: String(leido.cbteTipo),
              ptoVenta: String(leido.ptoVenta),
              cbteNro: String(leido.cbteNro),
            },
          });
          setCbteManualErrores({});
        } else {
          patch({ numero });
        }
      },
    });
  }

  /** Mueve el vencimiento junto con la emisión mientras siga en el default (emisión + 30 días). */
  function cambiarFechaEmision(fechaEmision: string) {
    setDraft((prev) => ({
      ...prev,
      fechaEmision,
      fechaVencimiento: vencimientoAlCambiarEmision(
        prev.fechaEmision,
        prev.fechaVencimiento,
        fechaEmision,
      ),
    }));
  }

  function patchViajeIds(ids: string[]) {
    const tramos = filterFacturaTramosByViajeIds(draft.tramos, ids);
    const facturarPorTramo = ids.length === 0 ? false : draft.facturarPorTramo;
    patch({
      viajeIds: ids,
      facturarPorTramo,
      tramos: facturarPorTramo ? tramos : [],
      // Los gastos de los viajes nuevos entran como conceptos; los de los quitados se van.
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
    setLocalError(null);
  }

  function cambiarConceptos(conceptos: FacturaConceptoDraft[]) {
    patch({ conceptos });
    setConceptosIncompletos([]);
    setLocalError(null);
  }

  /**
   * Conceptos a medio cargar: se marcan en rojo y se avisa en el pie. Devuelve false si hay.
   * Los renglones totalmente vacíos no cuentan (se descartan al guardar).
   */
  /** "+ Agregar concepto" con conceptos sin completar: los marca y avisa en el pie. */
  function avisarConceptosIncompletos(indices: number[]) {
    setConceptosIncompletos(indices);
    notifyError("Completá el concepto, la cantidad y el monto unitario antes de agregar otro.");
  }

  function validarConceptos(): boolean {
    const incompletos = indicesConceptosIncompletos(draft.conceptos ?? [], ivaPctConceptos);
    setConceptosIncompletos(incompletos);
    if (incompletos.length === 0) return true;
    notifyError("Completá el concepto, la cantidad y el monto unitario en los conceptos marcados.");
    return false;
  }

  /** Cambio de cliente: desde un viaje conserva el viaje origen y resincroniza sus gastos;
   * en factura nueva limpia viajes y gastos vinculados. */
  function cambiarCliente(id: string) {
    const manuales = (draft.conceptos ?? []).filter((c) => !c.viajeId);
    if (viajeOrigen) {
      const nuevoCliente = filteredClientes.find((c) => c.id === id);
      const fuenteViajes = viajes.length > 0 ? viajes : [viajeOrigen];
      setDraft((prev) => ({
        ...prev,
        clienteId: id,
        viajeIds: [viajeOrigen.id],
        facturarPorTramo: false,
        tramos: [],
        conceptos: sincronizarConceptosConViajes(
          manuales,
          [],
          [viajeOrigen.id],
          fuenteViajes,
          id,
          ivaPctConceptos,
        ),
        ...(hasArca
          ? {
              letraComprobante: facturaLetraFromCondicionIva(
                nuevoCliente?.condicionIva ?? null,
              ),
            }
          : {}),
      }));
      setTramosIncomplete([]);
      setConceptosIncompletos([]);
      setLocalError(null);
      return;
    }

    patch({
      clienteId: id,
      viajeIds: [],
      facturarPorTramo: false,
      tramos: [],
      conceptos: manuales,
    });
  }

  function handleToggleFacturarPorTramo(checked: boolean) {
    const ivaDefault =
      draft.ivaPct.trim() !== "" ? Number(draft.ivaPct) : ivaPctDefault;
    patch({
      facturarPorTramo: checked,
      tramos: checked
        ? draft.tramos.length > 0
          ? draft.tramos
          : [
              emptyFacturaTramoDraft(
                Number.isFinite(ivaDefault) ? ivaDefault : 21,
              ),
            ]
        : [],
    });
    setTramosIncomplete([]);
    setLocalError(null);
  }

  function notifyError(message: string) {
    // Va al aviso del pie (ErrorPieModal). Se limpia y se vuelve a poner para que zumbe
    // aunque el mensaje sea el mismo que ya estaba.
    setLocalError(null);
    requestAnimationFrame(() => setLocalError(message));
  }

  async function resolveComprobanteUrl(): Promise<string | null | undefined> {
    if (!adjuntoVisible) return undefined;
    if (draft.comprobanteFile) {
      return uploadComprobante(
        () => getToken(),
        draft.comprobanteFile,
        "facturacion",
      );
    }
    return draft.comprobanteUrl;
  }

  async function persistFactura(): Promise<Factura> {
    const comprobanteUrl = await resolveComprobanteUrl();
    return apiJson<Factura>(facturasCreateUrl!, () => getToken(), {
      method: "POST",
      body: JSON.stringify(facturaPayloadFromDraft(draft, comprobanteUrl)),
    });
  }

  /** Cliente obligatorio: sin él, marca el campo y avisa en el pie. */
  function validarCliente(): boolean {
    if (draft.clienteId) return true;
    setMarcarCliente(true);
    notifyError("Completá los campos marcados en rojo.");
    return false;
  }

  async function handleUnifiedSubmit(action: "borrador" | "emitir") {
    if (busy) return;
    if (!validarCliente()) return;
    const validationError = validateFacturaDraft(draft, viajes, conArca);
    if (validationError) {
      notifyError(validationError);
      return;
    }
    const tramosCheck = validateFacturaDraftTramos(draft);
    if (!tramosCheck.ok) {
      setTramosIncomplete(tramosCheck.indices);
      notifyError(tramosCheck.message);
      return;
    }
    if (!validarConceptos()) return;

    if (action === "emitir") {
      if (emisionBloqueada) {
        if (datosEmitIncompletos) {
          notifyError(missingEmitMessage ?? "Faltan datos para emitir.");
        } else if (receptorCliente.mensaje) {
          notifyError(receptorCliente.mensaje);
        }
        return;
      }
      if (bloqueadoUsd) {
        notifyError(MSG_ARCA_NO_FACTURA_USD);
        return;
      }
      if (!datosReady) {
        notifyError(
          "Cargando datos de emisión. Intentá de nuevo en un momento.",
        );
        return;
      }
      // Sin configuración ARCA no se bloquea: el tenant está en homologación y
      // el backend emite con datos de prueba (solo producción la necesita).
      if (datosEmitIncompletos) {
        notifyError(missingEmitMessage ?? "Faltan datos para emitir.");
        return;
      }
      const lineasCheck = validateFacturaLineasDraft(lineas);
      if (!lineasCheck.ok) {
        setLineasIncomplete(lineasCheck.indices);
        notifyError(lineasCheck.message);
        return;
      }
      if (montoCero) {
        notifyError(MSG_EMITIR_MONTO_CERO);
        return;
      }
      if (errorFechaArca) {
        notifyError(errorFechaArca);
        return;
      }
    }

    setLineasIncomplete([]);
    setTramosIncomplete([]);
    setLocalError(null);
    setSubmitAction(action);

    // Para saber en el catch si la factura se llegó a crear
    let facturaCreada: Factura | null = null;

    try {
      const factura = await persistFactura();
      facturaCreada = factura;

      if (action === "borrador") {
        showToast("Factura guardada como borrador.", "success");
        onFacturaGuardada?.(factura);
        onClose();
        return;
      }

      const emitUrl = platform
        ? `/api/platform/arca/facturas/${encodeURIComponent(factura.id)}/emitir?tenantId=${encodeURIComponent(tenantId!)}`
        : `/api/integracion-arca/facturas/${encodeURIComponent(factura.id)}/emitir`;

      const updated = await apiJson<Factura>(emitUrl, () => getToken(), {
        method: "POST",
        body: JSON.stringify({ lineas: toFacturaLineasPayload(lineas) }),
      });

      setFacturaEmitida(updated);
      setFrozenLineas(lineas);
      setStep("autorizada");
      descarte.marcarGuardado();
      onFacturaEmitida?.(updated);
      showToast("Factura emitida a ARCA.", "success");
    } catch (err) {
      // Se creó pero falló ARCA: refrescar y cerrar
      if (facturaCreada) {
        onFacturaGuardada?.(facturaCreada);
        const msg = friendlyError(err, "arca");
        showToast(
          msg && msg !== "No pudimos conectar con ARCA / AFIP SDK. Revisá la configuración e intentá de nuevo."
            ? msg
            : "La factura quedó en borrador pero no se pudo emitir a ARCA. Podés reintentar desde el listado.",
          "error",
        );
        onClose();
        return;
      }

      const msg =
        action === "emitir" &&
        err instanceof ApiError &&
        err.status === 404 &&
        err.message?.toLowerCase().includes("arca")
          ? err.message
          : friendlyError(err, action === "emitir" ? "arca" : "facturacion");
      if (
        action === "emitir" &&
        err instanceof ApiError &&
        err.status === 404 &&
        err.message?.toLowerCase().includes("arca")
      ) {
        setArcaConfigMissing(true);
      } else {
        setArcaConfigMissing(false);
      }
      notifyError(msg);
    } finally {
      setSubmitAction(null);
    }
  }

  async function handleManualSave() {
    if (busy) return;
    if (!validarCliente()) return;

    if (draft.manual) {
      const errsCbte = erroresComprobanteFacturaManual(draft);
      setCbteManualErrores(errsCbte);
      const primerErrorCbte = Object.values(errsCbte)[0];
      if (primerErrorCbte) {
        notifyError(primerErrorCbte);
        return;
      }
    } else if (!conArca && !draft.numeroInterno && !draft.numero.trim()) {
      notifyError("Ingresá el número de comprobante.");
      return;
    }
    const tramosCheck = validateFacturaDraftTramos(draft);
    if (!tramosCheck.ok) {
      setTramosIncomplete(tramosCheck.indices);
      notifyError(tramosCheck.message);
      return;
    }
    if (!validarConceptos()) return;
    setTramosIncomplete([]);
    setLocalError(null);

    if (onSave) {
      onSave();
      return;
    }

    if (!getToken || !facturasCreateUrl) {
      notifyError(
        "No se pudo guardar la factura: falta configuración del formulario.",
      );
      return;
    }

    setSubmitAction("borrador");
    try {
      const factura = await persistFactura();
      showToast(
        draft.manual
          ? "Factura registrada como facturada."
          : "Factura guardada correctamente.",
        "success",
      );
      onFacturaGuardada?.(factura);
      onClose();
    } catch (err) {
      notifyError(friendlyError(err, "facturacion"));
    } finally {
      setSubmitAction(null);
    }
  }

  async function descargarPdf() {
    if (!facturaEmitida) return;
    const pdfUrl = platform
      ? `/api/platform/arca/facturas/${encodeURIComponent(facturaEmitida.id)}/pdf?tenantId=${encodeURIComponent(tenantId!)}`
      : `/api/integracion-arca/facturas/${encodeURIComponent(facturaEmitida.id)}/pdf`;
    setDownloading(true);
    try {
      const res = await apiFetch(pdfUrl, () => getToken());
      if (!res.ok) throw new Error("Error al generar el PDF");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `factura-${facturaEmitida.numero}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setLocalError(friendlyError(err, "arca"));
    } finally {
      setDownloading(false);
    }
  }

  /**
   * Abre el PDF de la factura emitida en una pestaña nueva — mismo patrón que
   * `verComprobante` de "Nueva liquidación": la pestaña se abre de forma síncrona en
   * el click (si no, el bloqueador de pop-ups la corta por venir después de un await)
   * y recién cuando llega el PDF se le asigna la URL.
   */
  async function verComprobante() {
    if (!facturaEmitida) return;
    const pdfUrl = platform
      ? `/api/platform/arca/facturas/${encodeURIComponent(facturaEmitida.id)}/pdf?tenantId=${encodeURIComponent(tenantId!)}`
      : `/api/integracion-arca/facturas/${encodeURIComponent(facturaEmitida.id)}/pdf`;
    const ventana = window.open("", "_blank");
    try {
      const res = await apiFetch(pdfUrl, () => getToken());
      if (!res.ok) throw new Error("Error al generar el PDF");
      const blobUrl = URL.createObjectURL(await res.blob());
      if (ventana) ventana.location.href = blobUrl;
      else window.open(blobUrl, "_blank");
    } catch {
      ventana?.close();
      showToast("No se pudo cargar el PDF del comprobante", "error");
    }
  }

  const monedaInvalida =
    draft.viajeIds.length > 0 &&
    monedaUnicaDeViajes(draft.viajeIds, derivedViajes) === null;

  const compactIvaField = (
    <div className="flex flex-col gap-1">
      <label className={compactLabelClass}>
        {draft.facturarPorTramo ? "IVA (%) viajes sin tramo" : "IVA (%)"}
      </label>
      <input
        type="number"
        min="0"
        max="100"
        step="0.01"
        value={draft.ivaPct}
        onChange={(e) => patch({ ivaPct: e.target.value })}
        placeholder="0"
        className={`${compactInputClass} sm:max-w-[8rem]`}
      />
    </div>
  );

  const manualCheckbox = hasArca ? (
    <FacturaManualCheckbox
      checked={Boolean(draft.manual)}
      disabled={busy}
      onChange={(manual) => {
        // Sin el tilde se emite en ARCA: el número interno deja de aplicar.
        patch(manual ? { manual } : { manual, numeroInterno: false });
        setLocalError(null);
      }}
    />
  ) : null;

  const compactFields = (
    <div className="flex flex-1 flex-col gap-3">
      {manualCheckbox}
      <div className="grid shrink-0 grid-cols-1 gap-3 sm:grid-cols-2">
        {!hasArca && (
          <div className="flex flex-col gap-1">
            <label className={compactLabelClass}>
              Número de comprobante <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={draft.numero}
              onChange={(e) => patch({ numero: e.target.value })}
              placeholder="0001-00000001"
              className={compactInputClass}
            />
          </div>
        )}
        <FacturaContraparteField
          clienteId={draft.clienteId}
          clientes={filteredClientes}
          loading={viajesLoading && !viajeOrigen && !esClienteBloqueado}
          bloqueado={esClienteBloqueado}
          clienteNombreBloqueado={clienteBloqueadoNombre}
          onClienteChange={cambiarCliente}
          compact
          error={faltaCliente}
        />
        {/* Con ARCA no hay campo Número: el IVA ocupa el lugar libre al lado del cliente. */}
        {hasArca && compactIvaField}
        <div className="grid grid-cols-2 gap-3 sm:col-span-2">
          <div className="flex flex-col gap-1">
            <label className={compactLabelClass}>
              Fecha de emisión <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              value={draft.fechaEmision}
              min={rangoFechaArca?.min}
              max={rangoFechaArca?.max}
              onChange={(e) => cambiarFechaEmision(e.target.value)}
              className={
                errorFechaArca
                  ? compactInputClass.replace("border-black/15", "border-red-400")
                  : compactInputClass
              }
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className={compactLabelClass}>Fecha de vencimiento</label>
            <input
              type="date"
              value={draft.fechaVencimiento}
              onChange={(e) => patch({ fechaVencimiento: e.target.value })}
              className={compactInputClass}
            />
          </div>
        </div>
        {!hasArca && <div className="sm:col-span-2">{compactIvaField}</div>}
      </div>
      {/* Como en Nueva liquidación: los viajes aparecen recién con el cliente elegido. */}
      {draft.clienteId && (
      <div className="flex min-h-[14rem] flex-1 flex-col gap-1 overflow-hidden">
        <p className={compactLabelClass}>
          Viajes <span className="text-red-500">*</span>
          {draft.viajeIds.length > 0 && (
            <span className="ml-1 normal-case text-vialto-charcoal">
              ({draft.viajeIds.length} seleccionado
              {draft.viajeIds.length !== 1 ? "s" : ""})
            </span>
          )}
        </p>
        <div className="min-h-0 flex-1 overflow-hidden">
          <ViajesVinculadosEditor
            viajes={derivedViajes}
            disponibles={derivedViajesNueva}
            selected={draft.viajeIds}
            onChange={patchViajeIds}
            loading={viajesLoading}
            clienteId={draft.clienteId}
            viajesTablaFillHeight
            idSistemaHabilitado={idSistemaHabilitado}
            idPropio1Habilitado={idPropio1Habilitado}
            idPropio1Label={idPropio1Label}
            idPropio2Habilitado={idPropio2Habilitado}
            idPropio2Label={idPropio2Label}
            unidadCantidad={unidadCantidadViajes(tenantEfectivo)}
            ivaPct={ivaPctDefault}
            tramos={draft.facturarPorTramo ? draft.tramos : undefined}
          />
        </div>
      </div>
      )}
      {draft.viajeIds.length > 0 && (
        <label className="inline-flex items-center gap-2 text-xs text-vialto-charcoal">
          <input
            type="checkbox"
            checked={draft.facturarPorTramo}
            disabled={busy}
            onChange={(e) => handleToggleFacturarPorTramo(e.target.checked)}
            className="h-4 w-4 border-black/20"
          />
          Facturar por tramo
        </label>
      )}
      {draft.facturarPorTramo && draft.viajeIds.length > 0 && (
        <FacturaTramosEditor
          tramos={draft.tramos}
          onChange={(tramos) => {
            patch({ tramos });
            setTramosIncomplete([]);
            setLocalError(null);
          }}
          viajeIds={draft.viajeIds}
          viajes={derivedViajes}
          ivaPctDefault={ivaPctDefault}
          disabled={busy}
          incompleteIndices={tramosIncomplete}
        />
      )}
      <FacturaConceptosEditor
        conceptos={draft.conceptos ?? []}
        onChange={cambiarConceptos}
        ivaPctDefault={ivaPctConceptos}
        incompletos={conceptosIncompletos}
            onIncompletos={avisarConceptosIncompletos}
        disabled={busy}
      />
      <FacturaObservacionesEditor
        observaciones={draft.observaciones ?? []}
        onChange={(observaciones) => patch({ observaciones })}
        disabled={busy}
      />
      {/* Sin Neto/Total acá: ya los muestra el panel de la derecha (FacturaArcaPreviewPanel). */}
      {monedaInvalida && (
        <p className="shrink-0 rounded border border-red-300/80 bg-red-50 px-3 py-2 text-xs text-red-700">
          Los viajes seleccionados tienen distintas monedas. Una factura no
          puede contener viajes en distintas monedas. Generá una factura por
          moneda.
        </p>
      )}
    </div>
  );

  const standardFields = (
    <>
      {manualCheckbox}
      {/* Orden: cliente + fechas · adjunto + número + IVA · viajes · conceptos · observaciones. */}
      <div className="grid grid-cols-1 gap-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <div className="sm:col-span-2 lg:col-span-1">
            <FacturaContraparteField
              clienteId={draft.clienteId}
              clientes={filteredClientes}
              loading={viajesLoading && !viajeOrigen && !esClienteBloqueado}
              bloqueado={esClienteBloqueado}
              clienteNombreBloqueado={clienteBloqueadoNombre}
              onClienteChange={cambiarCliente}
              error={faltaCliente}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-sm font-[family-name:var(--font-ui)] uppercase tracking-[0.08em] text-vialto-steel">
              Fecha de emisión <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              value={draft.fechaEmision}
              onChange={(e) => cambiarFechaEmision(e.target.value)}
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
          className={`grid grid-cols-1 items-start gap-4 ${
            adjuntoVisible
              ? "sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,12rem)]"
              : "sm:grid-cols-[minmax(0,1fr)_minmax(0,12rem)]"
          }`}
        >
          {adjuntoVisible && (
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
                  if (file) void autocompletarNumeroDesdeAdjunto(file);
                }}
                onClearExisting={() =>
                  patch({ comprobanteUrl: null, comprobanteFile: null })
                }
                disabled={busy}
              />
            </div>
          )}
          {/* Con ARCA el número lo asigna AFIP al emitir: no se carga a mano. Factura
              manual: tipo + punto de venta + número por separado (Libro IVA). */}
          {/* "Comprobante interno": número interno que asigna el backend al guardar (en una
              factura manual reemplaza al tipo + punto de venta + número). */}
          {draft.manual && !draft.numeroInterno ? (
            <div className="flex flex-col gap-1">
              <ComprobanteManualFields
                value={comprobanteManualDeDraft(draft)}
                onChange={(comprobanteManual) => {
                  patch({ comprobanteManual });
                  setCbteManualErrores({});
                }}
                errores={cbteManualErrores}
                disabled={busy}
                labelClassName="text-sm font-[family-name:var(--font-ui)] uppercase tracking-[0.08em] text-vialto-steel"
                inputClassName="h-9 w-full border border-black/20 bg-white px-3 text-sm"
                className="grid grid-cols-1 gap-4 sm:grid-cols-3"
              />
              {/* Mismo lugar que en NumeroComprobanteField: debajo del número. */}
              <label className="inline-flex cursor-pointer items-center gap-1.5 self-start text-[11px] text-vialto-steel">
                <input
                  type="checkbox"
                  className="h-3.5 w-3.5 border-black/20"
                  checked={false}
                  disabled={busy}
                  onChange={() => {
                    patch({ numeroInterno: true });
                    setCbteManualErrores({});
                  }}
                />
                Comprobante interno
              </label>
            </div>
          ) : (
            !conArca && (
              <NumeroComprobanteField
                id="factura-numero"
                label={
                  <>
                    Número de comprobante <span className="text-red-500">*</span>
                  </>
                }
                labelClassName="mb-1 text-sm font-[family-name:var(--font-ui)] uppercase tracking-[0.08em] text-vialto-steel"
                inputClassName="h-9 w-full border border-black/20 bg-white px-3 text-sm"
                value={draft.numero}
                onChange={(numero) => patch({ numero })}
                placeholder="0001-00000001"
                disabled={busy}
                automatico={Boolean(draft.numeroInterno)}
                onAutomaticoChange={(numeroInterno) => patch({ numeroInterno })}
                urlNumeroInterno={URL_NUMERO_INTERNO.facturas(tenantId?.trim() || undefined)}
                getToken={() => getToken()}
              />
            )
          )}
          <div className="flex flex-col gap-1">
            <label className="text-sm font-[family-name:var(--font-ui)] uppercase tracking-[0.08em] text-vialto-steel">
              {draft.facturarPorTramo ? "IVA (%) viajes sin tramo" : "IVA (%)"}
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
        {/* Como en Nueva liquidación: los viajes aparecen recién con el cliente elegido. */}
        {draft.clienteId && (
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
            disponibles={derivedViajesNueva}
            selected={draft.viajeIds}
            onChange={patchViajeIds}
            loading={viajesLoading}
            clienteId={draft.clienteId}
            idSistemaHabilitado={idSistemaHabilitado}
            idPropio1Habilitado={idPropio1Habilitado}
            idPropio1Label={idPropio1Label}
            idPropio2Habilitado={idPropio2Habilitado}
            idPropio2Label={idPropio2Label}
            unidadCantidad={unidadCantidadViajes(tenantEfectivo)}
          />
        </div>
        )}
        {draft.viajeIds.length > 0 && (
          <div className="col-span-full">
            <label className="inline-flex items-center gap-2 text-sm text-vialto-charcoal">
              <input
                type="checkbox"
                checked={draft.facturarPorTramo}
                disabled={busy}
                onChange={(e) => handleToggleFacturarPorTramo(e.target.checked)}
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
                setLocalError(null);
              }}
              viajeIds={draft.viajeIds}
              viajes={derivedViajes}
              ivaPctDefault={ivaPctDefault}
              disabled={busy}
              incompleteIndices={tramosIncomplete}
            />
          </div>
        )}
        <div className="col-span-full">
          <FacturaConceptosEditor
            conceptos={draft.conceptos ?? []}
            onChange={cambiarConceptos}
            ivaPctDefault={ivaPctConceptos}
            incompletos={conceptosIncompletos}
            onIncompletos={avisarConceptosIncompletos}
            disabled={busy}
          />
        </div>
        <div className="col-span-full">
          <FacturaObservacionesEditor
            observaciones={draft.observaciones ?? []}
            onChange={(observaciones) => patch({ observaciones })}
            disabled={busy}
          />
        </div>
      </div>
      {monedaInvalida && (
        <p className="mt-3 rounded border border-red-300/80 bg-red-50 px-3 py-2 text-xs text-red-700">
          Los viajes seleccionados tienen distintas monedas. Una factura no
          puede contener viajes en distintas monedas. Generá una factura por
          moneda.
        </p>
      )}
    </>
  );

  return (
    <>
      <div
        className={[
          "fixed inset-0 z-[110] flex justify-center sm:items-center sm:p-4 md:p-6",
          step === "autorizada" ? "items-center" : "items-stretch",
        ].join(" ")}
        role="presentation"
      >
        <div className="absolute inset-0 bg-black/40" aria-hidden />
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="factura-create-modal-title"
          className={[
            "relative flex max-h-[100dvh] w-full flex-col overflow-hidden bg-white shadow-2xl sm:rounded-lg sm:border sm:border-black/15",
            step === "autorizada" ? "h-auto" : "h-full",
            // Con y sin ARCA: formulario + panel de detalle ocultable (como Nueva liquidación).
            step === "autorizada" ? "sm:h-auto" : "sm:h-[92vh]",
            step === "autorizada"
              ? "max-w-[min(34rem,calc(100vw-1rem))]"
              : "max-w-[min(110rem,calc(100vw-1rem))]",
          ].join(" ")}
          onClick={(e) => e.stopPropagation()}
        >
          {submitAction === "emitir" ? (
            // Emitiendo contra ARCA: se bloquea todo el modal, no solo el botón.
            <BloqueoModal mensaje="Emitiendo la factura en ARCA… No cierres esta ventana." />
          ) : step === "form" && viajesLoading ? (
            <BloqueoModal mensaje="Cargando clientes…" />
          ) : null}
          <header className="flex shrink-0 items-start justify-between gap-4 border-b border-black/10 px-4 py-4 sm:px-6">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="factura-create-modal-title"
                  className="font-[family-name:var(--font-display)] text-xl tracking-wide text-vialto-charcoal"
                >
                  {step === "autorizada" ? (
                    "Factura emitida"
                  ) : (
                    <>
                      Nueva factura
                      {draft.letraComprobante === "a"
                        ? " A"
                        : draft.letraComprobante === "b"
                          ? " B"
                          : ""}
                    </>
                  )}
                  <AyudaTarjeta
                    id={step === "autorizada" ? "factura-emitida" : "factura-nueva"}
                    className="ml-1.5"
                  />
                </h2>
                {/* Mismo distintivo que "Nueva liquidación": ambiente de ARCA del tenant (o el de la factura ya emitida). */}
                {unifiedArca && (
                  <AmbienteTestBadge
                    ambiente={facturaEmitida?.ambiente ?? arcaConfig?.ambiente}
                  />
                )}
              </div>
              <p className="mt-1 text-xs text-vialto-steel">
                {step === "autorizada" ? (
                  "El comprobante fue autorizado por ARCA."
                ) : (
                  <>
                    {draft.letraComprobante
                      ? ` Tipo elegido: Factura ${draft.letraComprobante.toUpperCase()}.`
                      : ""}
                  </>
                )}
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={descarte.solicitarCierre}
              className="inline-flex h-9 shrink-0 items-center justify-center border border-black/15 bg-white px-3 text-sm text-vialto-steel hover:bg-vialto-mist disabled:opacity-50"
              aria-label="Cerrar"
            >
              ✕
            </button>
          </header>

          <div
            className={[
              "min-h-0 flex-1 overflow-hidden",
              step === "form" ? "flex flex-col" : "overflow-y-auto",
            ].join(" ")}
          >
            {step === "form" ? (
              unifiedArca ? (
                <>
                <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
                  <div
                    className={[
                      "relative flex min-h-0 flex-col overflow-y-auto px-4 py-4 sm:px-5",
                      detalleAbierto
                        ? "border-b border-black/10 lg:w-[68%] lg:max-w-[68%] lg:shrink-0 lg:border-b-0 lg:border-r"
                        : "flex-1",
                    ].join(" ")}
                  >
                    {/* En desktop va en el hueco a la derecha del IVA; en mobile, arriba del formulario. */}
                    {!detalleAbierto && (
                      <div className="mb-3 flex justify-end lg:absolute lg:right-5 lg:top-[2.4rem] lg:mb-0">
                        <VerDetalleButton onClick={() => setDetalleAbierto(true)} />
                      </div>
                    )}
                    {compactFields}
                  </div>
                  {detalleAbierto && (
                  <div className="min-h-0 space-y-4 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5 lg:w-[32%] lg:max-w-[32%] lg:shrink-0 lg:min-w-0">
                    <DetalleComprobanteEncabezado onOcultar={() => setDetalleAbierto(false)} />
                    <FacturaArcaPreviewPanel
                      arcaConfig={arcaConfig}
                      clienteDetalle={clienteDetalle}
                      fechaEmision={draft.fechaEmision}
                      lineas={lineas}
                      onLineasChange={() => {}} /* Bloqueado, las líneas son fijas */
                      ivaPctDefault={ivaPctDefault}
                      lineasIncomplete={lineasIncomplete}
                      lineasDisabled={
                        true
                      } /* Forzamos a deshabilitar edición interna */
                      bloqueadoUsd={bloqueadoUsd}
                      missingEmitFields={missingEmitFields}
                      sinConfigArca={sinConfigArca}
                      datosEmitIncompletos={datosEmitIncompletos}
                      platform={platform}
                      tenantId={tenantId}
                      getToken={getToken}
                      onClienteUpdated={(c) => {
                        setClienteDetalle(c);
                        onDataSaved?.();
                      }}
                      avisoFaltantesExterno
                      estadoReceptor={
                        clienteElegidoId ? (
                          <PadronValidacionEstado
                            habilitado={validacionPadronHabilitada}
                            pendiente={padronCliente.pendiente}
                            resultado={padronCliente.resultado}
                            consultado={padronCliente.consultado}
                            onRevisar={() => setDatosClienteModalOpen(true)}
                            onReintentar={() => void padronCliente.revalidar()}
                          />
                        ) : undefined
                      }
                      receptorResaltado={padronClienteActualizado}
                      feedbackSlot={
                        <div ref={feedbackRef} className="space-y-2">
                          {arcaConfigMissing && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                navigate(
                                  platform
                                    ? "/superadmin/configuracion?tab=arca"
                                    : "/configuracion?tab=arca",
                                );
                              }}
                              className="w-full h-9 border border-black/20 text-xs uppercase tracking-wider text-vialto-steel hover:bg-vialto-mist"
                            >
                              {platform
                                ? "Ir a ARCA / AFIP (superadmin)"
                                : "Ir a configuración de ARCA"}
                            </button>
                          )}
                        </div>
                      }
                    />
                  </div>
                  )}
                </div>
                {!detalleAbierto && (
                  <ResumenTotalesBarra {...totalesResumenFactura(lineas, ivaPctDefault)} />
                )}
                </>
              ) : (
                // Sin ARCA (o factura hecha por fuera del sistema): mismo armado que con ARCA y
                // que Nueva liquidación — panel de detalle a la derecha, ocultable, y barra de
                // totales abajo mientras está oculto.
                <>
                <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
                  <div
                    className={[
                      "relative flex min-h-0 flex-col overflow-y-auto px-4 py-4 sm:px-6 sm:py-5",
                      detalleAbierto
                        ? "border-b border-black/10 lg:w-[68%] lg:max-w-[68%] lg:shrink-0 lg:border-b-0 lg:border-r"
                        : "flex-1",
                    ].join(" ")}
                  >
                    {!detalleAbierto && (
                      <div className="mb-3 flex justify-end">
                        <VerDetalleButton onClick={() => setDetalleAbierto(true)} />
                      </div>
                    )}
                    {standardFields}
                  </div>
                  {detalleAbierto && (
                  <div className="min-h-0 space-y-4 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5 lg:w-[32%] lg:max-w-[32%] lg:shrink-0 lg:min-w-0">
                    <DetalleComprobanteEncabezado onOcultar={() => setDetalleAbierto(false)} />
                    <FacturaArcaPreviewPanel
                      sinArca
                      numero={draft.numeroInterno ? "Comprobante interno" : draft.numero}
                      moneda={monedaFactura}
                      arcaConfig={null}
                      clienteDetalle={clienteDetalle}
                      fechaEmision={draft.fechaEmision}
                      lineas={lineas}
                      onLineasChange={() => {}}
                      ivaPctDefault={ivaPctDefault}
                      lineasDisabled
                      tenantId={tenantId}
                    />
                  </div>
                  )}
                </div>
                {!detalleAbierto && (
                  <ResumenTotalesBarra
                    {...totalesResumenFactura(lineas, ivaPctDefault, monedaFactura)}
                  />
                )}
                </>
              )
            ) : (
              <div className="overflow-y-auto px-4 py-5 sm:px-6">
                <div className="mx-auto max-w-lg space-y-5">
                  <div className="border border-emerald-200 bg-emerald-50 px-4 py-3">
                    <p className="text-sm font-medium text-emerald-800">
                      Comprobante autorizado por ARCA
                    </p>
                    {facturaEmitida?.cae && (
                      <p className="text-xs text-emerald-700 mt-0.5">
                        CAE: {facturaEmitida.cae}
                      </p>
                    )}
                    {facturaEmitida?.caeFechaVto && (
                      <p className="text-xs text-emerald-700">
                        Vto. CAE: {fmtPreviewDate(facturaEmitida.caeFechaVto)}
                      </p>
                    )}
                  </div>
                  <section className="space-y-1.5">
                    <p className="text-xs uppercase tracking-wider text-vialto-steel border-b border-black/10 pb-1">
                      Resumen
                    </p>
                    <div className="flex justify-between text-xs">
                      <span className="text-vialto-steel">Tipo</span>
                      <span className="tabular-nums text-vialto-charcoal">
                        {facturaLetraLabel(
                          facturaLetraFromCbteTipo(facturaEmitida?.cbteTipo) ??
                            letra,
                        )}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-vialto-steel">Cliente</span>
                      <span className="tabular-nums text-vialto-charcoal">
                        {clienteDetalle?.nombre ?? "—"}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-vialto-steel">Neto</span>
                      <span className="tabular-nums text-vialto-charcoal">
                        {fmtPreviewMoney(facturaEmitida != null ? facturaEmitida.importe : totales.neto)}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-vialto-steel">IVA</span>
                      <span className="tabular-nums text-vialto-charcoal">
                        {fmtPreviewMoney(
                          facturaEmitida != null
                            ? (facturaEmitida.ivaMonto ??
                              roundMoney2((facturaEmitida.importe * (facturaEmitida.ivaPct ?? 21)) / 100))
                            : totales.iva,
                        )}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs font-semibold text-vialto-charcoal border-t border-black/10 pt-1.5 mt-0.5">
                      <span>Total</span>
                      <span className="tabular-nums">
                        {fmtPreviewMoney(
                          facturaEmitida != null
                            ? roundMoney2(
                                facturaEmitida.importe +
                                  (facturaEmitida.ivaMonto ??
                                    roundMoney2((facturaEmitida.importe * (facturaEmitida.ivaPct ?? 21)) / 100)),
                              )
                            : totales.total,
                        )}
                      </span>
                    </div>
                  </section>
                  <div className="flex flex-wrap justify-end gap-3">
                    <button
                      type="button"
                      disabled={downloading}
                      onClick={() => void descargarPdf()}
                      className="h-9 px-4 border border-black/20 text-xs uppercase tracking-wider text-vialto-charcoal hover:bg-vialto-mist disabled:opacity-50"
                    >
                      {downloading ? "Generando…" : "Descargar PDF"}
                    </button>
                    {facturaEmitida && (
                      <button
                        type="button"
                        onClick={() => void verComprobante()}
                        className="h-9 px-4 border border-black/20 text-xs uppercase tracking-wider text-vialto-charcoal hover:bg-vialto-mist"
                      >
                        Ver comprobante
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onClose}
                      className="h-9 px-5 bg-vialto-charcoal text-white text-xs uppercase tracking-wider hover:bg-vialto-charcoal/90"
                    >
                      Cerrar
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {step === "form" && (
            <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-black/10 bg-vialto-mist/40 px-4 py-3 sm:px-6">
              <ErrorPieModal error={displayError} />
              {/* Faltantes para emitir o CUIT bloqueado: fijo en el pie, al lado de "Emitir a ARCA", para que se vea siempre. */}
              {unifiedArca && (
                datosEmitIncompletos ? (
                  <AvisoFaltantesEmision
                    mensaje={
                      missingClienteFields.length === missingEmitFields.length
                        ? "Faltan datos del cliente para poder facturar."
                        : "Faltan datos para poder facturar."
                    }
                    hayOcultos={missingHiddenClienteFields.length > 0}
                    onCompletar={
                      clienteDetalle && missingClienteFields.length > 0
                        ? () => setDatosClienteModalOpen(true)
                        : undefined
                    }
                    zumbando={zumbidoAviso.zumbando}
                    onZumbidoEnd={zumbidoAviso.terminar}
                  />
                ) : (
                  receptorCliente.mensaje && (
                    <AvisoFaltantesEmision
                      mensaje={receptorCliente.mensaje}
                      hayOcultos={false}
                      bloqueante
                      zumbando={zumbidoAviso.zumbando}
                      onZumbidoEnd={zumbidoAviso.terminar}
                    />
                  )
                )
              )}
              <button
                type="button"
                onClick={descarte.solicitarCierre}
                disabled={busy}
                className="text-xs uppercase tracking-wider px-4 py-2 border border-black/20 bg-white hover:bg-vialto-mist disabled:opacity-60"
              >
                Cancelar
              </button>
              {unifiedArca ? (
                <>
                  <button
                    type="button"
                    disabled={busy || monedaInvalida}
                    onClick={() => void handleUnifiedSubmit("borrador")}
                    className="inline-flex items-center gap-2 text-xs uppercase tracking-wider px-4 py-2 border border-black/20 bg-white text-vialto-charcoal hover:bg-vialto-mist disabled:opacity-60"
                  >
                    {submitAction === "borrador" && (
                      <Spinner className="h-3.5 w-3.5" />
                    )}
                    {submitAction === "borrador"
                      ? "Guardando…"
                      : "Guardar borrador"}
                  </button>
                  {/* Con datos faltantes o CUIT bloqueado no se usa `disabled` (no dispararía el click): se ve
                      deshabilitado y el click hace zumbar el aviso del pie. */}
                  <button
                    type="button"
                    disabled={
                      busy ||
                      monedaInvalida ||
                      bloqueadoUsd ||
                      montoCero ||
                      receptorCliente.verificando
                    }
                    title={montoCero ? MSG_EMITIR_MONTO_CERO : undefined}
                    aria-disabled={emisionBloqueada || undefined}
                    onClick={() => {
                      if (emisionBloqueada) {
                        zumbidoAviso.disparar();
                        return;
                      }
                      setConfirmarEmision(true);
                    }}
                    className={`inline-flex items-center gap-2 text-xs uppercase tracking-wider px-4 py-2 border border-black/20 bg-vialto-charcoal text-white disabled:opacity-60 ${
                      emisionBloqueada
                        ? "cursor-not-allowed opacity-60"
                        : "hover:bg-vialto-graphite"
                    }`}
                  >
                    {submitAction === "emitir" ? (
                      <Spinner className="h-3.5 w-3.5" />
                    ) : (
                      <Receipt
                        className="h-3.5 w-3.5 shrink-0"
                        strokeWidth={1.75}
                        aria-hidden
                      />
                    )}
                    {submitAction === "emitir"
                      ? "Emitiendo a ARCA…"
                      : !datosReady
                        ? "Cargando datos…"
                        : "Emitir a ARCA"}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleManualSave()}
                  disabled={busy || monedaInvalida}
                  className="inline-flex items-center gap-2 text-xs uppercase tracking-wider px-4 py-2 border border-black/20 bg-vialto-charcoal text-white hover:bg-vialto-graphite disabled:opacity-60"
                >
                  {busy && <Spinner className="h-3.5 w-3.5" />}
                  {busy
                    ? "Guardando…"
                    : draft.manual
                      ? "Marcar como facturada"
                      : "Guardar"}
                </button>
              )}
            </footer>
          )}
        </div>
      </div>

      {clienteDetalle &&
        (missingClienteFields.length > 0 || padronClienteAviso || padronClienteActualizado) && (
          <DatosFiscalesFaltantesModal
            // Remonta al llegar la respuesta de ARCA para que el formulario tome lo precargado.
            key={`${clienteDetalle.id}-${padronCliente.resultado?.resultado ?? "sin-arca"}`}
            open={datosClienteModalOpen && step === "form"}
            entidad="cliente"
            id={clienteDetalle.id}
            nombre={clienteDetalle.nombre}
            initial={{
              nombre: clienteDetalle.nombre ?? "",
              pais: clienteDetalle.pais ?? null,
              idFiscal: clienteDetalle.idFiscal ?? null,
              condicionIva: clienteDetalle.condicionIva ?? null,
              condicionTributaria: clienteDetalle.condicionTributaria ?? null,
              direccion: clienteDetalle.direccion ?? null,
            }}
            missingFields={missingClienteFields}
            padron={padronClienteAviso}
            actualizadoDesdeArca={padronClienteActualizado}
            accion="emitir una factura"
            tenantId={tenantId}
            getToken={getToken}
            onSaved={(c) => {
              const mismoCuit = (c as Cliente).idFiscal === clienteDetalle.idFiscal;
              setClienteDetalle(c as Cliente);
              onDataSaved?.();
              if (padronClienteActualizado && mismoCuit) {
                // Editó a mano lo que vino de ARCA: se respeta (no se vuelve a pisar).
                void padronCliente.confirmar();
              } else {
                // Completó datos o corrigió el CUIT: se valida de nuevo contra ARCA (lo que
                // difiera se actualiza solo; si el CUIT sigue rechazado, el modal se reabre).
                datosClienteAvisadoRef.current = null;
                void padronCliente.revalidar();
              }
            }}
            onClose={() => setDatosClienteModalOpen(false)}
          />
        )}
      <ConfirmarEmisionArcaDialog
        open={confirmarEmision}
        comprobante="factura"
        ambiente={arcaConfig?.ambiente}
        onCancel={() => setConfirmarEmision(false)}
        onConfirm={() => {
          setConfirmarEmision(false);
          void handleUnifiedSubmit("emitir");
        }}
      />
      {descarte.dialogo}
    </>
  );
}
