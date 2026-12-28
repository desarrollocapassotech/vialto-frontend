import { useTransportistaLabels } from "@/hooks/useTransportistaLabels";
import { transportistaEnFrase } from "@/lib/transportistaLabel";
import {
  AdjuntarComprobanteClip,
  ComprobanteAdjuntoClip,
} from "@/components/shared/ComprobanteAdjuntoClip";
import { AdjuntarComprobanteModal } from "@/components/shared/AdjuntarComprobanteModal";
import {
  comprobanteManualDraftDesde,
  payloadComprobanteLiquidacion,
  type ComprobanteManualDraft,
} from "@/lib/comprobanteManual";
import { uploadComprobante } from "@/lib/comprobanteUpload";
import { formatIdFiscal } from "@/lib/ciudades/paises";
import { useAuth, useUser } from "@clerk/clerk-react";
import { useTenantPaisFijo } from "@/hooks/useTenantPaisFijo";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import {
  Ban,
  Download,
  Eye,
  FileMinus,
  FileText,
  FlaskConical,
  Receipt,
  RotateCw,
  Trash2,
  Paperclip,
  BookOpen,
  FileX,
} from "lucide-react";
import { LibroIvaExportModal } from "@/components/shared/LibroIvaExportModal";
import { FiltroRangoFechas } from "@/components/shared/FiltroRangoFechas";
import { ListadoCard } from "@/components/listado/ListadoCard";
import { ListadoDatos } from "@/components/listado/ListadoDatos";
import { ListadoPagination } from "@/components/listado/ListadoPagination";
import { AmbienteTestBadge } from "@/components/liquidaciones/AmbienteTestBadge";
import { LimpiarFiltrosButton } from "@/components/listado/LimpiarFiltrosButton";
import { BuscadorListado } from "@/components/listado/BuscadorListado";
import { FiltrosRapidos } from "@/components/listado/FiltrosRapidos";
import { ArcaEmisionIndicadores } from "@/components/liquidaciones/ArcaEmisionIndicadores";
import { CrearLiquidacionManualModal } from "@/components/liquidaciones/CrearLiquidacionManualModal";
import {
  LiquidacionViewModal,
  type LiquidacionConTransportista,
} from "@/components/liquidaciones/LiquidacionViewModal";
import { LiquidacionEditModal } from "@/components/liquidaciones/LiquidacionEditModal";
import { useAbrirAdjunto } from "@/hooks/useAbrirAdjunto";
import { AccionesFila } from "@/components/ui/AccionesFila";
import type { AccionOpcion } from "@/components/ui/AccionesOpcionesSheet";
import { AyudaPagina } from "@/components/ayuda/AyudaTarjeta";

/** Orden de prioridad de las acciones que se muestran como ícono en la grilla. */
const LIQUIDACION_ACCIONES_DESTACADAS = [
  "reintentar",
  "emitir",
  "comprobante",
  "adjuntar-comprobante",
  "anular",
  "marcar-pendiente-anulacion",
  "confirmar-anulacion-manual",
  "ver-anulacion",
];
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { AnularLiquidacionModal } from "@/components/liquidaciones/AnularLiquidacionModal";
import { ConfirmarAnulacionManualModal } from "@/components/liquidaciones/ConfirmarAnulacionManualModal";
import { Spinner } from "@/components/ui/Spinner";
import { EmpresaFilterBar } from "@/components/superadmin/EmpresaFilterBar";
import { TransportistaSearchSelect } from "@/components/forms/MaestroSearchSelects";
import {
  TituloOrdenable,
  ViajesListadoHeaderFiltro,
} from "@/components/viajes/ViajesListadoHeaderFiltro";
import {
  ordenarPorClaves,
  useOrdenColumna,
  type ValorOrden,
} from "@/lib/ordenListado";
import { useTenantsList } from "@/hooks/useTenantsList";
import { useTenantFiltroUrl } from "@/hooks/useTenantFiltroUrl";
import { useToast } from "@/lib/toast";
import { apiFetch, apiJson } from "@/lib/api";
import { descargarPdfLiquidacion } from "@/lib/liquidacionContratoPdf";
import { descargarPdfLiquidacionArca } from "@/lib/liquidacionPdfArca";
import { friendlyError } from "@/lib/friendlyError";
import { getArcaErrorDetalle } from "@/lib/arcaErrorDetalle";
import { ArcaErrorMessage } from "@/components/ui/ArcaErrorMessage";
import { modalOverlayClass } from "@/lib/modalLayers";
import { listadoTablaHeadRowClass, listadoTablaAccionesTdClass, listadoTablaTdClass, listadoTablaThClass } from "@/lib/listadoTabla";
import { useMaestroData } from "@/hooks/useMaestroData";
import { useFieldConfig } from "@/hooks/useFieldConfig";
import {
  anulacionComprobanteLabel,
  liquidacionConArca,
  nroComprobante,
} from "@/lib/arcaCbteTipo";
import { canAccessEmisionLiquidoProductoArca } from "@/lib/tenantModules";
import { fechaDiaYmd, fmtDateUtc } from "@/lib/fmtDateUtc";
import { fechaEmisionLiquidacion } from "@/lib/liquidacionFechaEmision";
import {
  idSistemaHabilitado,
  idPropio1Habilitado,
  idPropio2Habilitado,
  idPropio2Label,
  labelIdentificacionPersonalizadaViajes,
} from "@/lib/viajesFlota";
import { ExcelExportModal } from "@/components/stock/ExcelExportModal";
import {
  liquidacionesExportColumns,
  generarLiquidacionesExcel,
} from "@/lib/liquidacionesExcelExport";
import {
  transportistasLiquidacionOpcionesDesdeViaje,
  viajePendienteComprobanteTransportista,
} from "@/lib/viajesComprobantes";
import type { ArcaConfig, LiquidacionEstado, Viaje } from "@/types/api";
import { LiquidacionPagoBadge } from "@/components/liquidaciones/LiquidacionPagoBadge";
import { usePuedeOperar } from "@/hooks/usePermisosRol";

const ESTADO_LABEL: Record<LiquidacionEstado, string> = {
  borrador: "BORRADOR",
  pendiente_cae: "ESPERANDO AFIP",
  autorizado: "LIQUIDADO",
  error: "ERROR DE AFIP",
  anulado: "ANULADO",
  pendiente_anulacion: "PENDIENTE DE ANULACIÓN",
};

/** Estados ofrecidos en el filtro del listado, en este orden. */
const ESTADOS_FILTRO: LiquidacionEstado[] = [
  "autorizado",
  "pendiente_anulacion",
  "anulado",
  "borrador",
];

const ESTADO_CLASS: Record<LiquidacionEstado, string> = {
  borrador: "bg-gray-100 text-gray-700",
  pendiente_cae: "bg-amber-100 text-amber-800",
  autorizado: "bg-emerald-100 text-emerald-800",
  error: "bg-red-100 text-red-800",
  anulado: "bg-gray-100 text-gray-500 line-through",
  pendiente_anulacion: "bg-amber-100 text-amber-800",
};

/**
 * Estado que se muestra (badge, filtro y orden). Una liquidación manual (monotributista en
 * empresa con ARCA) queda en `borrador` para siempre pero ya está liquidada: se ve LIQUIDADO.
 */
function estadoMostrado(liq: { estado: LiquidacionEstado; manual?: boolean }): LiquidacionEstado {
  return liq.manual && liq.estado === "borrador" ? "autorizado" : liq.estado;
}

function fmtMoney(n: number) {
  return `$${n.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fmtDate(iso: string) {
  if (!iso) return "—";
  const s = iso.slice(0, 10);
  const [y, m, d] = s.split("-");
  return `${d}/${m}/${y}`;
}

/** "dd/mm" sin año, como las fechas de carga/descarga de la grilla de Viajes. Fecha sin hora: se lee del string, sin zona horaria. */
function fmtDateCorta(iso: string) {
  if (!iso) return "—";
  const [, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}`;
}

function transportistaNombre(liq: LiquidacionConTransportista) {
  return liq.transportista?.nombre ?? liq.transportistaId;
}

/** Columnas de la grilla que se pueden ordenar con click en el título. */
type LiquidacionSortField =
  | "comprobante"
  | "transportista"
  | "emision"
  | "periodo"
  | "bruto"
  | "comision"
  | "iva"
  | "liquido"
  | "estado";

/** Estado en orden del circuito, no alfabético. */
const LIQUIDACION_ESTADO_ORDEN: Record<string, number> = {
  borrador: 1,
  pendiente_cae: 2,
  autorizado: 3,
  error: 4,
  pendiente_anulacion: 5,
  anulado: 6,
};

