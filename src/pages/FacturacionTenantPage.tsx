import {
  AdjuntarComprobanteClip,
  ComprobanteAdjuntoClip,
} from "@/components/shared/ComprobanteAdjuntoClip";
import { AdjuntarComprobanteModal } from "@/components/shared/AdjuntarComprobanteModal";
import { useAuth } from "@clerk/clerk-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { CrudFormErrorAlert } from "@/components/crud/CrudFormErrorAlert";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/lib/toast";
import {
  emptyFacturaDraft,
  FacturaEditModal,
  facturaPayloadFromDraft,
  facturaToEditDraft,
  validateFacturaDraftTramos,
  type FacturaDraft,
} from "@/components/facturacion/FacturaEditModal";
import { FacturaCreateModal } from "@/components/facturacion/FacturaCreateModal";
import {
  facturaConArca,
  facturaEditable,
  facturaLetraFromCbteTipo,
} from "@/lib/arcaCbteTipo";
import { descargarPdfFacturaArca, verPdfFacturaArca } from "@/lib/facturaPdfArca";
import { FacturaAccionesMenu } from "@/components/facturacion/FacturaAccionesMenu";
import { usePuedeOperar } from "@/hooks/usePermisosRol";
import { AnularFacturaModal } from "@/components/facturacion/AnularFacturaModal";
import { EmitirFacturaModal } from "@/components/facturacion/EmitirFacturaModal";
import { FacturaViewModal } from "@/components/facturacion/FacturaViewModal";
import { BuscadorListado } from "@/components/listado/BuscadorListado";
import { LimpiarFiltrosButton } from "@/components/listado/LimpiarFiltrosButton";
import { FiltrosRapidos } from "@/components/listado/FiltrosRapidos";
import { ArcaEmisionIndicadores } from "@/components/liquidaciones/ArcaEmisionIndicadores";
import { ListadoCard } from "@/components/listado/ListadoCard";
import { ListadoDatos } from "@/components/listado/ListadoDatos";
import { ListadoPagination } from "@/components/listado/ListadoPagination";
import { ClienteSearchSelect } from "@/components/forms/MaestroSearchSelects";
import { ListadoFiltroCampo } from "@/components/listado/ListadoFiltroCampo";
import { apiJson } from "@/lib/api";
import { uploadComprobante } from "@/lib/comprobanteUpload";
import {
  comprobanteManualDraftDesde,
  payloadComprobanteFactura,
  type ComprobanteManualDraft,
} from "@/lib/comprobanteManual";
import { friendlyError } from "@/lib/friendlyError";
import { esImagenAdjunto } from "@/lib/abrirAdjunto";
import { useAbrirAdjunto } from "@/hooks/useAbrirAdjunto";
import { useMaestroData } from "@/hooks/useMaestroData";
import { useTenantsList } from "@/hooks/useTenantsList";
import { canAccessEmisionFacturasArca, seguimientoCobroFacturas } from "@/lib/tenantModules";
import {
  MSG_ARCA_NO_FACTURA_USD,
  arcaBloqueaFacturarUsd,
} from "@/lib/arcaUsdRestriction";
import { BookOpen, CalendarX, Clock, Download, FlaskConical, Wallet } from "lucide-react";
import { LibroIvaExportModal } from "@/components/shared/LibroIvaExportModal";
import {
  clientesConViajesPendientesFactura,
  monedaUnicaDeViajes,
  textoImporteFacturaListado,
  textoImporteMonedaFactura,
  viajesFiltradosParaFactura,
  idSistemaHabilitado,
  idPropio1Habilitado,
  idPropio2Habilitado,
  idPropio2Label,
  labelIdentificacionPersonalizadaViajes,
} from "@/lib/viajesFlota";
import { unidadCantidadViajes } from "@/lib/pdfDetalleViaje";
import {
  metaPaginacionCliente,
  pageSizeListadoValido,
  slicePaginaCliente,
} from "@/lib/listadoPaginacion";
import {
  listadoTablaBodyRowClass,
  listadoTablaHeadRowClass,
  listadoTablaThClass,
} from "@/lib/listadoTabla";
import {
  TituloOrdenable,
  ViajesListadoHeaderFiltro,
} from "@/components/viajes/ViajesListadoHeaderFiltro";
import { FiltroRangoFechas } from "@/components/shared/FiltroRangoFechas";
import { ordenarPorClaves, useOrdenColumna } from "@/lib/ordenListado";
import { clavesOrdenFactura, type FacturaSortField } from "@/lib/facturasOrden";
import { ExcelExportModal } from "@/components/stock/ExcelExportModal";
import {
  FACTURAS_EXPORT_COLUMNS,
  generarFacturasExcel,
} from "@/lib/facturasExcelExport";
import type {
  ArcaConfig,
  Cliente,
  Factura,
  PaginatedMeta,
  Viaje,
} from "@/types/api";
import { AyudaTarjeta } from "@/components/ayuda/AyudaTarjeta";

type FacturasPaginatedResponse = {
  items: Factura[];
  meta: PaginatedMeta;
};

const ESTADO_LABEL: Record<string, string> = {
  borrador: "BORRADOR",
  esperando_afip: "ESPERANDO AFIP",
  facturado: "FACTURADO",
  error_afip: "ERROR DE AFIP",
  anulado: "ANULADO",
};

const ESTADO_BADGE: Record<string, string> = {
  borrador: "bg-zinc-100 text-zinc-800 border-zinc-300/90",
  esperando_afip: "bg-amber-50 text-amber-950 border-amber-200/95",
  facturado: "bg-emerald-100 text-emerald-950 border-emerald-500/80",
  error_afip: "bg-red-100 text-red-950 border-red-400/80",
  anulado: "bg-gray-100 text-gray-500 border-gray-300/80 line-through",
};

/** Estado de cobro de una factura emitida (reemplaza a FACTURADO en el badge). */
const POR_COBRAR_BADGE_CLASS = "bg-zinc-100 text-zinc-800 border-zinc-300/90";
const COBRADO_BADGE_CLASS = "bg-emerald-600 text-white border-emerald-700";
const VENCIDA_BADGE_CLASS =
  "bg-orange-100 text-orange-950 border-orange-400/80";

function fmtFecha(iso: string | null) {
  if (!iso) return "—";
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const [, year, month, day] = match;
    return `${day}/${month}/${year}`;
  }
  return new Date(iso).toLocaleDateString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

type FacturaNuevaNavState = {
  tenantId?: string;
  newFacturaDraft?: {
    clienteId: string;
    viajeIds: string[];
    letraComprobante?: "a" | "b";
  };
  expandFacturaId?: string;
  viewFacturaId?: string;
  /**
   * "Reintentar"/"Continuar factura" desde Viajes: abre directo la emisión si la factura
   * sigue con error de ARCA o en borrador sin emitir.
   */
  emitirFacturaId?: string;
  /** "Volver a emitir" una factura anulada desde otra pantalla: abre "Nueva factura" precargada. */
  volverAEmitirFacturaId?: string;
};

export function FacturacionTenantPage({
  tenantId,
  embeddedInSuperadmin,
}: {
  tenantId?: string;
  embeddedInSuperadmin?: boolean;
} = {}) {
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const { abrirAdjunto, visorAdjunto } = useAbrirAdjunto();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const maestro = useMaestroData();
  const { showToast } = useToast();
  const platform = Boolean(tenantId?.trim());
  // Miembro: consulta (matriz `lib/permisosRol.ts`); sin "Nueva factura" ni acciones.
  const puedeOperarFacturas = usePuedeOperar("facturas");
  const tid = tenantId?.trim() ?? "";
  const tenantsList = useTenantsList({ enabled: platform });
  const platformTenant = useMemo(
    () =>
      platform
        ? (tenantsList?.find((t) => t.clerkOrgId === tid || t.id === tid) ??
          null)
        : null,
    [platform, tenantsList, tid],
  );
  const tenantModules = platform
    ? (platformTenant?.modules ?? [])
    : (maestro.tenant?.modules ?? []);
  const hasArca = canAccessEmisionFacturasArca(tenantModules);
  /** Adjunto manual solo para tenants sin integración ARCA (vista org, no plataforma). */
  const showComprobanteAdjunto = !platform && !hasArca;
  /** Con ARCA, una factura manual (hecha por fuera del sistema) también lleva adjunto. */
  const puedeAdjuntarComprobante = (f: { manual?: boolean | null }) =>
    !platform && !facturaConArca(hasArca, f);
  const tenantParaIdPropio2 = platform ? platformTenant : maestro.tenant;
  /** `Tenant.marcarCobradaHabilitada` (default false), switch de superadmin. */
  const marcarCobradaHabilitada =
    (platform ? platformTenant : maestro.tenant)?.marcarCobradaHabilitada === true;
  /** Hay forma de registrar el cobro (CC o "Marcar como cobrada"): sin eso no se muestran cobro ni vencida. */
  const conSeguimientoCobro =
    marcarCobradaHabilitada ||
    seguimientoCobroFacturas({ modules: tenantModules });
  const [clientesPlatform, setClientesPlatform] = useState<Cliente[]>([]);
  const clientes = platform ? clientesPlatform : maestro.clientes;

  const [arcaConfig, setArcaConfig] = useState<ArcaConfig | null>(null);
  // true solo cuando el backend confirmó que el tenant no tiene config ARCA
  // (no mientras carga): sin config se emite en homologación, ver
  // `ArcaConfigService.configHomologacionPorDefecto` en el backend.
  const [sinConfigArca, setSinConfigArca] = useState(false);
  const ambienteArca = sinConfigArca ? "homologacion" : arcaConfig?.ambiente;
  useEffect(() => {
    setSinConfigArca(false);
    if (
      !hasArca ||
      (platform && !tid) ||
      (!platform && (!isLoaded || !isSignedIn))
    ) {
      setArcaConfig(null);
      return;
    }
    let cancelled = false;
    const configUrl = platform
      ? `/api/platform/arca/config?tenantId=${encodeURIComponent(tid)}`
      : "/api/integracion-arca/config";
    void (async () => {
      try {
        const cfg = await apiJson<ArcaConfig | null>(configUrl, () =>
          getToken(),
        );
        if (!cancelled) {
          setArcaConfig(cfg);
          setSinConfigArca(cfg == null);
        }
      } catch {
        if (!cancelled) setArcaConfig(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [hasArca, platform, tid, isLoaded, isSignedIn, getToken]);

  const facturasListUrl = useMemo(() => {
    if (!platform) return "/api/facturacion/facturas";
    return `/api/platform/facturas?tenantId=${encodeURIComponent(tid)}`;
  }, [platform, tid]);

  const viajesListUrl = useMemo(() => {
    if (!platform) return "/api/viajes";
    return `/api/platform/viajes?tenantId=${encodeURIComponent(tid)}`;
  }, [platform, tid]);

  function marcarCobradaUrl(id: string) {
    return platform
      ? `/api/platform/facturas/${encodeURIComponent(id)}/marcar-cobrada?tenantId=${encodeURIComponent(tid)}`
      : `/api/facturacion/facturas/${encodeURIComponent(id)}/marcar-cobrada`;
  }

  const facturaUrl = useCallback(
    (id: string) => {
      if (!platform)
        return `/api/facturacion/facturas/${encodeURIComponent(id)}`;
      return `/api/platform/facturas/${encodeURIComponent(id)}?tenantId=${encodeURIComponent(tid)}`;
    },
    [platform, tid],
  );

  function facturasCreateUrl() {
    if (!platform) return "/api/facturacion/facturas";
    return `/api/platform/facturas?tenantId=${encodeURIComponent(tid)}`;
  }

  const [facturas, setFacturas] = useState<Factura[] | null>(null);
  const [meta, setMeta] = useState<PaginatedMeta | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [listadoRefetching, setListadoRefetching] = useState(false);
  // Click en el título de la columna: A→Z / Z→A. Empresa: lo ordena el backend;
  // superadmin (trae todas): en el navegador, con las mismas claves.
  const { orden, ordenColumna } = useOrdenColumna<FacturaSortField>(
    () => {
      if (!platform) setListadoRefetching(true);
      setPage(1);
    },
    { numero: "numero", emision: "fecha", vencimiento: "fecha", importe: "numero" },
  );
  const [viajes, setViajes] = useState<Viaje[]>([]);
  const [viajesLoading, setViajesLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState<FacturaDraft>(emptyFacturaDraft());
  const [draftError, setDraftError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<FacturaDraft | null>(null);
  const [savingEditId, setSavingEditId] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);

  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [facturaDeleteConfirm, setFacturaDeleteConfirm] =
    useState<Factura | null>(null);
  const [marcandoCobradaId, setMarcandoCobradaId] = useState<string | null>(
    null,
  );
  const [marcarCobradaConfirm, setMarcarCobradaConfirm] =
    useState<Factura | null>(null);
  const [viewingFactura, setViewingFactura] = useState<Factura | null>(null);
  /** Factura sin ARCA a la que se le adjunta el comprobante (modal). */
  const [adjuntarFactura, setAdjuntarFactura] = useState<Factura | null>(null);
  /** Fila/card clickeada: abre el menú de acciones de esa factura en vez del modal de detalle. */
  const [accionesAbiertoFacturaId, setAccionesAbiertoFacturaId] = useState<string | null>(null);
  const [emittingFactura, setEmittingFactura] = useState<Factura | null>(null);
  const [anularFactura, setAnularFactura] = useState<Factura | null>(null);

  const [numFiltro, setNumFiltro] = useState("");
  const [numFiltroInput, setNumFiltroInput] = useState("");
  /** Buscador general de arriba de la grilla (número, cliente o viaje). */
  const [busqueda, setBusqueda] = useState("");
  const [clienteIdFiltro, setClienteIdFiltro] = useState("");
  // Un link puede llegar con filtros (ej. desde una tarjeta del dashboard):
  // ?estado=facturado|vencida|cobrado|anulado|borrador, ?cobro=sin_cobrar|vencida y
  // ?desde=/?hasta= (fecha de emisión, AAAA-MM-DD). Se aplican al abrir y se sacan de la URL.
  const [filtrosDesdeUrl] = useState(() => {
    const leer = (k: string) => searchParams.get(k)?.trim() ?? "";
    const estado = leer("estado");
    const cobro = leer("cobro");
    const fecha = (s: string) => (/^\d{4}-\d{2}-\d{2}$/.test(s) ? s : "");
    return {
      estado: ["facturado", "vencida", "cobrado", "anulado", "borrador"].includes(estado)
        ? estado
        : "",
      cobro: (cobro === "sin_cobrar" || cobro === "vencida" ? cobro : "") as
        | ""
        | "sin_cobrar"
        | "vencida",
      desde: fecha(leer("desde")),
      hasta: fecha(leer("hasta")),
    };
  });
  const [emisionDesdeFiltro, setEmisionDesdeFiltro] = useState(filtrosDesdeUrl.desde);
  const [emisionHastaFiltro, setEmisionHastaFiltro] = useState(filtrosDesdeUrl.hasta);
  const [vencimientoDesdeFiltro, setVencimientoDesdeFiltro] = useState("");
  const [vencimientoHastaFiltro, setVencimientoHastaFiltro] = useState("");
  const [estadoFiltro, setEstadoFiltro] = useState(filtrosDesdeUrl.estado);
  /** Filtro rápido (ícono al lado del título): eje de cobro, combinable con Estado. */
  const [cobroFiltro, setCobroFiltro] = useState<"" | "sin_cobrar" | "vencida">(
    filtrosDesdeUrl.cobro,
  );
  useEffect(() => {
    const claves = ["estado", "cobro", "desde", "hasta"];
    if (!claves.some((k) => searchParams.has(k))) return;
    setSearchParams(
      (p) => {
        const next = new URLSearchParams(p);
        claves.forEach((k) => next.delete(k));
        return next;
      },
      { replace: true },
    );
    // Solo al montar: los filtros ya quedaron en el estado inicial.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Conteos de los chips de filtro rápido (sin cobrar / vencidas), sobre todas las facturas. */
  const [resumenCobroApi, setResumenCobroApi] = useState<{
    sinCobrar: number;
    vencidas: number;
  } | null>(null);
  /** El conteo de los filtros rápidos falló: los chips se habilitan igual (sin número). */
  const [resumenCobroFallo, setResumenCobroFallo] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [libroIvaOpen, setLibroIvaOpen] = useState(false);
  const [exportandoExcel, setExportandoExcel] = useState(false);

  const fetchRef = useRef(0);
  const expandFacturaHandledRef = useRef(false);
  const viewFacturaHandledRef = useRef(false);

  const viajesNuevaFactura = useMemo(() => {
    const list = viajesFiltradosParaFactura(viajes, draft.clienteId);
    if (!hasArca) return list;
    return list.filter((v) => !arcaBloqueaFacturarUsd(true, v.monedaMonto));
  }, [viajes, draft.clienteId, hasArca]);

  /**
   * Clientes con al menos un viaje pendiente de facturar, para el select de "Nueva
   * factura" (no aplica a filtros de listado, que deben seguir mostrando todos los
   * clientes). Mismo criterio que `viajesNuevaFactura` (incluye el bloqueo de USD con
   * ARCA). Mientras los viajes cargan se pasa la lista completa (el modal deshabilita el
   * select y vuelve a filtrar al terminar); sin viajes pendientes, queda vacía.
   */
  const clientesParaNuevaFactura = useMemo(() => {
    if (viajesLoading) return clientes;
    const ids = clientesConViajesPendientesFactura(viajes, { hasArca });
    return clientes.filter((c) => ids.has(c.id));
  }, [clientes, viajes, viajesLoading, hasArca]);

  const viajesEdicionFactura = useMemo(() => {
    if (!editDraft || !editingId) return [];
    const list = viajesFiltradosParaFactura(viajes, editDraft.clienteId, {
      facturaEdicionId: editingId,
      viajeIdsFacturaEdicion: editDraft.viajeIds,
    });
    if (!hasArca) return list;
    return list.filter(
      (v) =>
        editDraft.viajeIds.includes(v.id) ||
        !arcaBloqueaFacturarUsd(true, v.monedaMonto),
    );
  }, [viajes, editDraft, editingId, hasArca]);

  const facturaEdicionSnapshot = useMemo(
    () =>
      editingId && facturas
        ? (facturas.find((r) => r.id === editingId) ?? null)
        : null,
    [editingId, facturas],
  );

  useEffect(() => {
    if (!platform || !tid || !isLoaded || !isSignedIn) {
      setClientesPlatform([]);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const c = await apiJson<Cliente[]>(
          `/api/platform/clientes?tenantId=${encodeURIComponent(tid)}`,
          () => getToken(),
        );
        if (!cancelled) {
          setClientesPlatform(c);
        }
      } catch {
        if (!cancelled) {
          setClientesPlatform([]);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [platform, tid, isLoaded, isSignedIn, getToken]);

  const activeFilterCount = useMemo(() => {
    let n = 0;
    if (busqueda.trim()) n += 1;
    if (numFiltro.trim()) n += 1;
    if (clienteIdFiltro) n += 1;
    if (emisionDesdeFiltro || emisionHastaFiltro) n += 1;
    if (vencimientoDesdeFiltro || vencimientoHastaFiltro) n += 1;
    if (estadoFiltro) n += 1;
    if (cobroFiltro) n += 1;
    return n;
  }, [
    busqueda,
    numFiltro,
    clienteIdFiltro,
    emisionDesdeFiltro,
    emisionHastaFiltro,
    vencimientoDesdeFiltro,
    vencimientoHastaFiltro,
    estadoFiltro,
    cobroFiltro,
  ]);

  const anyFiltroActivo = activeFilterCount > 0;

  const facturasFiltradas = useMemo(() => {
    if (!platform || !facturas) return null;
    // Buscador (superadmin, en el navegador): cada palabra en el número o el cliente.
    const palabrasBusqueda = busqueda.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const filtradas = facturas.filter((f) => {
      if (palabrasBusqueda.length > 0) {
        const textoFila = `${f.numero ?? ""} ${
          clientes.find((c) => c.id === f.clienteId)?.nombre ?? ""
        }`.toLowerCase();
        if (!palabrasBusqueda.every((p) => textoFila.includes(p))) return false;
      }
      if (
        numFiltro.trim() &&
        !(f.numero ?? "").toLowerCase().includes(numFiltro.trim().toLowerCase())
      )
        return false;
      if (clienteIdFiltro && f.clienteId !== clienteIdFiltro) return false;
      const emision = f.fechaEmision ? f.fechaEmision.substring(0, 10) : "";
      if (emisionDesdeFiltro && emision < emisionDesdeFiltro) return false;
      if (emisionHastaFiltro && emision > emisionHastaFiltro) return false;
      const vence = f.fechaVencimiento
        ? f.fechaVencimiento.substring(0, 10)
        : "";
      if (vencimientoDesdeFiltro && (!vence || vence < vencimientoDesdeFiltro))
        return false;
      if (vencimientoHastaFiltro && (!vence || vence > vencimientoHastaFiltro))
        return false;
      if (estadoFiltro) {
        if (estadoFiltro === "cobrado" && !f.cobrado) return false;
        else if (estadoFiltro === "vencida" && !f.vencida) return false;
        else if (
          estadoFiltro !== "cobrado" &&
          estadoFiltro !== "vencida" &&
          f.estado !== estadoFiltro
        )
          return false;
      }
      if (cobroFiltro === "sin_cobrar" && (f.cobrado || f.estado === "anulado"))
        return false;
      if (cobroFiltro === "vencida" && !f.vencida) return false;
      return true;
    });
    if (!orden) return filtradas;
    const nombreClienteOrden = (id: string | null | undefined) =>
      clientes.find((c) => c.id === id)?.nombre ?? "";
    return ordenarPorClaves(
      filtradas,
      (f) =>
        clavesOrdenFactura(f, orden.by, nombreClienteOrden, facturaConArca(hasArca, f)),
      orden.dir,
    );
  }, [
    platform,
    facturas,
    orden,
    clientes,
    hasArca,
    busqueda,
    numFiltro,
    clienteIdFiltro,
    emisionDesdeFiltro,
    emisionHastaFiltro,
    vencimientoDesdeFiltro,
    vencimientoHastaFiltro,
    estadoFiltro,
    cobroFiltro,
  ]);

  // Superadmin trae todas las facturas: se cuenta en el cliente. Tenant: endpoint de conteos,
  // que se vuelve a pedir cada vez que cambia el listado (alta, cobro, anulación, etc.).
  const resumenCobro = useMemo(() => {
    if (!platform) return resumenCobroApi;
    if (!facturas) return null;
    let sinCobrar = 0;
    let vencidas = 0;
    for (const f of facturas) {
      if (!f.cobrado && f.estado !== "anulado") sinCobrar += 1;
      if (f.vencida) vencidas += 1;
    }
    return { sinCobrar, vencidas };
  }, [platform, facturas, resumenCobroApi]);

  useEffect(() => {
    if (platform || !isLoaded || !isSignedIn || facturas === null) return;
    let cancelled = false;
    apiJson<{ sinCobrar: number; vencidas: number }>(
      "/api/facturacion/facturas/resumen-cobro",
      () => getToken(),
    )
      .then((r) => {
        if (!cancelled) {
          setResumenCobroApi(r);
          setResumenCobroFallo(false);
        }
      })
      .catch(() => {
        // Sin conteo, los chips se muestran igual (sin número) y se pueden usar.
        if (!cancelled) setResumenCobroFallo(true);
      });
    return () => {
      cancelled = true;
    };
  }, [platform, isLoaded, isSignedIn, facturas, getToken]);

  const metaListado = useMemo(() => {
    if (platform) {
      const total = facturasFiltradas?.length ?? 0;
      return metaPaginacionCliente(total, page, pageSize);
    }
    return meta;
  }, [platform, facturasFiltradas, page, pageSize, meta]);

  const filasListado = useMemo(() => {
    if (platform) {
      if (facturasFiltradas === null) return null;
      return slicePaginaCliente(facturasFiltradas, page, pageSize);
    }
    return facturas;
  }, [platform, facturasFiltradas, facturas, page, pageSize]);

  useEffect(() => {
    if (!creating || viajes.length === 0) return;
    const allowed = new Set(viajesNuevaFactura.map((v) => v.id));
    setDraft((d) => {
      const next = d.viajeIds.filter((id) => allowed.has(id));
      if (next.length === d.viajeIds.length) return d;
      return { ...d, viajeIds: next };
    });
  }, [creating, viajes.length, viajesNuevaFactura]);

  useEffect(() => {
    // Mientras se traen los viajes de la factura no se recorta: todavía pueden faltar.
    if (!editingId || !editDraft || viajes.length === 0 || viajesLoading) return;
    const allowed = new Set(viajesEdicionFactura.map((v) => v.id));
    setEditDraft((ed) => {
      if (!ed) return ed;
      const next = ed.viajeIds.filter((id) => allowed.has(id));
      if (next.length === ed.viajeIds.length) return ed;
      return { ...ed, viajeIds: next };
    });
    // Deps parciales a propósito: solo estos campos invalidan la lista de viajes
    // elegibles. Si se agregara `editDraft` completo, este efecto se re-ejecutaría
    // en cada tecleo del formulario (numero, fechas, notas, etc.).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    editingId,
    editDraft?.clienteId,
    editDraft?.transportistaId,
    editDraft?.tipo,
    viajes.length,
    viajesLoading,
    viajesEdicionFactura,
  ]);

  const buildFacturasPaginatedQuery = useCallback(
    (pageApi: number, pageSizeApi: number) => {
      const params = new URLSearchParams();
      params.set("page", String(pageApi));
      params.set("pageSize", String(pageSizeApi));
      if (busqueda.trim()) params.set("q", busqueda.trim());
      if (numFiltro.trim()) params.set("numero", numFiltro.trim());
      if (clienteIdFiltro) params.set("clienteId", clienteIdFiltro);
      if (emisionDesdeFiltro) params.set("emisionDesde", emisionDesdeFiltro);
      if (emisionHastaFiltro) params.set("emisionHasta", emisionHastaFiltro);
      if (vencimientoDesdeFiltro)
        params.set("vencimientoDesde", vencimientoDesdeFiltro);
      if (vencimientoHastaFiltro)
        params.set("vencimientoHasta", vencimientoHastaFiltro);
      if (estadoFiltro) params.set("estado", estadoFiltro);
      if (cobroFiltro) params.set("cobro", cobroFiltro);
      if (orden) {
        params.set("sortBy", orden.by);
        params.set("sortDir", orden.dir);
      }
      return params.toString();
    },
    [
      orden,
      busqueda,
      numFiltro,
      clienteIdFiltro,
      emisionDesdeFiltro,
      emisionHastaFiltro,
      vencimientoDesdeFiltro,
      vencimientoHastaFiltro,
      estadoFiltro,
      cobroFiltro,
    ],
  );

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    if (platform && !tid) return;
    let cancelled = false;
    (async () => {
      try {
        if (platform) {
          const facturasData = await apiJson<Factura[]>(facturasListUrl, () =>
            getToken(),
          );
          if (!cancelled) {
            setFacturas(facturasData);
            setMeta(null);
            setError(null);
            setListadoRefetching(false);
          }
          return;
        }

        const pageApi = Math.max(1, Math.floor(page));
        const pageSizeApi = pageSizeListadoValido(pageSize);
        const data = await apiJson<FacturasPaginatedResponse>(
          `/api/facturacion/facturas/paginated?${buildFacturasPaginatedQuery(pageApi, pageSizeApi)}`,
          () => getToken(),
        );
        if (!cancelled) {
          setFacturas(data.items);
          setMeta(data.meta);
          setError(null);
          setListadoRefetching(false);
        }
      } catch (e) {
        if (!cancelled) {
          setFacturas(null);
          setMeta(null);
          setError(friendlyError(e, platform ? "plataforma" : "facturacion"));
          setListadoRefetching(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    getToken,
    isLoaded,
    isSignedIn,
    facturasListUrl,
    platform,
    tid,
    page,
    pageSize,
    buildFacturasPaginatedQuery,
  ]);

  useEffect(() => {
    const id = searchParams.get("factura")?.trim();
    if (!id) return;
    let cancelled = false;
    void (async () => {
      try {
        const f = await apiJson<Factura>(facturaUrl(id), () => getToken());
        if (cancelled) return;
        setViewingFactura(f);
        setSearchParams(
          (p) => {
            const next = new URLSearchParams(p);
            next.delete("factura");
            return next;
          },
          { replace: true },
        );
      } catch {
        if (!cancelled) {
          setSearchParams(
            (p) => {
              const next = new URLSearchParams(p);
              next.delete("factura");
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
  }, [searchParams, setSearchParams, facturaUrl, getToken]);

  /**
   * `incluirIds`: viajes de la factura que se edita. El listado trae los recientes y los
   * pendientes; una factura vieja puede tener viajes fuera de eso, y sin ellos el efecto
   * de arriba los sacaba del borrador (al guardar, quedaban desvinculados).
   */
  function viajesListUrlCon(incluirIds: string[]) {
    if (incluirIds.length === 0) return viajesListUrl;
    const sep = viajesListUrl.includes("?") ? "&" : "?";
    return `${viajesListUrl}${sep}incluir=${encodeURIComponent(incluirIds.join(","))}`;
  }

  async function ensureViajesLoaded(incluirIds: string[] = []) {
    if (viajesLoading) return;
    const faltan = incluirIds.filter((id) => !viajes.some((v) => v.id === id));
    if (viajes.length > 0 && faltan.length === 0) return;
    setViajesLoading(true);
    try {
      const data = await apiJson<Viaje[]>(viajesListUrlCon(incluirIds), () =>
        getToken(),
      );
      setViajes(data);
    } catch {
      // best-effort: si falla, el selector de viajes de la factura queda vacío
    } finally {
      setViajesLoading(false);
    }
  }

  /**
   * `viajes` se carga una sola vez (guardado por `ensureViajesLoaded`) y de ahí salen
   * `clientesParaNuevaFactura`/`viajesNuevaFactura` — el selector de "Nueva factura".
   * Sin refetch acá, después de crear un borrador o emitir una factura ese estado queda
   * desactualizado: el viaje recién facturado sigue viéndose "disponible" hasta que el
   * usuario recarga la página entera a mano (bug real reportado por QA). Se llama tras
   * `onFacturaGuardada`/`onFacturaEmitida`, saltea el guard de `ensureViajesLoaded` y
   * refetchea siempre.
   */
  async function refetchViajesParaFacturar() {
    try {
      const data = await apiJson<Viaje[]>(
        viajesListUrlCon(editDraft?.viajeIds ?? []),
        () => getToken(),
      );
      setViajes(data);
    } catch {
      // best-effort: si falla, el selector queda con los datos previos
    }
  }

  useEffect(() => {
    const state = location.state as FacturaNuevaNavState | null;
    if (!state) return;
    if (state.expandFacturaId?.trim()) return;
    if (!state.newFacturaDraft) return;
    const { clienteId, viajeIds, letraComprobante } = state.newFacturaDraft;
    setDraft({
      ...emptyFacturaDraft(),
      clienteId: clienteId ?? "",
      viajeIds: viajeIds ?? [],
      letraComprobante: letraComprobante ?? null,
    });
    setCreating(true);
    void ensureViajesLoaded();
    window.history.replaceState({}, "");
    // Se consume una sola vez al montar: lee el state de navegación inicial y lo
    // borra del history. No debe re-dispararse si `location.state` cambia después.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const id = (
      location.state as FacturaNuevaNavState | null
    )?.volverAEmitirFacturaId?.trim();
    if (!id) return;
    window.history.replaceState({}, "");
    void volverAEmitirFactura(id);
    // Se consume una sola vez al montar (mismo criterio que `newFacturaDraft`).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const expand = (
      location.state as FacturaNuevaNavState | null
    )?.expandFacturaId?.trim();
    if (!expand || expandFacturaHandledRef.current) return;
    expandFacturaHandledRef.current = true;
    window.history.replaceState({}, "");
    void (async () => {
      try {
        const f = await apiJson<Factura>(facturaUrl(expand), () => getToken());
        // Con ARCA solo se edita un borrador; si ya se emitió, se muestra el detalle.
        if (facturaEditable(f)) startEdit(f);
        else setViewingFactura(f);
      } catch {
        // si falla, simplemente no se abre el editor automático
      }
    })();
    // `startEdit` no está memoizado, pero `expandFacturaHandledRef` ya evita que
    // este efecto haga trabajo duplicado en renders posteriores.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state, getToken, facturaUrl]);

  useEffect(() => {
    const state = location.state as FacturaNuevaNavState | null;
    const emitirId = state?.emitirFacturaId?.trim();
    const viewId = emitirId || state?.viewFacturaId?.trim();
    if (!viewId || viewFacturaHandledRef.current) return;
    viewFacturaHandledRef.current = true;
    window.history.replaceState({}, "");
    void (async () => {
      try {
        const f = await apiJson<Factura>(facturaUrl(viewId), () => getToken());
        // Error de ARCA (reintentar) o borrador nunca emitido (continuar).
        const emitible = (f.arcaEstado === "error" || f.arcaEstado == null) && !f.cae;
        if (emitirId && emitible) abrirEmitirArca(f);
        else setViewingFactura(f);
      } catch {
        // si falla, simplemente no se abre el modal de vista automático
      }
    })();
  }, [location.state, getToken, facturaUrl]);

  async function refetchFacturas() {
    const gen = ++fetchRef.current;
    try {
      if (platform) {
        const data = await apiJson<Factura[]>(facturasListUrl, () =>
          getToken(),
        );
        if (gen === fetchRef.current) setFacturas(data);
        return;
      }
      const pageApi = Math.max(1, Math.floor(page));
      const pageSizeApi = pageSizeListadoValido(pageSize);
      const data = await apiJson<FacturasPaginatedResponse>(
        `/api/facturacion/facturas/paginated?${buildFacturasPaginatedQuery(pageApi, pageSizeApi)}`,
        () => getToken(),
      );
      if (gen === fetchRef.current) {
        setFacturas(data.items);
        setMeta(data.meta);
      }
    } catch {
      // best-effort: si falla el refetch, se conserva el listado ya cargado
    }
  }

  async function resolveComprobanteUrl(
    d: FacturaDraft,
  ): Promise<string | null | undefined> {
    if (!puedeAdjuntarComprobante(d)) return undefined;
    if (d.comprobanteFile) {
      return uploadComprobante(
        () => getToken(),
        d.comprobanteFile,
        "facturacion",
      );
    }
    return d.comprobanteUrl;
  }

  async function handleCreate() {
    setDraftError(null);
    if (!draft.fechaEmision) {
      setDraftError("Ingresá la fecha de emisión.");
      return;
    }
    if (monedaUnicaDeViajes(draft.viajeIds, viajes) === null) {
      setDraftError(
        "Una factura no puede contener viajes en distintas monedas. Generá una factura por moneda.",
      );
      return;
    }
    if (
      hasArca &&
      draft.viajeIds.some((id) => {
        const v = viajes.find((x) => x.id === id);
        return v ? arcaBloqueaFacturarUsd(true, v.monedaMonto) : false;
      })
    ) {
      setDraftError(MSG_ARCA_NO_FACTURA_USD);
      return;
    }
    const tramosCheck = validateFacturaDraftTramos(draft);
    if (!tramosCheck.ok) {
      setDraftError(tramosCheck.message);
      return;
    }
    setSaving(true);
    try {
      const comprobanteUrl = await resolveComprobanteUrl(draft);
      await apiJson<Factura>(facturasCreateUrl(), () => getToken(), {
        method: "POST",
        body: JSON.stringify(facturaPayloadFromDraft(draft, comprobanteUrl)),
      });
      showToast("Factura creada exitosamente", "success");
      setCreating(false);
      setDraft(emptyFacturaDraft());
      await refetchFacturas();
    } catch (e) {
      setDraftError(
        e instanceof Error ? e.message : "No se pudo guardar la factura.",
      );
      showToast("No se pudo crear la factura", "error");
    } finally {
      setSaving(false);
    }
  }

  /**
   * Factura anulada → "Nueva factura" precargada con su cliente, viajes, IVA, tramos y letra.
   * La anulada no se toca: sus viajes ya quedaron disponibles para facturar de nuevo.
   */
  async function volverAEmitirFactura(facturaId: string) {
    setViewingFactura(null);
    let full: Factura;
    try {
      full = await apiJson<Factura>(facturaUrl(facturaId), () => getToken());
    } catch (e) {
      showToast(friendlyError(e, "facturacion"), "error");
      return;
    }
    const base = facturaToEditDraft(full);
    setDraftError(null);
    setDraft({
      ...emptyFacturaDraft(),
      clienteId: base.clienteId,
      viajeIds: base.viajeIds,
      ivaPct: base.ivaPct,
      facturarPorTramo: base.facturarPorTramo,
      tramos: base.tramos,
      letraComprobante: facturaLetraFromCbteTipo(full.cbteTipo),
    });
    setCreating(true);
    void ensureViajesLoaded();
  }

  function startEdit(f: Factura) {
    setEditError(null);
    setEditingId(f.id);
    setEditDraft(facturaToEditDraft(f));
    setCreating(false);
    void ensureViajesLoaded(f.viajeIds ?? []);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditDraft(null);
    setEditError(null);
  }

  async function saveEdit() {
    if (!editingId || !editDraft) return;
    setEditError(null);
    if (!editDraft.fechaEmision) {
      setEditError("Ingresá la fecha de emisión.");
      return;
    }
    if (monedaUnicaDeViajes(editDraft.viajeIds, viajes) === null) {
      setEditError(
        "Una factura no puede contener viajes en distintas monedas. Generá una factura por moneda.",
      );
      return;
    }
    const tramosCheck = validateFacturaDraftTramos(editDraft);
    if (!tramosCheck.ok) {
      setEditError(tramosCheck.message);
      return;
    }
    setSavingEditId(editingId);
    try {
      const comprobanteUrl = await resolveComprobanteUrl(editDraft);
      const updated = await apiJson<Factura>(
        facturaUrl(editingId),
        () => getToken(),
        {
          method: "PATCH",
          body: JSON.stringify(
            facturaPayloadFromDraft(editDraft, comprobanteUrl),
          ),
        },
      );
      setFacturas((prev) =>
        prev ? prev.map((r) => (r.id === editingId ? updated : r)) : prev,
      );
      showToast("Factura actualizada exitosamente", "success");
      cancelEdit();
      if (!platform) void refetchFacturas();
    } catch (e) {
      setEditError(
        e instanceof Error ? e.message : "No se pudo guardar la factura.",
      );
      showToast("No se pudo actualizar la factura", "error");
    } finally {
      setSavingEditId(null);
    }
  }

  /**
   * "Adjuntar comprobante" (sin ARCA, factura sin archivo): sube el archivo y guarda solo
   * archivo + número. Si el número no cambió, el backend toma el camino corto (no recalcula).
   */
  async function guardarAdjuntoFactura(
    f: Factura,
    datos: { numero: string; file: File; comprobante?: ComprobanteManualDraft },
  ) {
    const comprobanteUrl = await uploadComprobante(
      () => getToken(),
      datos.file,
      "facturacion",
    );
    const body: Record<string, unknown> = { comprobanteUrl };
    if (datos.comprobante) {
      // Factura manual: el backend arma el número con tipo + punto de venta + número.
      Object.assign(body, payloadComprobanteFactura(datos.comprobante));
    } else if (datos.numero && datos.numero !== (f.numero ?? "")) {
      body.numero = datos.numero;
    }
    const updated = await apiJson<Factura>(facturaUrl(f.id), () => getToken(), {
      method: "PATCH",
      body: JSON.stringify(body),
    });
    setFacturas((prev) =>
      prev ? prev.map((r) => (r.id === f.id ? updated : r)) : prev,
    );
    setViewingFactura((v) => (v?.id === f.id ? updated : v));
    setAdjuntarFactura(null);
    showToast("Comprobante adjuntado", "success");
  }

  async function confirmDeleteFactura() {
    const f = facturaDeleteConfirm;
    if (!f || deletingId) return;
    setDeletingId(f.id);
    try {
      await apiJson(facturaUrl(f.id), () => getToken(), { method: "DELETE" });
      showToast("Factura eliminada correctamente", "success");
      if (platform) {
        setFacturas((prev) => prev?.filter((r) => r.id !== f.id) ?? prev);
      } else if (meta && facturas?.length === 1 && meta.page > 1) {
        setPage(meta.page - 1);
      } else {
        await refetchFacturas();
      }
      if (editingId === f.id) cancelEdit();
      setFacturaDeleteConfirm(null);
      // Igual que anular: eliminar la factura libera los viajes que tenía vinculados.
      void refetchViajesParaFacturar();
    } catch {
      showToast("Ocurrió un error al intentar eliminar", "error");
    } finally {
      setDeletingId(null);
    }
  }

  function puedeMarcarCobrada(f: Factura) {
    // Con error de AFIP no se cobra: primero hay que reintentar la emisión.
    return (
      f.tipo === "cliente" &&
      f.arcaEstado !== "anulado" &&
      f.arcaEstado !== "error" &&
      !f.cobrado
    );
  }

  function abrirMarcarCobrada(f: Factura) {
    if (f.cobrado) {
      showToast("Esta factura ya está cobrada.", "success");
      return;
    }
    setMarcarCobradaConfirm(f);
  }

  /**
   * Un solo badge de estado (dic 2026): lo que hay que resolver (borrador, esperando AFIP,
   * error, anulada) y, si la factura está emitida, su cobro: POR COBRAR · VENCIDA · COBRADA.
   * Sin forma de registrar el cobro (`conSeguimientoCobro`), la emitida dice EMITIDA.
   * El ambiente de pruebas sigue como ícono al lado.
   */
  function renderEstadoBadges(f: Factura) {
    const badgeBase =
      "border rounded px-2 py-0.5 text-xs font-medium whitespace-nowrap";
    let label = ESTADO_LABEL[f.estado] ?? f.estado;
    let clase = ESTADO_BADGE[f.estado] ?? "";
    if (f.estado === "facturado") {
      if (!conSeguimientoCobro) {
        label = "EMITIDA";
      } else if (f.cobrado) {
        label = "COBRADA";
        clase = COBRADO_BADGE_CLASS;
      } else if (f.vencida && puedeMarcarCobrada(f)) {
        label = "VENCIDA";
        clase = VENCIDA_BADGE_CLASS;
      } else {
        label = "POR COBRAR";
        clase = POR_COBRAR_BADGE_CLASS;
      }
    }
    return (
      <span className="inline-flex flex-nowrap items-center gap-1">
        <span className={[badgeBase, clase].join(" ")}>{label}</span>
        {f.ambiente === "homologacion" && (
          <span
            title="Emitida en ambiente de pruebas (homologación)"
            aria-label="Emitida en ambiente de pruebas"
            className="inline-flex shrink-0 items-center text-amber-600"
          >
            <FlaskConical className="h-3 w-3" strokeWidth={2} aria-hidden />
          </span>
        )}
      </span>
    );
  }

  async function confirmMarcarCobrada() {
    const f = marcarCobradaConfirm;
    if (!f || marcandoCobradaId) return;
    setMarcandoCobradaId(f.id);
    try {
      const res = await apiJson<{ yaCobrada: boolean; factura: Factura }>(
        marcarCobradaUrl(f.id),
        () => getToken(),
        { method: "POST" },
      );
      setMarcarCobradaConfirm(null);
      if (res.yaCobrada) {
        showToast("Esta factura ya está cobrada.", "success");
        return;
      }
      const cantViajes = res.factura.viajeIds?.length ?? 0;
      showToast(
        cantViajes > 0
          ? `Factura marcada como cobrada. ${cantViajes} viaje${cantViajes === 1 ? "" : "s"} vinculado${cantViajes === 1 ? "" : "s"} actualizado${cantViajes === 1 ? "" : "s"} a "Cobrado".`
          : "Factura marcada como cobrada.",
        "success",
      );
      if (platform) {
        setFacturas(
          (prev) => prev?.map((r) => (r.id === f.id ? res.factura : r)) ?? prev,
        );
      } else {
        await refetchFacturas();
      }
    } catch (e) {
      showToast(friendlyError(e, "facturacion"), "error");
    } finally {
      setMarcandoCobradaId(null);
    }
  }

  function nombreCliente(id: string | null | undefined) {
    if (!id) return "—";
    return clientes.find((c) => c.id === id)?.nombre ?? id;
  }

  function clienteById(id: string | null | undefined) {
    if (!id) return null;
    return clientes.find((c) => c.id === id) ?? null;
  }

  function abrirEmitirArca(f: Factura) {
    setViewingFactura(null);
    setAnularFactura(null);
    setEmittingFactura(f);
  }

  function abrirAnularFactura(f: Factura) {
    setViewingFactura(null);
    setEmittingFactura(null);
    setAnularFactura(f);
  }

  function handleFacturaEmitida(f: Factura) {
    setFacturas((prev) =>
      prev
        ? prev.map((row) => (row.id === f.id ? { ...row, ...f } : row))
        : prev,
    );
    if (viewingFactura?.id === f.id) setViewingFactura(f);
    setEmittingFactura(f);
  }

  function handleFacturaAnulada(f: Factura) {
    setFacturas((prev) =>
      prev
        ? prev.map((row) => (row.id === f.id ? { ...row, ...f } : row))
        : prev,
    );
    if (viewingFactura?.id === f.id) setViewingFactura(f);
    setAnularFactura(f);
    // Anular libera los viajes que tenía vinculados (vuelven a estar disponibles para
    // una factura nueva) — mismo motivo que el refetch en onFacturaGuardada/onFacturaEmitida.
    void refetchFacturas();
    void refetchViajesParaFacturar();
  }

  /**
   * Factura emitida en ARCA: el PDF se genera en el momento (mismo diseño que su NC, ver
   * `verPdfFacturaArca`). Sin ARCA: el archivo que se adjuntó.
   */
  function verComprobante(f: Factura) {
    if (f.cae) {
      verPdfFacturaArca(f.id, "factura", () => getToken(), platform ? tid : undefined).catch(
        (e) => showToast(friendlyError(e, "arca"), "error"),
      );
      return;
    }
    if (f.comprobanteUrl?.trim()) {
      // Foto → visor; PDF → igual que antes, pestaña nueva con la URL directa.
      if (esImagenAdjunto({ url: f.comprobanteUrl })) abrirAdjunto({ url: f.comprobanteUrl.trim() });
      else window.open(f.comprobanteUrl, "_blank", "noopener,noreferrer");
    }
  }

  function verNotaCredito(f: Factura) {
    const sinArcaNc = !hasArca && f.anulacionCbteNro != null;
    if (f.anulacionCae || sinArcaNc) {
      verPdfFacturaArca(
        f.id,
        "nc",
        () => getToken(),
        platform ? tid : undefined,
        sinArcaNc,
      ).catch((e) => showToast(friendlyError(e, sinArcaNc ? "facturacion" : "arca"), "error"));
      return;
    }
    // Anulación sin CAE todavía: abrir el modal de anulación en modo ya-anulada.
    abrirAnularFactura(f);
  }

  /** Baja el PDF con su nombre ("Factura B 00001-00000009.pdf" o "Nota de Crédito NC-000001.pdf"). */
  function descargarComprobanteArca(f: Factura, kind: "factura" | "nc") {
    const sinArcaNc = kind === "nc" && !hasArca && !f.anulacionCae;
    descargarPdfFacturaArca(
      f.id,
      kind,
      () => getToken(),
      platform ? tid : undefined,
      sinArcaNc,
    ).catch((e) => showToast(friendlyError(e, sinArcaNc ? "facturacion" : "arca"), "error"));
  }

  function nombreContraparte(f: Factura) {
    return nombreCliente(f.clienteId);
  }

  function limpiarFiltros() {
    setBusqueda("");
    setNumFiltro("");
    setNumFiltroInput("");
    setClienteIdFiltro("");
    setEmisionDesdeFiltro("");
    setEmisionHastaFiltro("");
    setVencimientoDesdeFiltro("");
    setVencimientoHastaFiltro("");
    setEstadoFiltro("");
    setCobroFiltro("");
    setListadoRefetching(true);
    setPage(1);
  }

  function irAPagina(nuevaPagina: number) {
    if (!platform) setListadoRefetching(true);
    setPage(Math.max(1, nuevaPagina));
  }

  function cambiarPageSize(nuevoSize: number) {
    if (!platform) setListadoRefetching(true);
    setPageSize(nuevoSize);
    setPage(1);
  }

  function aplicarFiltroNumero() {
    setListadoRefetching(true);
    setNumFiltro(numFiltroInput);
    setPage(1);
  }

  async function handleExportarExcel(selectedIds: string[]) {
    try {
      setExportandoExcel(true);
      await ensureViajesLoaded();

      let itemsExport: Factura[] = [];

      if (platform) {
        itemsExport = facturasFiltradas ?? [];
      } else {
        const MAX_PAGE_SIZE = 500;

        const firstPageData = await apiJson<FacturasPaginatedResponse>(
          `/api/facturacion/facturas/paginated?${buildFacturasPaginatedQuery(1, MAX_PAGE_SIZE)}`,
          () => getToken(),
        );

        itemsExport = [...firstPageData.items];
        const totalPages = firstPageData.meta.totalPages;

        if (totalPages > 1) {
          const promises = [];
          for (let p = 2; p <= totalPages; p++) {
            promises.push(
              apiJson<FacturasPaginatedResponse>(
                `/api/facturacion/facturas/paginated?${buildFacturasPaginatedQuery(p, MAX_PAGE_SIZE)}`,
                () => getToken(),
              ).then((res) => res.items),
            );
          }
          const remainingPages = await Promise.all(promises);
          itemsExport = itemsExport.concat(...remainingPages);
        }
      }

      if (itemsExport.length === 0) {
        showToast("No hay facturas para exportar con estos filtros.", "error");
        return;
      }

      const cols = FACTURAS_EXPORT_COLUMNS.filter((c) =>
        selectedIds.includes(c.id),
      );
      await generarFacturasExcel(
        cols,
        itemsExport,
        clientes,
        viajes,
        "Facturas_Exportadas",
      );

      showToast("Excel exportado exitosamente", "success");
    } catch {
      showToast("Ocurrió un error al exportar el Excel", "error");
    } finally {
      setExportandoExcel(false);
      setExportModalOpen(false);
    }
  }

  const facturasEmptyMessage =
    (metaListado?.total ?? 0) === 0 &&
    !anyFiltroActivo &&
    !(platform && (facturas?.length ?? 0) > 0)
      ? puedeOperarFacturas
        ? 'Todavía no hay facturas. Hacé clic en "Nueva factura" para empezar.'
        : 'Todavía no hay facturas.'
      : "No hay facturas que coincidan con los filtros aplicados.";

  /** Opciones del filtro de estado (columna y sheet mobile), en este orden. */
  const estadoFiltroOptions = (
    <>
      <option value="">Todas</option>
      <option value="facturado">{conSeguimientoCobro ? "FACTURADA" : "EMITIDA"}</option>
      {conSeguimientoCobro && <option value="vencida">VENCIDA</option>}
      {conSeguimientoCobro && <option value="cobrado">COBRADA</option>}
      <option value="anulado">ANULADA</option>
      {hasArca && <option value="borrador">BORRADOR</option>}
    </>
  );

  const facturasListadoFiltros = (
    <>
      <ListadoFiltroCampo label="Comprobante" active={!!numFiltro.trim()}>
        <div className="flex gap-1">
          <input
            type="text"
            value={numFiltroInput}
            onChange={(e) => setNumFiltroInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") aplicarFiltroNumero();
            }}
            placeholder="Buscar…"
            className={`h-9 min-w-0 flex-1 border border-black/15 bg-white px-2 text-sm ${
              numFiltro.trim() ? "text-vialto-fire" : "text-vialto-charcoal"
            }`}
            aria-label="Filtrar por número de factura"
          />
          <button
            type="button"
            onClick={() => aplicarFiltroNumero()}
            className="h-9 shrink-0 border border-black/15 bg-white px-2 text-xs uppercase tracking-wider text-vialto-charcoal hover:bg-vialto-mist"
          >
            OK
          </button>
        </div>
      </ListadoFiltroCampo>
      <ListadoFiltroCampo label="Cliente" active={!!clienteIdFiltro}>
        <ClienteSearchSelect
          id="facturas-filtro-cliente"
          clientes={clientes}
          value={clienteIdFiltro}
          onChange={(id) => {
            setListadoRefetching(true);
            setPage(1);
            setClienteIdFiltro(id);
          }}
          allowEmptyValue
          emptyListChoiceLabel="Todos"
          placeholderCerrado="Todos"
          aria-label="Filtrar por cliente"
          inputClassName={`h-9 w-full border border-black/15 bg-white px-2 text-sm ${
            clienteIdFiltro ? "text-vialto-fire" : "text-vialto-charcoal"
          }`}
        />
      </ListadoFiltroCampo>
      <ListadoFiltroCampo
        label="Emisión"
        active={!!emisionDesdeFiltro || !!emisionHastaFiltro}
      >
        <FiltroRangoFechas
          desde={emisionDesdeFiltro}
          hasta={emisionHastaFiltro}
          onAplicar={(desde, hasta) => {
            setListadoRefetching(true);
            setPage(1);
            setEmisionDesdeFiltro(desde);
            setEmisionHastaFiltro(hasta);
          }}
        />
      </ListadoFiltroCampo>
      <ListadoFiltroCampo
        label="Vencimiento"
        active={!!vencimientoDesdeFiltro || !!vencimientoHastaFiltro}
      >
        <FiltroRangoFechas
          desde={vencimientoDesdeFiltro}
          hasta={vencimientoHastaFiltro}
          onAplicar={(desde, hasta) => {
            setListadoRefetching(true);
            setPage(1);
            setVencimientoDesdeFiltro(desde);
            setVencimientoHastaFiltro(hasta);
          }}
        />
      </ListadoFiltroCampo>
      <ListadoFiltroCampo label="Estado" active={!!estadoFiltro}>
        <select
          value={estadoFiltro}
          onChange={(e) => {
            setListadoRefetching(true);
            setPage(1);
            setEstadoFiltro(e.target.value);
          }}
          className={`h-9 w-full border border-black/15 bg-white px-2 text-sm ${
            estadoFiltro ? "text-vialto-fire" : "text-vialto-charcoal"
          }`}
          aria-label="Filtrar por estado"
        >
          {estadoFiltroOptions}
        </select>
      </ListadoFiltroCampo>
    </>
  );

  const exportButton = (
    <button
      type="button"
      onClick={() => setExportModalOpen(true)}
      disabled={
        listadoRefetching ||
        !metaListado?.total ||
        metaListado.total === 0 ||
        exportandoExcel
      }
      className="inline-flex h-10 items-center gap-1.5 px-4 bg-white border border-black/15 text-sm uppercase tracking-wider text-vialto-charcoal transition-colors hover:bg-vialto-mist disabled:opacity-50 disabled:pointer-events-none"
    >
      <Download className="h-4 w-4" aria-hidden />
      {exportandoExcel ? "Generando..." : "Exportar"}
    </button>
  );

  return (
    <div className="w-full">
      {visorAdjunto}
      {/* Título + badges ARCA a la izquierda; acciones a la derecha, en la misma línea. */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        {!embeddedInSuperadmin && (
          <h1 className="font-[family-name:var(--font-display)] text-3xl sm:text-4xl tracking-wide">
            Facturas
            <AyudaTarjeta id="facturas" className="ml-1.5" />
          </h1>
        )}
        <FiltrosRapidos
          opciones={[
            // Sin forma de registrar el cobro (CC o "Marcar como cobrada") no hay cobro ni vencidas.
            ...(conSeguimientoCobro
              ? [
                  {
                    id: "sin_cobrar" as const,
                    label: "Sin cobrar",
                    icon: Wallet,
                    count: resumenCobro?.sinCobrar,
                  },
                  { id: "vencida" as const, label: "Vencidas", icon: CalendarX, count: resumenCobro?.vencidas },
                ]
              : []),
          ]}
          value={cobroFiltro}
          onChange={(v) => {
            if (!platform) setListadoRefetching(true);
            setPage(1);
            setCobroFiltro(v);
          }}
          ariaLabel="Filtros rápidos de facturas"
          cargando={resumenCobro == null && !resumenCobroFallo}
        />
        <BuscadorListado
          valor={busqueda}
          onBuscar={(t) => {
            if (!platform) setListadoRefetching(true);
            setPage(1);
            setBusqueda(t);
          }}
          placeholder="Buscar n° de factura, cliente o viaje…"
          className="w-full sm:w-72"
        />
        {anyFiltroActivo && (
          <LimpiarFiltrosButton onClick={limpiarFiltros} soloDesktop />
        )}

        {hasArca && (
          <ArcaEmisionIndicadores
            ambiente={ambienteArca}
            to={
              embeddedInSuperadmin
                ? undefined
                : "/configuracion/arca?tab=ambiente"
            }
          />
        )}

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

          {puedeOperarFacturas && (
            <button
              type="button"
              onClick={() => {
                setDraft(emptyFacturaDraft());
                setDraftError(null);
                void ensureViajesLoaded();
                setCreating(true);
              }}
              className="inline-flex h-10 items-center px-4 bg-vialto-charcoal text-white text-sm uppercase tracking-wider hover:bg-vialto-graphite"
            >
              Nueva factura
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="mt-4">
          <CrudFormErrorAlert message={error} />
        </div>
      )}

      <ListadoDatos
        className="mt-6"
        columns={[]}
        rows={error ? [] : filasListado}
        cargando={!error && listadoRefetching}
        rowKey={(f) => f.id}
        emptyMessage={
          error ? "No se pudieron cargar las facturas." : facturasEmptyMessage
        }
        loadingMessage="Cargando facturas…"
        tableColSpan={7}
        filters={facturasListadoFiltros}
        activeFilterCount={activeFilterCount}
        onClearFilters={limpiarFiltros}
        tableHead={
          <tr className={listadoTablaHeadRowClass}>
            <th scope="col" className={`${listadoTablaThClass} align-top`}>
              <ViajesListadoHeaderFiltro
                orden={ordenColumna("numero", listadoRefetching)}
                title="Comprobante"
                filterActive={!!numFiltro.trim()}
                filterSignature={numFiltro}
                onClear={() => {
                  setListadoRefetching(true);
                  setPage(1);
                  setNumFiltroInput("");
                  setNumFiltro("");
                }}
              >
                <div className="flex gap-1">
                  <input
                    type="text"
                    value={numFiltroInput}
                    onChange={(e) => setNumFiltroInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") aplicarFiltroNumero();
                    }}
                    placeholder="Buscar…"
                    className={`h-9 min-w-0 flex-1 border border-black/15 bg-white px-2 text-sm ${
                      numFiltro.trim()
                        ? "text-vialto-fire"
                        : "text-vialto-charcoal"
                    }`}
                    aria-label="Filtrar por número de factura"
                  />
                  <button
                    type="button"
                    onClick={() => aplicarFiltroNumero()}
                    className="h-9 shrink-0 border border-black/15 bg-white px-2 text-xs uppercase tracking-wider text-vialto-charcoal hover:bg-vialto-mist"
                  >
                    OK
                  </button>
                </div>
              </ViajesListadoHeaderFiltro>
            </th>
            <th scope="col" className={`${listadoTablaThClass} align-top`}>
              <ViajesListadoHeaderFiltro
                orden={ordenColumna("cliente", listadoRefetching)}
                title="Cliente"
                filterActive={!!clienteIdFiltro}
                filterSignature={clienteIdFiltro}
                valor={clientes.find((c) => c.id === clienteIdFiltro)?.nombre}
                onClear={() => {
                  setListadoRefetching(true);
                  setPage(1);
                  setClienteIdFiltro("");
                }}
              >
                <ClienteSearchSelect
                  id="facturas-col-filtro-cliente"
                  clientes={clientes}
                  value={clienteIdFiltro}
                  onChange={(id) => {
                    setListadoRefetching(true);
                    setPage(1);
                    setClienteIdFiltro(id);
                  }}
                  allowEmptyValue
                  emptyListChoiceLabel="Todos"
                  placeholderCerrado="Todos"
                  aria-label="Filtrar por cliente"
                  inputClassName={`h-9 w-full border border-black/15 bg-white px-2 text-sm ${
                    clienteIdFiltro
                      ? "text-vialto-fire"
                      : "text-vialto-charcoal"
                  }`}
                />
              </ViajesListadoHeaderFiltro>
            </th>
            <th scope="col" className={`${listadoTablaThClass} align-top`}>
              <ViajesListadoHeaderFiltro
                orden={ordenColumna("emision", listadoRefetching)}
                title="Emisión"
                filterActive={!!emisionDesdeFiltro || !!emisionHastaFiltro}
                filterSignature={`${emisionDesdeFiltro}|${emisionHastaFiltro}`}
                onClear={() => {
                  setListadoRefetching(true);
                  setPage(1);
                  setEmisionDesdeFiltro("");
                  setEmisionHastaFiltro("");
                }}
              >
                <FiltroRangoFechas
                  desde={emisionDesdeFiltro}
                  hasta={emisionHastaFiltro}
                  onAplicar={(desde, hasta) => {
                    setListadoRefetching(true);
                    setPage(1);
                    setEmisionDesdeFiltro(desde);
                    setEmisionHastaFiltro(hasta);
                  }}
                />
              </ViajesListadoHeaderFiltro>
            </th>
            <th scope="col" className={`${listadoTablaThClass} align-top`}>
              <ViajesListadoHeaderFiltro
                orden={ordenColumna("vencimiento", listadoRefetching)}
                title="Vencimiento"
                filterActive={
                  !!vencimientoDesdeFiltro || !!vencimientoHastaFiltro
                }
                filterSignature={`${vencimientoDesdeFiltro}|${vencimientoHastaFiltro}`}
                onClear={() => {
                  setListadoRefetching(true);
                  setPage(1);
                  setVencimientoDesdeFiltro("");
                  setVencimientoHastaFiltro("");
                }}
              >
                <FiltroRangoFechas
                  desde={vencimientoDesdeFiltro}
                  hasta={vencimientoHastaFiltro}
                  onAplicar={(desde, hasta) => {
                    setListadoRefetching(true);
                    setPage(1);
                    setVencimientoDesdeFiltro(desde);
                    setVencimientoHastaFiltro(hasta);
                  }}
                />
              </ViajesListadoHeaderFiltro>
            </th>
            <th scope="col" className={`${listadoTablaThClass} align-top`}>
              <ViajesListadoHeaderFiltro
                orden={ordenColumna("estado", listadoRefetching)}
                title="Estado"
                filterActive={!!estadoFiltro}
                filterSignature={estadoFiltro}
                onClear={() => {
                  setListadoRefetching(true);
                  setPage(1);
                  setEstadoFiltro("");
                }}
              >
                <select
                  value={estadoFiltro}
                  onChange={(e) => {
                    setListadoRefetching(true);
                    setPage(1);
                    setEstadoFiltro(e.target.value);
                  }}
                  className={`h-9 w-full border border-black/15 bg-white px-2 text-sm ${
                    estadoFiltro ? "text-vialto-fire" : "text-vialto-charcoal"
                  }`}
                  aria-label="Filtrar por estado"
                >
                  {estadoFiltroOptions}
                </select>
              </ViajesListadoHeaderFiltro>
            </th>
            <th scope="col" className={`${listadoTablaThClass} text-right`}>
              <TituloOrdenable
                title="Importe"
                orden={ordenColumna("importe", listadoRefetching)}
                className="justify-end"
              />
            </th>
            <th scope="col" className={`${listadoTablaThClass} text-right`}>
              Acciones
            </th>
          </tr>
        }
        renderTableRow={(f) => (
          <tr
            key={f.id}
            className={`${listadoTablaBodyRowClass} cursor-pointer`}
            onClick={() => setAccionesAbiertoFacturaId(f.id)}
          >
            <td className="h-8 px-3 py-1 font-medium tabular-nums">
              <span className="flex items-center gap-1.5">
                {/* Sin número: con adjunto queda solo el clip; sin adjunto (y se puede
                    adjuntar) va "Adjuntar comprobante" en vez de "—". */}
                {(f.numero || (!f.comprobanteUrl?.trim() && !puedeAdjuntarComprobante(f))) && (
                  <span
                    className="block max-w-[8rem] truncate"
                    title={f.numero || undefined}
                  >
                    {f.numero || "—"}
                  </span>
                )}
                {f.comprobanteUrl?.trim() ? (
                  <ComprobanteAdjuntoClip
                    onClick={() => verComprobante(f)}
                    conTexto={!f.numero}
                  />
                ) : (
                  puedeAdjuntarComprobante(f) && (
                    <AdjuntarComprobanteClip
                      onClick={() => setAdjuntarFactura(f)}
                      conTexto={!f.numero}
                    />
                  )
                )}
                {/* Anulada: segundo clip (rojo) con la nota de crédito, como "Ver Nota de Crédito". */}
                {(f.arcaEstado === "anulado" || f.anulacionCae) &&
                  (f.notaCreditoUrl?.trim() || f.anulacionCae) && (
                    <ComprobanteAdjuntoClip
                      onClick={() => verNotaCredito(f)}
                      tono="anulacion"
                      titulo="Ver nota de crédito"
                    />
                  )}
              </span>
            </td>
            <td className="h-8 px-3 py-1">
              <span
                className="block max-w-[12rem] truncate"
                title={nombreContraparte(f)}
              >
                {nombreContraparte(f)}
              </span>
            </td>
            <td className="h-8 px-3 py-1 text-vialto-steel tabular-nums whitespace-nowrap">
              {fmtFecha(f.fechaEmision)}
            </td>
            <td
              className={`h-8 px-3 py-1 tabular-nums whitespace-nowrap ${
                f.vencida && !f.cobrado ? "text-red-700" : "text-vialto-steel"
              }`}
            >
              {fmtFecha(f.fechaVencimiento)}
            </td>
            <td className="h-8 px-3 py-1">{renderEstadoBadges(f)}</td>
            <td className="h-8 px-3 py-1 text-right tabular-nums font-medium whitespace-nowrap">
              <div className="flex items-center justify-end gap-1.5">
                {/* Saldo pendiente (por tramo, sin ARCA, cobro parcial): ícono con
                    tooltip para que la fila no crezca a dos líneas. */}
                {!facturaConArca(hasArca, f) &&
                  f.facturarPorTramo &&
                  !f.cobrado &&
                  (f.saldoPendiente ?? 0) > 0.005 && (
                    <span
                      title={`Saldo pendiente: ${textoImporteMonedaFactura(f.moneda, f.saldoPendiente!)}`}
                      aria-label={`Saldo pendiente: ${textoImporteMonedaFactura(f.moneda, f.saldoPendiente!)}`}
                      className="inline-flex text-amber-700"
                    >
                      <Clock className="h-3.5 w-3.5" strokeWidth={2} aria-hidden />
                    </span>
                  )}
                <span>
                  {textoImporteFacturaListado(f, viajes, { hasArca: facturaConArca(hasArca, f) })}
                </span>
              </div>
            </td>
            <td
              className="px-3 py-0 align-middle text-right"
              onClick={(e) => e.stopPropagation()}
            >
              <FacturaAccionesMenu
                factura={f}
                deleting={deletingId === f.id}
                hasArca={facturaConArca(hasArca, f)}
                allowAnularSinArca={!hasArca && f.tipo === "cliente"}
                open={accionesAbiertoFacturaId === f.id}
                onOpenChange={(o) => setAccionesAbiertoFacturaId(o ? f.id : null)}
                onVer={() => setViewingFactura(f)}
                onEliminar={() => setFacturaDeleteConfirm(f)}
                onMarcarCobrada={
                  marcarCobradaHabilitada ? () => abrirMarcarCobrada(f) : undefined
                }
                onEmitirArca={
                  facturaConArca(hasArca, f) ? () => abrirEmitirArca(f) : undefined
                }
                onAnular={
                  facturaConArca(hasArca, f) || (!hasArca && f.tipo === "cliente")
                    ? () => abrirAnularFactura(f)
                    : undefined
                }
                onAdjuntarComprobante={
                  puedeAdjuntarComprobante(f) ? () => setAdjuntarFactura(f) : undefined
                }
                onVerComprobante={
                  f.comprobanteUrl
                    ? () => verComprobante(f)
                    : undefined
                }
                onVerNotaCredito={
                  f.arcaEstado === "anulado"
                    ? () => verNotaCredito(f)
                    : undefined
                }
                onDescargarComprobante={() => descargarComprobanteArca(f, "factura")}
                onDescargarNotaCredito={() => descargarComprobanteArca(f, "nc")}
              />
            </td>
          </tr>
        )}
        renderMobileCard={(f) => (
          <ListadoCard
            onClick={() => setAccionesAbiertoFacturaId(f.id)}
            primary={
              <span className="inline-flex items-center gap-1.5">
                {f.numero || (f.comprobanteUrl?.trim() ? null : "—")}
                {f.comprobanteUrl?.trim() && (
                  <ComprobanteAdjuntoClip
                    onClick={() => verComprobante(f)}
                  />
                )}
              </span>
            }
            fields={[
              { label: "Cliente", value: nombreContraparte(f) },
              { label: "Emisión", value: fmtFecha(f.fechaEmision) },
              { label: "Vencimiento", value: fmtFecha(f.fechaVencimiento) },
              {
                label: "Estado",
                value: renderEstadoBadges(f),
              },
              {
                label: "Importe",
                value: (
                  <span className="flex flex-col items-end gap-0.5">
                    <span>
                      {textoImporteFacturaListado(f, viajes, { hasArca: facturaConArca(hasArca, f) })}
                    </span>
                    {!facturaConArca(hasArca, f) &&
                      f.facturarPorTramo &&
                      !f.cobrado &&
                      (f.saldoPendiente ?? 0) > 0.005 && (
                        <span className="text-xs font-normal text-amber-800/90">
                          Saldo{" "}
                          {textoImporteMonedaFactura(
                            f.moneda,
                            f.saldoPendiente!,
                          )}
                        </span>
                      )}
                  </span>
                ),
              },
            ]}
            actions={
              <FacturaAccionesMenu
                factura={f}
                deleting={deletingId === f.id}
                hasArca={facturaConArca(hasArca, f)}
                allowAnularSinArca={!hasArca && f.tipo === "cliente"}
                open={accionesAbiertoFacturaId === f.id}
                onOpenChange={(o) => setAccionesAbiertoFacturaId(o ? f.id : null)}
                onVer={() => setViewingFactura(f)}
                onEliminar={() => setFacturaDeleteConfirm(f)}
                onMarcarCobrada={
                  marcarCobradaHabilitada ? () => abrirMarcarCobrada(f) : undefined
                }
                onEmitirArca={
                  facturaConArca(hasArca, f) ? () => abrirEmitirArca(f) : undefined
                }
                onAnular={
                  facturaConArca(hasArca, f) || (!hasArca && f.tipo === "cliente")
                    ? () => abrirAnularFactura(f)
                    : undefined
                }
                onAdjuntarComprobante={
                  puedeAdjuntarComprobante(f) ? () => setAdjuntarFactura(f) : undefined
                }
                onVerComprobante={
                  f.comprobanteUrl
                    ? () => verComprobante(f)
                    : undefined
                }
                onVerNotaCredito={
                  f.arcaEstado === "anulado"
                    ? () => verNotaCredito(f)
                    : undefined
                }
                onDescargarComprobante={() => descargarComprobanteArca(f, "factura")}
                onDescargarNotaCredito={() => descargarComprobanteArca(f, "nc")}
              />
            }
          />
        )}
      />

      {metaListado && metaListado.total > 0 && (
        <ListadoPagination
          meta={metaListado}
          pageSize={pageSize}
          loading={listadoRefetching}
          totalLabel="facturas"
          onPageChange={irAPagina}
          onPageSizeChange={cambiarPageSize}
        />
      )}

      <FacturaCreateModal
        open={creating}
        draft={draft}
        setDraft={setDraft}
        clientes={clientesParaNuevaFactura}
        viajes={viajes}
        viajesNueva={viajesNuevaFactura}
        viajesLoading={viajesLoading}
        onDataSaved={() => {
          void maestro.refreshTransportistas();
          void maestro.refreshClientes();
        }}
        onClose={() => {
          setCreating(false);
          setDraft(emptyFacturaDraft());
          setDraftError(null);
        }}
        onSave={hasArca ? undefined : () => void handleCreate()}
        saving={hasArca ? false : saving}
        error={hasArca ? null : draftError}
        showComprobanteAdjunto={showComprobanteAdjunto}
        hasArca={hasArca}
        tenantId={platform ? tid : undefined}
        idSistemaHabilitado={idSistemaHabilitado(tenantParaIdPropio2)}
        idPropio1Habilitado={idPropio1Habilitado(tenantParaIdPropio2)}
        idPropio1Label={labelIdentificacionPersonalizadaViajes(tenantParaIdPropio2)}
        idPropio2Habilitado={idPropio2Habilitado(tenantParaIdPropio2)}
        idPropio2Label={idPropio2Label(tenantParaIdPropio2)}
        getToken={getToken}
        facturasCreateUrl={facturasCreateUrl()}
        onFacturaGuardada={() => {
          void refetchFacturas();
          void refetchViajesParaFacturar();
        }}
        onFacturaEmitida={(f) => {
          setFacturas((prev) =>
            prev
              ? prev.map((row) => (row.id === f.id ? { ...row, ...f } : row))
              : prev,
          );
          void refetchFacturas();
          void refetchViajesParaFacturar();
        }}
      />

      {viewingFactura && (
        <FacturaViewModal
          getToken={getToken}
          factura={viewingFactura}
          idPropio2Habilitado={idPropio2Habilitado(tenantParaIdPropio2)}
          idPropio2Label={idPropio2Label(tenantParaIdPropio2)}
          clienteNombre={nombreCliente(viewingFactura.clienteId)}
          cliente={clienteById(viewingFactura.clienteId)}
          hasArca={hasArca}
          onClose={() => setViewingFactura(null)}
          onEditar={() => {
            const f = viewingFactura;
            setViewingFactura(null);
            startEdit(f);
          }}
          onEmitirArca={
            hasArca ? () => abrirEmitirArca(viewingFactura) : undefined
          }
          onAnular={
            hasArca || viewingFactura.tipo === "cliente"
              ? () => abrirAnularFactura(viewingFactura)
              : undefined
          }
          onVerComprobante={
            viewingFactura.comprobanteUrl
              ? () => verComprobante(viewingFactura)
              : undefined
          }
          onMarcarCobrada={
            marcarCobradaHabilitada
              ? () => abrirMarcarCobrada(viewingFactura)
              : undefined
          }
          onVolverAEmitir={() => void volverAEmitirFactura(viewingFactura.id)}
          onAdjuntarComprobante={
            puedeAdjuntarComprobante(viewingFactura)
              ? () => setAdjuntarFactura(viewingFactura)
              : undefined
          }
        />
      )}

      {libroIvaOpen && (
        <LibroIvaExportModal
          tipo="ventas"
          url="/api/facturacion/libro-iva/ventas"
          tenantId={platform ? tid : undefined}
          ambientePrueba={hasArca && ambienteArca === "homologacion"}
          getToken={() => getToken()}
          onClose={() => setLibroIvaOpen(false)}
        />
      )}

      {adjuntarFactura && (
        <AdjuntarComprobanteModal
          titulo={`Factura a ${nombreContraparte(adjuntarFactura)}`}
          numeroInicial={adjuntarFactura.numero}
          comprobanteManual={
            adjuntarFactura.manual
              ? {
                  inicial: comprobanteManualDraftDesde({
                    cbteTipo: adjuntarFactura.manualCbteTipo,
                    ptoVenta: adjuntarFactura.manualPtoVenta,
                    cbteNro: adjuntarFactura.manualCbteNro,
                    numero: adjuntarFactura.numero,
                  }),
                }
              : undefined
          }
          onClose={() => setAdjuntarFactura(null)}
          onGuardar={(datos) => guardarAdjuntoFactura(adjuntarFactura, datos)}
        />
      )}

      {emittingFactura && (
        <EmitirFacturaModal
          factura={emittingFactura}
          viajes={viajes}
          tenantId={platform ? tid : undefined}
          clienteInicial={clienteById(emittingFactura.clienteId)}
          onDataSaved={() => {
            void maestro.refreshTransportistas();
            void maestro.refreshClientes();
          }}
          onClose={() => setEmittingFactura(null)}
          onEmitido={(f) => {
            handleFacturaEmitida(f);
          }}
        />
      )}

      {anularFactura && (
        <AnularFacturaModal
          factura={anularFactura}
          viajes={viajes}
          tenantId={platform ? tid : undefined}
          clienteInicial={clienteById(anularFactura.clienteId)}
          sinArca={!hasArca}
          onClose={() => setAnularFactura(null)}
          onAnulada={handleFacturaAnulada}
        />
      )}

      {editingId && editDraft && facturaEdicionSnapshot && (
        <FacturaEditModal
          open
          draft={editDraft}
          setDraft={setEditDraft}
          snapshotFactura={facturaEdicionSnapshot}
          clientes={clientes}
          viajes={viajes}
          viajesEdicion={viajesEdicionFactura}
          viajesLoading={viajesLoading}
          hasArca={hasArca}
          onClose={cancelEdit}
          onSave={() => void saveEdit()}
          saving={savingEditId === editingId}
          error={editError}
          showComprobanteAdjunto={puedeAdjuntarComprobante(editDraft)}
          idSistemaHabilitado={idSistemaHabilitado(tenantParaIdPropio2)}
          idPropio1Habilitado={idPropio1Habilitado(tenantParaIdPropio2)}
          idPropio1Label={labelIdentificacionPersonalizadaViajes(tenantParaIdPropio2)}
          idPropio2Habilitado={idPropio2Habilitado(tenantParaIdPropio2)}
          idPropio2Label={idPropio2Label(tenantParaIdPropio2)}
          unidadCantidad={unidadCantidadViajes(tenantParaIdPropio2)}
        />
      )}

      <ConfirmDialog
        open={facturaDeleteConfirm != null}
        title="Eliminar factura"
        message={
          facturaDeleteConfirm
            ? `¿Eliminás la factura ${facturaDeleteConfirm.numero ?? "s/n"}? Esta acción no se puede deshacer.`
            : ""
        }
        confirmLabel="Eliminar"
        tone="danger"
        busy={
          !!deletingId &&
          facturaDeleteConfirm != null &&
          deletingId === facturaDeleteConfirm.id
        }
        onCancel={() => {
          if (!deletingId) setFacturaDeleteConfirm(null);
        }}
        onConfirm={() => void confirmDeleteFactura()}
      />

      <ConfirmDialog
        open={marcarCobradaConfirm != null}
        title="Marcar como cobrada"
        message={
          marcarCobradaConfirm
            ? `¿Marcás la factura ${marcarCobradaConfirm.numero ?? "s/n"} como cobrada? Se va a registrar el pago del saldo pendiente${
                (marcarCobradaConfirm.saldoPendiente ?? 0) > 0.005
                  ? ` (${textoImporteMonedaFactura(
                      marcarCobradaConfirm.moneda,
                      marcarCobradaConfirm.saldoPendiente!,
                    )})`
                  : ""
              } y todos los viajes vinculados van a pasar a "Cobrado".`
            : ""
        }
        confirmLabel="Marcar como cobrada"
        busy={
          !!marcandoCobradaId &&
          marcarCobradaConfirm != null &&
          marcandoCobradaId === marcarCobradaConfirm.id
        }
        onCancel={() => {
          if (!marcandoCobradaId) setMarcarCobradaConfirm(null);
        }}
        onConfirm={() => void confirmMarcarCobrada()}
      />

      {exportModalOpen && (
        <ExcelExportModal
          columns={FACTURAS_EXPORT_COLUMNS}
          rowCount={
            metaListado?.total ??
            facturasFiltradas?.length ??
            facturas?.length ??
            0
          }
          onExport={handleExportarExcel}
          onClose={() => !exportandoExcel && setExportModalOpen(false)}
        />
      )}
    </div>
  );
}