function LiquidacionAccionesMenu({
  liq,
  hasArca,
  metodoAnulacion,
  isBusy,
  onVer,
  onEmitir,
  onVerAnulacion,
  onAnular,
  onMarcarPendienteAnulacion,
  onConfirmarAnulacionManual,
  onEliminar,
  onVerComprobante,
  onAdjuntarComprobante,
  onDescargarPdfLiquidacion,
  onDescargarComprobante,
  onDescargarAnulacion,
  open: openProp,
  onOpenChange,
}: {
  liq: LiquidacionConTransportista;
  hasArca: boolean;
  metodoAnulacion: "nota_credito_debito" | "manual";
  isBusy: boolean;
  onVer: () => void;
  onEmitir: () => void;
  onVerAnulacion: () => void;
  onAnular: () => void;
  onMarcarPendienteAnulacion: () => void;
  onConfirmarAnulacionManual: () => void;
  onEliminar: () => void;
  onVerComprobante: () => void;
  /** Sin ARCA: "Adjuntar comprobante" si la liquidación todavía no tiene archivo. */
  onAdjuntarComprobante?: () => void;
  /** Sin ARCA: "PDF de liquidación" (resumen que genera Vialto), aparte del comprobante adjunto. */
  onDescargarPdfLiquidacion?: () => void;
  /** Con ARCA: bajan el PDF del CVLP / de su NC-ND con su nombre ("Liquido Producto A 00002-…"). */
  onDescargarComprobante?: () => void;
  onDescargarAnulacion?: () => void;
  /** Si se pasa junto con `onOpenChange`, el abierto/cerrado pasa a ser controlado por el padre (ej. click en la fila de la tabla). */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const controlado = openProp !== undefined;
  const open = controlado ? openProp : internalOpen;
  const setOpen = controlado ? (onOpenChange ?? (() => {})) : setInternalOpen;
  // Solo quien opera Liquidaciones emite, anula, adjunta o elimina (matriz
  // `lib/permisosRol.ts`); un Miembro solo consulta.
  const operar = usePuedeOperar("liquidaciones");

  const puedeEmitir =
    operar && hasArca && (liq.estado === "borrador" || liq.estado === "error");
  const puedeEliminar =
    operar &&
    (liq.estado === "borrador" ||
      liq.estado === "error" ||
      liq.estado === "pendiente_cae");
  const puedeAnular =
    operar && hasArca && liq.estado === "autorizado" && metodoAnulacion !== "manual";
  const puedeMarcarPendienteAnulacion =
    operar && hasArca && liq.estado === "autorizado" && metodoAnulacion === "manual";
  const puedeConfirmarAnulacionManual =
    operar && hasArca && liq.estado === "pendiente_anulacion";
  const tienePdf =
    hasArca &&
    (liq.estado === "autorizado" ||
      liq.estado === "anulado" ||
      liq.estado === "pendiente_anulacion");
  // Anulación por NC/ND (PDF generado) o manual (comprobante subido al confirmarla).
  const anulacionManual = liq.anulacionMetodo === "manual";
  const tieneComprobanteAnulacion =
    hasArca &&
    liq.estado === "anulado" &&
    (anulacionManual
      ? Boolean(liq.anulacionManualComprobanteUrl?.trim())
      : Boolean(liq.anulacionCae));
  const tieneComprobanteAdjunto =
    !hasArca && Boolean(liq.comprobanteUrl?.trim());
  // Con ARCA el comprobante es el PDF del CVLP: se abre en otra pestaña.
  const puedeVerComprobante = tieneComprobanteAdjunto || tienePdf;

  const options: AccionOpcion[] = [
    { id: "ver", label: "Ver liquidación", icon: Eye, onClick: onVer },
  ];
  if (puedeEmitir) {
    const conError = liq.estado === "error";
    options.push({
      id: conError ? "reintentar" : "emitir",
      label: isBusy ? "Emitiendo…" : conError ? "Reintentar emisión" : "Emitir",
      icon: conError ? RotateCw : Receipt,
      onClick: onEmitir,
      disabled: isBusy,
    });
  }
  if (puedeVerComprobante) {
    options.push({
      id: "comprobante",
      label: "Ver comprobante",
      icon: FileText,
      onClick: onVerComprobante,
    });
  }
  if (onDescargarComprobante && tienePdf && liq.cbteNro != null) {
    options.push({
      id: "descargar-comprobante",
      label: "Descargar comprobante",
      icon: Download,
      onClick: onDescargarComprobante,
    });
  }
  if (onDescargarPdfLiquidacion && !hasArca) {
    options.push({
      id: "descargar-pdf-liquidacion",
      label: "Descargar PDF de liquidación",
      icon: Download,
      onClick: onDescargarPdfLiquidacion,
    });
  }
  if (operar && onAdjuntarComprobante && !hasArca && !liq.comprobanteUrl?.trim()) {
    options.push({
      id: "adjuntar-comprobante",
      label: "Adjuntar comprobante",
      icon: Paperclip,
      onClick: onAdjuntarComprobante,
    });
  }
  if (tieneComprobanteAnulacion) {
    // Igual que "Ver Nota de Crédito" de Facturas: se abre en otra pestaña, no se descarga.
    options.push({
      id: "ver-anulacion",
      label: "Ver anulación",
      description: anulacionManual
        ? "Comprobante de anulación manual"
        : anulacionComprobanteLabel(liq.anulacionCbteTipo),
      icon: FileMinus,
      onClick: onVerAnulacion,
    });
  }
  if (onDescargarAnulacion && tieneComprobanteAnulacion && !anulacionManual) {
    options.push({
      id: "descargar-anulacion",
      label: "Descargar anulación",
      description: anulacionComprobanteLabel(liq.anulacionCbteTipo),
      icon: Download,
      onClick: onDescargarAnulacion,
    });
  }
  if (puedeAnular) {
    options.push({
      id: "anular",
      label: isBusy ? "Anulando…" : "Anular",
      icon: Ban,
      onClick: onAnular,
      danger: true,
      disabled: isBusy,
    });
  }
  if (puedeMarcarPendienteAnulacion) {
    options.push({
      id: "marcar-pendiente-anulacion",
      label: isBusy ? "Procesando…" : "Marcar pendiente de anulación",
      icon: Ban,
      onClick: onMarcarPendienteAnulacion,
      danger: true,
      disabled: isBusy,
    });
  }
  if (puedeConfirmarAnulacionManual) {
    options.push({
      id: "confirmar-anulacion-manual",
      label: isBusy ? "Procesando…" : "Confirmar anulación",
      icon: Ban,
      onClick: onConfirmarAnulacionManual,
      danger: true,
      disabled: isBusy,
    });
  }
  if (puedeEliminar) {
    options.push({
      id: "eliminar",
      label: isBusy ? "Eliminando…" : "Eliminar",
      icon: Trash2,
      onClick: onEliminar,
      danger: true,
      disabled: isBusy,
    });
  }

  // El error de una acción (emitir, anular, PDF) ya no se muestra debajo de los íconos
  // — agrandaba la fila —: lo muestra un modal a nivel de página (`actionError`).
  return (
    <AccionesFila
      options={options}
      destacadas={LIQUIDACION_ACCIONES_DESTACADAS}
      maxIconos={3}
      subtitle={transportistaNombre(liq)}
      open={open}
      onOpenChange={setOpen}
    />
  );
}

export function LiquidacionesTenantPage() {
  const { getToken, isLoaded, isSignedIn, sessionClaims, orgId } = useAuth();
  const { abrirAdjunto, visorAdjunto } = useAbrirAdjunto();
  const { user } = useUser();
  const { showToast } = useToast();
  const location = useLocation();
  const tenants = useTenantsList();
  const puedeOperarLiquidaciones = usePuedeOperar("liquidaciones");
  const { filtroEmpresa, onChangeTenant } = useTenantFiltroUrl();
  const { tenant, transportistas: transportistasBase, proveedoresFlete, refreshTransportistas, refreshClientes } =
    useMaestroData();

  const isSuperAdmin = Boolean(
    user?.publicMetadata?.role === "superadmin" ||
    user?.unsafeMetadata?.role === "superadmin" ||
    JSON.stringify(sessionClaims || {})
      .toLowerCase()
      .includes("superadmin"),
  );

  const activeTenantId = isSuperAdmin ? filtroEmpresa : (orgId ?? "");
  const { paisFijo } = useTenantPaisFijo(
    isSuperAdmin && activeTenantId ? activeTenantId : undefined,
  );
  // Nombre que la empresa le da al transportista (superadmin, ej. "Fletero").
  const tl = useTransportistaLabels(isSuperAdmin && activeTenantId ? activeTenantId : undefined);
  const tFrase = transportistaEnFrase(tl.singular);
  const exportColumns = useMemo(
    () => liquidacionesExportColumns(paisFijo),
    [paisFijo],
  );
  const empresaModules = isSuperAdmin
    ? (tenants?.find((t) => t.clerkOrgId === activeTenantId)?.modules ?? [])
    : (tenant?.modules ?? []);
  const hasArca = canAccessEmisionLiquidoProductoArca(empresaModules);
  const transportistas = hasArca ? transportistasBase : proveedoresFlete;
  const empresaTenant = isSuperAdmin
    ? tenants?.find((t) => t.clerkOrgId === activeTenantId)
    : tenant;
  const metodoAnulacion: "nota_credito_debito" | "manual" =
    empresaTenant?.liquidacionAnulacionMetodo === "manual"
      ? "manual"
      : "nota_credito_debito";

  const { isVisible: isLiqFieldVisible } = useFieldConfig("liquidaciones");
  // Columna "Período": se oculta si el superadmin desactivó las dos fechas
  // (desde/hasta) en el alta de liquidación de esta empresa.
  const mostrarPeriodo =
    isLiqFieldVisible("alta_liquidacion", "fechaDesde") ||
    isLiqFieldVisible("alta_liquidacion", "fechaHasta");

  const [rows, setRows] = useState<LiquidacionConTransportista[] | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const { orden, ordenColumna } = useOrdenColumna<LiquidacionSortField>(
    () => setPage(1),
    {
      comprobante: "numero",
      emision: "fecha",
      periodo: "fecha",
      bruto: "numero",
      comision: "numero",
      iva: "numero",
      liquido: "numero",
    },
  );

  const [estadoFilter, setEstadoFilter] = useState<LiquidacionEstado | "todos">(
    "todos",
  );
  const [transportistaFilter, setTransportistaFilter] = useState("");
  /** N° de comprobante: texto libre, matchea "0003-00000062", "3-62", "62" o el N° del proveedor. */
  const [numeroFilter, setNumeroFilter] = useState("");
  /** Buscador general de arriba de la grilla: cada palabra en el comprobante o el transportista. */
  const [busqueda, setBusqueda] = useState("");
  const [periodoDesdeFilter, setPeriodoDesdeFilter] = useState("");
  const [periodoHastaFilter, setPeriodoHastaFilter] = useState("");
  /** Fecha de emisión (YYYY-MM-DD), como el filtro Emisión de Facturas (pedido NyM). */
  const [emisionDesdeFilter, setEmisionDesdeFilter] = useState("");
  const [emisionHastaFilter, setEmisionHastaFilter] = useState("");

  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [libroIvaOpen, setLibroIvaOpen] = useState(false);
  const [exportandoExcel, setExportandoExcel] = useState(false);

  function aplicarFiltroEstado(val: LiquidacionEstado | "todos") {
    setEstadoFilter(val);
    setPage(1);
  }
  function aplicarFiltroTransportista(val: string) {
    setTransportistaFilter(val);
    setPage(1);
  }
  function aplicarPeriodoDesdeFilter(val: string) {
    setPeriodoDesdeFilter(val);
    setPage(1);
  }
  function aplicarPeriodoHastaFilter(val: string) {
    setPeriodoHastaFilter(val);
    setPage(1);
  }
  function limpiarFiltros() {
    setEstadoFilter("todos");
    setTransportistaFilter("");
    setNumeroFilter("");
    setBusqueda("");
    setPeriodoDesdeFilter("");
    setPeriodoHastaFilter("");
    setEmisionDesdeFilter("");
    setEmisionHastaFilter("");
    setPage(1);
  }

  const anyFiltroActivo =
    (hasArca && estadoFilter !== "todos") ||
    !!numeroFilter.trim() ||
    !!busqueda.trim() ||
    !!transportistaFilter ||
    !!emisionDesdeFilter ||
    !!emisionHastaFilter ||
    !!periodoDesdeFilter ||
    !!periodoHastaFilter;

  const [config, setConfig] = useState<ArcaConfig | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<{
    id: string;
    msg: string;
    detalle?: string;
  } | null>(null);
  const [verLoadingId, setVerLoadingId] = useState<string | null>(null);
  /** Fila/card clickeada: abre el menú de acciones de esa liquidación en vez del modal de detalle. */
  const [accionesAbiertoLiqId, setAccionesAbiertoLiqId] = useState<string | null>(null);
  const [pendingEmitir, setPendingEmitir] =
    useState<LiquidacionConTransportista | null>(null);
  const [showCrear, setShowCrear] = useState(false);
  /** Liquidación anulada que se vuelve a emitir: "Nueva liquidación" se abre precargada con ella. */
  const [copiaLiquidacion, setCopiaLiquidacion] =
    useState<LiquidacionConTransportista | null>(null);
  const [viajesTodos, setViajesTodos] = useState<Viaje[]>([]);
  const [viajesTodosLoading, setViajesTodosLoading] = useState(false);
  /** true = `viajesTodos` es la carga vigente de esta empresa (false mientras carga o si falló). */
  const [viajesTodosCargados, setViajesTodosCargados] = useState(false);
  const [anularConfirm, setAnularConfirm] =
    useState<LiquidacionConTransportista | null>(null);
  const [pendienteAnulacionConfirm, setPendienteAnulacionConfirm] =
    useState<LiquidacionConTransportista | null>(null);
  const [confirmarAnulacionManualTarget, setConfirmarAnulacionManualTarget] =
    useState<LiquidacionConTransportista | null>(null);
  const [eliminarConfirm, setEliminarConfirm] =
    useState<LiquidacionConTransportista | null>(null);
  const [anularTipo, setAnularTipo] = useState<"nota_credito" | "nota_debito">(
    "nota_credito",
  );
  /** Liquidación sin ARCA a la que se le adjunta el comprobante (modal). */
  const [adjuntarLiq, setAdjuntarLiq] = useState<LiquidacionConTransportista | null>(
    null,
  );
  const [detail, setDetail] = useState<
    | { mode: "view"; liq: LiquidacionConTransportista }
    | { mode: "edit"; liq: LiquidacionConTransportista }
    | null
  >(null);

  function canEditLiquidacion(liq: LiquidacionConTransportista) {
    if (!liquidacionConArca(hasArca, liq)) return true;
    return (
      liq.estado === "borrador" ||
      liq.estado === "error" ||
      liq.estado === "pendiente_cae"
    );
  }

  /**
   * Se recarga en cada apertura de "Nueva liquidación" (no una sola vez): después de
   * liquidar, un transportista que ya no tiene nada pendiente seguía en el select hasta
   * recargar la página, y en superadmin quedaban los viajes de la empresa anterior.
   * Mismo criterio que `refetchViajesParaFacturar` en Facturación.
   */
  async function cargarViajesTodos() {
    if (viajesTodosLoading || !activeTenantId) return;
    setViajesTodosLoading(true);
    setViajesTodosCargados(false);
    try {
      const url = isSuperAdmin
        ? `/api/platform/viajes?tenantId=${encodeURIComponent(activeTenantId)}`
        : "/api/viajes";
      const data = await apiJson<Viaje[]>(url, () => getToken());
      setViajesTodos(data);
      setViajesTodosCargados(true);
    } catch {
      // best-effort: si falla, el select de "Nueva liquidación" muestra todos los transportistas
      // (la tabla del modal trae sus viajes aparte, así que igual se puede liquidar)
    } finally {
      setViajesTodosLoading(false);
    }
  }

  /**
   * Transportistas con al menos un viaje pendiente de liquidar, para el select de
   * "Nueva liquidación" (no aplica al filtro del listado, que debe seguir mostrando
   * todos los transportistas). Mismo criterio que la tabla del modal (viajes del
   * transportista sin liquidación activa para él, sin cancelados). Mientras los viajes
   * cargan (select deshabilitado) o si la carga falló, se muestra la lista completa; ya
   * cargados y sin nada pendiente, queda vacía.
   */
  const transportistasParaNuevaLiquidacion = useMemo(() => {
    if (viajesTodosLoading || !viajesTodosCargados) return transportistas;
    const ids = new Set<string>();
    for (const v of viajesTodos) {
      if (v.etapa === "cancelado") continue;
      if (!viajePendienteComprobanteTransportista(v)) continue;
      for (const opt of transportistasLiquidacionOpcionesDesdeViaje(
        v,
        transportistas,
      )) {
        ids.add(opt.id);
      }
    }
    return transportistas.filter((t) => ids.has(t.id));
  }, [transportistas, viajesTodos, viajesTodosLoading, viajesTodosCargados]);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    if (!activeTenantId) {
      setRows(null);
      setConfig(null);
      return;
    }

    let cancelled = false;
    const qsTenant = `?tenantId=${encodeURIComponent(activeTenantId)}`;

    void (async () => {
      try {
        const data = await apiJson<LiquidacionConTransportista[]>(
          `/api/integracion-arca/liquidaciones${qsTenant}`,
          () => getToken(),
        );
        const cfg = await apiJson<ArcaConfig | null>(
          `/api/integracion-arca/config${qsTenant}`,
          () => getToken(),
        ).catch(() => null);
        if (!cancelled) {
          setRows(data);
          setConfig(cfg);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) setError(friendlyError(err, "arca"));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [getToken, isLoaded, isSignedIn, activeTenantId, hasArca]);

  /**
   * Deep-link `?liquidacion=<id>` (ej. desde el detalle de facturación/liquidación de un viaje).
   * Con `&emitir=1` (botones "Reintentar"/"Continuar liquidación" de Viajes) abre directo
   * la emisión si la liquidación sigue con error de ARCA o en borrador; si no, cae en la
   * vista normal.
   */
  const [searchParams, setSearchParams] = useSearchParams();
  useEffect(() => {
    if (!isLoaded || !isSignedIn || !activeTenantId) return;
    const id = searchParams.get("liquidacion")?.trim();
    if (!id) return;
    const emitir = searchParams.get("emitir") === "1";
    let cancelled = false;
    void (async () => {
      try {
        const full = await apiJson<LiquidacionConTransportista>(
          `/api/integracion-arca/liquidaciones/${encodeURIComponent(id)}?tenantId=${encodeURIComponent(activeTenantId)}`,
          () => getToken(),
        );
        if (cancelled) return;
        const liq = { ...full, conceptosLineas: full.conceptosLineas ?? [] };
        // `error` (reintentar) o `borrador` (continuar). Viajes solo manda `emitir=1`
        // para tenants con ARCA, así que no depende de que los módulos ya hayan cargado.
        if (emitir && (liq.estado === "error" || liq.estado === "borrador")) {
          setPendingEmitir(liq);
        } else {
          setDetail({ mode: "view", liq });
        }
      } catch {
        // Si no se pudo resolver (id inválido, sin permisos), no bloqueamos la pantalla.
      } finally {
        if (!cancelled) {
          setSearchParams(
            (p) => {
              const next = new URLSearchParams(p);
              next.delete("liquidacion");
              next.delete("emitir");
              return next;
            },
            { replace: true },
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    isLoaded,
    isSignedIn,
    activeTenantId,
    searchParams,
    setSearchParams,
    getToken,
  ]);

  // `?estado=pendiente_anulacion` (link del email semanal de pendientes de anular): abre el
  // listado con ese filtro aplicado.
  useEffect(() => {
    if (searchParams.get("estado") !== "pendiente_anulacion") return;
    aplicarFiltroEstado("pendiente_anulacion");
    setSearchParams(
      (p) => {
        const next = new URLSearchParams(p);
        next.delete("estado");
        return next;
      },
      { replace: true },
    );
  }, [searchParams, setSearchParams]);

  /**
   * "Adjuntar comprobante" (sin ARCA): sube el archivo y guarda archivo + N° de factura
   * del proveedor (mismos campos que la edición de la liquidación).
   */
  async function guardarAdjuntoLiquidacion(
    liq: LiquidacionConTransportista,
    datos: { numero: string; file: File; comprobante?: ComprobanteManualDraft; fecha?: string },
  ) {
    const comprobanteUrl = await uploadComprobante(
      () => getToken(),
      datos.file,
      "integracion-arca",
      isSuperAdmin ? activeTenantId : undefined,
    );
    const updated = await apiJson<LiquidacionConTransportista>(
      `/api/integracion-arca/liquidaciones/${encodeURIComponent(liq.id)}?tenantId=${encodeURIComponent(activeTenantId)}`,
      () => getToken(),
      {
        method: "PATCH",
        body: JSON.stringify({
          comprobanteUrl,
          numeroComprobanteProveedor: datos.numero || null,
          // Liquidación manual: factura del transportista por separado (Libro IVA).
          ...(datos.comprobante ? payloadComprobanteLiquidacion(datos.comprobante) : {}),
          // Sin ARCA: fecha del comprobante del proveedor.
          ...(datos.fecha ? { proveedorCbteFecha: datos.fecha } : {}),
        }),
      },
    );
    const merged = {
      ...updated,
      transportista: updated.transportista ?? liq.transportista,
      conceptosLineas: updated.conceptosLineas ?? liq.conceptosLineas,
    };
    setRows((prev) => prev?.map((r) => (r.id === liq.id ? merged : r)) ?? prev);
    setDetail((d) => (d && d.liq.id === liq.id ? { ...d, liq: merged } : d));
    setAdjuntarLiq(null);
    showToast("Comprobante adjuntado", "success");
  }

  /** Al cerrar el modal de emisión (emitida, guardada o con error de ARCA): refresca la fila. */
  function onEmitirSuccess(updated: LiquidacionConTransportista) {
    setRows(
      (prev) =>
        prev?.map((r) =>
          r.id === updated.id
            ? {
                ...updated,
                transportista: updated.transportista ?? r.transportista,
                conceptosLineas: updated.conceptosLineas ?? r.conceptosLineas,
              }
            : r,
        ) ?? prev,
    );
    setPendingEmitir(null);
  }

  // "Volver a emitir" una liquidación anulada desde otra pantalla (Viajes, Cuenta corriente):
  // llega por el state de navegación y abre "Nueva liquidación" precargada con ella.
  const volverAEmitirIdRef = useRef(
    (location.state as { volverAEmitirLiquidacionId?: string } | null)
      ?.volverAEmitirLiquidacionId?.trim() ?? "",
  );
  useEffect(() => {
    const id = volverAEmitirIdRef.current;
    if (!id || !activeTenantId) return;
    volverAEmitirIdRef.current = "";
    window.history.replaceState({}, "");
    void (async () => {
      try {
        const liq = await apiJson<LiquidacionConTransportista>(
          `/api/integracion-arca/liquidaciones/${encodeURIComponent(id)}?tenantId=${encodeURIComponent(activeTenantId)}`,
          () => getToken(),
        );
        setCopiaLiquidacion(liq);
        setShowCrear(true);
        void cargarViajesTodos();
      } catch (e) {
        showToast(friendlyError(e, "liquidaciones"), "error");
      }
    })();
    // `cargarViajesTodos` no está memoizado; el ref ya evita que se dispare dos veces.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTenantId, getToken]);

  async function confirmEliminar() {
    const liq = eliminarConfirm;
    if (!liq || busyId) return;
    setActionError(null);
    setBusyId(liq.id);
    try {
      const qsTenant = `?tenantId=${encodeURIComponent(activeTenantId)}`;
      await apiFetch(
        `/api/integracion-arca/liquidaciones/${encodeURIComponent(liq.id)}${qsTenant}`,
        () => getToken(),
        { method: "DELETE" },
      );
      setRows((prev) => prev?.filter((r) => r.id !== liq.id) ?? prev);
      setEliminarConfirm(null);
      setDetail((prev) =>
        prev?.mode === "view" && prev.liq.id === liq.id ? null : prev,
      );
      showToast("Liquidación eliminada.");
    } catch (err) {
      setActionError({
        id: liq.id,
        msg: friendlyError(err, "arca"),
        detalle: getArcaErrorDetalle(err),
      });
    } finally {
      setBusyId(null);
    }
  }

  async function confirmAnular(motivo: string) {
    const liq = anularConfirm;
    if (!liq || busyId) return;
    setActionError(null);
    setBusyId(liq.id);
    try {
      const qsTenant = `?tenantId=${encodeURIComponent(activeTenantId)}`;
      const updated = await apiJson<LiquidacionConTransportista>(
        `/api/integracion-arca/liquidaciones/${encodeURIComponent(liq.id)}/anular${qsTenant}`,
        () => getToken(),
        {
          method: "POST",
          body: JSON.stringify({ motivo, tipoAnulacion: anularTipo }),
        },
      );
      setRows(
        (prev) => prev?.map((r) => (r.id === updated.id ? updated : r)) ?? prev,
      );
      setAnularConfirm(null);
      setDetail((prev) =>
        prev?.liq.id === updated.id
          ? { mode: "view", liq: { ...prev.liq, ...updated } }
          : prev,
      );
      showToast("Liquidación anulada.");
    } catch (err) {
      setActionError({
        id: liq.id,
        msg: friendlyError(err, "arca"),
        detalle: getArcaErrorDetalle(err),
      });
    } finally {
      setBusyId(null);
    }
  }

  async function confirmMarcarPendienteAnulacion() {
    const liq = pendienteAnulacionConfirm;
    if (!liq || busyId) return;
    setActionError(null);
    setBusyId(liq.id);
    try {
      const qsTenant = `?tenantId=${encodeURIComponent(activeTenantId)}`;
      const updated = await apiJson<LiquidacionConTransportista>(
        `/api/integracion-arca/liquidaciones/${encodeURIComponent(liq.id)}/marcar-pendiente-anulacion${qsTenant}`,
        () => getToken(),
        { method: "POST" },
      );
      setRows(
        (prev) => prev?.map((r) => (r.id === updated.id ? updated : r)) ?? prev,
      );
      setPendienteAnulacionConfirm(null);
      setDetail((prev) =>
        prev?.liq.id === updated.id
          ? { mode: "view", liq: { ...prev.liq, ...updated } }
          : prev,
      );
      showToast("Liquidación marcada como pendiente de anulación.");
    } catch (err) {
      setActionError({
        id: liq.id,
        msg: friendlyError(err, "arca"),
        detalle: getArcaErrorDetalle(err),
      });
    } finally {
      setBusyId(null);
    }
  }

  async function confirmConfirmarAnulacionManual(args: {
    motivo: string;
    comprobanteUrl: string;
  }) {
    const liq = confirmarAnulacionManualTarget;
    if (!liq || busyId) return;
    setActionError(null);
    setBusyId(liq.id);
    try {
      const qsTenant = `?tenantId=${encodeURIComponent(activeTenantId)}`;
      const updated = await apiJson<LiquidacionConTransportista>(
        `/api/integracion-arca/liquidaciones/${encodeURIComponent(liq.id)}/confirmar-anulacion-manual${qsTenant}`,
        () => getToken(),
        { method: "POST", body: JSON.stringify(args) },
      );
      setRows(
        (prev) => prev?.map((r) => (r.id === updated.id ? updated : r)) ?? prev,
      );
      setConfirmarAnulacionManualTarget(null);
      // Acción terminal (mismo patrón que confirmEliminar): cerrar el detalle en vez de
      // dejarlo abierto — el usuario ya confirmó, la grilla y el toast confirman el cambio.
      setDetail((prev) =>
        prev?.mode === "view" && prev.liq.id === updated.id ? null : prev,
      );
      showToast("Liquidación anulada.");
    } catch (err) {
      setActionError({
        id: liq.id,
        msg: friendlyError(err, "arca"),
        detalle: getArcaErrorDetalle(err),
      });
    } finally {
      setBusyId(null);
    }
  }

  /** Abre el PDF en una pestaña nueva. */
  async function verPdfEnPestania(
    url: string,
    errorMsg: string,
    liqId: string,
  ) {
    const ventana = window.open("", "_blank");
    try {
      const res = await apiFetch(url, () => getToken());
      if (!res.ok) throw new Error(errorMsg);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      if (ventana) {
        ventana.location.href = blobUrl;
      } else {
        window.open(blobUrl, "_blank");
      }
    } catch (err) {
      ventana?.close();
      setActionError({
        id: liqId,
        msg: friendlyError(err, "arca"),
        detalle: getArcaErrorDetalle(err),
      });
    }
  }

  /**
   * Clip de la grilla: adjunto subido (manual) o PDF del CVLP si se emitió por ARCA
   * (no tiene URL guardada, se genera al pedirlo). Sin comprobante, sin clip.
   */
  /** Adjunto guardado (comprobante o anulación manual) en pestaña nueva, abierta en el click. */
  function verAdjunto(url: string | null | undefined, titulo = "Comprobante") {
    const u = url?.trim();
    if (u) abrirAdjunto({ url: u }, titulo);
  }

  function abrirComprobanteClip(liq: LiquidacionConTransportista): (() => void) | undefined {
    if (liq.comprobanteUrl?.trim()) return () => verAdjunto(liq.comprobanteUrl);
    if (liq.cbteNro != null) return () => void verPdf(liq);
    return undefined;
  }

  /**
   * N° de comprobante: el del CVLP (PV-número) con ARCA, o el de la factura del proveedor
   * sin ARCA. Sin número: "" si tiene adjunto (queda solo el clip), "—" si no tiene nada.
   */
  /** Lo que se ve en cada celda es lo que ordena. */
  function clavesOrdenLiquidacion(
    liq: LiquidacionConTransportista,
    by: LiquidacionSortField,
  ): ValorOrden[] {
    switch (by) {
      case "comprobante": {
        const n = numeroLiquidacion(liq);
        return [n === "—" ? null : n];
      }
      case "transportista":
        return [transportistaNombre(liq)];
      case "emision": {
        const f = emisionDeLiquidacion(liq);
        return [f ? Date.parse(f) : null];
      }
      case "periodo":
        return [Date.parse(liq.periodoDesde), Date.parse(liq.periodoHasta)];
      case "bruto":
        return [liq.bruto];
      case "comision":
        return [liq.comisionPct];
      case "iva":
        return [liq.ivaPct];
      case "liquido":
        return [liq.liquido];
      case "estado":
        return [LIQUIDACION_ESTADO_ORDEN[estadoMostrado(liq)] ?? 9];
    }
  }

  function emisionDeLiquidacion(liq: LiquidacionConTransportista): string | null {
    return fechaEmisionLiquidacion(liq, liquidacionConArca(hasArca, liq));
  }

  function numeroLiquidacion(liq: LiquidacionConTransportista): string {
    if (liq.cbteNro != null) return nroComprobante(liq.ptoVenta, liq.cbteNro);
    const proveedor = liq.numeroComprobanteProveedor?.trim();
    if (proveedor) return proveedor;
    // Sin ARCA y sin adjunto se ofrece "Adjuntar comprobante" en lugar del "—".
    return liq.comprobanteUrl?.trim() || !liquidacionConArca(hasArca, liq) ? "" : "—";
  }

  /**
   * Filtro de Número: compara contra el formato completo ("0003-00000062") y sin ceros a
   * la izquierda ("3-62"), así matchea como lo escriba el usuario.
   */
  function coincideNumeroLiquidacion(liq: LiquidacionConTransportista, q: string): boolean {
    const busqueda = q.trim().toLowerCase();
    const proveedor = liq.numeroComprobanteProveedor?.trim().toLowerCase();
    if (proveedor?.includes(busqueda)) return true;
    if (liq.cbteNro == null) return false;
    const completo = nroComprobante(liq.ptoVenta, liq.cbteNro);
    const corto = `${liq.ptoVenta ?? 0}-${liq.cbteNro}`;
    return completo.includes(busqueda) || corto.includes(busqueda);
  }

  function verPdf(liq: LiquidacionConTransportista) {
    const qsTenant = `?tenantId=${encodeURIComponent(activeTenantId)}`;
    return verPdfEnPestania(
      `/api/integracion-arca/liquidaciones/${encodeURIComponent(liq.id)}/pdf${qsTenant}`,
      "Error al generar el PDF",
      liq.id,
    );
  }

  /** Baja el PDF del CVLP o de su anulación con su nombre (pedido NyM, oct 2026). */
  function descargarPdfArca(
    liq: LiquidacionConTransportista,
    kind: "liquidacion" | "anulacion",
  ) {
    return descargarPdfLiquidacionArca(liq.id, kind, () => getToken(), activeTenantId).catch(
      (err) =>
        setActionError({
          id: liq.id,
          msg: friendlyError(err, "arca"),
          detalle: getArcaErrorDetalle(err),
        }),
    );
  }

  function verPdfAnulacion(liq: LiquidacionConTransportista) {
    const qsTenant = `?tenantId=${encodeURIComponent(activeTenantId)}`;
    return verPdfEnPestania(
      `/api/integracion-arca/liquidaciones/${encodeURIComponent(liq.id)}/pdf-anulacion${qsTenant}`,
      "Error al generar el PDF de la anulación",
      liq.id,
    );
  }

  /**
   * Segundo clip (rojo) de la columna Comprobante: el comprobante que anuló la liquidación
   * (NC/ND de ARCA o el adjunto de la anulación manual). Mismo criterio que "Ver anulación".
   */
  function abrirAnulacionClip(liq: LiquidacionConTransportista): (() => void) | undefined {
    if (!hasArca || liq.estado !== "anulado") return undefined;
    if (liq.anulacionMetodo === "manual") {
      const url = liq.anulacionManualComprobanteUrl?.trim();
      return url ? () => verAdjunto(url, "Comprobante de anulación") : undefined;
    }
    return liq.anulacionCae ? () => void verPdfAnulacion(liq) : undefined;
  }

  function accionesProps(liq: LiquidacionConTransportista) {
    // Liquidación manual (monotributista) en empresa con ARCA: mismas acciones que sin ARCA.
    const conArca = liquidacionConArca(hasArca, liq);
    return {
      liq,
      hasArca: conArca,
      metodoAnulacion,
      isBusy: busyId === liq.id,
      open: accionesAbiertoLiqId === liq.id,
      onOpenChange: (o: boolean) => setAccionesAbiertoLiqId(o ? liq.id : null),
      onVer: () => {
        setVerLoadingId(liq.id);
        void (async () => {
          try {
            const full = await apiJson<LiquidacionConTransportista>(
              `/api/integracion-arca/liquidaciones/${encodeURIComponent(liq.id)}`,
              () => getToken(),
            );
            setDetail({
              mode: "view",
              liq: {
                ...full,
                transportista: full.transportista ?? liq.transportista,
                conceptosLineas:
                  full.conceptosLineas ?? liq.conceptosLineas ?? [],
              },
            });
          } catch (err) {
            setActionError({
              id: liq.id,
              msg: friendlyError(err, "liquidaciones"),
            });
            setDetail({
              mode: "view",
              liq: {
                ...liq,
                conceptosLineas: liq.conceptosLineas ?? [],
              },
            });
          } finally {
            setVerLoadingId(null);
          }
        })();
      },
      onEmitir: () => setPendingEmitir(liq),
      onVerAnulacion: () => {
        if (liq.anulacionMetodo === "manual" && liq.anulacionManualComprobanteUrl) {
          verAdjunto(liq.anulacionManualComprobanteUrl, "Comprobante de anulación");
        } else {
          void verPdfAnulacion(liq);
        }
      },
      onAnular: () => setAnularConfirm(liq),
      onMarcarPendienteAnulacion: () => setPendienteAnulacionConfirm(liq),
      onConfirmarAnulacionManual: () => setConfirmarAnulacionManualTarget(liq),
      onEliminar: () => setEliminarConfirm(liq),
      onVerComprobante: () => {
        if (conArca) void verPdf(liq);
        else verAdjunto(liq.comprobanteUrl);
      },
      onAdjuntarComprobante: !conArca ? () => setAdjuntarLiq(liq) : undefined,
      onDescargarPdfLiquidacion: !conArca
        ? () => void descargarPdfLiquidacionFila(liq)
        : undefined,
      onDescargarComprobante: conArca ? () => descargarPdfArca(liq, "liquidacion") : undefined,
      onDescargarAnulacion: conArca ? () => descargarPdfArca(liq, "anulacion") : undefined,
    };
  }

  function descargarPdfLiquidacionFila(liq: LiquidacionConTransportista) {
    return descargarPdfLiquidacion(
      liq.id,
      () => getToken(),
      isSuperAdmin ? activeTenantId : undefined,
    ).catch((e) => showToast(friendlyError(e, "arca"), "error"));
  }

  const filteredRows = rows
    ? rows.filter((r) => {
        if (hasArca && estadoFilter !== "todos" && estadoMostrado(r) !== estadoFilter)
          return false;
        if (transportistaFilter && r.transportistaId !== transportistaFilter)
          return false;
        if (numeroFilter.trim() && !coincideNumeroLiquidacion(r, numeroFilter))
          return false;
        if (busqueda.trim()) {
          const nombre = (r.transportista?.nombre ?? "").toLowerCase();
          const ok = busqueda
            .trim()
            .toLowerCase()
            .split(/\s+/)
            .every((p) => nombre.includes(p) || coincideNumeroLiquidacion(r, p));
          if (!ok) return false;
        }
        if (
          periodoDesdeFilter &&
          r.periodoHasta.slice(0, 10) < periodoDesdeFilter
        )
          return false;
        if (
          periodoHastaFilter &&
          r.periodoDesde.slice(0, 10) > periodoHastaFilter
        )
          return false;
        if (emisionDesdeFilter || emisionHastaFilter) {
          const dia = fechaDiaYmd(emisionDeLiquidacion(r));
          if (!dia) return false;
          if (emisionDesdeFilter && dia < emisionDesdeFilter) return false;
          if (emisionHastaFilter && dia > emisionHastaFilter) return false;
        }
        return true;
      })
    : null;
  // Click en el título de la columna: se ordena acá (la lista ya viene completa).
  const sortedRows =
    filteredRows && orden
      ? ordenarPorClaves(filteredRows, (r) => clavesOrdenLiquidacion(r, orden.by), orden.dir)
      : filteredRows;

  const totalItems = filteredRows ? filteredRows.length : 0;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  const meta = {
    total: totalItems,
    page,
    pageSize,
    totalPages,
    hasPrev: page > 1,
    hasNext: page < totalPages,
  };

  const paginatedRows = sortedRows
    ? sortedRows.slice((page - 1) * pageSize, page * pageSize)
    : null;

  async function handleExportarExcel(selectedIds: string[]) {
    if (!filteredRows || filteredRows.length === 0) {
      showToast("No hay datos para exportar", "error");
      return;
    }
    try {
      setExportandoExcel(true);
      const cols = exportColumns.filter((c) =>
        selectedIds.includes(c.id),
      );
      await generarLiquidacionesExcel(
        cols,
        sortedRows ?? filteredRows,
        "Liquidaciones_Exportadas",
        hasArca,
      );
      showToast("Excel exportado exitosamente", "success");
    } catch {
      showToast("Ocurrió un error al exportar el Excel", "error");
    } finally {
      setExportandoExcel(false);
      setExportModalOpen(false);
    }
  }

  const exportButton = activeTenantId && (!error || !isSuperAdmin) && (
    <button
      type="button"
      onClick={() => setExportModalOpen(true)}
      disabled={!filteredRows || filteredRows.length === 0 || exportandoExcel}
      className="inline-flex h-10 items-center gap-1.5 px-4 bg-white border border-black/15 text-sm uppercase tracking-wider text-vialto-charcoal transition-colors hover:bg-vialto-mist disabled:opacity-50 disabled:pointer-events-none"
    >
      <Download className="h-4 w-4" aria-hidden />
      {exportandoExcel ? "Generando..." : "Exportar"}
    </button>
  );

  /** La liquidación abierta en detalle/edición va por ARCA (no es manual). */
  const detailConArca = detail ? liquidacionConArca(hasArca, detail.liq) : false;

  return (
    <div className="w-full">
      {visorAdjunto}
      {/* Título + badges ARCA a la izquierda; acciones a la derecha, en la misma línea. */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <h1 className="font-[family-name:var(--font-display)] text-3xl sm:text-4xl tracking-wide text-vialto-charcoal">
          Liquidaciones
          <AyudaPagina id="liquidaciones" />
        </h1>
        {/* Filtro rápido: solo si la empresa anula a mano (estado "pendiente de anulación"). */}
        {hasArca && activeTenantId && metodoAnulacion === "manual" && (
          <FiltrosRapidos
            opciones={[
              {
                id: "pendiente_anulacion",
                label: "Pendientes de anular",
                icon: FileX,
                count: rows?.filter((r) => r.estado === "pendiente_anulacion")
                  .length,
              },
            ]}
            value={estadoFilter === "pendiente_anulacion" ? estadoFilter : ""}
            onChange={(v) => aplicarFiltroEstado(v || "todos")}
            ariaLabel="Filtros rápidos de liquidaciones"
            cargando={rows === null && !error}
          />
        )}
        {activeTenantId && (
          <BuscadorListado
            valor={busqueda}
            onBuscar={(t) => {
              setBusqueda(t);
              setPage(1);
            }}
            placeholder={`Buscar n° de comprobante o ${tFrase}…`}
            className="w-full sm:w-72"
          />
        )}
        {activeTenantId && anyFiltroActivo && (
          <LimpiarFiltrosButton onClick={limpiarFiltros} soloDesktop />
        )}

        {hasArca && activeTenantId && (
          <ArcaEmisionIndicadores ambiente={config?.ambiente} />
        )}

        {activeTenantId && (!error || !isSuperAdmin) && (
          <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
            {exportButton}
            <button
              type="button"
              onClick={() => setLibroIvaOpen(true)}
              className="inline-flex h-10 items-center gap-1.5 px-4 bg-white border border-black/15 text-sm uppercase tracking-wider text-vialto-charcoal transition-colors hover:bg-vialto-mist"
            >
              <BookOpen className="h-4 w-4" aria-hidden />
              Libro IVA
            </button>

            {puedeOperarLiquidaciones && (
              <button
                type="button"
                onClick={() => {
                  setShowCrear(true);
                  void cargarViajesTodos();
                }}
                className="inline-flex h-10 items-center px-4 bg-vialto-charcoal text-white text-sm uppercase tracking-wider hover:bg-vialto-graphite"
              >
                Nueva liquidación
              </button>
            )}
          </div>
        )}
      </div>

      {isSuperAdmin && (
        <div className="mt-6">
          <EmpresaFilterBar
            tenants={tenants}
            value={filtroEmpresa}
            onChange={(id) => {
              setPage(1);
              setRows(null);
              setError(null);
              limpiarFiltros();
              onChangeTenant(id);
            }}
          />
        </div>
      )}

      {isSuperAdmin && error && (
        <div className="mt-4 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {(!isSuperAdmin || activeTenantId) && (
      <ListadoDatos
        className="mt-6"
        tableColSpan={(hasArca ? 10 : 9) - (mostrarPeriodo ? 0 : 1)}
        tableHead={
          <tr className={listadoTablaHeadRowClass}>
              <th scope="col" className={`${listadoTablaThClass} align-top`}>
                <ViajesListadoHeaderFiltro
                  orden={ordenColumna("comprobante")}
                  title="Comprobante"
                  filterActive={!!numeroFilter.trim()}
                  filterSignature={numeroFilter}
                  onClear={() => {
                    setNumeroFilter("");
                    setPage(1);
                  }}
                >
                  <input
                    type="text"
                    inputMode="numeric"
                    value={numeroFilter}
                    onChange={(e) => {
                      setNumeroFilter(e.target.value);
                      setPage(1);
                    }}
                    placeholder={hasArca ? "Ej. 0003-00000062" : "N° de comprobante"}
                    aria-label="Filtrar por número de comprobante"
                    className={`h-9 w-full border border-black/15 bg-white px-2 text-sm ${
                      numeroFilter.trim() ? "text-vialto-fire" : "text-vialto-charcoal"
                    }`}
                  />
                </ViajesListadoHeaderFiltro>
              </th>
            <th scope="col" className={`${listadoTablaThClass} align-top`}>
              <ViajesListadoHeaderFiltro
                orden={ordenColumna("transportista")}
                title={tl.singular}
                filterActive={!!transportistaFilter}
                filterSignature={transportistaFilter}
                valor={transportistas.find((t) => t.id === transportistaFilter)?.nombre}
                onClear={() => aplicarFiltroTransportista("")}
              >
                <TransportistaSearchSelect
                  id="liquidaciones-col-filtro-transportista"
                  incluirInactivos
                  mostrarTipo={!hasArca}
                  tenantId={isSuperAdmin && activeTenantId ? activeTenantId : undefined}
                  transportistas={transportistas}
                  value={transportistaFilter}
                  onChange={(id) => aplicarFiltroTransportista(id)}
                  emptyListChoiceLabel="Todos"
                  placeholderCerrado="Todos"
                  aria-label={`Filtrar listado por ${tFrase}`}
                  inputClassName={`h-9 w-full border border-black/15 bg-white px-2 text-sm ${
                    transportistaFilter
                      ? "text-vialto-fire"
                      : "text-vialto-charcoal"
                  }`}
                />
              </ViajesListadoHeaderFiltro>
            </th>
            <th scope="col" className={`${listadoTablaThClass} align-top`}>
              <ViajesListadoHeaderFiltro
                orden={ordenColumna("emision")}
                title="Emisión"
                filterActive={!!emisionDesdeFilter || !!emisionHastaFilter}
                filterSignature={`${emisionDesdeFilter}|${emisionHastaFilter}`}
                onClear={() => {
                  setEmisionDesdeFilter("");
                  setEmisionHastaFilter("");
                  setPage(1);
                }}
              >
                <FiltroRangoFechas
                  desde={emisionDesdeFilter}
                  hasta={emisionHastaFilter}
                  onAplicar={(desde, hasta) => {
                    setEmisionDesdeFilter(desde);
                    setEmisionHastaFilter(hasta);
                    setPage(1);
                  }}
                />
              </ViajesListadoHeaderFiltro>
            </th>
            {mostrarPeriodo && (
            <th scope="col" className={`${listadoTablaThClass} align-top`}>
              <ViajesListadoHeaderFiltro
                orden={ordenColumna("periodo")}
                title="Período"
                filterActive={
                  !!periodoDesdeFilter.trim() || !!periodoHastaFilter.trim()
                }
                filterSignature={`${periodoDesdeFilter}|${periodoHastaFilter}`}
                onClear={() => {
                  setPeriodoDesdeFilter("");
                  setPeriodoHastaFilter("");
                  setPage(1);
                }}
              >
                <FiltroRangoFechas
                  desde={periodoDesdeFilter}
                  hasta={periodoHastaFilter}
                  onAplicar={(desde, hasta) => {
                    aplicarPeriodoDesdeFilter(desde);
                    aplicarPeriodoHastaFilter(hasta);
                  }}
                />
              </ViajesListadoHeaderFiltro>
            </th>
            )}
            <th scope="col" className={`${listadoTablaThClass} text-right`}>
              <TituloOrdenable title="Bruto" orden={ordenColumna("bruto")} />
            </th>
            <th scope="col" className={`${listadoTablaThClass} text-right`}>
              <TituloOrdenable title="Comisión" orden={ordenColumna("comision")} />
            </th>
            <th scope="col" className={`${listadoTablaThClass} text-right`}>
              <TituloOrdenable title="IVA" orden={ordenColumna("iva")} />
            </th>
            <th scope="col" className={`${listadoTablaThClass} text-right`}>
              <TituloOrdenable title="A liquidar" orden={ordenColumna("liquido")} />
            </th>
            {hasArca && (
              <th scope="col" className={`${listadoTablaThClass} align-top`}>
                <ViajesListadoHeaderFiltro
                  orden={ordenColumna("estado")}
                  title="Estado"
                  filterActive={estadoFilter !== "todos"}
                  filterSignature={estadoFilter}
                  valor={estadoFilter !== "todos" ? (ESTADO_LABEL as Record<string, string>)[estadoFilter] : null}
                  onClear={() => aplicarFiltroEstado("todos")}
                >
                  <select
                    value={estadoFilter}
                    onChange={(e) =>
                      aplicarFiltroEstado(
                        e.target.value as LiquidacionEstado | "todos",
                      )
                    }
                    className={`h-9 w-full border border-black/15 bg-white px-2 text-sm ${
                      estadoFilter !== "todos"
                        ? "text-vialto-fire"
                        : "text-vialto-charcoal"
                    }`}
                    aria-label="Filtrar listado por estado"
                  >
                    <option value="todos">Todos</option>
                    {ESTADOS_FILTRO.map((val) => (
                      <option key={val} value={val}>
                        {ESTADO_LABEL[val]}
                      </option>
                    ))}
                  </select>
                </ViajesListadoHeaderFiltro>
              </th>
            )}
            <th scope="col" className={`${listadoTablaThClass} text-right`}>
              Acciones
            </th>
          </tr>
        }
        columns={[
          // N° de comprobante (CVLP con ARCA, factura del proveedor sin ARCA) + clip,
          // como la columna Número de Facturas.
          {
            id: "comprobante",
            header: "Comprobante",
            cell: (liq: LiquidacionConTransportista) => (
              <span className="flex items-center gap-1.5 font-medium tabular-nums whitespace-nowrap">
                {numeroLiquidacion(liq)}
                {abrirComprobanteClip(liq) ? (
                  <ComprobanteAdjuntoClip
                    onClick={abrirComprobanteClip(liq)!}
                    conTexto={!numeroLiquidacion(liq)}
                  />
                ) : (
                  !hasArca && (
                    <AdjuntarComprobanteClip
                      onClick={() => setAdjuntarLiq(liq)}
                      conTexto={!numeroLiquidacion(liq)}
                    />
                  )
                )}
                {!hasArca && (
                  <ComprobanteAdjuntoClip
                    onClick={() => void descargarPdfLiquidacionFila(liq)}
                    tono="pdf"
                    titulo="Descargar PDF de liquidación"
                  />
                )}
                {abrirAnulacionClip(liq) && (
                  <ComprobanteAdjuntoClip
                    onClick={abrirAnulacionClip(liq)!}
                    tono="anulacion"
                    titulo={
                      liq.anulacionMetodo === "manual"
                        ? "Ver comprobante de anulación manual"
                        : `Ver ${anulacionComprobanteLabel(liq.anulacionCbteTipo)}`
                    }
                  />
                )}
              </span>
            ),
            tdClassName: listadoTablaTdClass,
          },
          {
            id: "transportista",
            header: tl.singular,
            primary: true,
            cell: (liq) => (
              <p
                className="flex items-center gap-1.5 font-medium"
                title={
                  liq.transportista?.idFiscal
                    ? `CUIT: ${formatIdFiscal(liq.transportista.idFiscal)}`
                    : undefined
                }
              >
                {transportistaNombre(liq)}
              </p>
            ),
            tdClassName: listadoTablaTdClass,
          },
          {
            id: "emision",
            header: "Emisión",
            cell: (liq) => fmtDateUtc(emisionDeLiquidacion(liq)),
            tdClassName: `${listadoTablaTdClass} text-vialto-steel tabular-nums whitespace-nowrap`,
          },
          ...(mostrarPeriodo
            ? [
                {
                  id: "periodo",
                  header: "Período",
                  cell: (liq: LiquidacionConTransportista) => (
                    <div
                      className="tabular-nums"
                      title={`Desde: ${fmtDate(liq.periodoDesde)}\nHasta: ${fmtDate(liq.periodoHasta)}`}
                    >
                      <span>{fmtDateCorta(liq.periodoDesde)}</span>
                      <span className="mx-1 text-vialto-steel/75" aria-hidden>
                        →
                      </span>
                      <span>{fmtDateCorta(liq.periodoHasta)}</span>
                    </div>
                  ),
                  tdClassName: `${listadoTablaTdClass} text-vialto-steel whitespace-nowrap`,
                },
              ]
            : []),
          {
            id: "bruto",
            header: "Bruto",
            cell: (liq) => fmtMoney(liq.bruto),
            thClassName: `${listadoTablaThClass} text-right`,
            tdClassName: `${listadoTablaTdClass} text-right tabular-nums`,
          },
          {
            id: "comision",
            header: "Comisión",
            // La comisión siempre se resta del bruto: en rojo.
            cell: (liq) => (
              <span
                className="text-red-700"
                title={`−${fmtMoney(liq.comision)}`}
              >
                {liq.comisionPct}%
              </span>
            ),
            thClassName: `${listadoTablaThClass} text-right`,
            tdClassName: `${listadoTablaTdClass} text-right tabular-nums`,
          },
          {
            id: "iva",
            header: "IVA",
            // IVA total del comprobante: mismo monto que la línea de IVA del PDF y del
            // detalle (LiquidacionMontosBreakdown). Verde si suma, rojo si resta.
            cell: (liq) => {
              const iva = Number(liq.gastosAdminIva) || 0;
              return (
                <span
                  className={iva < 0 ? "text-red-700" : "text-emerald-700"}
                  title={`${iva < 0 ? "−" : "+"}${fmtMoney(Math.abs(iva))}`}
                >
                  {liq.ivaPct != null ? `${liq.ivaPct}%` : "—"}
                </span>
              );
            },
            thClassName: `${listadoTablaThClass} text-right`,
            tdClassName: `${listadoTablaTdClass} text-right tabular-nums`,
          },
          {
            id: "liquido",
            header: "A liquidar",
            cell: (liq) => fmtMoney(liq.liquido),
            thClassName: `${listadoTablaThClass} text-right`,
            tdClassName: `${listadoTablaTdClass} text-right tabular-nums font-medium`,
          },
          ...(hasArca
            ? [
                {
                  id: "estado",
                  header: "Estado",
                  // Una sola línea, igual que Facturas: el ambiente de pruebas va
                  // como ícono con tooltip.
                  cell: (liq: LiquidacionConTransportista) => (
                    <div className="flex flex-nowrap items-center gap-1">
                      <span
                        className={`inline-block whitespace-nowrap px-2 py-0.5 text-xs rounded ${ESTADO_CLASS[estadoMostrado(liq)]}`}
                        title={liq.manual ? "Liquidación manual: no se emite en ARCA" : undefined}
                      >
                        {ESTADO_LABEL[estadoMostrado(liq)]}
                      </span>
                      <LiquidacionPagoBadge estadoPago={liq.estadoPago} />
                      {liq.ambiente === "homologacion" && (
                        <span
                          title="Emitida en ambiente de pruebas (homologación)"
                          aria-label="Emitida en ambiente de pruebas"
                          className="inline-flex shrink-0 items-center text-amber-600"
                        >
                          <FlaskConical className="h-3 w-3" strokeWidth={2} aria-hidden />
                        </span>
                      )}
                    </div>
                  ),
                  tdClassName: listadoTablaTdClass,
                },
              ]
            : []),
        ]}
        rows={!activeTenantId || error ? [] : paginatedRows}
        rowKey={(liq) => liq.id}
        emptyMessage={
          !activeTenantId
            ? "Cargando datos de empresa..."
            : error
              ? "No se pudieron cargar las liquidaciones."
              : anyFiltroActivo
                ? "No hay liquidaciones que coincidan con los filtros aplicados."
                : "Todavía no hay liquidaciones..."
        }
        loadingMessage="Cargando liquidaciones…"
        onRowClick={(liq) => setAccionesAbiertoLiqId(liq.id)}
        renderActions={(liq) => (
          <LiquidacionAccionesMenu {...accionesProps(liq)} />
        )}
        actionsTdClassName={`${listadoTablaAccionesTdClass} text-right`}
        renderMobileCard={(liq) => (
          <ListadoCard
            onClick={() => setAccionesAbiertoLiqId(liq.id)}
            primary={
              <span className="inline-flex items-center gap-1.5">
                {transportistaNombre(liq)}
                {abrirComprobanteClip(liq) && (
                  <ComprobanteAdjuntoClip onClick={abrirComprobanteClip(liq)!} />
                )}
              </span>
            }
            fields={[
              ...(numeroLiquidacion(liq)
                ? [{ label: "Comprobante", value: numeroLiquidacion(liq) }]
                : []),
              ...(emisionDeLiquidacion(liq)
                ? [{ label: "Emisión", value: fmtDateUtc(emisionDeLiquidacion(liq)) }]
                : []),
              ...(mostrarPeriodo
                ? [
                    {
                      label: "Período",
                      value: `${fmtDate(liq.periodoDesde)} — ${fmtDate(liq.periodoHasta)}`,
                    },
                  ]
                : []),
              { label: "Bruto", value: fmtMoney(liq.bruto) },
              {
                label: "Comisión",
                value: (
                  <>
                    {fmtMoney(liq.comision)}
                    <span className="ml-1 text-xs">({liq.comisionPct}%)</span>
                  </>
                ),
              },
              { label: "A liquidar", value: fmtMoney(liq.liquido) },
              ...(hasArca
                ? [
                    {
                      label: "Estado",
                      value: (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-block px-2 py-0.5 text-xs rounded ${ESTADO_CLASS[estadoMostrado(liq)]}`}
                          >
                            {ESTADO_LABEL[estadoMostrado(liq)]}
                          </span>
                          <LiquidacionPagoBadge estadoPago={liq.estadoPago} />
                          <AmbienteTestBadge ambiente={liq.ambiente} />
                        </div>
                      ),
                    },
                  ]
                : []),
            ]}
            actions={<LiquidacionAccionesMenu {...accionesProps(liq)} />}
          />
        )}
      />
      )}

      {activeTenantId &&
        (!error || !isSuperAdmin) &&
        filteredRows &&
        filteredRows.length > 0 && (
          <ListadoPagination
            meta={meta}
            pageSize={pageSize}
            onPageChange={(newPage) => setPage(newPage)}
            onPageSizeChange={(newSize) => {
              setPageSize(newSize);
              setPage(1);
            }}
          />
        )}

      {/* Error de una acción de la grilla (emitir, anular, PDF): modal con el detalle
          en vez de texto bajo los íconos, para que la fila no crezca. */}
      {actionError && (
        <div
          className={modalOverlayClass}
          role="presentation"
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="liq-accion-error-titulo"
            className="w-full max-w-md border border-black/10 bg-white p-5 shadow-lg sm:rounded-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <h2
              id="liq-accion-error-titulo"
              className="font-[family-name:var(--font-display)] text-lg tracking-wide text-vialto-charcoal"
            >
              No se pudo completar la acción
            </h2>
            <ArcaErrorMessage
              message={actionError.msg}
              detalle={actionError.detalle}
              className="mt-3 text-sm"
            />
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setActionError(null)}
                className="inline-flex h-10 items-center px-4 border border-black/15 bg-white text-sm uppercase tracking-wider text-vialto-charcoal hover:bg-vialto-mist"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Emitir una liquidación guardada (borrador o con error): mismo modal que "Nueva liquidación". */}
      {pendingEmitir && hasArca && activeTenantId && (
        <CrearLiquidacionManualModal
          liquidacionExistente={pendingEmitir}
          transportistas={transportistas}
          config={config}
          hasLiquidoProductoArca={hasArca}
          getToken={getToken}
          tenantId={isSuperAdmin ? activeTenantId : undefined}
          idSistemaHabilitado={idSistemaHabilitado(empresaTenant)}
          idPropio1Habilitado={idPropio1Habilitado(empresaTenant)}
          idPropio1Label={labelIdentificacionPersonalizadaViajes(empresaTenant)}
          idPropio2Habilitado={idPropio2Habilitado(empresaTenant)}
          idPropio2Label={idPropio2Label(empresaTenant)}
          opcionesProveedor={empresaTenant?.opcionesProveedorLiquidacion}
          onDataSaved={() => {
            void refreshTransportistas();
            void refreshClientes();
          }}
          onSuccess={(liq) => onEmitirSuccess(liq as LiquidacionConTransportista)}
          onClose={() => setPendingEmitir(null)}
        />
      )}
      {showCrear && activeTenantId && (
        <CrearLiquidacionManualModal
          copiaDe={copiaLiquidacion ?? undefined}
          transportistas={transportistasParaNuevaLiquidacion}
          transportistasLoading={viajesTodosLoading}
          config={config}
          hasLiquidoProductoArca={hasArca}
          getToken={getToken}
          tenantId={isSuperAdmin ? activeTenantId : undefined}
          idSistemaHabilitado={idSistemaHabilitado(empresaTenant)}
          idPropio1Habilitado={idPropio1Habilitado(empresaTenant)}
          idPropio1Label={labelIdentificacionPersonalizadaViajes(empresaTenant)}
          idPropio2Habilitado={idPropio2Habilitado(empresaTenant)}
          idPropio2Label={idPropio2Label(empresaTenant)}
          opcionesProveedor={empresaTenant?.opcionesProveedorLiquidacion}
          onDataSaved={() => {
            void refreshTransportistas();
            void refreshClientes();
          }}
          onSuccess={(liq) => {
            setRows((prev) =>
              prev
                ? [
                    {
                      ...liq,
                      transportista:
                        transportistas.find(
                          (t) => t.id === liq.transportistaId,
                        ) ?? null,
                    },
                    ...prev,
                  ]
                : [{ ...liq, transportista: null }],
            );
            setShowCrear(false);
            setCopiaLiquidacion(null);
          }}
          onClose={() => {
            setShowCrear(false);
            setCopiaLiquidacion(null);
          }}
        />
      )}

      <AnularLiquidacionModal
        open={anularConfirm != null}
        message={
          anularConfirm
            ? `¿Anulás la liquidación de ${transportistaNombre(anularConfirm)}? Se emite el comprobante de anulación en ARCA asociado al original y los viajes quedan disponibles para una nueva liquidación.`
            : ""
        }
        busy={busyId === anularConfirm?.id}
        error={
          anularConfirm && actionError?.id === anularConfirm.id
            ? actionError.msg
            : null
        }
        onCancel={() => {
          if (!busyId) setAnularConfirm(null);
        }}
        onConfirm={(motivo) => void confirmAnular(motivo)}
      >
        <label className="flex flex-col gap-1 text-xs uppercase tracking-wider text-vialto-steel">
          Comprobante de anulación
          <select
            value={anularTipo}
            onChange={(e) =>
              setAnularTipo(e.target.value as "nota_credito" | "nota_debito")
            }
            disabled={busyId === anularConfirm?.id}
            className="mt-0.5 border border-black/20 px-2 py-1.5 text-sm normal-case tracking-normal text-vialto-charcoal disabled:opacity-50"
          >
            <option value="nota_credito">Nota de Crédito (cód. 3/8)</option>
            <option value="nota_debito">Nota de Débito (cód. 2/7)</option>
          </select>
        </label>
      </AnularLiquidacionModal>

      <ConfirmDialog
        open={pendienteAnulacionConfirm != null}
        title="Marcar pendiente de anulación"
        message={
          pendienteAnulacionConfirm
            ? `¿Marcás como pendiente de anulación la liquidación de ${transportistaNombre(pendienteAnulacionConfirm)}? No se emite nada a ARCA.`
            : ""
        }
        confirmLabel="Marcar pendiente"
        tone="danger"
        busy={busyId === pendienteAnulacionConfirm?.id}
        onCancel={() => {
          if (!busyId) setPendienteAnulacionConfirm(null);
        }}
        onConfirm={() => void confirmMarcarPendienteAnulacion()}
      />

      <ConfirmarAnulacionManualModal
        open={confirmarAnulacionManualTarget != null}
        busy={busyId === confirmarAnulacionManualTarget?.id}
        error={
          confirmarAnulacionManualTarget &&
          actionError?.id === confirmarAnulacionManualTarget.id
            ? actionError.msg
            : null
        }
        getToken={getToken}
        tenantId={isSuperAdmin ? activeTenantId : undefined}
        onCancel={() => {
          if (!busyId) setConfirmarAnulacionManualTarget(null);
        }}
        onConfirm={(args) => void confirmConfirmarAnulacionManual(args)}
      />

      <ConfirmDialog
        open={eliminarConfirm != null}
        title="Eliminar liquidación"
        message={
          eliminarConfirm
            ? `¿Eliminás la liquidación de ${transportistaNombre(eliminarConfirm)}? Esta acción no se puede deshacer.`
            : ""
        }
        confirmLabel="Eliminar"
        tone="danger"
        busy={busyId === eliminarConfirm?.id}
        onCancel={() => {
          if (!busyId) setEliminarConfirm(null);
        }}
        onConfirm={() => void confirmEliminar()}
      />

      {verLoadingId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/20"
          role="status"
          aria-live="polite"
        >
          <div className="flex items-center gap-3 rounded-lg border border-black/10 bg-white px-5 py-4 shadow-lg">
            <Spinner className="h-5 w-5 text-vialto-fire" />
            <span className="text-sm text-vialto-charcoal">Abriendo…</span>
          </div>
        </div>
      )}

      {libroIvaOpen && (
        <LibroIvaExportModal
          tipo="compras"
          url="/api/integracion-arca/libro-iva/compras"
          tenantId={isSuperAdmin ? activeTenantId : undefined}
          ambientePrueba={hasArca && (config?.ambiente ?? "homologacion") === "homologacion"}
          getToken={() => getToken()}
          onClose={() => setLibroIvaOpen(false)}
        />
      )}

      {adjuntarLiq && (
        <AdjuntarComprobanteModal
          titulo={`Liquidación a ${transportistaNombre(adjuntarLiq)}`}

          numeroInicial={adjuntarLiq.numeroComprobanteProveedor}
          comprobanteManual={
            adjuntarLiq.manual
              ? {
                  inicial: comprobanteManualDraftDesde({
                    cbteTipo: adjuntarLiq.proveedorCbteTipo,
                    ptoVenta: adjuntarLiq.proveedorPtoVenta,
                    cbteNro: adjuntarLiq.proveedorCbteNro,
                    numero: adjuntarLiq.numeroComprobanteProveedor,
                    fecha: adjuntarLiq.proveedorCbteFecha,
                  }),
                  conFecha: true,
                }
              : undefined
          }
          // Sin ARCA (la acción solo existe sin Líquido Producto): fecha del comprobante del
          // proveedor, que es la fecha de la liquidación en Cuenta corriente.
          fechaComprobante={
            adjuntarLiq.manual ? undefined : { inicial: adjuntarLiq.proveedorCbteFecha }
          }
          onClose={() => setAdjuntarLiq(null)}
          onGuardar={(datos) => guardarAdjuntoLiquidacion(adjuntarLiq, datos)}
        />
      )}

      {detail?.mode === "view" && (
        <LiquidacionViewModal
          liq={detail.liq}
          ivaPct={detail.liq.ivaPct ?? config?.ivaGastosAdmin}
          canEdit={canEditLiquidacion(detail.liq)}
          hasArca={detailConArca}
          metodoAnulacion={metodoAnulacion}
          getToken={getToken}
          idPropio2Habilitado={idPropio2Habilitado(empresaTenant)}
          idPropio2Label={idPropio2Label(empresaTenant)}
          onClose={() => setDetail(null)}
          onEditar={() => setDetail({ mode: "edit", liq: detail.liq })}
          onEmitir={() => {
            setPendingEmitir(detail.liq);
            setDetail(null);
          }}
          onVerComprobante={
            detailConArca && detail.liq.cbteNro != null
              ? () => void verPdf(detail.liq)
              : !detailConArca && detail.liq.comprobanteUrl?.trim()
                ? () => verAdjunto(detail.liq.comprobanteUrl)
                : undefined
          }
          onDescargarPdfLiquidacion={
            !detailConArca ? () => descargarPdfLiquidacionFila(detail.liq) : undefined
          }
          onVerAnulacion={
            detail.liq.estado === "anulado" &&
            detail.liq.anulacionMetodo !== "manual"
              ? () => void verPdfAnulacion(detail.liq)
              : undefined
          }
          onVerComprobanteAnulacionManual={
            detail.liq.estado === "anulado" &&
            detail.liq.anulacionMetodo === "manual" &&
            detail.liq.anulacionManualComprobanteUrl
              ? () =>
                  verAdjunto(detail.liq.anulacionManualComprobanteUrl, "Comprobante de anulación")
              : undefined
          }
          onEliminar={
            detail.liq.estado === "borrador" ||
            detail.liq.estado === "error" ||
            detail.liq.estado === "pendiente_cae"
              ? () => setEliminarConfirm(detail.liq)
              : undefined
          }
          onVolverAEmitir={
            detail.liq.estado === "anulado"
              ? () => {
                  setCopiaLiquidacion(detail.liq);
                  setDetail(null);
                  setShowCrear(true);
                  void cargarViajesTodos();
                }
              : undefined
          }
          onAnular={
            detailConArca &&
            detail.liq.estado === "autorizado" &&
            metodoAnulacion !== "manual"
              ? () => setAnularConfirm(detail.liq)
              : undefined
          }
          onMarcarPendienteAnulacion={
            detailConArca &&
            detail.liq.estado === "autorizado" &&
            metodoAnulacion === "manual"
              ? () => setPendienteAnulacionConfirm(detail.liq)
              : undefined
          }
          onConfirmarAnulacionManual={
            detailConArca && detail.liq.estado === "pendiente_anulacion"
              ? () => setConfirmarAnulacionManualTarget(detail.liq)
              : undefined
          }
          onAdjuntarComprobante={
            !detailConArca ? () => setAdjuntarLiq(detail.liq) : undefined
          }
        />
      )}

      {detail?.mode === "edit" && activeTenantId && (
        <LiquidacionEditModal
          liq={detail.liq}
          hasArca={detailConArca}
          getToken={getToken}
          tenantId={activeTenantId}
          idSistemaHabilitado={idSistemaHabilitado(empresaTenant)}
          idPropio1Habilitado={idPropio1Habilitado(empresaTenant)}
          idPropio1Label={labelIdentificacionPersonalizadaViajes(empresaTenant)}
          idPropio2Habilitado={idPropio2Habilitado(empresaTenant)}
          idPropio2Label={idPropio2Label(empresaTenant)}
          opcionesProveedor={empresaTenant?.opcionesProveedorLiquidacion}
          onClose={() => setDetail({ mode: "view", liq: detail.liq })}
          onSaved={(updated) => {
            const withLineas = {
              ...updated,
              transportista: updated.transportista ?? detail.liq.transportista,
              conceptosLineas:
                updated.conceptosLineas ?? detail.liq.conceptosLineas ?? [],
            };
            setRows(
              (prev) =>
                prev?.map((r) => (r.id === withLineas.id ? withLineas : r)) ??
                prev,
            );
            setDetail({ mode: "view", liq: withLineas });
          }}
        />
      )}

      {exportModalOpen && (
        <ExcelExportModal
          columns={exportColumns}
          rowCount={filteredRows?.length ?? 0}
          onExport={handleExportarExcel}
          onClose={() => !exportandoExcel && setExportModalOpen(false)}
        />
      )}
    </div>
  );
}
