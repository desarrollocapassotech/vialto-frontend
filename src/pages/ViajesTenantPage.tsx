import { AyudaPagina } from "@/components/ayuda/AyudaTarjeta";
import {
  AdjuntarComprobanteClip,
  ComprobanteAdjuntoClip,
} from "@/components/shared/ComprobanteAdjuntoClip";
import { AgregarDocumentoViajeModal } from "@/components/viajes/ViajeAdjuntosSeccion";
import { useAbrirAdjunto } from "@/hooks/useAbrirAdjunto";
import { adjuntosActivosViaje } from "@/lib/viajesAdjuntos";
import { evaluarValorizacionViaje } from "@/lib/viajesValorizacion";
import { fmtDateUtc } from "@/lib/fmtDateUtc";
import { createPortal } from "react-dom";
import { useAuth, useUser } from "@clerk/clerk-react";
import { isOrgAdmin, puedeGestionarComoAdminEmpresa } from "@/lib/roleLabels";
import { usePermisosRol } from "@/hooks/usePermisosRol";
import { useMaestroData } from "@/hooks/useMaestroData";
import { useViajeEditor } from "@/hooks/useViajeEditor";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { useFieldConfig } from "@/hooks/useFieldConfig";
import { useTipoFlotaVisible } from "@/hooks/useTipoFlotaVisible";
import { useTenantPaisFijo } from "@/hooks/useTenantPaisFijo";
import { ProductoLabelsProvider } from "@/hooks/useProductoLabels";
import { productoLabels } from "@/lib/productoLabel";
import {
  nombresProductosViaje,
  terminosCargaViaje,
} from "@/lib/productosViaje";
import {
  etiquetaEscaneado,
  etiquetaRemitoFisico,
} from "@/components/viajes/ViajeDatosRemitoFieldset";
import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import {
  ClienteSearchSelect,
  ChoferSearchSelect,
  TransportistaSearchSelect,
} from "@/components/forms/MaestroSearchSelects";
import { ListadoCard } from "@/components/listado/ListadoCard";
import { ListadoDatos } from "@/components/listado/ListadoDatos";
import { ListadoFiltroCampo } from "@/components/listado/ListadoFiltroCampo";
import { ListadoPagination } from "@/components/listado/ListadoPagination";
import { CiudadCombobox } from "@/components/forms/CiudadCombobox";
import { PaisUbicacionSelect } from "@/components/forms/PaisUbicacionSelect";
import { AgregarGastoModal } from "@/components/viajes/AgregarGastoModal";
import { RegistrarPagoTransportistaModal } from "@/components/viajes/RegistrarPagoTransportistaModal";
import { ExportarViajeModal } from "@/components/viajes/ExportarViajeModal";
import { CrearLiquidacionManualModal } from "@/components/liquidaciones/CrearLiquidacionManualModal";
import {
  type FacturaLetra,
  facturaLetraFromCondicionIva,
} from "@/lib/arcaCbteTipo";
import { apiJson, apiFetch, ApiError } from "@/lib/api";
import { descargarPdfLiquidacion } from "@/lib/liquidacionContratoPdf";
import { QUERY_PROVEEDORES_FLETE } from "@/lib/proveedorTipo";
import { useToast } from "@/lib/toast";
import { friendlyError } from "@/lib/friendlyError";
import {
  mergeMaestroPorId,
  clientesRutaListadoViaje,
  nombreChoferListadoViaje,
  nombreTransportistaExternoListadoViaje,
  nombreTransportistaEfectivoListadoViaje,
  numeroVisibleViaje,
  labelIdentificacionPersonalizadaViajes,
  idSistemaHabilitado,
  idPropio1Habilitado,
  idPropio2Habilitado,
  idPropio2Label,
  transportistaEfectivoIdDesdeViaje,
  viajeFacturableParaCliente,
  viajesFiltradosParaFactura,
  armarNavegacionCopiarViaje,
  type MaestroListasViaje,
} from "@/lib/viajesFlota";
import {
  ordenColumnasViajes,
  type ViajeColumnaId,
} from "@/lib/viajesColumnasOrden";
import { ViajeOrigenDestinoLinea } from "@/components/viajes/ViajeOrigenDestinoLinea";
import { ViajeEditModal } from "@/components/viajes/ViajeEditModal";
import { ViajeViewModal } from "@/components/viajes/ViajeViewModal";
import { ViajeAccionesMenu } from "@/components/viajes/ViajeAccionesMenu";
import { TruncarInicio } from "@/components/ui/TruncarInicio";
import {
  ViajesResumenFiltros,
  type ViajesResumenFiltrosData,
} from "@/components/viajes/ViajesResumenFiltros";
import { ImportarExportarMenu } from "@/components/listado/ImportarExportarMenu";
import { LimpiarFiltrosButton } from "@/components/listado/LimpiarFiltrosButton";
import { BuscadorListado } from "@/components/listado/BuscadorListado";
import { textoCodigo, textoRangoFechas } from "@/components/listado/filtrosActivos";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Spinner } from "@/components/ui/Spinner";
import { otroGastoDraftFromApi } from "@/components/viajes/OtrosGastosFieldset";
import { pagoTransportistaDraftFromApi } from "@/components/viajes/PagosTransportistaFieldset";
import { type PaisCodigo } from "@/lib/ciudades";
import {
  formatIsoFechaCortaListadoEsAr,
  formatIsoFechaHoraListadoEsAr,
} from "@/lib/viajeFechaHora";
import {
  viajePendienteComprobanteTransportista,
  viajeTieneLiquidacionActivaParaTransportista,
  liquidacionElegidaDeViaje,
  facturaBorradorIdDeViaje,
  liquidacionBorradorIdDeViaje,
} from "@/lib/viajesComprobantes";
import {
  etapaViajeLabel,
  tooltipEtapaViaje,
  VIAJE_ETAPAS_TODAS,
} from "@/lib/viajesIndicadores";
import { ViajeFacturacionIndicador } from "@/components/viajes/ViajeFacturacionIndicador";
import { ViajeEtapaSelectorPopover } from "@/components/viajes/ViajeEtapaSelectorPopover";
import { ViajeLiquidacionIndicador } from "@/components/viajes/ViajeLiquidacionIndicador";
import { ViajeValorizacionIndicador } from "@/components/viajes/ViajeValorizacionIndicador";
import { ViajePagoTransportistaIndicador } from "@/components/viajes/ViajePagoTransportistaIndicador";
import { ETAPA_GAP_CLASS, ViajesEtapaNombres } from "@/components/viajes/ViajesEtapaEncabezado";
import {
  contarViajesPagoTransportistaDesdeApi,
  esFiltroPagoTransportistaValido,
  listarViajesOrdenadosClienteDesdeApi,
  listarViajesPorPagoTransportistaDesdeApi,
  pageSizeApiValido,
  viajeListadoRequiereOrdenCliente,
  VIAJE_PAGO_TRANSPORTISTA_QUERY,
  type ViajePagoTransportistaFiltro,
} from "@/lib/viajesFiltroPagoTransportista";
import {
  listadoTablaBodyRowClass,
  listadoTablaHeadRowClass,
  listadoTablaThClass,
  listadoTablaFijaDerThClass,
  listadoTablaFijaDerTdClass,
} from "@/lib/listadoTabla";
import {
  ViajesListadoHeaderFiltro,
  type OrdenColumna,
} from "@/components/viajes/ViajesListadoHeaderFiltro";
import {
  canAccessEmisionFacturasArca,
  canAccessEmisionLiquidoProductoArca,
  canAccessFacturacion,
  canAccessLiquidaciones,
  canAccessStock,
} from "@/lib/tenantModules";
import {
  MSG_ARCA_NO_FACTURA_USD,
  MSG_ARCA_NO_LIQUIDA_USD,
  arcaBloqueaFacturarUsd,
  arcaBloqueaLiquidarUsd,
} from "@/lib/arcaUsdRestriction";
import { FacturarSelectorMultiClienteModal } from "@/components/viajes/FacturarSelectorMultiClienteModal";
import { VerFacturasMultiClienteModal } from "@/components/viajes/VerFacturasMultiClienteModal";
import type {
  Chofer,
  Cliente,
  Factura,
  Liquidacion,
  PaginatedMeta,
  Producto,
  Transportista,
  Vehiculo,
  Viaje,
  ViajeEliminacionConflicto,
} from "@/types/api";
import {
  appendViajeSortQuery,
  parseViajeSortField,
  sortViajesListado,
  tipoOrdenViaje,
  VIAJE_SORT_DEFAULT,
  type ViajeSortDir,
  type ViajeSortField,
} from "@/lib/viajesOrdenamiento";
import {
  claveListadoViajes,
  guardarListadoViajes,
  leerListadoViajes,
  VIAJES_FILTROS_VACIOS,
  type ViajesFiltrosAplicados,
} from "@/lib/viajesListadoPersistido";
import { ViajesOrdenamientoMenu } from "@/components/viajes/ViajesOrdenamientoMenu";
import { Columns3, CornerDownRight } from "lucide-react";
import { mutate } from "swr";
import { ViajesColumnasOrdenModal } from "@/components/viajes/ViajesColumnasOrdenModal";
import { ExcelExportModal } from "@/components/stock/ExcelExportModal";
import {
  VIAJES_EXPORT_COLUMNS,
  generarViajesExcel,
} from "@/lib/viajesExcelExport";
import { FacturaViewModal } from "@/components/facturacion/FacturaViewModal";
import { LiquidacionViewModal } from "@/components/liquidaciones/LiquidacionViewModal";

// Importaciones para el nuevo flujo de Facturación Inline
import { FacturaCreateModal } from "@/components/facturacion/FacturaCreateModal";
import {
  emptyFacturaDraft,
  type FacturaDraft,
} from "@/components/facturacion/FacturaEditModal";

/** Un campo de `ListadoCard` (tarjeta mobile de la grilla). */
type ListadoCardCampo = { label: ReactNode; value: ReactNode };

function normalizarTextoBusqueda(s: string): string {
  return (s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

// "q" = buscador general de arriba de la grilla: se maneja igual que estos filtros de texto
// (se manda al servidor, se guarda al recargar y se borra con "Limpiar filtros").
type FiltroRemitoCargaKey =
  | "q"
  | "producto"
  | "numeroContenedor"
  | "despacho"
  | "numeroRemito"
  | "remitoFisico"
  | "escaneado";

type FiltrosRemitoCargaState = Record<FiltroRemitoCargaKey, string>;

const FILTROS_REMITO_CARGA_VACIOS: FiltrosRemitoCargaState = {
  q: "",
  producto: "",
  numeroContenedor: "",
  despacho: "",
  numeroRemito: "",
  remitoFisico: "",
  escaneado: "",
};

const OPCIONES_FILTRO_REMITO_FISICO: { value: string; label: string }[] = [
  { value: "", label: "Todos" },
  { value: "si", label: "Sí" },
  { value: "no", label: "No" },
  { value: "foto", label: "Foto" },
  { value: "sin_especificar", label: "Sin especificar" },
];

const OPCIONES_FILTRO_ESCANEADO: { value: string; label: string }[] = [
  { value: "", label: "Todos" },
  { value: "si", label: "Sí" },
  { value: "no", label: "No" },
  { value: "sin_especificar", label: "Sin especificar" },
];

function appendFiltrosRemitoYCarga(
  params: URLSearchParams,
  f: Partial<Pick<ViajesFiltrosAplicados, FiltroRemitoCargaKey>>,
) {
  if (f.q?.trim()) params.set("q", f.q.trim());
  if (f.producto?.trim()) params.set("producto", f.producto.trim());
  if (f.numeroContenedor?.trim()) params.set("numeroContenedor", f.numeroContenedor.trim());
  if (f.despacho?.trim()) params.set("despacho", f.despacho.trim());
  if (f.numeroRemito?.trim()) params.set("numeroRemito", f.numeroRemito.trim());
  if (f.remitoFisico?.trim()) params.set("remitoFisico", f.remitoFisico.trim());
  if (f.escaneado?.trim()) params.set("escaneado", f.escaneado.trim());
}

// ─── COMPONENTE DE BUSCADOR CON COMBOBOX (AUTOCOMPLETE) ────────────────────
function AutocompleteInput({
  value,
  onChange,
  onSearch,
  placeholder,
  disabled,
  prefix = "",
}: {
  value: string;
  onChange: (val: string) => void;
  onSearch: (query: string) => Promise<string[]>;
  placeholder?: string;
  disabled?: boolean;
  prefix?: string;
}) {
  const [query, setQuery] = useState(value);
  const [options, setOptions] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(value);
  }, [value]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        wrapperRef.current &&
        document.contains(target) &&
        !wrapperRef.current.contains(target)
      ) {
        setOpen(false);
        setQuery(value);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [value]);

  useEffect(() => {
    let active = true;
    const queryClean = query.trim();

    if (queryClean === value.trim() && !open) return;

    if (!queryClean) {
      setOptions([]);
      setOpen(false);
      if (value) onChange("");
      return;
    }

    const timer = setTimeout(() => {
      setLoading(true);
      onSearch(queryClean).then((res) => {
        if (!active) return;
        setOptions(res);
        setOpen(true);
        setLoading(false);
      });
    }, 400);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, value, onChange, onSearch, open]);

  const handleApply = (valToApply: string) => {
    setQuery(valToApply);
    setOpen(false);
    onChange(valToApply);
  };

  return (
    <div className="relative w-full" ref={wrapperRef}>
      <div
        className={`flex items-center h-9 w-full border border-black/15 bg-white px-2 text-sm focus-within:ring-1 focus-within:ring-vialto-fire ${
          value ? "text-vialto-fire" : "text-vialto-charcoal"
        } ${disabled ? "opacity-60 bg-gray-50" : ""}`}
      >
        {prefix && (
          <span className="text-vialto-steel mr-0.5 pointer-events-none select-none">
            {prefix}
          </span>
        )}
        <input
          type="text"
          value={query}
          onChange={(e) => {
            let val = e.target.value;
            if (prefix === "#") {
              val = val.replace(/#/g, "");
            }
            setQuery(val);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleApply(query.trim());
            }
          }}
          disabled={disabled}
          placeholder={placeholder}
          onFocus={() => {
            if (query.trim() && options.length > 0) setOpen(true);
          }}
          className="flex-1 min-w-0 outline-none bg-transparent"
          autoComplete="off"
        />
      </div>
      {open && query.trim() !== "" && (
        <ul className="absolute z-50 mt-1 max-h-60 w-full overflow-auto rounded border border-black/15 bg-white py-1 shadow-lg text-sm text-vialto-charcoal">
          {loading ? (
            <li className="px-3 py-2 text-vialto-steel">Buscando...</li>
          ) : options.length === 0 ? (
            <li
              className="cursor-pointer px-3 py-2 hover:bg-vialto-mist/80 text-vialto-steel"
              onMouseDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleApply(query.trim());
              }}
            >
              Presiona{" "}
              <kbd className="font-sans font-medium px-1 bg-gray-100 border border-gray-300 rounded">
                Enter
              </kbd>{" "}
              para buscar "{query}"
            </li>
          ) : (
            options.map((opt, idx) => {
              return (
                <li
                  key={idx}
                  className="cursor-pointer px-3 py-2 hover:bg-vialto-mist/80"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    handleApply(opt);
                  }}
                >
                  {prefix}
                  {opt}
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}

type ViajesPaginatedResponse = {
  items: Viaje[];
  meta: PaginatedMeta;
};

export function ViajesTenantPage({
  tenantId,
  embeddedInSuperadmin,
  tenantModules,
  filtroRapidoPortalTarget,
}: {
  tenantId?: string;
  embeddedInSuperadmin?: boolean;
  /** Módulos de la empresa elegida (vista superadmin) — `useCurrentTenant()` no aplica acá. */
  tenantModules?: string[];
  /**
   * Vista superadmin: nodo (junto al título "Viajes" que renderiza `ViajesSuperadminPage.tsx`)
   * donde teletransportar el botón de filtros rápidos + panel, para que quede al lado del
   * título igual que en la vista de tenant — acá no se puede simplemente mover el `<h1>`
   * porque este componente recién monta después de elegir una empresa.
   */
  filtroRapidoPortalTarget?: HTMLElement | null;
} = {}) {
  const { getToken, isLoaded, isSignedIn, orgRole, orgId } = useAuth();
  const { abrirAdjunto, visorAdjunto } = useAbrirAdjunto();
  const { user } = useUser();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const maestro = useMaestroData();
  const { tenant: currentTenant } = useCurrentTenant();
  const { showToast } = useToast();
  const { isVisible: isViajeFieldVisible } = useFieldConfig("viajes");
  useFieldConfig("liquidaciones");

  const [viewingFactura, setViewingFactura] = useState<Factura | null>(null);
  const [emitirLiquidacion, setEmitirLiquidacion] = useState<Liquidacion | null>(null);
  const [viewingLiquidacion, setViewingLiquidacion] = useState<any | null>(
    null,
  );

  const [isFacturaModalOpen, setIsFacturaModalOpen] = useState(false);
  const [facturaViajeOrigen, setFacturaViajeOrigen] = useState<Viaje | null>(null);
  const [facturaClienteBloqueado, setFacturaClienteBloqueado] = useState(false);
  const [ordenColumnasAbierto, setOrdenColumnasAbierto] = useState(false);
  const [facturaDraft, setFacturaDraft] = useState<FacturaDraft>(() =>
    emptyFacturaDraft(),
  );

  const platform = Boolean(tenantId?.trim());
  const esAdmin = puedeGestionarComoAdminEmpresa(orgRole, user?.publicMetadata);
  // Matriz de permisos (`lib/permisosRol.ts`): el Miembro ve y edita viajes (VTO-485 bloquea
  // los valorizados), pero no crea, elimina, carga pagos/gastos, factura ni liquida.
  const permisosRol = usePermisosRol();
  const operaViajes = permisosRol.puedeOperar("viajes");
  const operaFacturas = permisosRol.puedeOperar("facturas");
  const operaLiquidaciones = permisosRol.puedeOperar("liquidaciones");
  const puedeImportar =
    !embeddedInSuperadmin &&
    isOrgAdmin({ orgRole, publicMetadata: user?.publicMetadata }) &&
    !currentTenant?.importacionesOcultas;
  const hasFacturasArca =
    !platform && canAccessEmisionFacturasArca(currentTenant?.modules ?? []);
  const hasLiquidoProductoArca =
    !platform &&
    canAccessEmisionLiquidoProductoArca(currentTenant?.modules ?? []);
  const hasFacturacionSinArca =
    !platform &&
    !hasFacturasArca &&
    canAccessFacturacion(currentTenant?.modules ?? []);
  // Mismo criterio que "hasLiquidaciones" en AppShell.tsx: la grilla debe mostrar el
  // estado de liquidación (sin_liquidar/liquidado) apenas el tenant tiene acceso a
  // Liquidaciones, no solo cuando además tiene emision-liquido-producto-arca — un
  // tenant con registro de liquidaciones sin ARCA (ej. LSF) igual crea Liquidaciones
  // manuales reales.
  const hasLiquidaciones =
    hasLiquidoProductoArca ||
    (!platform && canAccessLiquidaciones(currentTenant?.modules ?? []));
  // Vista superadmin: `useCurrentTenant()` no resuelve la empresa elegida (esa vive en
  // `tenantModules`, que trae `ViajesSuperadminPage.tsx` desde `useTenantsList()`) — sin
  // esto la grilla embebida en superadmin siempre caía al badge de "pago transportista"
  // en vez de "sin liquidar"/"liquidado", aunque la empresa sí tuviera Liquidaciones.
  const hasFacturasArcaResuelto = platform
    ? canAccessEmisionFacturasArca(tenantModules ?? [])
    : hasFacturasArca;
  const hasFacturacionResuelto = platform
    ? hasFacturasArcaResuelto || canAccessFacturacion(tenantModules ?? [])
    : hasFacturasArca || hasFacturacionSinArca;
  const hasLiquidoProductoArcaResuelto = platform
    ? canAccessEmisionLiquidoProductoArca(tenantModules ?? [])
    : hasLiquidoProductoArca;
  const hasLiquidacionesResuelto = platform
    ? hasLiquidoProductoArcaResuelto ||
      canAccessLiquidaciones(tenantModules ?? [])
    : hasLiquidaciones;
  const modulosTenantCargados = platform
    ? tenantModules !== undefined
    : currentTenant != null;
  const tid = tenantId?.trim() ?? "";
  // Empresa solo de flota propia (Tenant.tipoFlota): no terceriza transporte,
  // la columna "Transporte" diría siempre "Flota propia".
  const { transportistaExternoVisible: mostrarColumnaTransporte } =
    useTipoFlotaVisible(tid || undefined);
  // Tenant efectivo (propio u override de superadmin): el superadmin ve la
  // grilla con el orden de columnas de la empresa elegida.
  const { tenant: tenantEfectivo } = useTenantPaisFijo(tid || undefined);
  const mostrarColumnaObservaciones = Boolean(tenantEfectivo?.viajesObservaciones);

  // "Nueva factura" desde Viajes: el modal necesita TODOS los viajes del cliente, no
  // la página visible de la grilla (`rows`, paginada y con los filtros del listado).
  // Se traen completos al abrir el modal y se filtran con el mismo criterio que la
  // pantalla de Facturas (`viajesFiltradosParaFactura`): sin factura vigente — un
  // borrador cuenta como facturado, una anulada vuelve a estar disponible.
  const [viajesFactura, setViajesFactura] = useState<Viaje[]>([]);
  const [viajesFacturaLoading, setViajesFacturaLoading] = useState(false);
  useEffect(() => {
    if (!isFacturaModalOpen) return;
    let cancelado = false;
    setViajesFacturaLoading(true);
    const url = platform
      ? `/api/platform/viajes?tenantId=${encodeURIComponent(tid)}`
      : "/api/viajes";
    void (async () => {
      try {
        const data = await apiJson<Viaje[]>(url, () => getToken());
        if (!cancelado) {
          setViajesFactura(data);
          setViajesFacturaLoading(false);
        }
      } catch {
        // best-effort: si falla, el selector de viajes de la factura queda vacío
        if (!cancelado) {
          setViajesFactura([]);
          setViajesFacturaLoading(false);
        }
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [isFacturaModalOpen, platform, tid, getToken]);
  const viajesNuevaFactura = useMemo(() => {
    const list = viajesFiltradosParaFactura(viajesFactura, facturaDraft.clienteId);
    if (!hasFacturasArca) return list;
    return list.filter((v) => !arcaBloqueaFacturarUsd(true, v.monedaMonto));
  }, [viajesFactura, facturaDraft.clienteId, hasFacturasArca]);

  const [clientesP, setClientesP] = useState<Cliente[]>([]);
  const [choferesP, setChoferesP] = useState<Chofer[]>([]);
  const [transportistasP, setTransportistasP] = useState<Transportista[]>([]);
  const [vehiculosP, setVehiculosP] = useState<Vehiculo[]>([]);
  const clientes = platform ? clientesP : maestro.clientes;
  const choferes = platform ? choferesP : maestro.choferes;
  const transportistasBase = platform ? transportistasP : maestro.proveedoresFlete;
  const transportistas = useMemo(
    () =>
      hasLiquidoProductoArcaResuelto
        ? transportistasBase.filter((t) => (t.tipo ?? "transportista") === "transportista")
        : transportistasBase,
    [hasLiquidoProductoArcaResuelto, transportistasBase],
  );
  const vehiculos = platform ? vehiculosP : maestro.vehiculos;

  const viajeApiUrl = useCallback(
    (id: string, opts?: { force?: boolean }) => {
      const base = !platform
        ? `/api/viajes/${encodeURIComponent(id)}`
        : `/api/platform/viajes/${encodeURIComponent(id)}?tenantId=${encodeURIComponent(tid)}`;
      if (!opts?.force) return base;
      return `${base}${base.includes("?") ? "&" : "?"}force=true`;
    },
    [platform, tid],
  );

  function facturasPorClienteUrl(clienteId: string) {
    if (!platform) {
      return `/api/facturacion/facturas?clienteId=${encodeURIComponent(clienteId)}`;
    }
    return `/api/platform/facturas?tenantId=${encodeURIComponent(tid)}&clienteId=${encodeURIComponent(clienteId)}`;
  }

  const facturacionNavExtras = () => (platform ? { tenantId: tid } : {});

  const [rows, setRows] = useState<Viaje[] | null>(null);
  const [meta, setMeta] = useState<PaginatedMeta | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [exportarViaje, setExportarViaje] = useState<Viaje | null>(null);
  const [viewingViaje, setViewingViaje] = useState<Viaje | null>(null);
  /** Viaje sin documentos al que se le agrega uno desde la grilla (clip o acciones). */
  const [agregarDocViaje, setAgregarDocViaje] = useState<Viaje | null>(null);
  /** Fila/card clickeada: abre el menú de acciones de ese viaje en vez del modal de detalle. */
  const [accionesAbiertoViajeId, setAccionesAbiertoViajeId] = useState<
    string | null
  >(null);
  const [abriendoEditorViaje, setAbriendoEditorViaje] = useState(false);
  const [viajeDeleteConfirm, setViajeDeleteConfirm] = useState<Viaje | null>(
    null,
  );
  const [viajeDeleteImpacto, setViajeDeleteImpacto] = useState<{
    viaje: Viaje;
    conflicto: ViajeEliminacionConflicto;
  } | null>(null);
  const [deletingViajeId, setDeletingViajeId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  // Filtros y orden guardados (sobreviven a F5, ver `viajesListadoPersistido.ts`).
  // En superadmin, uno por empresa elegida.
  const claveListado = claveListadoViajes(platform ? `platform:${tid}` : (orgId ?? ""));
  const [guardado] = useState(() => leerListadoViajes(claveListado));
  const [pageSize, setPageSize] = useState(guardado?.pageSize ?? 10);
  const sortInicial = guardado
    ? { sortBy: parseViajeSortField(guardado.sortBy), sortDir: guardado.sortDir }
    : VIAJE_SORT_DEFAULT;
  const [sortBy, setSortBy] = useState<ViajeSortField>(sortInicial.sortBy);
  const [sortDir, setSortDir] = useState<ViajeSortDir>(sortInicial.sortDir);

  const ordenamientoAplicadoRef = useRef<{
    sortBy: ViajeSortField;
    sortDir: ViajeSortDir;
  }>(sortInicial);

  // Un link con ?etapa=, ?facturacion=, ?liquidacion= o ?pagoTransportista= (ej. desde
  // una tarjeta del panel) manda sobre lo guardado: arranca solo con ese filtro, así la
  // grilla coincide con el número que mostraba la tarjeta.
  const initialEstadoFromUrl = searchParams.get("etapa")?.trim() ?? "";
  const initialFacturacionFromUrl = searchParams.get("facturacion")?.trim() ?? "";
  const initialLiquidacionFromUrl = searchParams.get("liquidacion")?.trim() ?? "";
  const initialPagoTransportistaFromUrl = (() => {
    const p = searchParams.get(VIAJE_PAGO_TRANSPORTISTA_QUERY)?.trim() ?? "";
    return esFiltroPagoTransportistaValido(p) ? p : "";
  })();
  const filtrosIniciales = (() => {
    const vieneDeLink = !!(
      initialEstadoFromUrl ||
      initialFacturacionFromUrl ||
      initialLiquidacionFromUrl ||
      initialPagoTransportistaFromUrl
    );
    const f = { ...(vieneDeLink ? VIAJES_FILTROS_VACIOS : (guardado?.filtros ?? VIAJES_FILTROS_VACIOS)) };
    if (initialEstadoFromUrl) f.estado = initialEstadoFromUrl;
    if (initialFacturacionFromUrl) f.facturacionEstado = initialFacturacionFromUrl;
    if (initialLiquidacionFromUrl) f.liquidacionEstado = initialLiquidacionFromUrl;
    if (initialPagoTransportistaFromUrl) {
      f.pagoTransportista = initialPagoTransportistaFromUrl as ViajePagoTransportistaFiltro;
    }
    return f;
  })();

  const filtrosAplicadosRef = useRef(filtrosIniciales);

  const [numeroFiltroActivo, setNumeroFiltroActivo] = useState(filtrosIniciales.numero);
  const [ctgFiltroActivo, setCtgFiltroActivo] = useState(filtrosIniciales.ctg);
  const [idPropio2FiltroActivo, setIdPropio2FiltroActivo] = useState(
    filtrosIniciales.idPropio2,
  );
  const [observacionesFiltroActivo, setObservacionesFiltroActivo] = useState(
    filtrosIniciales.observaciones,
  );
  const [filtrosRemitoCarga, setFiltrosRemitoCarga] =
    useState<FiltrosRemitoCargaState>({
      q: filtrosIniciales.q,
      producto: filtrosIniciales.producto,
      numeroContenedor: filtrosIniciales.numeroContenedor,
      despacho: filtrosIniciales.despacho,
      numeroRemito: filtrosIniciales.numeroRemito,
      remitoFisico: filtrosIniciales.remitoFisico,
      escaneado: filtrosIniciales.escaneado,
    });
  const [clienteIdFiltroActivo, setClienteIdFiltroActivo] = useState(
    filtrosIniciales.clienteId,
  );
  const [transportistaIdFiltroActivo, setTransportistaIdFiltroActivo] =
    useState(filtrosIniciales.transportistaId);
  const [choferIdFiltroActivo, setChoferIdFiltroActivo] = useState(
    filtrosIniciales.choferId,
  );
  const [estadoFiltro, setEstadoFiltro] = useState(filtrosIniciales.estado);
  const [facturacionFiltro, setFacturacionFiltro] = useState(
    filtrosIniciales.facturacionEstado,
  );
  const [liquidacionFiltro, setLiquidacionFiltro] = useState(
    filtrosIniciales.liquidacionEstado,
  );
  const [pagoTransportistaFiltro, setPagoTransportistaFiltro] =
    useState<ViajePagoTransportistaFiltro>(filtrosIniciales.pagoTransportista);
  const [tipoFechaFiltro, setTipoFechaFiltro] = useState<
    "" | "carga" | "descarga"
  >(filtrosIniciales.tipoFecha);
  const [fechaDesdeFiltro, setFechaDesdeFiltro] = useState(filtrosIniciales.fechaDesde);
  const [fechaHastaFiltro, setFechaHastaFiltro] = useState(filtrosIniciales.fechaHasta);
  const [tipoUbicacionFiltro, setTipoUbicacionFiltro] = useState<
    "" | "origen" | "destino"
  >(filtrosIniciales.tipoUbicacion);
  const [paisUbicacionFiltro, setPaisUbicacionFiltro] = useState<PaisCodigo>(
    (guardado?.paisUbicacion ?? "AR") as PaisCodigo,
  );
  const [ubicacionFiltro, setUbicacionFiltro] = useState(filtrosIniciales.ubicacion);
  const [periodoFiltro, setPeriodoFiltro] = useState<
    "todos" | "desde_hoy" | "anteriores"
  >(filtrosIniciales.periodo);
  const [listadoQueryVersion, setListadoQueryVersion] = useState(0);

  const [listadoRefetching, setListadoRefetching] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportandoExcel, setExportandoExcel] = useState(false);
  const [idsSeleccionLote, setIdsSeleccionLote] = useState<string[]>(
    [],
  );
  /** Viajes seleccionados para facturar/liquidar en lote (la selección puede abarcar varias páginas). */
  const viajesSeleccionLote = useRef(new Map<string, Viaje>());
  const [liquidarLote, setLiquidarLote] = useState<{
    transportistaId: string;
    viajeIds: string[];
  } | null>(null);

  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;

  const [agregarGastoViaje, setAgregarGastoViaje] = useState<Viaje | null>(
    null,
  );
  const [registrarPagoViaje, setRegistrarPagoViaje] = useState<Viaje | null>(
    null,
  );

  const [facturarMultiClienteViaje, setFacturarMultiClienteViaje] =
    useState<Viaje | null>(null);
  const [verFacturasMultiClienteViaje, setVerFacturasMultiClienteViaje] =
    useState<Viaje | null>(null);
  const [crearLiqViaje, setCrearLiqViaje] = useState<Viaje | null>(null);
  const [facturandoLoadingId, setFacturandoLoadingId] = useState<string | null>(
    null,
  );

  /** Conteos de los filtros rápidos. null = contando; un conteo que falló queda undefined (sin número). */
  const [resumen, setResumen] = useState<ViajesResumenFiltrosData | null>(null);
  /** Se incrementa tras cada operación que puede cambiar los conteos de los chips. */
  const [resumenVersion, setResumenVersion] = useState(0);
  const refrescarResumen = () => setResumenVersion((v) => v + 1);

  // Funciones asincrónicas de búsqueda de Autocompletado
  const searchNumero = useCallback(
    async (q: string) => {
      const qClean = q.replace(/#/g, "").trim().toLowerCase();
      if (!qClean) return [];

      const params = new URLSearchParams();
      if (platform && tid) params.set("tenantId", tid);
      // NO le pasamos qClean a la API para que no nos devuelva 0 resultados por el filtro estricto.
      // Descargamos un lote general y lo filtramos aquí mismo.
      params.set("page", "1");
      params.set("pageSize", "1000");

      const url = platform
        ? `/api/platform/viajes/paginated?${params.toString()}`
        : `/api/viajes/paginated?${params.toString()}`;

      try {
        const res = await apiJson<ViajesPaginatedResponse>(url, () =>
          getTokenRef.current(),
        );

        // Filtramos de forma estricta localmente asegurando coincidencia parcial
        const matches = res.items.filter((v) =>
          String(v.numero).toLowerCase().includes(qClean),
        );

        return Array.from(new Set(matches.map((v) => String(v.numero))));
      } catch {
        return [];
      }
    },
    [platform, tid],
  );

  const searchCtg = useCallback(
    async (q: string) => {
      const qClean = q.trim().toLowerCase();
      if (!qClean) return [];

      const params = new URLSearchParams();
      if (platform && tid) params.set("tenantId", tid);
      params.set("page", "1");
      params.set("pageSize", "1000");

      const url = platform
        ? `/api/platform/viajes/paginated?${params.toString()}`
        : `/api/viajes/paginated?${params.toString()}`;

      try {
        const res = await apiJson<ViajesPaginatedResponse>(url, () =>
          getTokenRef.current(),
        );

        // Filtro local estricto
        const matches = res.items
          .map((v) => v.numeroIdentificacionPersonalizado?.trim() || "")
          .filter((x) => x.toLowerCase().includes(qClean));

        return Array.from(new Set(matches));
      } catch {
        return [];
      }
    },
    [platform, tid],
  );

  const searchIdPropio2 = useCallback(
    async (q: string) => {
      const qClean = q.trim().toLowerCase();
      if (!qClean) return [];

      const params = new URLSearchParams();
      if (platform && tid) params.set("tenantId", tid);
      params.set("page", "1");
      params.set("pageSize", "1000");

      const url = platform
        ? `/api/platform/viajes/paginated?${params.toString()}`
        : `/api/viajes/paginated?${params.toString()}`;

      try {
        const res = await apiJson<ViajesPaginatedResponse>(url, () =>
          getTokenRef.current(),
        );

        // Filtro local estricto
        const matches = res.items
          .map((v) => v.idPropio2?.trim() || "")
          .filter((x) => x.toLowerCase().includes(qClean));

        return Array.from(new Set(matches));
      } catch {
        return [];
      }
    },
    [platform, tid],
  );

  const searchObservaciones = useCallback(
    async (q: string) => {
      const qClean = normalizarTextoBusqueda(q);
      if (!qClean) return [];

      const params = new URLSearchParams();
      if (platform && tid) params.set("tenantId", tid);
      params.set("page", "1");
      params.set("pageSize", "1000");

      const url = platform
        ? `/api/platform/viajes/paginated?${params.toString()}`
        : `/api/viajes/paginated?${params.toString()}`;

      try {
        const res = await apiJson<ViajesPaginatedResponse>(url, () =>
          getTokenRef.current(),
        );

        const matches = res.items
          .map((v) => v.observaciones?.trim() || "")
          .filter((x) => Boolean(x) && normalizarTextoBusqueda(x).includes(qClean));

        return Array.from(new Set(matches)).slice(0, 10);
      } catch {
        return [];
      }
    },
    [platform, tid],
  );

  const buscarSugerenciasCampoViaje = useCallback(
    async (
      q: string,
      paramFiltro: "producto" | "numeroContenedor" | "despacho" | "numeroRemito",
      extraer: (v: Viaje) => string[],
    ) => {
      const qTrim = q.trim();
      const qNorm = normalizarTextoBusqueda(qTrim);
      if (!qNorm) return [];

      const params = new URLSearchParams();
      if (platform && tid) params.set("tenantId", tid);
      params.set("page", "1");
      params.set("pageSize", "50");
      params.set(paramFiltro, qTrim);

      const url = platform
        ? `/api/platform/viajes/paginated?${params.toString()}`
        : `/api/viajes/paginated?${params.toString()}`;

      try {
        const res = await apiJson<ViajesPaginatedResponse>(url, () =>
          getTokenRef.current(),
        );
        const matches = res.items
          .flatMap(extraer)
          .map((s) => s.trim())
          .filter((x) => Boolean(x) && normalizarTextoBusqueda(x).includes(qNorm));
        return Array.from(new Set(matches)).slice(0, 10);
      } catch {
        return [];
      }
    },
    [platform, tid],
  );

  const searchProducto = useCallback(
    (q: string) =>
      buscarSugerenciasCampoViaje(q, "producto", (v) => terminosCargaViaje(v)),
    [buscarSugerenciasCampoViaje],
  );
  const searchNumeroContenedor = useCallback(
    (q: string) =>
      buscarSugerenciasCampoViaje(q, "numeroContenedor", (v) =>
        v.numeroContenedor ? [v.numeroContenedor] : [],
      ),
    [buscarSugerenciasCampoViaje],
  );
  const searchDespacho = useCallback(
    (q: string) =>
      buscarSugerenciasCampoViaje(q, "despacho", (v) =>
        v.despacho ? [v.despacho] : [],
      ),
    [buscarSugerenciasCampoViaje],
  );
  const searchNumeroRemito = useCallback(
    (q: string) =>
      buscarSugerenciasCampoViaje(q, "numeroRemito", (v) =>
        v.numeroRemito ? [v.numeroRemito] : [],
      ),
    [buscarSugerenciasCampoViaje],
  );

  async function fetchProductosCatalogoParaEditor(): Promise<Producto[]> {
    const url = platform
      ? `/api/platform/stock/productos/paginated?tenantId=${encodeURIComponent(tid)}&page=1&pageSize=100&filtroActivo=activos`
      : "/api/stock/productos/paginated?page=1&pageSize=100&filtroActivo=activos";
    const d = await apiJson<{ items: Producto[] }>(url, () => getToken());
    return d.items;
  }

  async function fetchMaestroListasFresh(): Promise<MaestroListasViaje> {
    if (platform) {
      const q = `tenantId=${encodeURIComponent(tid)}`;
      const [c, ch, tr, vh] = await Promise.all([
        apiJson<Cliente[]>(`/api/platform/clientes?${q}`, () => getToken()),
        apiJson<Chofer[]>(`/api/platform/choferes?${q}`, () => getToken()),
        apiJson<Transportista[]>(`/api/platform/transportistas?${q}&${QUERY_PROVEEDORES_FLETE}`, () =>
          getToken(),
        ),
        apiJson<Vehiculo[]>(`/api/platform/vehiculos?${q}`, () => getToken()),
      ]);
      setClientesP(c);
      setChoferesP(ch);
      setTransportistasP(tr);
      setVehiculosP(vh);
      return { clientes: c, choferes: ch, transportistas: tr, vehiculos: vh };
    }
    const [c, ch, tr, vh] = await Promise.all([
      maestro.refreshClientes(),
      maestro.refreshChoferes(),
      maestro.refreshTransportistas(),
      maestro.refreshVehiculos(),
    ]);
    return { clientes: c, choferes: ch, transportistas: tr, vehiculos: vh };
  }

  const viajeEditor = useViajeEditor({
    getToken,
    apiUrlParaViaje: viajeApiUrl,
    clientes,
    choferes,
    transportistas,
    vehiculos,
    hasFacturasArca: hasFacturasArca,
    validarCiudades: tenantEfectivo?.recomendacionCiudadesHabilitada !== false,
    tenantModules: tenantEfectivo?.modules,
    refreshMaestroListas: fetchMaestroListasFresh,
    onEntityCreated: (key, item) => {
      if (!platform) return;
      const mergeOne = <T extends { id: string }>(prev: T[]) =>
        mergeMaestroPorId(prev, [item as unknown as T]);
      if (key === "clientes") setClientesP((prev) => mergeOne(prev));
      if (key === "choferes") setChoferesP((prev) => mergeOne(prev));
      if (key === "transportistas")
        setTransportistasP((prev) => mergeOne(prev));
      if (key === "vehiculos") setVehiculosP((prev) => mergeOne(prev));
    },
    onViajeRefetched: (viaje) => {
      setRows((prev) =>
        prev ? prev.map((r) => (r.id === viaje.id ? viaje : r)) : prev,
      );
      refrescarResumen();
    },
    onViajeSaved: (viaje) => {
      setRows((prev) =>
        prev ? prev.map((r) => (r.id === viaje.id ? viaje : r)) : prev,
      );
      refrescarResumen();
    },
    fetchProductosCatalogo: fetchProductosCatalogoParaEditor,
  });

  useEffect(() => {
    const incoming = (
      location.state as { sessionMaestro?: MaestroListasViaje } | null
    )?.sessionMaestro;
    if (!incoming) return;
    viajeEditor.seedSessionMaestro(incoming);
    navigate(location.pathname + location.search, {
      replace: true,
      state: null,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, location.search, location.state, navigate]);

  function beginEditViaje(v: Viaje, origen: "listado" | "remoto" = "listado") {
    return viajeEditor.beginEditViaje(v, origen);
  }

  function cancelEdit() {
    viajeEditor.cancelEdit();
  }

  const ordenResaltaFechaCarga = sortBy === "fecha_carga";
  const ordenResaltaFechaDescarga = sortBy === "fecha_descarga";

  useEffect(() => {
    if (!platform || !tid || !isLoaded || !isSignedIn) {
      setClientesP([]);
      setChoferesP([]);
      setTransportistasP([]);
      setVehiculosP([]);
      return;
    }
    let cancelled = false;
    const q = `tenantId=${encodeURIComponent(tid)}`;
    void (async () => {
      try {
        const [c, ch, tr, vh] = await Promise.all([
          apiJson<Cliente[]>(`/api/platform/clientes?${q}`, () => getToken()),
          apiJson<Chofer[]>(`/api/platform/choferes?${q}`, () => getToken()),
          apiJson<Transportista[]>(`/api/platform/transportistas?${q}&${QUERY_PROVEEDORES_FLETE}`, () =>
            getToken(),
          ),
          apiJson<Vehiculo[]>(`/api/platform/vehiculos?${q}`, () => getToken()),
        ]);
        if (!cancelled) {
          setClientesP(c);
          setChoferesP(ch);
          setTransportistasP(tr);
          setVehiculosP(vh);
        }
      } catch {
        if (!cancelled) {
          setClientesP([]);
          setChoferesP([]);
          setTransportistasP([]);
          setVehiculosP([]);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [platform, tid, isLoaded, isSignedIn, getToken]);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    if (platform && !tid) return;
    let cancelled = false;
    (async () => {
      const base = platform
        ? `/api/platform/viajes/paginated?tenantId=${encodeURIComponent(tid)}&`
        : "/api/viajes/paginated?";
      // Cada conteo usa exactamente el mismo filtro que aplica su chip; si no, el número
      // no coincide con lo que muestra la grilla al tocarlo.
      const [estadoSF, estadoSL, pagoPag] = await Promise.allSettled([
        hasFacturacionResuelto
          ? apiJson<ViajesPaginatedResponse>(
              `${base}facturacionEstado=sin_facturar&page=1&pageSize=1`,
              () => getToken(),
            )
          : Promise.resolve(null),
        // Mismo filtro que aplica el chip "Sin liquidar" (columna Liquidación).
        apiJson<ViajesPaginatedResponse>(
          `${base}liquidacionEstado=sin_liquidar&page=1&pageSize=1`,
          () => getToken(),
        ),
        contarViajesPagoTransportistaDesdeApi(
          `${base}pagoTransportista=pagado&`,
          "pagado",
          () => getToken(),
        ),
      ]);
      if (cancelled) return;
      // Un conteo que falló queda sin número (no 0: el chip se mostraría "sin registros").
      setResumen({
        sinFacturar:
          estadoSF.status === "fulfilled" && estadoSF.value
            ? estadoSF.value.meta.total
            : undefined,
        sinLiquidar:
          estadoSL.status === "fulfilled" ? estadoSL.value.meta.total : undefined,
        pagados: pagoPag.status === "fulfilled" ? pagoPag.value : undefined,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [getToken, hasFacturacionResuelto, isLoaded, isSignedIn, platform, tid, resumenVersion]);

  // Opciones acotadas dinámicamente según los filtros activos:
  // cada filtro que se aplica acota las opciones de los demás,
  // ofreciendo solo opciones que tienen al menos un viaje con la selección actual.
  const [opcionesFiltros, setOpcionesFiltros] = useState<{
    clienteIds: string[];
    transportistaIds: string[];
    choferIds: string[];
  } | null>(null);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    if (platform && !tid) return;
    let cancelled = false;

    const f = filtrosAplicadosRef.current;
    const p = new URLSearchParams();
    if (f.numero?.trim()) {
      const cleanNum = f.numero.replace(/#/g, "").trim();
      p.set("numero", cleanNum);
    }
    if (f.ctg?.trim()) p.set("ctg", f.ctg.trim());
    if (f.idPropio2?.trim()) p.set("idPropio2", f.idPropio2.trim());
    if (f.clienteId?.trim()) p.set("clienteId", f.clienteId.trim());
    if (f.transportistaId?.trim()) p.set("transportistaId", f.transportistaId.trim());
    if (f.choferId?.trim()) p.set("choferId", f.choferId.trim());
    if (f.estado?.trim()) p.set("etapa", f.estado.trim());
    if (f.facturacionEstado?.trim()) p.set("facturacionEstado", f.facturacionEstado.trim());
    if (f.liquidacionEstado?.trim()) p.set("liquidacionEstado", f.liquidacionEstado.trim());
    if (f.pagoTransportista) p.set("pagoTransportista", f.pagoTransportista);
    if ((f.tipoFecha === "carga" || f.tipoFecha === "descarga") && (f.fechaDesde?.trim() || f.fechaHasta?.trim())) {
      p.set("tipoFecha", f.tipoFecha);
      if (f.fechaDesde?.trim()) p.set("fechaDesde", f.fechaDesde.trim());
      if (f.fechaHasta?.trim()) p.set("fechaHasta", f.fechaHasta.trim());
    }
    const utTrim = f.ubicacion?.trim();
    if ((f.tipoUbicacion === "origen" || f.tipoUbicacion === "destino") && utTrim) {
      p.set("tipoUbicacion", f.tipoUbicacion);
      p.set("ubicacion", utTrim);
    }
    if (f.periodo === "desde_hoy" || f.periodo === "anteriores") {
      p.set("periodo", f.periodo);
    }
    appendFiltrosRemitoYCarga(p, f);

    if (platform && tid) p.set("tenantId", tid);
    const qs = p.toString();
    const url = platform
      ? `/api/platform/viajes/filtros-opciones${qs ? `?${qs}` : ""}`
      : `/api/viajes/filtros-opciones${qs ? `?${qs}` : ""}`;

    apiJson<{
      clienteIds: string[];
      transportistaIds: string[];
      choferIds: string[];
    }>(url, () => getTokenRef.current())
      .then((data) => {
        if (!cancelled) setOpcionesFiltros(data);
      })
      .catch(() => {
        // best-effort: si falla, los filtros muestran todas las entidades
        if (!cancelled) setOpcionesFiltros(null);
      });

    return () => {
      cancelled = true;
    };
  }, [
    isLoaded,
    isSignedIn,
    platform,
    tid,
    listadoQueryVersion,
    resumenVersion,
  ]);

  const clientesFiltroColumna = useMemo(() => {
    if (!opcionesFiltros?.clienteIds) return clientes;
    const ids = new Set(opcionesFiltros.clienteIds);
    const elegido = clienteIdFiltroActivo.trim();
    if (elegido) ids.add(elegido);
    return clientes.filter((c) => ids.has(c.id));
  }, [opcionesFiltros, clientes, clienteIdFiltroActivo]);

  const transportistasFiltroColumna = useMemo(() => {
    if (!opcionesFiltros?.transportistaIds) return transportistas;
    const ids = new Set(opcionesFiltros.transportistaIds);
    const elegido = transportistaIdFiltroActivo.trim();
    if (elegido) ids.add(elegido);
    return transportistas.filter((t) => ids.has(t.id));
  }, [opcionesFiltros, transportistas, transportistaIdFiltroActivo]);

  const choferesFiltroColumna = useMemo(() => {
    if (!opcionesFiltros?.choferIds) return choferes;
    const ids = new Set(opcionesFiltros.choferIds);
    const elegido = choferIdFiltroActivo.trim();
    if (elegido) ids.add(elegido);
    return choferes.filter((ch) => ids.has(ch.id));
  }, [opcionesFiltros, choferes, choferIdFiltroActivo]);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    if (platform && !tid) return;
    let cancelled = false;
    (async () => {
      try {
        const filtros = new URLSearchParams();
        const {
          numero: numF,
          ctg: ctgF,
          idPropio2: idp2F,
          observaciones: obsF,
          clienteId: cid,
          transportistaId: transpFiltro,
          choferId: choferFiltro,
          estado: estF,
          facturacionEstado: facEstF,
          liquidacionEstado: liqEstF,
          pagoTransportista: pagoTranspF,
          tipoFecha: tf,
          fechaDesde: fd,
          fechaHasta: fh,
          tipoUbicacion: tu,
          ubicacion: ut,
          periodo: per,
        } = filtrosAplicadosRef.current;

        // Por seguridad, enviamos los datos en la consulta, pero no confiamos ciegamente en el backend si el texto es parcial.
        if (numF.trim()) {
          const cleanNum = numF.replace(/#/g, "").trim();
          filtros.set("numero", cleanNum);
          filtros.set("q", cleanNum);
          filtros.set("busqueda", cleanNum);
        }
        if (ctgF.trim()) {
          filtros.set("ctg", ctgF.trim());
          filtros.set("numeroIdentificacionPersonalizado", ctgF.trim());
          filtros.set("q", ctgF.trim());
          filtros.set("busqueda", ctgF.trim());
        }
        if (idp2F.trim()) {
          filtros.set("idPropio2", idp2F.trim());
          filtros.set("q", idp2F.trim());
          filtros.set("busqueda", idp2F.trim());
        }

        if (cid) filtros.set("clienteId", cid);
        if (transpFiltro) filtros.set("transportistaId", transpFiltro);
        if (choferFiltro) filtros.set("choferId", choferFiltro);
        if (estF.trim()) filtros.set("etapa", estF.trim());
        if (facEstF.trim()) filtros.set("facturacionEstado", facEstF.trim());
        if (liqEstF.trim()) filtros.set("liquidacionEstado", liqEstF.trim());
        if (pagoTranspF) {
          filtros.set("pagoTransportista", pagoTranspF);
        }
        if ((tf === "carga" || tf === "descarga") && (fd.trim() || fh.trim())) {
          filtros.set("tipoFecha", tf);
          if (fd.trim()) filtros.set("fechaDesde", fd.trim());
          if (fh.trim()) filtros.set("fechaHasta", fh.trim());
        }
        const utTrim = ut.trim();
        if ((tu === "origen" || tu === "destino") && utTrim) {
          filtros.set("tipoUbicacion", tu);
          filtros.set("ubicacion", utTrim);
        }
        if (per === "desde_hoy" || per === "anteriores") {
          filtros.set("periodo", per);
        }
        appendFiltrosRemitoYCarga(filtros, filtrosAplicadosRef.current);

        appendViajeSortQuery(
          filtros,
          ordenamientoAplicadoRef.current.sortBy,
          ordenamientoAplicadoRef.current.sortDir,
        );
        const filtrosQs = filtros.toString();
        const listBase = platform
          ? `/api/platform/viajes/paginated?tenantId=${encodeURIComponent(tid)}${filtrosQs ? `&${filtrosQs}&` : "&"}`
          : `/api/viajes/paginated${filtrosQs ? `?${filtrosQs}&` : "?"}`;

        const isLocalSearch =
          !!numF.trim() ||
          !!ctgF.trim() ||
          !!idp2F.trim() ||
          (mostrarColumnaObservaciones && !!obsF?.trim());
        const pageApi = isLocalSearch ? 1 : Math.max(1, Math.floor(page));
        // Traemos de a muchos si es búsqueda local para garantizar encontrarlo
        const pageSizeApi = isLocalSearch ? 1000 : pageSizeApiValido(pageSize);

        const pagoFiltroActivo = pagoTranspF || null;

        let items: Viaje[];
        let meta: PaginatedMeta;

        const sortFetch = ordenamientoAplicadoRef.current;

        if (pagoFiltroActivo) {
          const pagoData = await listarViajesPorPagoTransportistaDesdeApi(
            listBase,
            pagoFiltroActivo,
            pageApi,
            pageSizeApi,
            sortFetch.sortBy,
            sortFetch.sortDir,
            () => getTokenRef.current(),
          );
          items = pagoData.items;
          meta = pagoData.meta;
        } else if (
          viajeListadoRequiereOrdenCliente(sortFetch.sortBy, sortFetch.sortDir)
        ) {
          const ordenData = await listarViajesOrdenadosClienteDesdeApi(
            listBase,
            pageApi,
            pageSizeApi,
            sortFetch.sortBy,
            sortFetch.sortDir,
            () => getTokenRef.current(),
          );
          items = ordenData.items;
          meta = ordenData.meta;
        } else {
          const data = await apiJson<ViajesPaginatedResponse>(
            `${listBase}page=${pageApi}&pageSize=${pageSizeApi}`,
            () => getTokenRef.current(),
          );
          items = sortViajesListado(
            data.items,
            sortFetch.sortBy,
            sortFetch.sortDir,
          );
          meta = data.meta;
        }

        // --- FILTRADO LOCAL (FALLBACK INFALIBLE DE LA GRILLA) ---
        if (isLocalSearch) {
          const qNum = numF.replace(/#/g, "").trim().toLowerCase();
          const qCtg = ctgF.trim().toLowerCase();
          const qIdPropio2 = idp2F.trim().toLowerCase();
          const qObs = mostrarColumnaObservaciones
            ? normalizarTextoBusqueda(obsF)
            : "";

          let filteredItems = items;
          if (qNum) {
            filteredItems = filteredItems.filter((v) =>
              String(v.numero).toLowerCase().includes(qNum),
            );
          }
          if (qCtg) {
            filteredItems = filteredItems.filter((v) =>
              (v.numeroIdentificacionPersonalizado || "")
                .toLowerCase()
                .includes(qCtg),
            );
          }
          if (qIdPropio2) {
            filteredItems = filteredItems.filter((v) =>
              (v.idPropio2 || "").toLowerCase().includes(qIdPropio2),
            );
          }
          if (qObs) {
            filteredItems = filteredItems.filter((v) =>
              normalizarTextoBusqueda(v.observaciones || "").includes(qObs),
            );
          }

          // Sobrescribimos paginación con el resultado local exacto
          meta = {
            ...meta,
            total: filteredItems.length,
            page: page,
            pageSize: pageSize,
            totalPages: Math.ceil(filteredItems.length / pageSize) || 1,
          };
          items = filteredItems.slice((page - 1) * pageSize, page * pageSize);
        }

        if (!cancelled) {
          setRows(items);
          setMeta(meta);
          setError(null);
          setListadoRefetching(false);
        }
      } catch (e) {
        if (!cancelled) {
          setRows(null);
          setMeta(null);
          setError(friendlyError(e, platform ? "plataforma" : "viajes"));
          setListadoRefetching(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    isLoaded,
    isSignedIn,
    page,
    pageSize,
    sortBy,
    sortDir,
    listadoQueryVersion,
    platform,
    tid,
  ]);

  // Cada filtro aplicado sube `listadoQueryVersion`; tipo/país de ubicación sin ciudad
  // no, por eso van aparte.
  useEffect(() => {
    guardarListadoViajes(claveListado, {
      filtros: filtrosAplicadosRef.current,
      paisUbicacion: paisUbicacionFiltro,
      sortBy,
      sortDir,
      pageSize,
    });
  }, [
    claveListado,
    listadoQueryVersion,
    tipoUbicacionFiltro,
    paisUbicacionFiltro,
    sortBy,
    sortDir,
    pageSize,
  ]);

  function aplicarOrdenamiento(
    nuevoSortBy: ViajeSortField,
    nuevoSortDir: ViajeSortDir,
  ) {
    ordenamientoAplicadoRef.current = {
      sortBy: nuevoSortBy,
      sortDir: nuevoSortDir,
    };
    setListadoRefetching(true);
    setSortBy(nuevoSortBy);
    setSortDir(nuevoSortDir);
    setPage(1);
    setListadoQueryVersion((v) => v + 1);
  }

  function aplicarFiltroColumnaNumero(val: string) {
    const num = val.trim();
    filtrosAplicadosRef.current = {
      ...filtrosAplicadosRef.current,
      numero: num,
    };
    setListadoRefetching(true);
    setNumeroFiltroActivo(num);
    setPage(1);
    setListadoQueryVersion((v) => v + 1);
  }

  function aplicarFiltroColumnaCTG(val: string) {
    const ctg = val.trim();
    filtrosAplicadosRef.current = {
      ...filtrosAplicadosRef.current,
      ctg: ctg,
    };
    setListadoRefetching(true);
    setCtgFiltroActivo(ctg);
    setPage(1);
    setListadoQueryVersion((v) => v + 1);
  }

  function aplicarFiltroColumnaIdPropio2(val: string) {
    const idp2 = val.trim();
    filtrosAplicadosRef.current = {
      ...filtrosAplicadosRef.current,
      idPropio2: idp2,
    };
    setListadoRefetching(true);
    setIdPropio2FiltroActivo(idp2);
    setPage(1);
    setListadoQueryVersion((v) => v + 1);
  }

  function aplicarFiltroColumnaObservaciones(val: string) {
    const obs = val.trim();
    filtrosAplicadosRef.current = {
      ...filtrosAplicadosRef.current,
      observaciones: obs,
    };
    setListadoRefetching(true);
    setObservacionesFiltroActivo(obs);
    setPage(1);
    setListadoQueryVersion((v) => v + 1);
  }

  function aplicarFiltroRemitoCarga(campo: FiltroRemitoCargaKey, val: string) {
    const limpio = val.trim();
    filtrosAplicadosRef.current = {
      ...filtrosAplicadosRef.current,
      [campo]: limpio,
    };
    setListadoRefetching(true);
    setFiltrosRemitoCarga((prev) => ({ ...prev, [campo]: limpio }));
    setPage(1);
    setListadoQueryVersion((v) => v + 1);
  }

  function aplicarFiltroColumnaCliente(clienteId: string) {
    const cid = clienteId.trim();
    filtrosAplicadosRef.current = {
      ...filtrosAplicadosRef.current,
      clienteId: cid,
    };
    setListadoRefetching(true);
    setClienteIdFiltroActivo(cid);
    setPage(1);
    setListadoQueryVersion((v) => v + 1);
  }

  function aplicarFiltroColumnaTransportista(transportistaId: string) {
    const tid = transportistaId.trim();
    filtrosAplicadosRef.current = {
      ...filtrosAplicadosRef.current,
      transportistaId: tid,
    };
    setListadoRefetching(true);
    setTransportistaIdFiltroActivo(tid);
    setPage(1);
    setListadoQueryVersion((v) => v + 1);
  }

  function aplicarFiltroColumnaChofer(choferId: string) {
    const chid = choferId.trim();
    filtrosAplicadosRef.current = {
      ...filtrosAplicadosRef.current,
      choferId: chid,
    };
    setListadoRefetching(true);
    setChoferIdFiltroActivo(chid);
    setPage(1);
    setListadoQueryVersion((v) => v + 1);
  }

  function aplicarFiltroEstado(val: string) {
    const e = val.trim();
    filtrosAplicadosRef.current = {
      ...filtrosAplicadosRef.current,
      estado: e,
      ...(e ? { pagoTransportista: "" as ViajePagoTransportistaFiltro } : {}),
    };
    setEstadoFiltro(e);
    if (e) setPagoTransportistaFiltro("");
    setListadoRefetching(true);
    setPage(1);
    setListadoQueryVersion((v) => v + 1);
  }

  function aplicarFiltroPagoTransportista(val: ViajePagoTransportistaFiltro) {
    const p = val.trim() as ViajePagoTransportistaFiltro;
    filtrosAplicadosRef.current = {
      ...filtrosAplicadosRef.current,
      pagoTransportista: p,
      ...(p ? { facturacionEstado: "" } : {}),
    };
    setPagoTransportistaFiltro(p);
    if (p) setFacturacionFiltro("");
    setListadoRefetching(true);
    setPage(1);
    setListadoQueryVersion((v) => v + 1);
  }

  function aplicarFiltroFacturacion(val: string) {
    const f = val.trim();
    filtrosAplicadosRef.current = {
      ...filtrosAplicadosRef.current,
      facturacionEstado: f,
      ...(f ? { pagoTransportista: "" as ViajePagoTransportistaFiltro } : {}),
    };
    setFacturacionFiltro(f);
    if (f) setPagoTransportistaFiltro("");
    setListadoRefetching(true);
    setPage(1);
    setListadoQueryVersion((v) => v + 1);
  }

  function aplicarFiltroLiquidacion(val: string) {
    const l = val.trim();
    filtrosAplicadosRef.current = {
      ...filtrosAplicadosRef.current,
      liquidacionEstado: l,
    };
    setLiquidacionFiltro(l);
    setListadoRefetching(true);
    setPage(1);
    setListadoQueryVersion((v) => v + 1);
  }

  /** La columna Etapa agrupa tres filtros (etapa, facturación, liquidación): los quita juntos. */
  function quitarFiltroEtapa() {
    filtrosAplicadosRef.current = {
      ...filtrosAplicadosRef.current,
      estado: "",
      facturacionEstado: "",
      liquidacionEstado: "",
      pagoTransportista: "",
    };
    setEstadoFiltro("");
    setFacturacionFiltro("");
    setLiquidacionFiltro("");
    setPagoTransportistaFiltro("");
    setListadoRefetching(true);
    setPage(1);
    setListadoQueryVersion((v) => v + 1);
  }

  function alinearOrdenConFiltroFecha(
    tf: "" | "carga" | "descarga",
    fd: string,
    fh: string,
  ) {
    if ((tf === "carga" || tf === "descarga") && (fd.trim() || fh.trim())) {
      const sortByFecha = tf === "carga" ? "fecha_carga" : "fecha_descarga";

      const dirActual =
        ordenamientoAplicadoRef.current.sortBy === sortByFecha
          ? ordenamientoAplicadoRef.current.sortDir
          : "desc";

      ordenamientoAplicadoRef.current = {
        sortBy: sortByFecha,
        sortDir: dirActual,
      };
      setSortBy(sortByFecha);
      setSortDir(dirActual);
    }
  }

  function aplicarTipoFechaFiltro(val: "" | "carga" | "descarga") {
    if (!val) {
      filtrosAplicadosRef.current = {
        ...filtrosAplicadosRef.current,
        tipoFecha: "",
        fechaDesde: "",
        fechaHasta: "",
      };
      setTipoFechaFiltro("");
      setFechaDesdeFiltro("");
      setFechaHastaFiltro("");
    } else {
      filtrosAplicadosRef.current = {
        ...filtrosAplicadosRef.current,
        tipoFecha: val,
      };
      setTipoFechaFiltro(val);
      alinearOrdenConFiltroFecha(
        val,
        filtrosAplicadosRef.current.fechaDesde,
        filtrosAplicadosRef.current.fechaHasta,
      );
    }
    setListadoRefetching(true);
    setPage(1);
    setListadoQueryVersion((v) => v + 1);
  }

  function aplicarFechaDesdeFiltro(val: string) {
    const s = val.trim();
    filtrosAplicadosRef.current = {
      ...filtrosAplicadosRef.current,
      fechaDesde: s,
    };
    setFechaDesdeFiltro(s);
    alinearOrdenConFiltroFecha(
      filtrosAplicadosRef.current.tipoFecha,
      s,
      filtrosAplicadosRef.current.fechaHasta,
    );
    setListadoRefetching(true);
    setPage(1);
    setListadoQueryVersion((v) => v + 1);
  }

  function aplicarFechaHastaFiltro(val: string) {
    const s = val.trim();
    filtrosAplicadosRef.current = {
      ...filtrosAplicadosRef.current,
      fechaHasta: s,
    };
    setFechaHastaFiltro(s);
    alinearOrdenConFiltroFecha(
      filtrosAplicadosRef.current.tipoFecha,
      filtrosAplicadosRef.current.fechaDesde,
      s,
    );
    setListadoRefetching(true);
    setPage(1);
    setListadoQueryVersion((v) => v + 1);
  }

  function aplicarTipoUbicacionFiltro(val: "" | "origen" | "destino") {
    const habiaCiudadEnFiltro =
      filtrosAplicadosRef.current.ubicacion.trim() !== "";

    if (!val) {
      filtrosAplicadosRef.current = {
        ...filtrosAplicadosRef.current,
        tipoUbicacion: "",
        ubicacion: "",
      };
      setTipoUbicacionFiltro("");
      setUbicacionFiltro("");
      setPaisUbicacionFiltro("AR");
    } else {
      filtrosAplicadosRef.current = {
        ...filtrosAplicadosRef.current,
        tipoUbicacion: val,
        ubicacion: "",
      };
      setTipoUbicacionFiltro(val);
      setUbicacionFiltro("");
    }

    if (habiaCiudadEnFiltro) {
      setListadoRefetching(true);
      setPage(1);
      setListadoQueryVersion((v) => v + 1);
    }
  }

  function aplicarPaisUbicacionFiltro(p: PaisCodigo) {
    const habiaCiudadEnFiltro =
      filtrosAplicadosRef.current.ubicacion.trim() !== "";
    filtrosAplicadosRef.current = {
      ...filtrosAplicadosRef.current,
      ubicacion: "",
    };
    setUbicacionFiltro("");
    setPaisUbicacionFiltro(p);
    if (habiaCiudadEnFiltro) {
      setListadoRefetching(true);
      setPage(1);
      setListadoQueryVersion((v) => v + 1);
    }
  }

  function aplicarUbicacionCiudadSeleccion(val: string) {
    const s = val.trim().slice(0, 200);
    filtrosAplicadosRef.current = {
      ...filtrosAplicadosRef.current,
      ubicacion: s,
    };
    setUbicacionFiltro(s);
    setListadoRefetching(true);
    setPage(1);
    setListadoQueryVersion((v) => v + 1);
  }

  function aplicarPeriodoFiltro(val: "todos" | "desde_hoy" | "anteriores") {
    filtrosAplicadosRef.current = {
      ...filtrosAplicadosRef.current,
      periodo: val,
    };
    setPeriodoFiltro(val);
    setListadoRefetching(true);
    setPage(1);
    setListadoQueryVersion((v) => v + 1);
  }

  function limpiarFiltrosColumnas() {
    filtrosAplicadosRef.current = { ...VIAJES_FILTROS_VACIOS };
    setListadoRefetching(true);
    setNumeroFiltroActivo("");
    setCtgFiltroActivo("");
    setIdPropio2FiltroActivo("");
    setObservacionesFiltroActivo("");
    setFiltrosRemitoCarga(FILTROS_REMITO_CARGA_VACIOS);
    setClienteIdFiltroActivo("");
    setTransportistaIdFiltroActivo("");
    setChoferIdFiltroActivo("");
    setEstadoFiltro("");
    setFacturacionFiltro("");
    setLiquidacionFiltro("");
    setPagoTransportistaFiltro("");
    setTipoFechaFiltro("");
    setFechaDesdeFiltro("");
    setFechaHastaFiltro("");
    setTipoUbicacionFiltro("");
    setPaisUbicacionFiltro("AR");
    setUbicacionFiltro("");
    setPeriodoFiltro("todos");
    setPage(1);
    setListadoQueryVersion((v) => v + 1);
  }

  const cantidadFiltrosRemitoCarga = Object.values(filtrosRemitoCarga).filter(
    (v) => v.trim(),
  ).length;

  const hayFiltrosColumnasActivos =
    !!numeroFiltroActivo.trim() ||
    !!ctgFiltroActivo.trim() ||
    !!idPropio2FiltroActivo.trim() ||
    (mostrarColumnaObservaciones && !!observacionesFiltroActivo.trim()) ||
    cantidadFiltrosRemitoCarga > 0 ||
    !!clienteIdFiltroActivo.trim() ||
    !!transportistaIdFiltroActivo.trim() ||
    !!choferIdFiltroActivo.trim() ||
    !!estadoFiltro.trim() ||
    !!facturacionFiltro.trim() ||
    !!liquidacionFiltro.trim() ||
    !!pagoTransportistaFiltro.trim() ||
    !!fechaDesdeFiltro.trim() ||
    !!fechaHastaFiltro.trim() ||
    !!ubicacionFiltro.trim() ||
    periodoFiltro !== "todos";

  const cantidadFiltrosColumnasActivos = useMemo(() => {
    let n = cantidadFiltrosRemitoCarga;
    if (numeroFiltroActivo.trim()) n += 1;
    if (ctgFiltroActivo.trim()) n += 1;
    if (idPropio2FiltroActivo.trim()) n += 1;
    if (mostrarColumnaObservaciones && observacionesFiltroActivo.trim()) n += 1;
    if (clienteIdFiltroActivo.trim()) n += 1;
    if (transportistaIdFiltroActivo.trim()) n += 1;
    if (choferIdFiltroActivo.trim()) n += 1;
    if (estadoFiltro.trim()) n += 1;
    if (facturacionFiltro.trim()) n += 1;
    if (liquidacionFiltro.trim()) n += 1;
    if (pagoTransportistaFiltro.trim()) n += 1;
    if (ubicacionFiltro.trim()) n += 1;
    if (fechaDesdeFiltro.trim() || fechaHastaFiltro.trim()) n += 1;
    if (periodoFiltro !== "todos") n += 1;
    return n;
  }, [
    numeroFiltroActivo,
    ctgFiltroActivo,
    idPropio2FiltroActivo,
    observacionesFiltroActivo,
    mostrarColumnaObservaciones,
    cantidadFiltrosRemitoCarga,
    clienteIdFiltroActivo,
    transportistaIdFiltroActivo,
    choferIdFiltroActivo,
    estadoFiltro,
    facturacionFiltro,
    liquidacionFiltro,
    pagoTransportistaFiltro,
    ubicacionFiltro,
    fechaDesdeFiltro,
    fechaHastaFiltro,
    periodoFiltro,
  ]);

  useEffect(() => {
    setIdsSeleccionLote([]);
    viajesSeleccionLote.current.clear();
  }, [clienteIdFiltroActivo, transportistaIdFiltroActivo]);

  const loteFacturarActivo =
    operaFacturas &&
    hasFacturacionResuelto &&
    clienteIdFiltroActivo.trim() !== "";
  const loteLiquidarActivo =
    operaLiquidaciones &&
    hasLiquidacionesResuelto &&
    transportistaIdFiltroActivo.trim() !== "";

  function esElegibleLiquidarLote(v: Viaje): boolean {
    const tid = transportistaIdFiltroActivo.trim();
    if (!tid) return false;
    if (v.etapa?.toLowerCase() === "cancelado") return false;
    const esDelTransportista =
      String(v.transportistaId ?? "").trim() === tid ||
      transportistaEfectivoIdDesdeViaje(v) === tid;
    if (!esDelTransportista) return false;
    if (!viajePendienteComprobanteTransportista(v)) return false;
    if (viajeTieneLiquidacionActivaParaTransportista(v, tid)) return false;
    if (
      arcaBloqueaLiquidarUsd(
        hasLiquidoProductoArca,
        v.monedaPrecioTransportistaExterno,
      )
    )
      return false;
    return true;
  }

  /** Fila con checkbox: elegible para alguna de las acciones en lote activas. */
  function esElegibleLote(v: Viaje): boolean {
    return (
      (loteFacturarActivo && esElegibleFacturarLote(v)) ||
      (loteLiquidarActivo && esElegibleLiquidarLote(v))
    );
  }

  function viajesSeleccionados(): Viaje[] {
    return idsSeleccionLote
      .map((id) => viajesSeleccionLote.current.get(id))
      .filter((v): v is Viaje => Boolean(v));
  }

  function esElegibleFacturarLote(v: Viaje): boolean {
    if (v.etapa?.toLowerCase() === "cancelado") return false;
    // Solo la factura al cliente filtrado (su tramo, si el viaje tiene varios clientes).
    // No usar `viajePermiteBotonFacturar`: también da true si falta la liquidación al
    // transportista, y dejaba tildar viajes ya facturados al cliente.
    if (!viajeFacturableParaCliente(v, clienteIdFiltroActivo)) return false;
    if (arcaBloqueaFacturarUsd(hasFacturasArca, v.monedaMonto)) return false;
    return true;
  }

  function toggleSeleccionLote(v: Viaje) {
    viajesSeleccionLote.current.set(v.id, v);
    setIdsSeleccionLote((prev) =>
      prev.includes(v.id) ? prev.filter((x) => x !== v.id) : [...prev, v.id],
    );
  }

  function toggleSeleccionarTodosEnPagina() {
    const elegiblesViajes = (rows ?? []).filter(esElegibleLote);
    for (const v of elegiblesViajes) viajesSeleccionLote.current.set(v.id, v);
    const elegibles = elegiblesViajes.map((v) => v.id);
    if (elegibles.length === 0) return;
    const todosMarcados = elegibles.every((id) =>
      idsSeleccionLote.includes(id),
    );
    if (todosMarcados) {
      const setE = new Set(elegibles);
      setIdsSeleccionLote((prev) => prev.filter((id) => !setE.has(id)));
    } else {
      setIdsSeleccionLote((prev) => [...new Set([...prev, ...elegibles])]);
    }
  }

  function liquidarSeleccionMultiple() {
    const tid = transportistaIdFiltroActivo.trim();
    const seleccion = viajesSeleccionados().filter(esElegibleLiquidarLote);
    if (seleccion.length === 0 || !tid) return;
    const monedas = new Set(
      seleccion.map((v) => v.monedaPrecioTransportistaExterno || "ARS"),
    );
    if (monedas.size > 1) {
      showToast(
        "Una liquidación no puede mezclar viajes en distintas monedas.",
        "error",
      );
      return;
    }
    setLiquidarLote({ transportistaId: tid, viajeIds: seleccion.map((v) => v.id) });
  }

  function abrirNuevaFacturaDesdeViajes(
    clienteId: string,
    viajeIds: string[],
    letraComprobante: FacturaLetra | null = null,
    opciones?: { viajeOrigen?: Viaje; clienteBloqueado?: boolean },
  ) {
    setViajesFacturaLoading(true);
    setFacturaViajeOrigen(opciones?.viajeOrigen ?? null);
    setFacturaClienteBloqueado(Boolean(opciones?.clienteBloqueado));
    setFacturaDraft({
      ...emptyFacturaDraft(),
      ivaPct: "",
      clienteId,
      viajeIds,
      letraComprobante,
      conceptos: undefined,
    });
    setIsFacturaModalOpen(true);
  }

  function facturarSeleccionMultiple() {
    const ids = viajesSeleccionados()
      .filter(esElegibleFacturarLote)
      .map((v) => v.id);
    const cid = clienteIdFiltroActivo.trim();
    if (ids.length === 0 || !cid) return;
    if (hasFacturasArca) {
      const seleccion = (rows ?? []).filter((v) => ids.includes(v.id));
      const conUsd = seleccion.some((v) =>
        arcaBloqueaFacturarUsd(true, v.monedaMonto),
      );
      if (conUsd) {
        showToast(MSG_ARCA_NO_FACTURA_USD, "error");
        return;
      }
    }

    abrirNuevaFacturaDesdeViajes(cid, ids, null, { clienteBloqueado: true });
  }

  function requestDeleteViaje(v: Viaje) {
    setError(null);
    setViajeDeleteConfirm(v);
  }

  function onViajeEliminadoOk(v: Viaje) {
    showToast("Viaje eliminado correctamente", "success");
    setRows((prev) => (prev ? prev.filter((r) => r.id !== v.id) : prev));
    refrescarResumen();
    setMeta((m) => (m ? { ...m, total: Math.max(0, m.total - 1) } : m));
    setIdsSeleccionLote((ids) => ids.filter((id) => id !== v.id));
    if (viajeEditor.editingId === v.id) cancelEdit();
    if (viewingViaje?.id === v.id) setViewingViaje(null);
    if (exportarViaje?.id === v.id) setExportarViaje(null);
    if (agregarGastoViaje?.id === v.id) setAgregarGastoViaje(null);
    if (registrarPagoViaje?.id === v.id) setRegistrarPagoViaje(null);
    if (crearLiqViaje?.id === v.id) setCrearLiqViaje(null);
    if (viewingFactura?.id === v.facturaId) setViewingFactura(null);
    setViajeDeleteConfirm(null);
    setViajeDeleteImpacto(null);
  }

  async function confirmDeleteViaje() {
    const v = viajeDeleteConfirm;
    if (!v || deletingViajeId) return;
    setDeletingViajeId(v.id);
    try {
      await apiJson(viajeApiUrl(v.id), () => getToken(), { method: "DELETE" });
      onViajeEliminadoOk(v);
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        const body = e.body as Partial<ViajeEliminacionConflicto> | undefined;
        if (body?.code === "VIAJE_TIENE_LIQUIDACIONES") {
          setViajeDeleteConfirm(null);
          setViajeDeleteImpacto({
            viaje: v,
            conflicto: body as ViajeEliminacionConflicto,
          });
          setDeletingViajeId(null);
          return;
        }
      }
      setError(friendlyError(e, platform ? "plataforma" : "viajes"));
      showToast("Ocurrió un error al intentar eliminar", "error");
    } finally {
      setDeletingViajeId(null);
    }
  }

  async function confirmDeleteViajeForzado() {
    const impacto = viajeDeleteImpacto;
    if (!impacto || deletingViajeId) return;
    const v = impacto.viaje;
    setDeletingViajeId(v.id);
    try {
      await apiJson(viajeApiUrl(v.id, { force: true }), () => getToken(), {
        method: "DELETE",
      });
      onViajeEliminadoOk(v);
    } catch (e) {
      setError(friendlyError(e, platform ? "plataforma" : "viajes"));
      showToast("Ocurrió un error al intentar eliminar", "error");
      setViajeDeleteImpacto(null);
    } finally {
      setDeletingViajeId(null);
    }
  }

  // --- LOGICA DE EXPORTACIÓN A EXCEL ---
  async function handleExportarExcel(selectedIds: string[]) {
    try {
      setExportandoExcel(true);
      const filtros = new URLSearchParams();
      const {
        numero: numF,
        ctg: ctgF,
        idPropio2: idp2F,
        observaciones: obsF,
        clienteId: cid,
        transportistaId: transpFiltro,
        choferId: choferFiltro,
        estado: estF,
        facturacionEstado: facEstF,
        liquidacionEstado: liqEstF,
        pagoTransportista: pagoTranspF,
        tipoFecha: tf,
        fechaDesde: fd,
        fechaHasta: fh,
        tipoUbicacion: tu,
        ubicacion: ut,
        periodo: per,
      } = filtrosAplicadosRef.current;

      // Replicamos la logica de filtros exactamente igual al useEffect para descargar todo el set
      if (numF.trim()) {
        const cleanNum = numF.replace(/#/g, "").trim();
        filtros.set("numero", cleanNum);
        filtros.set("q", cleanNum);
        filtros.set("busqueda", cleanNum);
      }
      if (ctgF.trim()) {
        filtros.set("ctg", ctgF.trim());
        filtros.set("numeroIdentificacionPersonalizado", ctgF.trim());
        filtros.set("q", ctgF.trim());
        filtros.set("busqueda", ctgF.trim());
      }
      if (cid) filtros.set("clienteId", cid);
      if (transpFiltro) filtros.set("transportistaId", transpFiltro);
      if (choferFiltro) filtros.set("choferId", choferFiltro);
      if (estF.trim()) filtros.set("etapa", estF.trim());
      if (facEstF.trim()) filtros.set("facturacionEstado", facEstF.trim());
      if (liqEstF.trim()) filtros.set("liquidacionEstado", liqEstF.trim());
      if (pagoTranspF) {
        filtros.set("pagoTransportista", pagoTranspF);
      }
      if ((tf === "carga" || tf === "descarga") && (fd.trim() || fh.trim())) {
        filtros.set("tipoFecha", tf);
        if (fd.trim()) filtros.set("fechaDesde", fd.trim());
        if (fh.trim()) filtros.set("fechaHasta", fh.trim());
      }
      const utTrim = ut.trim();
      if ((tu === "origen" || tu === "destino") && utTrim) {
        filtros.set("tipoUbicacion", tu);
        filtros.set("ubicacion", utTrim);
      }
      if (per === "desde_hoy" || per === "anteriores") {
        filtros.set("periodo", per);
      }
      appendFiltrosRemitoYCarga(filtros, filtrosAplicadosRef.current);

      appendViajeSortQuery(
        filtros,
        ordenamientoAplicadoRef.current.sortBy,
        ordenamientoAplicadoRef.current.sortDir,
      );

      const filtrosQs = filtros.toString();
      const listBase = platform
        ? `/api/platform/viajes/paginated?tenantId=${encodeURIComponent(tid)}${filtrosQs ? `&${filtrosQs}&` : "&"}`
        : `/api/viajes/paginated${filtrosQs ? `?${filtrosQs}&` : "?"}`;

      const pageSizeApi = 5000; // Un lote grande para traer la tabla entera
      let itemsExport: Viaje[] = [];
      const sortFetch = ordenamientoAplicadoRef.current;
      const pagoFiltroActivo = pagoTranspF || null;

      // Hacemos el pedido sin paginar
      if (pagoFiltroActivo) {
        const pagoData = await listarViajesPorPagoTransportistaDesdeApi(
          listBase,
          pagoFiltroActivo,
          1,
          pageSizeApi,
          sortFetch.sortBy,
          sortFetch.sortDir,
          () => getTokenRef.current(),
        );
        itemsExport = pagoData.items;
      } else if (
        viajeListadoRequiereOrdenCliente(sortFetch.sortBy, sortFetch.sortDir)
      ) {
        const ordenData = await listarViajesOrdenadosClienteDesdeApi(
          listBase,
          1,
          pageSizeApi,
          sortFetch.sortBy,
          sortFetch.sortDir,
          () => getTokenRef.current(),
        );
        itemsExport = ordenData.items;
      } else {
        const data = await apiJson<ViajesPaginatedResponse>(
          `${listBase}page=1&pageSize=${pageSizeApi}`,
          () => getTokenRef.current(),
        );
        itemsExport = sortViajesListado(
          data.items,
          sortFetch.sortBy,
          sortFetch.sortDir,
        );
      }

      // Filtros locales si aplican
      const isLocalSearch =
        !!numF.trim() ||
        !!ctgF.trim() ||
        !!idp2F?.trim() ||
        (mostrarColumnaObservaciones && !!obsF?.trim());
      if (isLocalSearch) {
        const qNum = numF.replace(/#/g, "").trim().toLowerCase();
        const qCtg = ctgF.trim().toLowerCase();
        const qIdp2 = idp2F?.trim().toLowerCase();
        const qObs = mostrarColumnaObservaciones
          ? normalizarTextoBusqueda(obsF)
          : "";
        if (qNum)
          itemsExport = itemsExport.filter((v) =>
            String(v.numero).toLowerCase().includes(qNum),
          );
        if (qCtg)
          itemsExport = itemsExport.filter((v) =>
            (v.numeroIdentificacionPersonalizado || "")
              .toLowerCase()
              .includes(qCtg),
          );
        if (qIdp2)
          itemsExport = itemsExport.filter((v) =>
            (v.idPropio2 || "").toLowerCase().includes(qIdp2),
          );
        if (qObs)
          itemsExport = itemsExport.filter((v) =>
            normalizarTextoBusqueda(v.observaciones || "").includes(qObs),
          );
      }

      const cols = viajesExportColumnsDisponibles.filter((c) =>
        selectedIds.includes(c.id),
      );
      await generarViajesExcel(
        cols,
        itemsExport,
        clientes,
        transportistas,
        choferes,
        "Viajes_Exportados",
        opcionesCargaGrilla,
      );

      showToast("Excel exportado exitosamente", "success");
    } catch (error) {
      showToast("Ocurrió un error al exportar el Excel", "error");
    } finally {
      setExportandoExcel(false);
      setExportModalOpen(false);
    }
  }

  useEffect(() => {
    if (
      !searchParams.has("etapa") &&
      !searchParams.has("facturacion") &&
      !searchParams.has("liquidacion") &&
      !searchParams.has(VIAJE_PAGO_TRANSPORTISTA_QUERY)
    )
      return;
    setSearchParams(
      (p) => {
        const n = new URLSearchParams(p);
        n.delete("etapa");
        n.delete("facturacion");
        n.delete("liquidacion");
        n.delete(VIAJE_PAGO_TRANSPORTISTA_QUERY);
        return n;
      },
      { replace: true },
    );
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    const id = searchParams.get("viaje")?.trim();
    if (!id || !isLoaded || !isSignedIn) return;
    let cancelled = false;
    void (async () => {
      try {
        let v: Viaje | null = rows?.find((r) => r.id === id) ?? null;
        if (!v) {
          v = await apiJson<Viaje>(viajeApiUrl(id), () => getToken());
        }
        if (cancelled || !v) return;
        setViewingViaje(v);
      } catch {
        /* error ignorable */
      } finally {
        if (!cancelled) {
          setSearchParams(
            (p) => {
              const next = new URLSearchParams(p);
              next.delete("viaje");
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
    searchParams,
    isLoaded,
    isSignedIn,
    rows,
    getToken,
    setSearchParams,
    viajeApiUrl,
  ]);

  async function handleCambiarEtapaViaje(v: Viaje, nuevaEtapa: string) {
    if (v.etapa === nuevaEtapa) return;
    try {
      const updated = await apiJson<Viaje>(viajeApiUrl(v.id), () => getToken(), {
        method: "PATCH",
        body: JSON.stringify({ etapa: nuevaEtapa }),
      });
      setRows((prev) =>
        prev ? prev.map((r) => (r.id === updated.id ? updated : r)) : prev,
      );
      const etapaFinal = updated.etapa ?? nuevaEtapa;
      if (nuevaEtapa === "pendiente" && etapaFinal === "en_curso") {
        showToast(
          `Por fecha de carga alcanzada, el viaje se actualizó a "${etapaViajeLabel[etapaFinal] ?? etapaFinal}"`,
          "success",
        );
      } else {
        showToast(
          `Se actualizó el viaje a "${etapaViajeLabel[etapaFinal] ?? etapaFinal}"`,
          "success",
        );
      }
    } catch (e) {
      showToast(friendlyError(e, "viajes"), "error");
      throw e;
    }
  }

  function openVerFacturaFlow(v: Viaje) {
    if ((v.clientesViaje ?? []).length > 0) {
      setVerFacturasMultiClienteViaje(v);
    } else if (v.facturaId) {
      void abrirFacturaModalEnContexto(v);
    }
  }

  function handleCopiarViaje(v: Viaje) {
    const nav = armarNavegacionCopiarViaje(v, {
      tenantId: platform && tid ? tid : undefined,
    });
    navigate(nav.to, { state: nav.state });
  }

  /**
   * "Facturar" y "Liquidar" son acciones separadas (grilla y modal de edición), sin
   * selector intermedio. Facturar solo se ofrece si la empresa tiene el módulo Facturación.
   */
  const puedeFacturarDesdeGrilla = operaFacturas && hasFacturacionResuelto;
  /** Liquidar desde la grilla, los indicadores y el editor. */
  const puedeLiquidarDesdeGrilla = operaLiquidaciones && hasLiquidacionesResuelto;

  /** Viaje del editor con los cambios del borrador que afectan a facturar/liquidar. */
  function viajeDesdeEditor(): Viaje {
    const draft = viajeEditor.draft!;
    const snapshot = viajeEditor.viajeSnapshot!;
    return {
      ...snapshot,
      clienteId: draft.clienteId.trim() || snapshot.clienteId,
      monedaMonto: draft.monedaMonto,
      monedaPrecioTransportistaExterno: draft.monedaPrecioTransportistaExterno,
      transportistaId:
        draft.operacionModo === "externo"
          ? draft.transportistaId
          : snapshot.transportistaId,
    };
  }

  function liquidarViaje(v: Viaje) {
    if (v.etapa?.toLowerCase() === "cancelado") {
      showToast("No se puede liquidar porque el viaje está cancelado.", "error");
      return;
    }
    const tienePrecio =
      (typeof v.precioTransportistaExterno === "number" && v.precioTransportistaExterno > 0) ||
      (typeof v.cantidadTransportista === "number" &&
        v.cantidadTransportista > 0 &&
        typeof v.precioUnitarioTransportista === "number" &&
        v.precioUnitarioTransportista > 0);
    if (!tienePrecio) {
      showToast("No se puede liquidar el viaje: falta cargar el monto del transportista.", "error");
      return;
    }
    if (arcaBloqueaLiquidarUsd(hasLiquidoProductoArcaResuelto, v.monedaPrecioTransportistaExterno)) {
      showToast(MSG_ARCA_NO_LIQUIDA_USD, "error");
      return;
    }
    setCrearLiqViaje(v);
  }

  function facturarViaje(v: Viaje, targetClienteId?: string) {
    if (v.etapa?.toLowerCase() === "cancelado") {
      showToast(
        "No se puede facturar porque el viaje está cancelado.",
        "error",
      );
      return;
    }

    if (arcaBloqueaFacturarUsd(hasFacturasArca, v.monedaMonto)) {
      showToast(MSG_ARCA_NO_FACTURA_USD, "error");
      return;
    }

    if (!targetClienteId && isMultiClient(v)) {
      setFacturarMultiClienteViaje(v);
      return;
    }

    proceedAfterMultiClientSelector(v, targetClienteId);
  }

  function proceedAfterMultiClientSelector(v: Viaje, targetClienteId?: string) {
    const cid = targetClienteId ?? v.clienteId;
    let tieneMonto = false;
    if (v.clienteId === cid) {
      tieneMonto =
        (typeof v.monto === "number" && v.monto > 0) ||
        (typeof v.cantidadFactura === "number" &&
          v.cantidadFactura > 0 &&
          typeof v.precioUnitarioFactura === "number" &&
          v.precioUnitarioFactura > 0);
    } else {
      const cv = v.clientesViaje?.find((c) => c.clienteId === cid);
      tieneMonto = cv
        ? (typeof cv.monto === "number" && cv.monto > 0) ||
          (typeof cv.cantidad === "number" &&
            cv.cantidad > 0 &&
            typeof cv.precioUnitario === "number" &&
            cv.precioUnitario > 0)
        : false;
    }
    if (!tieneMonto) {
      showToast("No se puede facturar el viaje: falta cargar el monto del cliente.", "error");
      return;
    }
    if (hasFacturasArca) {
      const cid = targetClienteId ?? v.clienteId;
      const cliente =
        clientes?.find((c) => c.id === cid) ??
        (v.clienteId === cid ? v.cliente : undefined) ??
        v.clientesViaje?.find((cv) => cv.clienteId === cid)?.cliente;
      const clienteFull = cliente as Partial<Cliente> | undefined;
      const letra = facturaLetraFromCondicionIva(clienteFull?.condicionIva ?? null);
      void navigateToFacturacion(v, letra, targetClienteId);
    } else {
      void navigateToFacturacion(v, undefined, targetClienteId);
    }
  }

  function isMultiClient(v: Viaje) {
    return (v.clientesViaje ?? []).length > 0;
  }

  async function navigateToFacturacion(
    v: Viaje,
    letra?: FacturaLetra,
    targetClienteId?: string,
  ) {
    setFacturandoLoadingId(v.id);
    try {
      const cid = targetClienteId ?? v.clienteId ?? "";
      const facturasCliente = await apiJson<Factura[]>(
        facturasPorClienteUrl(cid),
        () => getToken(),
      );
      const yaVinculada = facturasCliente.find(
        (f) => f.viajeIds.includes(v.id) && f.estado !== "anulado",
      );

      if (yaVinculada) {
        await abrirFacturaModalEnContexto(v, yaVinculada.id, cid);
        return;
      }
    } catch {
    } finally {
      setFacturandoLoadingId(null);
    }

    abrirNuevaFacturaDesdeViajes(
      targetClienteId ?? v.clienteId ?? "",
      [v.id],
      letra ?? null,
      { viajeOrigen: v },
    );
  }

  async function abrirFacturaModalEnContexto(
    v: Viaje,
    targetFacturaId?: string,
    targetClienteId?: string,
  ) {
    const fId = targetFacturaId ?? v.facturaId;
    const cId = targetClienteId ?? v.clienteId;

    if (!fId || !cId) return;

    setFacturandoLoadingId(fId);

    try {
      const facturasCliente = await apiJson<Factura[]>(
        facturasPorClienteUrl(cId),
        () => getToken(),
      );
      const facturaEncontrada = facturasCliente.find((f) => f.id === fId);

      if (facturaEncontrada) {
        setViewingFactura(facturaEncontrada);
      } else {
        showToast("No se encontró el detalle de la factura", "error");
      }
    } catch (e) {
      showToast("Error al cargar la factura", "error");
    } finally {
      setFacturandoLoadingId(null);
    }
  }

  /** Factura del viaje (o de alguno de sus clientes) que quedó con error de ARCA. */
  function facturaIdConErrorDeViaje(v: Viaje): string | undefined {
    if (v.facturacionEstado === "error_afip" && v.facturaId) return v.facturaId;
    return (
      v.clientesViaje?.find(
        (c) => c.facturacionEstado === "error_afip" && c.facturaId,
      )?.facturaId ?? undefined
    );
  }

  /** Liquidación del viaje que quedó con error de ARCA. */
  function liquidacionIdConErrorDeViaje(v: Viaje): string | undefined {
    return v.liquidacionesViaje?.find((lv) => lv.liquidacion.estado === "error")
      ?.liquidacion.id;
  }

  /**
   * "Reintentar" (error de ARCA) y "Continuar" (borrador sin emitir): lleva a la pantalla
   * del comprobante y abre directo su emisión, en vez de crear uno nuevo.
   */
  function abrirEmisionFactura(facturaId: string) {
    navigate("/facturacion", {
      state: { ...facturacionNavExtras(), emitirFacturaId: facturaId },
    });
  }

  function abrirEmisionLiquidacion(liquidacionId: string) {
    const params = new URLSearchParams();
    if (platform && tid) params.set("tenantId", tid);
    params.set("liquidacion", liquidacionId);
    params.set("emitir", "1");
    navigate(`/liquidaciones?${params.toString()}`);
  }

  function abrirLiquidacionEnContexto(v: Viaje) {
    const elegida = liquidacionElegidaDeViaje(v);
    if (!elegida) return;

    const transpId = v.transportistaId ?? (elegida as any).transportistaId;
    const tData = transportistas.find((t) => t.id === transpId);
    const tName =
      tData?.nombre ?? (elegida as any).transportistaNombre ?? transpId;

    let viajesLista = (elegida as any).viajes || [];

    if (viajesLista.length === 0) {
      viajesLista = [
        {
          viajeId: v.id,
          viaje: v,
          subtotal: v.precioTransportistaExterno ?? 0,
        },
      ];
    } else {
      viajesLista = viajesLista.map((item: any) => {
        const viajeCompleto =
          item.viajeId === v.id
            ? v
            : (rows ?? []).find((r) => r.id === item.viajeId);

        return {
          ...item,
          viaje: viajeCompleto ?? item.viaje,
        };
      });
    }
    setViewingLiquidacion({
      ...elegida,
      transportista: {
        id: transpId,
        nombre: tName,
        idFiscal: tData?.idFiscal ?? null,
      },
      viajes: viajesLista,
    });
  }

  const mostrarColumnaSeleccionLote = loteFacturarActivo || loteLiquidarActivo;
  // Las reglas de visibilidad de columnas de abajo están espejadas en
  // `columnasViajesHabilitadas` (lib/viajesColumnasOrden.ts), que usa el modal
  // de orden de columnas del superadmin: si se cambia una, cambiar la otra.
  // Si el tenant tiene ocultos tanto "Chofer (flota propia)" como "Chofer
  // (externo)" en Configuración por empresa, no tiene sentido mostrar la
  // columna (quedaría siempre vacía).
  const mostrarColumnaChofer =
    isViajeFieldVisible("edicion_viaje", "choferId") ||
    isViajeFieldVisible("edicion_viaje", "choferExternoId");
  // Columna "Etapa": una sola línea con hasta 3 íconos (etapa, factura, liquidación),
  // cada uno visible según la configuración de campos del tenant.
  const mostrarColumnaEtapa = isViajeFieldVisible("detalle_viaje", "etapa");
  const mostrarColumnaFactura =
    hasFacturacionResuelto &&
    isViajeFieldVisible("detalle_viaje", "facturacionEstado");
  const mostrarColumnaLiquidacion = isViajeFieldVisible(
    "detalle_viaje",
    "liquidacionEstado",
  );
  // "Seguimiento de valorización": opt-in por empresa (apagado por defecto).
  const mostrarColumnaValorizacion = isViajeFieldVisible(
    "detalle_viaje",
    "valorizacion",
  );
  const mostrarColumnaEstado =
    mostrarColumnaEtapa ||
    mostrarColumnaFactura ||
    mostrarColumnaLiquidacion ||
    mostrarColumnaValorizacion;
  const cantidadColumnasEstado = mostrarColumnaEstado ? 1 : 0;
  const etapaColumnasVisibles = {
    mostrarEtapa: mostrarColumnaEtapa,
    mostrarValorizacion: mostrarColumnaValorizacion,
    mostrarFactura: mostrarColumnaFactura,
    mostrarLiquidacion: mostrarColumnaLiquidacion,
    liquidacionEsPago: !hasLiquidacionesResuelto,
  };

  // Filtros de la columna Etapa. Los estados de AFIP solo se ofrecen si el tenant
  // emite por ARCA (sin ARCA nunca existen y el filtro siempre vendría vacío).
  const arcaFacturasResuelto = hasFacturasArcaResuelto;
  const opcionesFiltroFacturacion: { value: string; label: string }[] = [
    { value: "", label: "Todas" },
    { value: "sin_facturar", label: "Sin facturar" },
    ...(arcaFacturasResuelto
      ? [
          { value: "borrador", label: "En borrador" },
          { value: "esperando_afip", label: "Esperando AFIP" },
        ]
      : []),
    { value: "facturado", label: "Facturado" },
    { value: "cobrado", label: "Cobrado" },
    ...(arcaFacturasResuelto
      ? [
          { value: "error_afip", label: "Error de AFIP" },
          { value: "anulado", label: "Anulada" },
        ]
      : []),
  ];
  const opcionesFiltroLiquidacion: { value: string; label: string }[] = [
    { value: "", label: "Todas" },
    { value: "sin_liquidar", label: "Sin liquidar" },
    ...(hasLiquidoProductoArcaResuelto
      ? [
          { value: "borrador", label: "En borrador" },
          { value: "esperando_afip", label: "Esperando AFIP" },
        ]
      : []),
    { value: "liquidado", label: "Liquidado" },
    ...(hasLiquidoProductoArcaResuelto
      ? [{ value: "error_afip", label: "Error de AFIP" }]
      : []),
    { value: "anulado", label: "Anulada" },
  ];
  const mostrarPagosTransportista = isViajeFieldVisible(
    "edicion_viaje",
    "pagosTransportista",
  );
  const mostrarColumnaIdSistema = idSistemaHabilitado(currentTenant);
  const mostrarColumnaIdPropio1 = idPropio1Habilitado(currentTenant);
  const mostrarColumnaIdPropio2 = idPropio2Habilitado(currentTenant);
  // Columna opcional (switch de superadmin) y solo si la empresa carga productos.
  const mostrarColumnaProductos =
    Boolean(tenantEfectivo?.viajesColumnaProductosHabilitada) &&
    isViajeFieldVisible("edicion_viaje", "productoItems");
  const mostrarColumnaNumeroContenedor = isViajeFieldVisible(
    "detalle_viaje",
    "numeroContenedor",
  );
  const mostrarColumnaDespacho = isViajeFieldVisible(
    "detalle_viaje",
    "despacho",
  );
  const mostrarColumnaNumeroRemito = isViajeFieldVisible(
    "detalle_viaje",
    "numeroRemito",
  );
  const mostrarColumnaRemitoFisico = isViajeFieldVisible(
    "detalle_viaje",
    "remitoFisico",
  );
  const mostrarColumnaEscaneado = isViajeFieldVisible(
    "detalle_viaje",
    "escaneado",
  );
  const tieneStockTenant = canAccessStock(
    tenantEfectivo?.modules ?? currentTenant?.modules ?? [],
  );
  const opcionesCargaGrilla = {
    mostrarUnidad:
      tieneStockTenant && isViajeFieldVisible("detalle_viaje", "unidadCarga"),
    mostrarPeso: isViajeFieldVisible("detalle_viaje", "pesoCarga"),
  };
  const productoLabelsTenant = productoLabels(tenantEfectivo);
  // Mismo criterio que la columna/badge de la grilla: si el tenant tiene el
  // campo oculto, tampoco se ofrece como columna en la exportación a Excel.
  const viajesExportColumnsDisponibles = VIAJES_EXPORT_COLUMNS.filter((c) => {
    if (c.id === "chofer") return mostrarColumnaChofer;
    if (c.id === "transportista") return mostrarColumnaTransporte;
    if (c.id === "estadoFacturacion") return mostrarColumnaFactura;
    if (c.id === "estadoPago") return mostrarPagosTransportista;
    if (c.id === "idPropio2") return mostrarColumnaIdPropio2;
    if (c.id === "numero") return mostrarColumnaIdSistema;
    if (c.id === "id") return mostrarColumnaIdPropio1;
    if (c.id === "productos")
      return isViajeFieldVisible("edicion_viaje", "productoItems");
    if (c.id === "numeroContenedor") return mostrarColumnaNumeroContenedor;
    if (c.id === "despacho") return mostrarColumnaDespacho;
    if (c.id === "numeroRemito") return mostrarColumnaNumeroRemito;
    if (c.id === "remitoFisico") return mostrarColumnaRemitoFisico;
    if (c.id === "escaneado") return mostrarColumnaEscaneado;
    return true;
  }).map((c) =>
    c.id === "productos" ? { ...c, label: productoLabelsTenant.plural } : c,
  );
  const cantidadColumnasRemito =
    (mostrarColumnaNumeroContenedor ? 1 : 0) +
    (mostrarColumnaDespacho ? 1 : 0) +
    (mostrarColumnaNumeroRemito ? 1 : 0) +
    (mostrarColumnaRemitoFisico ? 1 : 0) +
    (mostrarColumnaEscaneado ? 1 : 0);
  const tableColSpanBase =
    (mostrarColumnaChofer ? 7 : 6) +
    cantidadColumnasEstado +
    (mostrarColumnaTransporte ? 0 : -1) +
    (mostrarColumnaIdPropio2 ? 1 : 0) +
    (mostrarColumnaProductos ? 1 : 0) +
    cantidadColumnasRemito +
    (mostrarColumnaObservaciones ? 1 : 0) +
    (mostrarColumnaIdSistema ? 0 : -1) +
    (mostrarColumnaIdPropio1 ? 0 : -1);
  const tableColSpan = mostrarColumnaSeleccionLote
    ? tableColSpanBase + 1
    : tableColSpanBase;

  // Si el superadmin oculta la columna mientras el usuario tenía un filtro
  // activo sobre ella, el filtro queda invisible pero sigue acotando
  // resultados — se limpia solo al detectar que la columna se ocultó.
  useEffect(() => {
    if (!mostrarColumnaIdSistema && numeroFiltroActivo.trim()) {
      aplicarFiltroColumnaNumero("");
    }
  }, [mostrarColumnaIdSistema]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!mostrarColumnaIdPropio1 && ctgFiltroActivo.trim()) {
      aplicarFiltroColumnaCTG("");
    }
  }, [mostrarColumnaIdPropio1]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!mostrarColumnaIdPropio2 && idPropio2FiltroActivo.trim()) {
      aplicarFiltroColumnaIdPropio2("");
    }
  }, [mostrarColumnaIdPropio2]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!mostrarColumnaTransporte && transportistaIdFiltroActivo.trim()) {
      aplicarFiltroColumnaTransportista("");
    }
  }, [mostrarColumnaTransporte]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!mostrarColumnaObservaciones && observacionesFiltroActivo.trim()) {
      aplicarFiltroColumnaObservaciones("");
    }
  }, [mostrarColumnaObservaciones]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const visibles: Record<FiltroRemitoCargaKey, boolean> = {
      q: true,
      producto: mostrarColumnaProductos,
      numeroContenedor: mostrarColumnaNumeroContenedor,
      despacho: mostrarColumnaDespacho,
      numeroRemito: mostrarColumnaNumeroRemito,
      remitoFisico: mostrarColumnaRemitoFisico,
      escaneado: mostrarColumnaEscaneado,
    };
    const aLimpiar = (Object.keys(visibles) as FiltroRemitoCargaKey[]).filter(
      (k) => !visibles[k] && filtrosRemitoCarga[k].trim(),
    );
    if (aLimpiar.length === 0) return;
    const patch: Partial<FiltrosRemitoCargaState> = {};
    for (const k of aLimpiar) patch[k] = "";
    filtrosAplicadosRef.current = { ...filtrosAplicadosRef.current, ...patch };
    setFiltrosRemitoCarga((prev) => ({ ...prev, ...patch }));
    setListadoRefetching(true);
    setPage(1);
    setListadoQueryVersion((v) => v + 1);
  }, [
    mostrarColumnaProductos,
    mostrarColumnaNumeroContenedor,
    mostrarColumnaDespacho,
    mostrarColumnaNumeroRemito,
    mostrarColumnaRemitoFisico,
    mostrarColumnaEscaneado,
  ]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (
      modulosTenantCargados &&
      !mostrarColumnaFactura &&
      facturacionFiltro.trim()
    ) {
      aplicarFiltroFacturacion("");
    }
  }, [modulosTenantCargados, mostrarColumnaFactura]); // eslint-disable-line react-hooks/exhaustive-deps

  const mostrarCargandoListado = !error && (rows === null || listadoRefetching);

  // Texto de los badges de filtros activos (arriba de la grilla): siempre lo aplicado.
  const etiquetaOpcion = (
    opciones: { value: string; label: string }[],
    valor: string,
    prefijo: string,
  ) => {
    const label = opciones.find((o) => o.value === valor)?.label ?? textoCodigo(valor);
    // "Sin facturar" se entiende solo; "En borrador" necesita decir de qué.
    return label.startsWith("Sin ") ? label : `${prefijo}: ${label.toLowerCase()}`;
  };
  const valorFiltroEtapa =
    [
      estadoFiltro.trim() ? (etapaViajeLabel[estadoFiltro] ?? textoCodigo(estadoFiltro)) : null,
      facturacionFiltro.trim()
        ? etiquetaOpcion(opcionesFiltroFacturacion, facturacionFiltro, "Factura")
        : null,
      liquidacionFiltro.trim()
        ? etiquetaOpcion(opcionesFiltroLiquidacion, liquidacionFiltro, "Liquidación")
        : null,
      pagoTransportistaFiltro === "pagado"
        ? "Pagado al transportista"
        : pagoTransportistaFiltro === "pendiente"
          ? "Pendiente de pago al transportista"
          : null,
    ]
      .filter(Boolean)
      .join(" · ") || null;
  const valorFiltroUbicacion = ubicacionFiltro.trim()
    ? tipoUbicacionFiltro === "origen"
      ? `Origen: ${ubicacionFiltro.trim()}`
      : tipoUbicacionFiltro === "destino"
        ? `Destino: ${ubicacionFiltro.trim()}`
        : ubicacionFiltro.trim()
    : null;
  const rangoFechaFiltro = textoRangoFechas(fechaDesdeFiltro, fechaHastaFiltro);
  const valorFiltroFecha = rangoFechaFiltro
    ? tipoFechaFiltro === "carga"
      ? `Carga: ${rangoFechaFiltro}`
      : tipoFechaFiltro === "descarga"
        ? `Descarga: ${rangoFechaFiltro}`
        : rangoFechaFiltro
    : null;
  const elegiblesEnPagina = (rows ?? []).filter(esElegibleLote);
  const cantidadFacturarLote = loteFacturarActivo
    ? viajesSeleccionados().filter(esElegibleFacturarLote).length
    : 0;
  const cantidadLiquidarLote = loteLiquidarActivo
    ? viajesSeleccionados().filter(esElegibleLiquidarLote).length
    : 0;
  const todosElegiblesMarcados =
    elegiblesEnPagina.length > 0 &&
    elegiblesEnPagina.every((v) => idsSeleccionLote.includes(v.id));

  // Columnas de la grilla en el orden configurado por superadmin
  // (`Tenant.viajesColumnasOrden`); cada una sigue con su propia visibilidad.
  const ordenColumnas = ordenColumnasViajes(tenantEfectivo);
  /** Agregar/quitar documentos del viaje: admin de la empresa o superadmin (igual que el backend). */
  const puedeEditarDocumentos =
    platform || isOrgAdmin({ orgRole, publicMetadata: user?.publicMetadata });
  // Clip de documentos del viaje: va en la primera columna de ID visible (según el
  // orden de columnas de la empresa).
  const idColumnaConClip = ordenColumnas.find(
    (id) =>
      (id === "idSistema" && mostrarColumnaIdSistema) ||
      (id === "idPropio1" && mostrarColumnaIdPropio1) ||
      (id === "idPropio2" && mostrarColumnaIdPropio2),
  );
  /** Con 1 documento abre el archivo; con más, el detalle del viaje (sección Documentos). */
  function clipDocumentosViaje(v: Viaje): ReactNode {
    const docs = adjuntosActivosViaje(v);
    if (!isViajeFieldVisible("detalle_viaje", "adjuntos")) return null;
    if (docs.length === 0) {
      // Sin documentos: clip casi transparente para agregar (igual que Facturas/Liquidaciones).
      return puedeEditarDocumentos ? (
        <AdjuntarComprobanteClip
          titulo="Agregar documento"
          onClick={() => setAgregarDocViaje(v)}
        />
      ) : null;
    }
    return (
      <span className="inline-flex shrink-0 items-center">
        <ComprobanteAdjuntoClip
          titulo={docs.map((d) => d.titulo).join(" · ")}
          onClick={() =>
            docs.length === 1
              ? abrirAdjunto({ url: docs[0].url }, docs[0].titulo)
              : setViewingViaje(v)
          }
        />
        {docs.length > 1 && (
          <span className="text-[10px] text-vialto-steel">{docs.length}</span>
        )}
      </span>
    );
  }
  // Click en el título de la columna: 1er click A→Z, 2do Z→A (orden en el backend,
  // sobre todos los viajes). Comparte estado con "Ordenar por".
  function ordenColumna(field: ViajeSortField): OrdenColumna {
    const activo = sortBy === field;
    return {
      dir: activo ? sortDir : null,
      tipo: tipoOrdenViaje(field),
      disabled: listadoRefetching,
      onClick: () =>
        aplicarOrdenamiento(field, activo && sortDir === "asc" ? "desc" : "asc"),
      // Quitar el orden = volver al de siempre (fecha de creación, nueva a vieja).
      onClear: () =>
        aplicarOrdenamiento(VIAJE_SORT_DEFAULT.sortBy, VIAJE_SORT_DEFAULT.sortDir),
    };
  }
  const labelIdPropio1 =
    labelIdentificacionPersonalizadaViajes(currentTenant) ?? "CTG";
  const labelsOrdenColumna: Partial<Record<ViajeSortField, string>> = {
    id_propio_1: labelIdPropio1,
    id_propio_2: idPropio2Label(currentTenant),
    productos: productoLabelsTenant.plural,
  };

  const renderSelectFiltroRemito = (
    campo: "remitoFisico" | "escaneado",
    opciones: { value: string; label: string }[],
    ariaLabel: string,
  ) => (
    <select
      value={filtrosRemitoCarga[campo]}
      onChange={(e) => aplicarFiltroRemitoCarga(campo, e.target.value)}
      disabled={listadoRefetching}
      className={`h-9 w-full border border-black/15 bg-white px-2 text-sm ${
        filtrosRemitoCarga[campo] ? "text-vialto-fire" : "text-vialto-charcoal"
      }`}
      aria-label={ariaLabel}
    >
      {opciones.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );

  const viajesHeaderColumnas: Record<ViajeColumnaId, ReactNode> = {
    idSistema: mostrarColumnaIdSistema && (
      <th scope="col" className={`${listadoTablaThClass} align-top`}>
        <ViajesListadoHeaderFiltro
          orden={ordenColumna("id_sistema")}
          title="ID"
          filterActive={!!numeroFiltroActivo.trim()}
          filterSignature={numeroFiltroActivo}
          onClear={() => aplicarFiltroColumnaNumero("")}
          minWidthClass="min-w-0"
        >
          <AutocompleteInput
            value={numeroFiltroActivo}
            onChange={(val) => aplicarFiltroColumnaNumero(val)}
            onSearch={searchNumero}
            disabled={listadoRefetching}
            placeholder="Buscar ID..."
            prefix="#"
          />
        </ViajesListadoHeaderFiltro>
      </th>
    ),
    idPropio1: mostrarColumnaIdPropio1 && (
      <th scope="col" className={`${listadoTablaThClass} align-top`}>
        <ViajesListadoHeaderFiltro
          orden={ordenColumna("id_propio_1")}
          title={labelIdPropio1}
          filterActive={!!ctgFiltroActivo.trim()}
          filterSignature={ctgFiltroActivo}
          onClear={() => aplicarFiltroColumnaCTG("")}
          minWidthClass="min-w-0"
        >
          <AutocompleteInput
            value={ctgFiltroActivo}
            onChange={(val) => aplicarFiltroColumnaCTG(val)}
            onSearch={searchCtg}
            disabled={listadoRefetching}
            placeholder="Buscar valor..."
          />
        </ViajesListadoHeaderFiltro>
      </th>
    ),
    idPropio2: mostrarColumnaIdPropio2 && (
      <th scope="col" className={`${listadoTablaThClass} align-top`}>
        <ViajesListadoHeaderFiltro
          orden={ordenColumna("id_propio_2")}
          title={idPropio2Label(currentTenant)}
          filterActive={!!idPropio2FiltroActivo.trim()}
          filterSignature={idPropio2FiltroActivo}
          onClear={() => aplicarFiltroColumnaIdPropio2("")}
          minWidthClass="min-w-0"
        >
          <AutocompleteInput
            value={idPropio2FiltroActivo}
            onChange={(val) => aplicarFiltroColumnaIdPropio2(val)}
            onSearch={searchIdPropio2}
            disabled={listadoRefetching}
            placeholder="Buscar valor..."
          />
        </ViajesListadoHeaderFiltro>
      </th>
    ),
    cliente: (
      <th scope="col" className={`${listadoTablaThClass} align-top`}>
        <ViajesListadoHeaderFiltro
          orden={ordenColumna("cliente")}
          title="Cliente"
          filterActive={!!clienteIdFiltroActivo.trim()}
          filterSignature={clienteIdFiltroActivo}
          valor={clientes.find((c) => c.id === clienteIdFiltroActivo)?.nombre}
          onClear={() => aplicarFiltroColumnaCliente("")}
        >
          <ClienteSearchSelect
            id="viajes-col-filtro-cliente"
            clientes={clientesFiltroColumna}
            value={clienteIdFiltroActivo}
            onChange={(id) => aplicarFiltroColumnaCliente(id)}
            allowEmptyValue
            emptyListChoiceLabel="Todos"
            placeholderCerrado="Todos"
            disabled={listadoRefetching}
            aria-label="Filtrar listado por cliente"
            inputClassName={`h-9 w-full border border-black/15 bg-white px-2 text-sm ${
              clienteIdFiltroActivo.trim()
                ? "text-vialto-fire"
                : "text-vialto-charcoal"
            }`}
          />
        </ViajesListadoHeaderFiltro>
      </th>
    ),
    transporte: mostrarColumnaTransporte && (
    <th scope="col" className={`${listadoTablaThClass} align-top`}>
      <ViajesListadoHeaderFiltro
        orden={ordenColumna("transporte")}
        title="Transporte"
        filterActive={!!transportistaIdFiltroActivo.trim()}
        filterSignature={transportistaIdFiltroActivo}
        valor={transportistas.find((t) => t.id === transportistaIdFiltroActivo)?.nombre}
        onClear={() => aplicarFiltroColumnaTransportista("")}
      >
        <TransportistaSearchSelect
          id="viajes-col-filtro-transporte"
          incluirInactivos
          mostrarTipo={!hasLiquidoProductoArcaResuelto}
          tenantId={platform ? tid : undefined}
          transportistas={transportistasFiltroColumna}
          value={transportistaIdFiltroActivo}
          onChange={(id) => aplicarFiltroColumnaTransportista(id)}
          placeholderCerrado="Todos"
          emptyListChoiceLabel="Todos"
          disabled={listadoRefetching}
          aria-label="Filtrar listado por transporte"
          inputClassName={`h-9 w-full border border-black/15 bg-white px-2 text-sm ${
            transportistaIdFiltroActivo.trim()
              ? "text-vialto-fire"
              : "text-vialto-charcoal"
          }`}
        />
      </ViajesListadoHeaderFiltro>
    </th>
    ),
    chofer: mostrarColumnaChofer && (
      <th scope="col" className={`${listadoTablaThClass} align-top`}>
        <ViajesListadoHeaderFiltro
          orden={ordenColumna("chofer")}
          title="Chofer"
          filterActive={!!choferIdFiltroActivo.trim()}
          filterSignature={choferIdFiltroActivo}
          valor={choferes.find((ch) => ch.id === choferIdFiltroActivo)?.nombre}
          onClear={() => aplicarFiltroColumnaChofer("")}
          minWidthClass="min-w-0"
        >
          <ChoferSearchSelect
            id="viajes-col-filtro-chofer"
            choferes={choferesFiltroColumna}
            value={choferIdFiltroActivo}
            onChange={(id) => aplicarFiltroColumnaChofer(id)}
            allowEmptyValue
            emptyListChoiceLabel="Todos"
            placeholderCerrado="Todos"
            disabled={listadoRefetching}
            aria-label="Filtrar listado por chofer"
            inputClassName={`h-9 w-full border border-black/15 bg-white px-2 text-sm ${
              choferIdFiltroActivo.trim()
                ? "text-vialto-fire"
                : "text-vialto-charcoal"
            }`}
          />
        </ViajesListadoHeaderFiltro>
      </th>
    ),
    etapa: mostrarColumnaEstado && (
      <th scope="col" className={`${listadoTablaThClass} align-top`}>
        <ViajesListadoHeaderFiltro
          title="Etapa"
          tituloVisible={
            <ViajesEtapaNombres
              {...etapaColumnasVisibles}
              ordenes={{
                etapa: ordenColumna("etapa"),
                factura: ordenColumna("facturacion"),
                liquidacion: ordenColumna("liquidacion"),
              }}
            />
          }
          embudoAlFinal
          filterActive={
            !!estadoFiltro.trim() ||
            !!facturacionFiltro.trim() ||
            !!liquidacionFiltro.trim() ||
            !!pagoTransportistaFiltro
          }
          filterSignature={`${estadoFiltro}|${facturacionFiltro}|${liquidacionFiltro}|${pagoTransportistaFiltro}`}
          valor={valorFiltroEtapa}
          onClear={quitarFiltroEtapa}
          minWidthClass="min-w-0"
          titleNoWrap
        >
          <div className="flex flex-col gap-2">
            {mostrarColumnaEtapa && (
              <label className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-vialto-steel">
                Etapa
                <select
                  value={estadoFiltro}
                  onChange={(e) => aplicarFiltroEstado(e.target.value)}
                  disabled={listadoRefetching}
                  className={`h-9 w-full border border-black/15 bg-white px-2 text-sm normal-case tracking-normal ${
                    estadoFiltro.trim()
                      ? "text-vialto-fire"
                      : "text-vialto-charcoal"
                  }`}
                >
                  <option value="">Todas</option>
                  {VIAJE_ETAPAS_TODAS.map((est) => (
                    <option
                      key={est}
                      value={est}
                      title={tooltipEtapaViaje(est)}
                    >
                      {etapaViajeLabel[est] ?? est}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {mostrarColumnaFactura && (
              <label className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-vialto-steel">
                Factura
                <select
                  value={facturacionFiltro}
                  onChange={(e) =>
                    aplicarFiltroFacturacion(e.target.value)
                  }
                  disabled={listadoRefetching}
                  className={`h-9 w-full border border-black/15 bg-white px-2 text-sm normal-case tracking-normal ${
                    facturacionFiltro.trim()
                      ? "text-vialto-fire"
                      : "text-vialto-charcoal"
                  }`}
                >
                  {opcionesFiltroFacturacion.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {mostrarColumnaLiquidacion && (
              <label className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-vialto-steel">
                Liquidación
                <select
                  value={liquidacionFiltro}
                  onChange={(e) =>
                    aplicarFiltroLiquidacion(e.target.value)
                  }
                  disabled={listadoRefetching}
                  className={`h-9 w-full border border-black/15 bg-white px-2 text-sm normal-case tracking-normal ${
                    liquidacionFiltro.trim()
                      ? "text-vialto-fire"
                      : "text-vialto-charcoal"
                  }`}
                >
                  {opcionesFiltroLiquidacion.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </ViajesListadoHeaderFiltro>
      </th>
    ),
    origenDestino: (
      <th scope="col" className={`${listadoTablaThClass} align-top`}>
        <ViajesListadoHeaderFiltro
          orden={ordenColumna("origen_destino")}
          title="Origen — Destino"
          filterActive={!!ubicacionFiltro.trim()}
          filterSignature={`${tipoUbicacionFiltro}|${paisUbicacionFiltro}|${ubicacionFiltro}`}
          valor={valorFiltroUbicacion}
          onClear={() => aplicarTipoUbicacionFiltro("")}
          minWidthClass="min-w-0"
        >
          <div className="flex flex-col gap-2">
            <select
              value={tipoUbicacionFiltro}
              onChange={(e) => {
                const v = e.target.value;
                aplicarTipoUbicacionFiltro(
                  v === "origen" || v === "destino" ? v : "",
                );
              }}
              disabled={listadoRefetching}
              className={`h-9 w-full border border-black/15 bg-white px-2 text-sm ${
                tipoUbicacionFiltro && ubicacionFiltro.trim()
                  ? "text-vialto-fire"
                  : "text-vialto-charcoal"
              }`}
              aria-label="Filtrar por ciudad en origen o en destino"
            >
              <option value="">Sin filtro por ubicación</option>
              <option value="origen">Origen</option>
              <option value="destino">Destino</option>
            </select>
            {tipoUbicacionFiltro ? (
              <div className="flex flex-col gap-1.5">
                <span className="text-[10px] font-[family-name:var(--font-ui)] uppercase tracking-[0.15em] text-vialto-steel">
                  País
                </span>
                <PaisUbicacionSelect
                  value={paisUbicacionFiltro}
                  onChange={(p) => aplicarPaisUbicacionFiltro(p)}
                  className="h-8 w-full border border-black/15 bg-white px-2 text-xs text-vialto-charcoal"
                  aria-label="País para buscar la ciudad del filtro"
                />
                <span className="text-[10px] font-[family-name:var(--font-ui)] uppercase tracking-[0.15em] text-vialto-steel">
                  Ciudad
                </span>
                <CiudadCombobox
                  pais={paisUbicacionFiltro}
                  value={ubicacionFiltro}
                  onChange={(next) =>
                    aplicarUbicacionCiudadSeleccion(next)
                  }
                  inputClassName={`h-9 w-full border border-black/15 bg-white px-2 text-sm ${
                    ubicacionFiltro.trim()
                      ? "text-vialto-fire"
                      : "text-vialto-charcoal"
                  }`}
                  disableBrowserAutocomplete
                  aria-label={
                    tipoUbicacionFiltro === "origen"
                      ? "Ciudad de origen (elegir de la lista)"
                      : "Ciudad de destino (elegir de la lista)"
                  }
                />
              </div>
            ) : null}
          </div>
        </ViajesListadoHeaderFiltro>
      </th>
    ),
    cargaDescarga: (
      <th scope="col" className={`${listadoTablaThClass} align-top`}>
        <ViajesListadoHeaderFiltro
          orden={ordenColumna("fecha_carga")}
          title="Fecha"
          filterActive={
            !!fechaDesdeFiltro.trim() || !!fechaHastaFiltro.trim()
          }
          filterSignature={`${tipoFechaFiltro}|${fechaDesdeFiltro}|${fechaHastaFiltro}`}
          valor={valorFiltroFecha}
          onClear={() => aplicarTipoFechaFiltro("")}
          minWidthClass="min-w-0"
        >
          <div className="flex flex-col gap-2">
            <select
              value={tipoFechaFiltro}
              onChange={(e) => {
                const v = e.target.value;
                aplicarTipoFechaFiltro(
                  v === "carga" || v === "descarga" ? v : "",
                );
              }}
              disabled={listadoRefetching}
              className={`h-9 w-full border border-black/15 bg-white px-2 text-sm ${
                tipoFechaFiltro &&
                (fechaDesdeFiltro.trim() || fechaHastaFiltro.trim())
                  ? "text-vialto-fire"
                  : "text-vialto-charcoal"
              }`}
              aria-label="Filtrar por fecha de carga o de descarga"
            >
              <option value="">Sin filtro por fecha</option>
              <option value="carga">Fecha de carga</option>
              <option value="descarga">Fecha de descarga</option>
            </select>
            {tipoFechaFiltro ? (
              <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-2">
                <label className="flex min-w-0 flex-1 flex-col gap-0.5 text-[10px] uppercase tracking-wider text-vialto-steel">
                  Desde
                  <input
                    type="date"
                    value={fechaDesdeFiltro}
                    onChange={(e) =>
                      aplicarFechaDesdeFiltro(e.target.value)
                    }
                    disabled={listadoRefetching}
                    className="h-9 w-full border border-black/15 bg-white px-2 text-sm"
                  />
                </label>
                <label className="flex min-w-0 flex-1 flex-col gap-0.5 text-[10px] uppercase tracking-wider text-vialto-steel">
                  Hasta
                  <input
                    type="date"
                    value={fechaHastaFiltro}
                    onChange={(e) =>
                      aplicarFechaHastaFiltro(e.target.value)
                    }
                    disabled={listadoRefetching}
                    className="h-9 w-full border border-black/15 bg-white px-2 text-sm"
                  />
                </label>
              </div>
            ) : null}
          </div>
        </ViajesListadoHeaderFiltro>
      </th>
    ),
    productos: mostrarColumnaProductos && (
      <th scope="col" className={`${listadoTablaThClass} align-top`}>
        <ViajesListadoHeaderFiltro
          orden={ordenColumna("productos")}
          title={productoLabelsTenant.plural}
          filterActive={!!filtrosRemitoCarga.producto.trim()}
          filterSignature={filtrosRemitoCarga.producto}
          onClear={() => aplicarFiltroRemitoCarga("producto", "")}
          minWidthClass="min-w-0"
        >
          <AutocompleteInput
            value={filtrosRemitoCarga.producto}
            onChange={(val) => aplicarFiltroRemitoCarga("producto", val)}
            onSearch={searchProducto}
            disabled={listadoRefetching}
            placeholder="Buscar carga o unidad..."
          />
        </ViajesListadoHeaderFiltro>
      </th>
    ),
    numeroContenedor: mostrarColumnaNumeroContenedor && (
      <th scope="col" className={`${listadoTablaThClass} align-top`}>
        <ViajesListadoHeaderFiltro
          orden={ordenColumna("numero_contenedor")}
          title="Contenedor"
          filterActive={!!filtrosRemitoCarga.numeroContenedor.trim()}
          filterSignature={filtrosRemitoCarga.numeroContenedor}
          onClear={() => aplicarFiltroRemitoCarga("numeroContenedor", "")}
          minWidthClass="min-w-0"
          titleNoWrap
        >
          <AutocompleteInput
            value={filtrosRemitoCarga.numeroContenedor}
            onChange={(val) => aplicarFiltroRemitoCarga("numeroContenedor", val)}
            onSearch={searchNumeroContenedor}
            disabled={listadoRefetching}
            placeholder="Buscar contenedor..."
          />
        </ViajesListadoHeaderFiltro>
      </th>
    ),
    despacho: mostrarColumnaDespacho && (
      <th scope="col" className={`${listadoTablaThClass} align-top`}>
        <ViajesListadoHeaderFiltro
          orden={ordenColumna("despacho")}
          title="Despacho"
          filterActive={!!filtrosRemitoCarga.despacho.trim()}
          filterSignature={filtrosRemitoCarga.despacho}
          onClear={() => aplicarFiltroRemitoCarga("despacho", "")}
          minWidthClass="min-w-0"
          titleNoWrap
        >
          <AutocompleteInput
            value={filtrosRemitoCarga.despacho}
            onChange={(val) => aplicarFiltroRemitoCarga("despacho", val)}
            onSearch={searchDespacho}
            disabled={listadoRefetching}
            placeholder="Buscar despacho..."
          />
        </ViajesListadoHeaderFiltro>
      </th>
    ),
    numeroRemito: mostrarColumnaNumeroRemito && (
      <th scope="col" className={`${listadoTablaThClass} align-top`}>
        <ViajesListadoHeaderFiltro
          orden={ordenColumna("numero_remito")}
          title="N° de remito"
          filterActive={!!filtrosRemitoCarga.numeroRemito.trim()}
          filterSignature={filtrosRemitoCarga.numeroRemito}
          onClear={() => aplicarFiltroRemitoCarga("numeroRemito", "")}
          minWidthClass="min-w-0"
          titleNoWrap
        >
          <AutocompleteInput
            value={filtrosRemitoCarga.numeroRemito}
            onChange={(val) => aplicarFiltroRemitoCarga("numeroRemito", val)}
            onSearch={searchNumeroRemito}
            disabled={listadoRefetching}
            placeholder="Buscar remito..."
          />
        </ViajesListadoHeaderFiltro>
      </th>
    ),
    remitoFisico: mostrarColumnaRemitoFisico && (
      <th scope="col" className={`${listadoTablaThClass} align-top`}>
        <ViajesListadoHeaderFiltro
          orden={ordenColumna("remito_fisico")}
          title="Remito físico"
          filterActive={!!filtrosRemitoCarga.remitoFisico.trim()}
          filterSignature={filtrosRemitoCarga.remitoFisico}
          valor={
            OPCIONES_FILTRO_REMITO_FISICO.find(
              (o) => o.value === filtrosRemitoCarga.remitoFisico,
            )?.label ?? null
          }
          onClear={() => aplicarFiltroRemitoCarga("remitoFisico", "")}
          minWidthClass="min-w-0"
          titleNoWrap
        >
          {renderSelectFiltroRemito(
            "remitoFisico",
            OPCIONES_FILTRO_REMITO_FISICO,
            "Filtrar por remito físico",
          )}
        </ViajesListadoHeaderFiltro>
      </th>
    ),
    escaneado: mostrarColumnaEscaneado && (
      <th scope="col" className={`${listadoTablaThClass} align-top`}>
        <ViajesListadoHeaderFiltro
          orden={ordenColumna("escaneado")}
          title="Escaneado"
          filterActive={!!filtrosRemitoCarga.escaneado.trim()}
          filterSignature={filtrosRemitoCarga.escaneado}
          valor={
            OPCIONES_FILTRO_ESCANEADO.find(
              (o) => o.value === filtrosRemitoCarga.escaneado,
            )?.label ?? null
          }
          onClear={() => aplicarFiltroRemitoCarga("escaneado", "")}
          minWidthClass="min-w-0"
          titleNoWrap
        >
          {renderSelectFiltroRemito(
            "escaneado",
            OPCIONES_FILTRO_ESCANEADO,
            "Filtrar por escaneado",
          )}
        </ViajesListadoHeaderFiltro>
      </th>
    ),
    observaciones: mostrarColumnaObservaciones && (
      <th scope="col" className={`${listadoTablaThClass} align-top`}>
        <ViajesListadoHeaderFiltro
          orden={ordenColumna("observaciones")}
          title="Observaciones"
          filterActive={!!observacionesFiltroActivo.trim()}
          filterSignature={observacionesFiltroActivo}
          onClear={() => aplicarFiltroColumnaObservaciones("")}
          minWidthClass="min-w-0"
        >
          <AutocompleteInput
            value={observacionesFiltroActivo}
            onChange={(val) => aplicarFiltroColumnaObservaciones(val)}
            onSearch={searchObservaciones}
            disabled={listadoRefetching}
            placeholder="Buscar observación..."
          />
        </ViajesListadoHeaderFiltro>
      </th>
    ),
  };

  // El admin de la empresa (o el superadmin operando sobre ella) puede cambiar el
  // orden de columnas desde la grilla; aplica a toda la empresa.
  const puedeOrdenarColumnas =
    platform || isOrgAdmin({ orgRole, publicMetadata: user?.publicMetadata });
  // Habilitadas = las que hoy tienen encabezado (misma visibilidad que la grilla).
  const columnasHabilitadasGrilla = new Set(
    ordenColumnas.filter((id) => Boolean(viajesHeaderColumnas[id])),
  );
  async function guardarOrdenColumnas(viajesColumnasOrden: string[]) {
    const orgId = tenantEfectivo?.clerkOrgId;
    if (!orgId) throw new Error("No se encontró la empresa.");
    await apiJson(
      `/api/tenants/${encodeURIComponent(orgId)}/viajes-columnas-orden`,
      () => getToken(),
      { method: "PATCH", body: JSON.stringify({ viajesColumnasOrden }) },
    );
    // Refresca el tenant cacheado (useCurrentTenant / useTenantPaisFijo usan esta key).
    await mutate(`/api/tenants/${encodeURIComponent(orgId)}`);
  }

  // ─── RENDER DE LA BARRA DE FILTROS ─────────────────────────────────────────
  const viajesListadoFiltros = (
    <>
      {mostrarColumnaIdSistema && (
        <ListadoFiltroCampo label="ID" active={!!numeroFiltroActivo.trim()}>
          <AutocompleteInput
            value={numeroFiltroActivo}
            onChange={(val) => aplicarFiltroColumnaNumero(val)}
            onSearch={searchNumero}
            disabled={listadoRefetching}
            placeholder="Buscar ID..."
            prefix="#"
          />
        </ListadoFiltroCampo>
      )}
      {mostrarColumnaIdPropio1 && (
        <ListadoFiltroCampo
          label={labelIdentificacionPersonalizadaViajes(currentTenant) ?? "CTG"}
          active={!!ctgFiltroActivo.trim()}
        >
          <AutocompleteInput
            value={ctgFiltroActivo}
            onChange={(val) => aplicarFiltroColumnaCTG(val)}
            onSearch={searchCtg}
            disabled={listadoRefetching}
            placeholder="Buscar valor..."
          />
        </ListadoFiltroCampo>
      )}
      {mostrarColumnaIdPropio2 && (
        <ListadoFiltroCampo
          label={idPropio2Label(currentTenant)}
          active={!!idPropio2FiltroActivo.trim()}
        >
          <AutocompleteInput
            value={idPropio2FiltroActivo}
            onChange={(val) => aplicarFiltroColumnaIdPropio2(val)}
            onSearch={searchIdPropio2}
            disabled={listadoRefetching}
            placeholder="Buscar valor..."
          />
        </ListadoFiltroCampo>
      )}
      {mostrarColumnaProductos && (
        <ListadoFiltroCampo
          label={productoLabelsTenant.plural}
          active={!!filtrosRemitoCarga.producto.trim()}
        >
          <AutocompleteInput
            value={filtrosRemitoCarga.producto}
            onChange={(val) => aplicarFiltroRemitoCarga("producto", val)}
            onSearch={searchProducto}
            disabled={listadoRefetching}
            placeholder="Buscar carga o unidad..."
          />
        </ListadoFiltroCampo>
      )}
      {mostrarColumnaNumeroContenedor && (
        <ListadoFiltroCampo
          label="Contenedor"
          active={!!filtrosRemitoCarga.numeroContenedor.trim()}
        >
          <AutocompleteInput
            value={filtrosRemitoCarga.numeroContenedor}
            onChange={(val) => aplicarFiltroRemitoCarga("numeroContenedor", val)}
            onSearch={searchNumeroContenedor}
            disabled={listadoRefetching}
            placeholder="Buscar contenedor..."
          />
        </ListadoFiltroCampo>
      )}
      {mostrarColumnaDespacho && (
        <ListadoFiltroCampo
          label="Despacho"
          active={!!filtrosRemitoCarga.despacho.trim()}
        >
          <AutocompleteInput
            value={filtrosRemitoCarga.despacho}
            onChange={(val) => aplicarFiltroRemitoCarga("despacho", val)}
            onSearch={searchDespacho}
            disabled={listadoRefetching}
            placeholder="Buscar despacho..."
          />
        </ListadoFiltroCampo>
      )}
      {mostrarColumnaNumeroRemito && (
        <ListadoFiltroCampo
          label="N° de remito"
          active={!!filtrosRemitoCarga.numeroRemito.trim()}
        >
          <AutocompleteInput
            value={filtrosRemitoCarga.numeroRemito}
            onChange={(val) => aplicarFiltroRemitoCarga("numeroRemito", val)}
            onSearch={searchNumeroRemito}
            disabled={listadoRefetching}
            placeholder="Buscar remito..."
          />
        </ListadoFiltroCampo>
      )}
      {mostrarColumnaRemitoFisico && (
        <ListadoFiltroCampo
          label="Remito físico"
          active={!!filtrosRemitoCarga.remitoFisico.trim()}
        >
          {renderSelectFiltroRemito(
            "remitoFisico",
            OPCIONES_FILTRO_REMITO_FISICO,
            "Filtrar por remito físico",
          )}
        </ListadoFiltroCampo>
      )}
      {mostrarColumnaEscaneado && (
        <ListadoFiltroCampo
          label="Escaneado"
          active={!!filtrosRemitoCarga.escaneado.trim()}
        >
          {renderSelectFiltroRemito(
            "escaneado",
            OPCIONES_FILTRO_ESCANEADO,
            "Filtrar por escaneado",
          )}
        </ListadoFiltroCampo>
      )}
      {mostrarColumnaObservaciones && (
        <ListadoFiltroCampo
          label="Observaciones"
          active={!!observacionesFiltroActivo.trim()}
        >
          <AutocompleteInput
            value={observacionesFiltroActivo}
            onChange={(val) => aplicarFiltroColumnaObservaciones(val)}
            onSearch={searchObservaciones}
            disabled={listadoRefetching}
            placeholder="Buscar observación..."
          />
        </ListadoFiltroCampo>
      )}
      <ListadoFiltroCampo label="Período" active={periodoFiltro !== "todos"}>
        <select
          value={periodoFiltro}
          onChange={(e) => {
            const v = e.target.value;
            if (v === "todos" || v === "desde_hoy" || v === "anteriores") {
              aplicarPeriodoFiltro(v);
            }
          }}
          disabled={listadoRefetching}
          className={`h-9 w-full border border-black/15 bg-white px-2 text-sm ${
            periodoFiltro !== "todos"
              ? "text-vialto-fire"
              : "text-vialto-charcoal"
          }`}
          aria-label="Filtrar por período respecto a hoy"
        >
          <option value="todos">Todos los viajes</option>
          <option value="desde_hoy">Desde hoy en adelante</option>
          <option value="anteriores">Solo anteriores a hoy</option>
        </select>
      </ListadoFiltroCampo>
      <ListadoFiltroCampo
        label="Cliente"
        active={!!clienteIdFiltroActivo.trim()}
      >
        <ClienteSearchSelect
          id="viajes-filtro-cliente"
          clientes={clientesFiltroColumna}
          value={clienteIdFiltroActivo}
          onChange={(id) => aplicarFiltroColumnaCliente(id)}
          allowEmptyValue
          emptyListChoiceLabel="Todos"
          placeholderCerrado="Todos"
          disabled={listadoRefetching}
          aria-label="Filtrar listado por cliente"
          inputClassName={`h-9 w-full border border-black/15 bg-white px-2 text-sm ${
            clienteIdFiltroActivo.trim()
              ? "text-vialto-fire"
              : "text-vialto-charcoal"
          }`}
        />
      </ListadoFiltroCampo>
      {mostrarColumnaTransporte && (
        <ListadoFiltroCampo
          label="Transporte"
          active={!!transportistaIdFiltroActivo.trim()}
        >
          <TransportistaSearchSelect
            id="viajes-filtro-transporte"
            incluirInactivos
            mostrarTipo={!hasLiquidoProductoArcaResuelto}
            tenantId={platform ? tid : undefined}
            transportistas={transportistasFiltroColumna}
            value={transportistaIdFiltroActivo}
            onChange={(id) => aplicarFiltroColumnaTransportista(id)}
            placeholderCerrado="Todos"
            emptyListChoiceLabel="Todos"
            disabled={listadoRefetching}
            aria-label="Filtrar listado por transporte"
            inputClassName={`h-9 w-full border border-black/15 bg-white px-2 text-sm ${
              transportistaIdFiltroActivo.trim()
                ? "text-vialto-fire"
                : "text-vialto-charcoal"
            }`}
          />
        </ListadoFiltroCampo>
      )}
      {mostrarColumnaChofer && (
        <ListadoFiltroCampo
          label="Chofer"
          active={!!choferIdFiltroActivo.trim()}
        >
          <ChoferSearchSelect
            id="viajes-filtro-chofer"
            choferes={choferesFiltroColumna}
            value={choferIdFiltroActivo}
            onChange={(id) => aplicarFiltroColumnaChofer(id)}
            allowEmptyValue
            emptyListChoiceLabel="Todos"
            placeholderCerrado="Todos"
            disabled={listadoRefetching}
            aria-label="Filtrar listado por chofer"
            inputClassName={`h-9 w-full border border-black/15 bg-white px-2 text-sm ${
              choferIdFiltroActivo.trim()
                ? "text-vialto-fire"
                : "text-vialto-charcoal"
            }`}
          />
        </ListadoFiltroCampo>
      )}
      <ListadoFiltroCampo label="Etapa" active={!!estadoFiltro.trim()}>
        <select
          value={estadoFiltro}
          onChange={(e) => aplicarFiltroEstado(e.target.value)}
          disabled={listadoRefetching}
          className={`h-9 w-full border border-black/15 bg-white px-2 text-sm ${
            estadoFiltro.trim() ? "text-vialto-fire" : "text-vialto-charcoal"
          }`}
          aria-label="Filtrar listado por etapa"
        >
          <option value="">TODOS</option>
          <option value="cancelado">CANCELADO</option>
          {VIAJE_ETAPAS_TODAS.filter((x) => x !== "cancelado").map((est) => (
            <option key={est} value={est} title={tooltipEtapaViaje(est)}>
              {etapaViajeLabel[est] ?? est}
            </option>
          ))}
        </select>
      </ListadoFiltroCampo>
      <ListadoFiltroCampo
        label="Origen — Destino"
        active={!!ubicacionFiltro.trim()}
      >
        <div className="flex flex-col gap-2">
          <select
            value={tipoUbicacionFiltro}
            onChange={(e) => {
              const v = e.target.value;
              aplicarTipoUbicacionFiltro(
                v === "origen" || v === "destino" ? v : "",
              );
            }}
            disabled={listadoRefetching}
            className={`h-9 w-full border border-black/15 bg-white px-2 text-sm ${
              tipoUbicacionFiltro && ubicacionFiltro.trim()
                ? "text-vialto-fire"
                : "text-vialto-charcoal"
            }`}
            aria-label="Filtrar por ciudad en origen o en destino"
          >
            <option value="">Sin filtro por ubicación</option>
            <option value="origen">Origen</option>
            <option value="destino">Destino</option>
          </select>
          {tipoUbicacionFiltro ? (
            <div className="flex flex-col gap-1.5">
              <span className="text-[10px] font-[family-name:var(--font-ui)] uppercase tracking-[0.15em] text-vialto-steel">
                País
              </span>
              <PaisUbicacionSelect
                value={paisUbicacionFiltro}
                onChange={(p) => aplicarPaisUbicacionFiltro(p)}
                className="h-8 w-full border border-black/15 bg-white px-2 text-xs text-vialto-charcoal"
                aria-label="País para buscar la ciudad del filtro"
              />
              <span className="text-[10px] font-[family-name:var(--font-ui)] uppercase tracking-[0.15em] text-vialto-steel">
                Ciudad
              </span>
              <CiudadCombobox
                pais={paisUbicacionFiltro}
                value={ubicacionFiltro}
                onChange={(next) => aplicarUbicacionCiudadSeleccion(next)}
                inputClassName={`h-9 w-full border border-black/15 bg-white px-2 text-sm ${
                  ubicacionFiltro.trim()
                    ? "text-vialto-fire"
                    : "text-vialto-charcoal"
                }`}
                disableBrowserAutocomplete
                aria-label={
                  tipoUbicacionFiltro === "origen"
                    ? "Ciudad de origen (elegir de la lista)"
                    : "Ciudad de destino (elegir de la lista)"
                }
              />
            </div>
          ) : null}
        </div>
      </ListadoFiltroCampo>
      <ListadoFiltroCampo
        label="Fecha"
        active={!!fechaDesdeFiltro.trim() || !!fechaHastaFiltro.trim()}
      >
        <div className="flex flex-col gap-2">
          <select
            value={tipoFechaFiltro}
            onChange={(e) => {
              const v = e.target.value;
              aplicarTipoFechaFiltro(
                v === "carga" || v === "descarga" ? v : "",
              );
            }}
            disabled={listadoRefetching}
            className={`h-9 w-full border border-black/15 bg-white px-2 text-sm ${
              tipoFechaFiltro &&
              (fechaDesdeFiltro.trim() || fechaHastaFiltro.trim())
                ? "text-vialto-fire"
                : "text-vialto-charcoal"
            }`}
            aria-label="Filtrar por fecha de carga o de descarga"
          >
            <option value="">Sin filtro por fecha</option>
            <option value="carga">Fecha de carga</option>
            <option value="descarga">Fecha de descarga</option>
          </select>
          {tipoFechaFiltro ? (
            <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-2">
              <label className="flex min-w-0 flex-1 flex-col gap-0.5 text-[10px] uppercase tracking-wider text-vialto-steel">
                Desde
                <input
                  type="date"
                  value={fechaDesdeFiltro}
                  onChange={(e) => aplicarFechaDesdeFiltro(e.target.value)}
                  disabled={listadoRefetching}
                  className="h-9 w-full border border-black/15 bg-white px-2 text-sm"
                />
              </label>
              <label className="flex min-w-0 flex-1 flex-col gap-0.5 text-[10px] uppercase tracking-wider text-vialto-steel">
                Hasta
                <input
                  type="date"
                  value={fechaHastaFiltro}
                  onChange={(e) => aplicarFechaHastaFiltro(e.target.value)}
                  disabled={listadoRefetching}
                  className="h-9 w-full border border-black/15 bg-white px-2 text-sm"
                />
              </label>
            </div>
          ) : null}
        </div>
      </ListadoFiltroCampo>
    </>
  );

  const filtroRapidoContent = (
    <>
      {/* Visible desde el principio: mientras cuenta, los chips dicen "Contando registros…". */}
      {(!platform || !!tid) && (
        <div className="min-w-0">
          <ViajesResumenFiltros
            resumen={resumen}
            facturacionFiltro={facturacionFiltro}
            liquidacionFiltro={liquidacionFiltro}
            pagoTransportistaFiltro={pagoTransportistaFiltro}
            onFiltroFacturacion={aplicarFiltroFacturacion}
            onFiltroLiquidacion={aplicarFiltroLiquidacion}
            onFiltroPago={aplicarFiltroPagoTransportista}
            mostrarFiltroFacturacion={mostrarColumnaFactura}
            mostrarFiltroPago={mostrarPagosTransportista}
            mostrarFiltroLiquidacion={mostrarColumnaLiquidacion}
          />
        </div>
      )}

    </>
  );

  return (
    // Label de "Producto" de la empresa (también la elegida por superadmin) para los modales de abajo.
    <ProductoLabelsProvider tenant={tenantEfectivo}>
    <div className="w-full">
      {visorAdjunto}
      {filtroRapidoPortalTarget
        ? createPortal(filtroRapidoContent, filtroRapidoPortalTarget)
        : null}
      {/* Título + filtros rápidos a la izquierda; acciones a la derecha, en la misma línea. */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        {!embeddedInSuperadmin && (
          <h1 className="font-[family-name:var(--font-display)] text-3xl sm:text-4xl tracking-wide text-vialto-charcoal">
            Viajes
            <AyudaPagina id="viajes" />
          </h1>
        )}

        {!filtroRapidoPortalTarget && filtroRapidoContent}

        <BuscadorListado
          valor={filtrosRemitoCarga.q}
          onBuscar={(t) => aplicarFiltroRemitoCarga("q", t)}
          placeholder="Buscar cliente, ciudad, n° de viaje…"
          className="w-full sm:w-72"
        />
        {hayFiltrosColumnasActivos && (
          <LimpiarFiltrosButton
            onClick={limpiarFiltrosColumnas}
            disabled={listadoRefetching}
            cantidad={cantidadFiltrosColumnasActivos}
            soloDesktop
          />
        )}

        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
          <ImportarExportarMenu
            importarTo={puedeImportar ? "/importar?volverA=/viajes" : undefined}
            onExportar={() => setExportModalOpen(true)}
            exportarDisabled={listadoRefetching || !meta?.total || meta.total === 0}
            exportando={exportandoExcel}
          />

          <ViajesOrdenamientoMenu
            sortBy={sortBy}
            sortDir={sortDir}
            disabled={listadoRefetching}
            onChange={aplicarOrdenamiento}
            labels={labelsOrdenColumna}
          />

          {operaViajes && (
            <Link
              to={
                platform
                  ? `/viajes/nuevo?tenantId=${encodeURIComponent(tid)}`
                  : "/viajes/nuevo"
              }
              className="inline-flex h-10 items-center px-4 bg-vialto-charcoal text-white text-sm uppercase tracking-wider hover:bg-vialto-graphite"
            >
              Crear viaje
            </Link>
          )}
        </div>
      </div>

      {error && !viajeEditor.editingId && (
        <p
          role="alert"
          className="mt-4 text-sm text-red-800 bg-red-50 border border-red-200 rounded px-3 py-2"
        >
          {error}
        </p>
      )}

      {mostrarColumnaSeleccionLote && idsSeleccionLote.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded border border-black/10 bg-white px-4 py-3 shadow-sm">
          <p className="text-sm text-vialto-steel">
            <span className="font-medium text-vialto-charcoal">
              {idsSeleccionLote.length}
            </span>{" "}
            viaje{idsSeleccionLote.length !== 1 ? "s" : ""} seleccionado
            {idsSeleccionLote.length !== 1 ? "s" : ""}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {cantidadFacturarLote > 0 && (
              <button
                type="button"
                onClick={facturarSeleccionMultiple}
                className="inline-flex h-10 items-center px-5 bg-vialto-charcoal text-white text-sm uppercase tracking-wider hover:bg-vialto-graphite"
              >
                Facturar
                {loteLiquidarActivo ? ` (${cantidadFacturarLote})` : ""}
              </button>
            )}
            {cantidadLiquidarLote > 0 && (
              <button
                type="button"
                onClick={liquidarSeleccionMultiple}
                className="inline-flex h-10 items-center px-5 bg-vialto-charcoal text-white text-sm uppercase tracking-wider hover:bg-vialto-graphite"
              >
                Liquidar
                {loteFacturarActivo ? ` (${cantidadLiquidarLote})` : ""}
              </button>
            )}
          </div>
        </div>
      )}

      {/* GRILLA DE VIAJES PRINCIPAL */}
      <ListadoDatos
        className="mt-8"
        columns={[]}
        rows={mostrarCargandoListado ? null : (rows ?? [])}
        rowKey={(v) => v.id}
        emptyMessage="Todavía no hay viajes cargados."
        loadingMessage="Cargando viajes…"
        tableColSpan={tableColSpan}
        filters={viajesListadoFiltros}
        activeFilterCount={cantidadFiltrosColumnasActivos}
        onClearFilters={limpiarFiltrosColumnas}
        clearFiltersDisabled={listadoRefetching}
        filtersTitle="Filtrar viajes"
        tableHead={
          <tr className={listadoTablaHeadRowClass}>
            {mostrarColumnaSeleccionLote && (
              <th className="px-2 py-2.5 w-10 text-center align-middle">
                <span className="sr-only">
                  Seleccionar para facturar o liquidar en lote
                </span>
                {elegiblesEnPagina.length > 0 ? (
                  <input
                    type="checkbox"
                    checked={todosElegiblesMarcados}
                    onChange={toggleSeleccionarTodosEnPagina}
                    className="accent-vialto-charcoal"
                    title="Marcar o desmarcar todos los viajes seleccionables en esta página"
                    aria-label="Marcar o desmarcar todos los viajes seleccionables en esta página"
                  />
                ) : null}
              </th>
            )}
            {ordenColumnas.map((id) => (
              <Fragment key={id}>{viajesHeaderColumnas[id]}</Fragment>
            ))}
            <th scope="col" className={`${listadoTablaThClass} ${listadoTablaFijaDerThClass} text-right`}>
              <span className="inline-flex items-center justify-end gap-1.5">
                {puedeOrdenarColumnas && (
                  <button
                    type="button"
                    onClick={() => setOrdenColumnasAbierto(true)}
                    className="rounded p-0.5 text-vialto-steel/50 transition-colors hover:text-vialto-charcoal"
                    title="Ordenar columnas"
                    aria-label="Ordenar columnas"
                  >
                    <Columns3 className="h-3.5 w-3.5" aria-hidden />
                  </button>
                )}
                Acciones
              </span>
            </th>
          </tr>
        }
        renderTableRow={(v) => {
          const clip = clipDocumentosViaje(v);
          const clientesRuta = clientesRutaListadoViaje(v, clientes);
          const nombreCliente = clientesRuta[0].nombre;
          const nombreTransp = nombreTransportistaExternoListadoViaje(
            v,
            transportistas,
          );
          const nombreTranspEfectivo = nombreTransportistaEfectivoListadoViaje(
            v,
            transportistas,
          );
          const nombreChofer = nombreChoferListadoViaje(v, choferes);
          const cargaTexto = mostrarColumnaProductos
            ? nombresProductosViaje(v, opcionesCargaGrilla).join(", ")
            : "";
          const celdas: Record<ViajeColumnaId, ReactNode> = {
            idSistema: mostrarColumnaIdSistema && (
              <td className="h-8 px-3 py-1 text-vialto-steel tabular-nums">
                <span className="flex items-center gap-1.5">
                  {/* IDs: se truncan por el principio, lo que distingue es el final. */}
                  <TruncarInicio className="max-w-[6ch]" title={`#${v.numero}`}>
                    #{v.numero}
                  </TruncarInicio>
                  {idColumnaConClip === "idSistema" && clip}
                </span>
              </td>
            ),
            idPropio1: mostrarColumnaIdPropio1 && (
              <td className="h-8 px-3 py-1 text-vialto-steel tabular-nums">
                <span className="flex items-center gap-1.5">
                  <TruncarInicio>
                    {v.numeroIdentificacionPersonalizado?.trim() || "—"}
                  </TruncarInicio>
                  {idColumnaConClip === "idPropio1" && clip}
                </span>
              </td>
            ),
            idPropio2: mostrarColumnaIdPropio2 && (
              <td className="h-8 px-3 py-1 text-vialto-steel tabular-nums">
                <span className="flex items-center gap-1.5">
                  <TruncarInicio>
                    {v.idPropio2?.trim() || "—"}
                  </TruncarInicio>
                  {idColumnaConClip === "idPropio2" && clip}
                </span>
              </td>
            ),
            cliente: (
              <td className="h-8 px-3 py-1 text-vialto-charcoal">
                <div
                  className="flex min-w-0 max-w-[9rem] items-center gap-1"
                  title={clientesRuta.map((c) => c.nombre).join(", ")}
                >
                  <span className="truncate font-medium">{nombreCliente}</span>
                  {clientesRuta.length > 1 && (
                    <span className="shrink-0 rounded-sm bg-vialto-fire/10 px-1 text-[11px] text-vialto-fire">
                      +{clientesRuta.length - 1}
                    </span>
                  )}
                </div>
              </td>
            ),
            transporte: mostrarColumnaTransporte && (
            <td className="h-8 px-3 py-1 text-vialto-steel">
              <div className="flex min-w-0 max-w-[12rem] items-center gap-1">
                <span className="truncate" title={nombreTransp}>
                  {nombreTransp}
                </span>
                {nombreTranspEfectivo && (
                  <span
                    className="shrink-0 text-vialto-steel/70"
                    title={`Ejecuta: ${nombreTranspEfectivo}`}
                    aria-label={`Ejecuta: ${nombreTranspEfectivo}`}
                  >
                    <CornerDownRight className="h-3.5 w-3.5" aria-hidden />
                  </span>
                )}
              </div>
            </td>
            ),
            chofer: mostrarColumnaChofer && (
              <td className="h-8 px-3 py-1 text-vialto-steel">
                <span className="block max-w-[9rem] truncate" title={nombreChofer}>
                  {nombreChofer}
                </span>
              </td>
            ),
            etapa: mostrarColumnaEstado && (() => {
              return (
                <td className="h-8 px-3 py-1" onClick={(e) => e.stopPropagation()}>
                  {/* Mismo espacio que los nombres de ViajesEtapaNombres, para que queden alineados. */}
                  <div className={`flex items-center ${ETAPA_GAP_CLASS}`}>
                    {mostrarColumnaEtapa && (
                      <ViajeEtapaSelectorPopover
                        viaje={v}
                        esAdmin={esAdmin}
                        onCambiarEtapa={(nuevaEtapa) =>
                          handleCambiarEtapaViaje(v, nuevaEtapa)
                        }
                      />
                    )}
                    {mostrarColumnaValorizacion && v.etapa?.toLowerCase() !== "cancelado" && (
                      <ViajeValorizacionIndicador
                        valorizacion={evaluarValorizacionViaje(v)}
                      />
                    )}
                    {v.etapa?.toLowerCase() !== "cancelado" && (
                      <>
                        {mostrarColumnaFactura && (
                          <ViajeFacturacionIndicador
                            viaje={v}
                            idPropio2Habilitado={idPropio2Habilitado(currentTenant)}
                            idPropio2Label={idPropio2Label(currentTenant)}
                            tenantId={platform ? tid : undefined}
                            variante="icono"
                            onClickOverride={
                              (v.clientesViaje ?? []).length > 0
                                ? () => openVerFacturaFlow(v)
                                : undefined
                            }
                            onFacturar={
                              puedeFacturarDesdeGrilla
                                ? () => facturarViaje(v, undefined)
                                : undefined
                            }
                          />
                        )}
                        {mostrarColumnaLiquidacion &&
                          (hasLiquidacionesResuelto ? (
                            <ViajeLiquidacionIndicador
                              viaje={v}
                              idPropio2Habilitado={idPropio2Habilitado(currentTenant)}
                              idPropio2Label={idPropio2Label(currentTenant)}
                              tenantId={platform ? tid : undefined}
                              hasArca={hasLiquidoProductoArcaResuelto}
                              onRegistrarPago={operaViajes ? () => setRegistrarPagoViaje(v) : undefined}
                              onLiquidar={
                                puedeLiquidarDesdeGrilla ? () => liquidarViaje(v) : undefined
                              }
                              onEmitir={
                                operaLiquidaciones && hasLiquidoProductoArcaResuelto
                                  ? (liq) => setEmitirLiquidacion(liq)
                                  : undefined
                              }
                              variante="icono"
                            />
                          ) : (
                            <ViajePagoTransportistaIndicador
                              viaje={v}
                              onClick={() => setRegistrarPagoViaje(v)}
                              variante="icono"
                            />
                          ))}
                      </>
                    )}
                  </div>
                </td>
              );
            })(),
            origenDestino: (
              <td className="h-8 px-3 py-1">
                <ViajeOrigenDestinoLinea
                  origen={v.origen}
                  destino={v.destino}
                  destinosViaje={v.destinosViaje}
                  compacto
                  className="max-w-[11rem]"
                />
              </td>
            ),
            cargaDescarga: (
              <td className="h-8 px-3 py-1 text-vialto-steel tabular-nums">
                <div
                  className="max-w-[6.5rem] truncate"
                  title={
                    v.fechaDescarga
                      ? `Carga: ${formatIsoFechaHoraListadoEsAr(v.fechaCarga)}\nDescarga: ${formatIsoFechaHoraListadoEsAr(v.fechaDescarga)}`
                      : `Carga: ${formatIsoFechaHoraListadoEsAr(v.fechaCarga)}`
                  }
                >
                  <span
                    className={
                      ordenResaltaFechaCarga ? "font-medium text-vialto-charcoal" : ""
                    }
                  >
                    {/* Con una sola fecha hay lugar para el año (dd/mm/aa). */}
                    {formatIsoFechaCortaListadoEsAr(v.fechaCarga, {
                      conAnio: !v.fechaDescarga,
                    })}
                  </span>
                  {v.fechaDescarga && (
                    <>
                      <span className="mx-1 text-vialto-steel/75" aria-hidden>
                        →
                      </span>
                      <span
                        className={
                          ordenResaltaFechaDescarga
                            ? "font-medium text-vialto-charcoal"
                            : ""
                        }
                      >
                        {formatIsoFechaCortaListadoEsAr(v.fechaDescarga)}
                      </span>
                    </>
                  )}
                </div>
              </td>
            ),
            productos: mostrarColumnaProductos && (
              <td className="h-8 px-3 py-1 text-vialto-steel">
                <span
                  className="block max-w-[14rem] truncate"
                  title={cargaTexto || undefined}
                >
                  {cargaTexto || "—"}
                </span>
              </td>
            ),
            numeroContenedor: mostrarColumnaNumeroContenedor && (
              <td className="h-8 px-3 py-1 text-vialto-steel tabular-nums">
                <span
                  className="block max-w-[11rem] truncate"
                  title={v.numeroContenedor?.trim() || undefined}
                >
                  {v.numeroContenedor?.trim() || "—"}
                </span>
              </td>
            ),
            despacho: mostrarColumnaDespacho && (
              <td className="h-8 px-3 py-1 text-vialto-steel tabular-nums">
                <span
                  className="block max-w-[11rem] truncate"
                  title={v.despacho?.trim() || undefined}
                >
                  {v.despacho?.trim() || "—"}
                </span>
              </td>
            ),
            numeroRemito: mostrarColumnaNumeroRemito && (
              <td className="h-8 px-3 py-1 text-vialto-steel tabular-nums">
                <span
                  className="block max-w-[12rem] truncate"
                  title={v.numeroRemito?.trim() || undefined}
                >
                  {v.numeroRemito?.trim() || "—"}
                </span>
              </td>
            ),
            remitoFisico: mostrarColumnaRemitoFisico && (
              <td className="h-8 px-3 py-1 text-vialto-steel whitespace-nowrap">
                {etiquetaRemitoFisico(v.remitoFisico) ?? "—"}
              </td>
            ),
            escaneado: mostrarColumnaEscaneado && (
              <td className="h-8 px-3 py-1 text-vialto-steel whitespace-nowrap">
                {etiquetaEscaneado(v.escaneado) ?? "—"}
              </td>
            ),
            observaciones: mostrarColumnaObservaciones && (
              <td className="h-8 px-3 py-1 text-vialto-steel">
                {v.observaciones?.trim() ? (
                  <span
                    className="block max-w-[14rem] truncate"
                    title={v.observaciones.trim()}
                  >
                    {v.observaciones.trim()}
                  </span>
                ) : null}
              </td>
            ),
          };
          return (
            <tr
              key={v.id}
              className={`${listadoTablaBodyRowClass} cursor-pointer`}
              onClick={() => setAccionesAbiertoViajeId(v.id)}
            >
              {mostrarColumnaSeleccionLote && (
                <td
                  className="h-8 px-2 py-1 align-middle text-center"
                  onClick={(e) => e.stopPropagation()}
                >
                  {esElegibleLote(v) ? (
                    <input
                      type="checkbox"
                      checked={idsSeleccionLote.includes(v.id)}
                      onChange={() => toggleSeleccionLote(v)}
                      className="accent-vialto-charcoal"
                      aria-label={`Incluir viaje ${numeroVisibleViaje(v)} en la selección en lote`}
                    />
                  ) : null}
                </td>
              )}
              {ordenColumnas.map((id) => (
                <Fragment key={id}>{celdas[id]}</Fragment>
              ))}
              <td
                className={`px-3 py-0 align-middle text-right ${listadoTablaFijaDerTdClass}`}
                onClick={(e) => e.stopPropagation()}
              >
                <ViajeAccionesMenu
                  viaje={v}
                  hasFacturasArca={hasFacturasArca}
                  hasLiquidoProductoArca={hasLiquidoProductoArca}
                  hasExportacionActiva={Boolean(
                    currentTenant?.habilitarExportacionPautMicCrt,
                  )}
                  open={accionesAbiertoViajeId === v.id}
                  onOpenChange={(o) =>
                    setAccionesAbiertoViajeId(o ? v.id : null)
                  }
                  onVer={() => setViewingViaje(v)}
                  onCopiar={() => handleCopiarViaje(v)}
                  onAgregarGasto={() => setAgregarGastoViaje(v)}
                  onRegistrarPago={operaViajes ? () => setRegistrarPagoViaje(v) : undefined}
                  onFacturar={
                    puedeFacturarDesdeGrilla
                      ? () => facturarViaje(v, undefined)
                      : undefined
                  }
                  onLiquidar={
                    puedeLiquidarDesdeGrilla ? () => liquidarViaje(v) : undefined
                  }
                  onExportar={() => setExportarViaje(v)}
                  onVerFactura={
                    v.facturaId ||
                    (v.clientesViaje &&
                      v.clientesViaje.some((c) => c.facturaId))
                      ? () => openVerFacturaFlow(v)
                      : undefined
                  }
                  onVerLiquidacion={
                    liquidacionElegidaDeViaje(v)
                      ? () => abrirLiquidacionEnContexto(v)
                      : undefined
                  }
                  onReintentarFactura={(() => {
                    if (!puedeFacturarDesdeGrilla) return undefined;
                    const id = facturaIdConErrorDeViaje(v);
                    return id ? () => abrirEmisionFactura(id) : undefined;
                  })()}
                  onReintentarLiquidacion={(() => {
                    const id = liquidacionIdConErrorDeViaje(v);
                    return id
                      ? () => abrirEmisionLiquidacion(id)
                      : undefined;
                  })()}
                  onContinuarFactura={(() => {
                    if (!puedeFacturarDesdeGrilla) return undefined;
                    const id = facturaBorradorIdDeViaje(v);
                    return id ? () => abrirEmisionFactura(id) : undefined;
                  })()}
                  onContinuarLiquidacion={(() => {
                    const id = liquidacionBorradorIdDeViaje(v);
                    return id
                      ? () => abrirEmisionLiquidacion(id)
                      : undefined;
                  })()}
                  onEliminar={() => requestDeleteViaje(v)}
                  onAgregarDocumento={
                    puedeEditarDocumentos ? () => setAgregarDocViaje(v) : undefined
                  }
                />
              </td>
            </tr>
          );
        }}
        renderMobileCard={(v) => {
          const clientesRuta = clientesRutaListadoViaje(v, clientes);
          const nombreCliente = clientesRuta[0].nombre;
          const nombreTransp = nombreTransportistaExternoListadoViaje(
            v,
            transportistas,
          );
          const nombreTranspEfectivo = nombreTransportistaEfectivoListadoViaje(
            v,
            transportistas,
          );
          const nombreChofer = nombreChoferListadoViaje(v, choferes);
          const transporteValue = (
            <>
              <span className="block truncate" title={nombreTransp}>
                {nombreTransp}
              </span>
              {nombreTranspEfectivo && (
                <span
                  className="block truncate text-[11px] text-vialto-steel/70"
                  title={`Ejecuta: ${nombreTranspEfectivo}`}
                >
                  Ejecuta: {nombreTranspEfectivo}
                </span>
              )}
            </>
          );
          const estadoValue = (
            <div
              className="flex w-full flex-col gap-0.5"
              onClick={(e) => e.stopPropagation()}
            >
              {mostrarColumnaEtapa && (
                <ViajeEtapaSelectorPopover
                  viaje={v}
                  esAdmin={esAdmin}
                  variante="badge"
                  onCambiarEtapa={(nuevaEtapa) =>
                    handleCambiarEtapaViaje(v, nuevaEtapa)
                  }
                />
              )}
              {v.etapa?.toLowerCase() !== "cancelado" && (
                <>
                  {mostrarColumnaFactura && (
                    <ViajeFacturacionIndicador
                      viaje={v}
                      idPropio2Habilitado={idPropio2Habilitado(currentTenant)}
                      idPropio2Label={idPropio2Label(currentTenant)}
                      tenantId={platform ? tid : undefined}
                      fullWidth
                      onClickOverride={
                        (v.clientesViaje ?? []).length > 0
                          ? () => openVerFacturaFlow(v)
                          : undefined
                      }
                      onFacturar={
                        puedeFacturarDesdeGrilla
                          ? () => facturarViaje(v, undefined)
                          : undefined
                      }
                    />
                  )}
                  {isViajeFieldVisible("detalle_viaje", "liquidacionEstado") && (
                    hasLiquidacionesResuelto ? (
                      <ViajeLiquidacionIndicador
                        viaje={v}
                        idPropio2Habilitado={idPropio2Habilitado(currentTenant)}
                        idPropio2Label={idPropio2Label(currentTenant)}
                        tenantId={platform ? tid : undefined}
                        hasArca={hasLiquidoProductoArcaResuelto}
                        onRegistrarPago={operaViajes ? () => setRegistrarPagoViaje(v) : undefined}
                        onLiquidar={
                          puedeLiquidarDesdeGrilla ? () => liquidarViaje(v) : undefined
                        }
                        onEmitir={
                          operaLiquidaciones && hasLiquidoProductoArcaResuelto
                            ? (liq) => setEmitirLiquidacion(liq)
                            : undefined
                        }
                      />
                    ) : (
                      <ViajePagoTransportistaIndicador
                        viaje={v}
                        onClick={() => setRegistrarPagoViaje(v)}
                      />
                    )
                  )}
                </>
              )}
            </div>
          );
          const camposMobile: Record<ViajeColumnaId, ListadoCardCampo[]> = {
            cliente: [], // va como `primary` de la tarjeta
            idSistema: mostrarColumnaIdSistema
              ? [{ label: "ID sistema", value: `#${v.numero}` }]
              : [],
            idPropio1: mostrarColumnaIdPropio1
              ? [
                  {
                    label: labelIdentificacionPersonalizadaViajes(currentTenant),
                    value: v.numeroIdentificacionPersonalizado?.trim() || "—",
                  },
                ]
              : [],
            idPropio2: mostrarColumnaIdPropio2
              ? [
                  {
                    label: idPropio2Label(currentTenant),
                    value: v.idPropio2?.trim() || "—",
                  },
                ]
              : [],
            transporte: mostrarColumnaTransporte
              ? [{ label: "Transporte", value: transporteValue }]
              : [],
            chofer: mostrarColumnaChofer
              ? [{ label: "Chofer", value: nombreChofer }]
              : [],
            etapa: mostrarColumnaEstado
              ? [{ label: "Etapa", value: estadoValue }]
              : [],
            origenDestino: [{
              label: "Origen — Destino",
              value: (
                <>
                  <ViajeOrigenDestinoLinea
                    origen={v.origen}
                    destino={v.destino}
                    destinosViaje={v.destinosViaje}
                  />
                  {clientesRuta.length > 1 && (
                    <span className="mt-0.5 block text-[11px] text-vialto-fire">
                      +{clientesRuta.length - 1} más
                    </span>
                  )}
                </>
              ),
            }],
            cargaDescarga: [{
              label: "Fecha",
              value: (
                <div className="flex flex-col gap-0.5 tabular-nums">
                  <span
                    className={
                      ordenResaltaFechaCarga
                        ? "font-medium text-vialto-charcoal"
                        : undefined
                    }
                    title={v.fechaCarga ?? undefined}
                  >
                    {formatIsoFechaHoraListadoEsAr(v.fechaCarga)}
                  </span>
                  <span
                    className={
                      ordenResaltaFechaDescarga
                        ? "text-xs font-medium text-vialto-charcoal"
                        : "text-xs text-vialto-steel/90"
                    }
                    title={v.fechaDescarga ?? undefined}
                  >
                    {formatIsoFechaHoraListadoEsAr(v.fechaDescarga)}
                  </span>
                </div>
              ),
            }],
            productos: mostrarColumnaProductos
              ? [
                  {
                    label: productoLabelsTenant.plural,
                    value:
                      nombresProductosViaje(v, opcionesCargaGrilla).join(
                        ", ",
                      ) || "—",
                  },
                ]
              : [],
            numeroContenedor:
              mostrarColumnaNumeroContenedor && v.numeroContenedor?.trim()
                ? [
                    {
                      label: "Contenedor",
                      value: v.numeroContenedor.trim(),
                    },
                  ]
                : [],
            despacho:
              mostrarColumnaDespacho && v.despacho?.trim()
                ? [{ label: "Despacho", value: v.despacho.trim() }]
                : [],
            numeroRemito:
              mostrarColumnaNumeroRemito && v.numeroRemito?.trim()
                ? [{ label: "N° de remito", value: v.numeroRemito.trim() }]
                : [],
            remitoFisico:
              mostrarColumnaRemitoFisico && etiquetaRemitoFisico(v.remitoFisico)
                ? [
                    {
                      label: "Remito físico",
                      value: etiquetaRemitoFisico(v.remitoFisico),
                    },
                  ]
                : [],
            escaneado:
              mostrarColumnaEscaneado && etiquetaEscaneado(v.escaneado)
                ? [
                    {
                      label: "Escaneado",
                      value: etiquetaEscaneado(v.escaneado),
                    },
                  ]
                : [],
            observaciones:
              mostrarColumnaObservaciones && v.observaciones?.trim()
                ? [
                    {
                      label: "Observaciones",
                      value: v.observaciones.trim(),
                    },
                  ]
                : [],
          };
          return (
            <ListadoCard
              onClick={() => setAccionesAbiertoViajeId(v.id)}
              primary={
                <div className="flex items-start gap-2">
                  {mostrarColumnaSeleccionLote && esElegibleLote(v) ? (
                    <input
                      type="checkbox"
                      checked={idsSeleccionLote.includes(v.id)}
                      onChange={() => toggleSeleccionLote(v)}
                      onClick={(e) => e.stopPropagation()}
                      className="mt-1 accent-vialto-charcoal"
                      aria-label={`Incluir viaje ${numeroVisibleViaje(v)} en la selección en lote`}
                    />
                  ) : null}
                  <span className="min-w-0">
                    <span
                      className="block truncate font-medium"
                      title={clientesRuta.map((c) => c.nombre).join(", ")}
                    >
                      {nombreCliente}
                    </span>
                    {clientesRuta.length > 1 && (
                      <span className="block text-[11px] text-vialto-fire">
                        +{clientesRuta.length - 1} más
                      </span>
                    )}
                  </span>
                </div>
              }
              fields={ordenColumnas.flatMap((id) => camposMobile[id])}
              actions={
                <ViajeAccionesMenu
                  viaje={v}
                  hasFacturasArca={hasFacturasArca}
                  hasLiquidoProductoArca={hasLiquidoProductoArca}
                  hasExportacionActiva={Boolean(
                    currentTenant?.habilitarExportacionPautMicCrt,
                  )}
                  open={accionesAbiertoViajeId === v.id}
                  onOpenChange={(o) =>
                    setAccionesAbiertoViajeId(o ? v.id : null)
                  }
                  onVer={() => setViewingViaje(v)}
                  onCopiar={() => handleCopiarViaje(v)}
                  onAgregarGasto={() => setAgregarGastoViaje(v)}
                  onRegistrarPago={operaViajes ? () => setRegistrarPagoViaje(v) : undefined}
                  onFacturar={
                    puedeFacturarDesdeGrilla
                      ? () => facturarViaje(v, undefined)
                      : undefined
                  }
                  onLiquidar={
                    puedeLiquidarDesdeGrilla ? () => liquidarViaje(v) : undefined
                  }
                  onExportar={() => setExportarViaje(v)}
                  onVerFactura={
                    v.facturaId ||
                    (v.clientesViaje &&
                      v.clientesViaje.some((c) => c.facturaId))
                      ? () => openVerFacturaFlow(v)
                      : undefined
                  }
                  onVerLiquidacion={
                    liquidacionElegidaDeViaje(v)
                      ? () => abrirLiquidacionEnContexto(v)
                      : undefined
                  }
                  onReintentarFactura={(() => {
                    if (!puedeFacturarDesdeGrilla) return undefined;
                    const id = facturaIdConErrorDeViaje(v);
                    return id ? () => abrirEmisionFactura(id) : undefined;
                  })()}
                  onReintentarLiquidacion={(() => {
                    const id = liquidacionIdConErrorDeViaje(v);
                    return id
                      ? () => abrirEmisionLiquidacion(id)
                      : undefined;
                  })()}
                  onContinuarFactura={(() => {
                    if (!puedeFacturarDesdeGrilla) return undefined;
                    const id = facturaBorradorIdDeViaje(v);
                    return id ? () => abrirEmisionFactura(id) : undefined;
                  })()}
                  onContinuarLiquidacion={(() => {
                    const id = liquidacionBorradorIdDeViaje(v);
                    return id
                      ? () => abrirEmisionLiquidacion(id)
                      : undefined;
                  })()}
                  onEliminar={() => requestDeleteViaje(v)}
                  onAgregarDocumento={
                    puedeEditarDocumentos ? () => setAgregarDocViaje(v) : undefined
                  }
                />
              }
            />
          );
        }}
      />

      {meta && (
        <ListadoPagination
          meta={meta}
          pageSize={pageSize}
          onPageChange={(newPage) => {
            setListadoRefetching(true);
            setPage(newPage);
            setListadoQueryVersion((v) => v + 1); //
          }}
          onPageSizeChange={(newPageSize) => {
            setListadoRefetching(true);
            setPageSize(newPageSize);
            setPage(1);
            setListadoQueryVersion((v) => v + 1); //
          }}
        />
      )}

      {agregarDocViaje && (
        <AgregarDocumentoViajeModal
          viaje={agregarDocViaje}
          tenantId={platform ? tid : undefined}
          onClose={() => setAgregarDocViaje(null)}
          onAgregado={(v) => {
            setAgregarDocViaje(null);
            setRows((prev) =>
              prev ? prev.map((r) => (r.id === v.id ? v : r)) : prev,
            );
          }}
        />
      )}

      {viewingViaje && (
        <ViajeViewModal
          viaje={viewingViaje}
          tenantId={platform ? tid : undefined}
          modulos={platform ? tenantModules : currentTenant?.modules}
          puedeEditarAdjuntos={puedeEditarDocumentos}
          onViajeActualizado={(v) => {
            setViewingViaje(v);
            setRows((prev) =>
              prev ? prev.map((r) => (r.id === v.id ? v : r)) : prev,
            );
          }}
          hasLiquidoProductoArca={hasLiquidoProductoArcaResuelto}
          editando={abriendoEditorViaje}
          onClose={() => setViewingViaje(null)}
          onCopiar={() => {
            const v = viewingViaje;
            setViewingViaje(null);
            handleCopiarViaje(v);
          }}
          onEditar={() => {
            const v = viewingViaje;
            void (async () => {
              setAbriendoEditorViaje(true);
              try {
                await beginEditViaje(v);
                setViewingViaje(null);
              } finally {
                setAbriendoEditorViaje(false);
              }
            })();
          }}
          onVerFactura={
            viewingViaje.facturaId ||
            (viewingViaje.clientesViaje ?? []).some((c) => c.facturaId)
              ? () => {
                  setViewingViaje(null);
                  openVerFacturaFlow(viewingViaje);
                }
              : undefined
          }
          onRegistrarPago={
            operaViajes && !hasLiquidoProductoArca && viewingViaje.transportistaId
              ? () => {
                  const v = viewingViaje;
                  setViewingViaje(null);
                  setRegistrarPagoViaje(v);
                }
              : undefined
          }
        />
      )}

      {/* 1. Contexto de Apilamiento Base (z-100) para el Modal de Edición Principal.
             Debe ser mayor al Header (que suele ser z-40 o z-50) pero menor a los modales secundarios. */}
      <div className="relative" style={{ zIndex: 45 }}>
        {viajeEditor.editingId &&
          viajeEditor.draft &&
          viajeEditor.viajeSnapshot && (
            <ViajeEditModal
              open
              draft={viajeEditor.draft}
              setDraft={viajeEditor.setDraft}
              snapshotViaje={viajeEditor.viajeSnapshot}
              opcionesProducto={viajeEditor.opcionesProducto}
              clientes={viajeEditor.edicionMaestro?.clientes ?? clientes}
              choferes={viajeEditor.edicionMaestro?.choferes ?? choferes}
              transportistas={
                viajeEditor.edicionMaestro?.transportistas ?? transportistas
              }
              vehiculos={viajeEditor.edicionMaestro?.vehiculos ?? vehiculos}
              choferesPropios={viajeEditor.choferesPropios}
              choferesExterno={viajeEditor.choferesExterno}
              vehiculosPropios={viajeEditor.vehiculosPropios}
              onModoChange={viajeEditor.applyDraftModo}
              ayudaFlota={viajeEditor.ayudaFlota}
              viajeEditHint={viajeEditor.viajeEditHint}
              fechaCargaError={viajeEditor.fechaCargaError}
              fechaDescargaError={viajeEditor.fechaDescargaError}
              destinosError={viajeEditor.destinosError}
              onClearDestinosError={viajeEditor.onClearDestinosError}
              clientesRowErrors={viajeEditor.clientesRowErrors}
              onClearClientesRowErrors={viajeEditor.onClearClientesRowErrors}
              transportistaEfectivoError={
                viajeEditor.transportistaEfectivoError
              }
              onClearTransportistaEfectivoError={
                viajeEditor.onClearTransportistaEfectivoError
              }
              onDraftFechasPatch={viajeEditor.onDraftFechasPatch}
              onClose={cancelEdit}
              onSave={() => void viajeEditor.saveInline()}
              onFacturar={
                puedeFacturarDesdeGrilla
                  ? () => facturarViaje(viajeDesdeEditor(), undefined)
                  : undefined
              }
              facturarBloqueoMotivo={
                arcaBloqueaFacturarUsd(
                  hasFacturasArca,
                  viajeEditor.draft.monedaMonto,
                )
                  ? MSG_ARCA_NO_FACTURA_USD
                  : null
              }
              onLiquidar={
                puedeLiquidarDesdeGrilla
                  ? () => liquidarViaje(viajeDesdeEditor())
                  : undefined
              }
              liquidarBloqueoMotivo={
                arcaBloqueaLiquidarUsd(
                  hasLiquidoProductoArca,
                  viajeEditor.draft.monedaPrecioTransportistaExterno,
                )
                  ? MSG_ARCA_NO_LIQUIDA_USD
                  : null
              }
              onContinuarFactura={(() => {
                const id = facturaBorradorIdDeViaje(viajeEditor.viajeSnapshot);
                return id && puedeFacturarDesdeGrilla ? () => abrirEmisionFactura(id) : undefined;
              })()}
              onContinuarLiquidacion={(() => {
                const id = liquidacionBorradorIdDeViaje(viajeEditor.viajeSnapshot);
                return id && operaLiquidaciones
                  ? () => abrirEmisionLiquidacion(id)
                  : undefined;
              })()}
              onEliminar={
                operaViajes
                  ? () => requestDeleteViaje(viajeEditor.viajeSnapshot!)
                  : undefined
              }
              saving={viajeEditor.saving}
              error={viajeEditor.error}
              crearVehiculoHref={
                platform
                  ? `/vehiculos/nuevo?tenantId=${encodeURIComponent(tid)}`
                  : undefined
              }
              getToken={getToken}
              tenantId={platform ? tid : undefined}
              tenant={!platform ? currentTenant : undefined}
              hasLiquidoProductoArca={hasLiquidoProductoArcaResuelto}
              hasFacturasArca={hasFacturasArca}
              onRegistrarPago={
                operaViajes
                  ? () => setRegistrarPagoViaje(viajeEditor.viajeSnapshot)
                  : undefined
              }
              onProductoCreado={viajeEditor.onProductoCreado}
              onClienteCreado={(c) =>
                viajeEditor.upsertMaestroEdicion("clientes", c)
              }
              onTransportistaCreado={(t) =>
                viajeEditor.upsertMaestroEdicion("transportistas", t)
              }
              onChoferCreado={(c) =>
                viajeEditor.upsertMaestroEdicion("choferes", c)
              }
              onVehiculoCreado={(v) =>
                viajeEditor.upsertMaestroEdicion("vehiculos", v)
              }
            />
          )}
      </div>

      {/* 2. Contexto de Apilamiento Máximo (z-9999) para Modales Secundarios y Overlays */}
      <div className="relative" style={{ zIndex: 9999 }}>
        {facturandoLoadingId && (
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/20"
            role="status"
            aria-live="polite"
          >
            <div className="flex items-center gap-3 rounded-lg border border-black/10 bg-white px-5 py-4 shadow-lg">
              <Spinner className="h-5 w-5 text-vialto-fire" />
              <span className="text-sm text-vialto-charcoal">Abriendo…</span>
            </div>
          </div>
        )}

        {agregarGastoViaje != null && (
          <AgregarGastoModal
            open={true}
            viaje={agregarGastoViaje}
            tenantId={platform ? tid : undefined}
            onSuccess={(updated) => {
              setRows((prev) =>
                prev
                  ? prev.map((r) => (r.id === updated.id ? updated : r))
                  : prev,
              );
              if (viajeEditor.editingId === updated.id) {
                viajeEditor.setDraft((d) =>
                  d
                    ? {
                        ...d,
                        otrosGastos: (updated.otrosGastos ?? []).map(
                          otroGastoDraftFromApi,
                        ),
                      }
                    : d,
                );
              }
              setAgregarGastoViaje(null);
            }}
            onClose={() => setAgregarGastoViaje(null)}
          />
        )}

        {registrarPagoViaje != null && (
          <RegistrarPagoTransportistaModal
            open={true}
            viaje={registrarPagoViaje}
            tenantId={platform ? tid : undefined}
            onSuccess={(updated) => {
              setRows((prev) =>
                prev
                  ? prev.map((r) => (r.id === updated.id ? updated : r))
                  : prev,
              );
              if (viajeEditor.editingId === updated.id) {
                viajeEditor.setDraft((d) =>
                  d
                    ? {
                        ...d,
                        pagosTransportista: (
                          updated.pagosTransportista ?? []
                        ).map(pagoTransportistaDraftFromApi),
                      }
                    : d,
                );
                viajeEditor.patchViajeSnapshot(updated);
              }
              setRegistrarPagoViaje(null);
              refrescarResumen();
            }}
            onClose={() => setRegistrarPagoViaje(null)}
          />
        )}

        {exportarViaje && (
          <ExportarViajeModal
            viaje={exportarViaje}
            onClose={() => setExportarViaje(null)}
            tenantId={platform ? tid : undefined}
          />
        )}

        <RegistrarPagoTransportistaModal
          open={registrarPagoViaje != null}
          viaje={registrarPagoViaje}
          tenantId={platform ? tid : undefined}
          onSuccess={(updated) => {
            setRows((prev) =>
              prev
                ? prev.map((r) => (r.id === updated.id ? updated : r))
                : prev,
            );
            if (viajeEditor.editingId === updated.id) {
              viajeEditor.setDraft((d) =>
                d
                  ? {
                      ...d,
                      pagosTransportista: (
                        updated.pagosTransportista ?? []
                      ).map(pagoTransportistaDraftFromApi),
                    }
                  : d,
              );
              viajeEditor.patchViajeSnapshot(updated);
            }
            setRegistrarPagoViaje(null);
            refrescarResumen();
          }}
          onClose={() => setRegistrarPagoViaje(null)}
        />

        {exportarViaje && (
          <ExportarViajeModal
            viaje={exportarViaje}
            onClose={() => setExportarViaje(null)}
            tenantId={platform ? tid : undefined}
          />
        )}

        {crearLiqViaje && (
          <CrearLiquidacionManualModal
            viajeInicial={crearLiqViaje}
            rutasPlataforma={platform}
            tenantId={platform ? tid : undefined}
            transportistas={transportistas}
            hasLiquidoProductoArca={hasLiquidoProductoArcaResuelto}
            getToken={getToken}
            idSistemaHabilitado={idSistemaHabilitado(currentTenant)}
            idPropio1Habilitado={idPropio1Habilitado(currentTenant)}
            idPropio1Label={labelIdentificacionPersonalizadaViajes(currentTenant)}
            idPropio2Habilitado={idPropio2Habilitado(currentTenant)}
            idPropio2Label={idPropio2Label(currentTenant)}
            opcionesProveedor={currentTenant?.opcionesProveedorLiquidacion}
            onDataSaved={() => {
              void maestro.refreshTransportistas();
              void maestro.refreshClientes();
            }}
            onLiquidacionEmitida={() => {
              setListadoQueryVersion((v) => v + 1);
              refrescarResumen();
            }}
            onSuccess={() => {
              setCrearLiqViaje(null);
              setListadoQueryVersion((v) => v + 1);
              refrescarResumen();
            }}
            onClose={() => setCrearLiqViaje(null)}
          />
        )}

        {/* Emitir una liquidación guardada (borrador / con error) desde el detalle del viaje:
            mismo modal que "Nueva liquidación", precargado con esa liquidación. */}
        {emitirLiquidacion && (
          <CrearLiquidacionManualModal
            liquidacionExistente={emitirLiquidacion}
            rutasPlataforma={platform}
            tenantId={platform ? tid : undefined}
            transportistas={transportistas}
            hasLiquidoProductoArca={hasLiquidoProductoArcaResuelto}
            getToken={getToken}
            idSistemaHabilitado={idSistemaHabilitado(currentTenant)}
            idPropio1Habilitado={idPropio1Habilitado(currentTenant)}
            idPropio1Label={labelIdentificacionPersonalizadaViajes(currentTenant)}
            idPropio2Habilitado={idPropio2Habilitado(currentTenant)}
            idPropio2Label={idPropio2Label(currentTenant)}
            opcionesProveedor={currentTenant?.opcionesProveedorLiquidacion}
            onDataSaved={() => {
              void maestro.refreshTransportistas();
              void maestro.refreshClientes();
            }}
            onLiquidacionEmitida={() => {
              setListadoQueryVersion((v) => v + 1);
              refrescarResumen();
            }}
            onSuccess={() => {
              setEmitirLiquidacion(null);
              setListadoQueryVersion((v) => v + 1);
              refrescarResumen();
            }}
            onClose={() => setEmitirLiquidacion(null)}
          />
        )}

        {liquidarLote && (
          <CrearLiquidacionManualModal
            transportistaIdInicial={liquidarLote.transportistaId}
            viajeIdsIniciales={liquidarLote.viajeIds}
            rutasPlataforma={platform}
            tenantId={platform ? tid : undefined}
            transportistas={transportistas}
            hasLiquidoProductoArca={hasLiquidoProductoArcaResuelto}
            getToken={getToken}
            idSistemaHabilitado={idSistemaHabilitado(currentTenant)}
            idPropio1Habilitado={idPropio1Habilitado(currentTenant)}
            idPropio1Label={labelIdentificacionPersonalizadaViajes(currentTenant)}
            idPropio2Habilitado={idPropio2Habilitado(currentTenant)}
            idPropio2Label={idPropio2Label(currentTenant)}
            opcionesProveedor={currentTenant?.opcionesProveedorLiquidacion}
            onDataSaved={() => {
              void maestro.refreshTransportistas();
              void maestro.refreshClientes();
            }}
            onLiquidacionEmitida={() => {
              setIdsSeleccionLote([]);
              setListadoQueryVersion((v) => v + 1);
              refrescarResumen();
            }}
            onSuccess={() => {
              setLiquidarLote(null);
              setIdsSeleccionLote([]);
              setListadoQueryVersion((v) => v + 1);
              refrescarResumen();
            }}
            onClose={() => setLiquidarLote(null)}
          />
        )}

        {viajeDeleteConfirm != null && (
          <ConfirmDialog
            open={true}
            title="Eliminar viaje"
            message={
              viajeDeleteConfirm
                ? `¿Seguro que querés eliminar el viaje ${numeroVisibleViaje(viajeDeleteConfirm)}? Esta acción no se puede deshacer.`
                : ""
            }
            confirmLabel="Eliminar"
            tone="danger"
            busy={
              !!deletingViajeId && deletingViajeId === viajeDeleteConfirm.id
            }
            onCancel={() => {
              if (!deletingViajeId) setViajeDeleteConfirm(null);
            }}
            onConfirm={() => void confirmDeleteViaje()}
          />
        )}

        {viajeDeleteImpacto != null && (
          <ConfirmDialog
            open={true}
            title="Este viaje tiene liquidaciones asociadas"
            message={
              viajeDeleteImpacto
                ? `El viaje ${numeroVisibleViaje(viajeDeleteImpacto.viaje)} está incluido en ${
                    viajeDeleteImpacto.conflicto.liquidaciones.length === 1
                      ? "esta liquidación sin autorizar por AFIP"
                      : "estas liquidaciones sin autorizar por AFIP"
                  }. Si continuás, se van a eliminar también:`
                : ""
            }
            confirmLabel="Eliminar todo"
            tone="danger"
            busy={
              !!deletingViajeId &&
              deletingViajeId === viajeDeleteImpacto.viaje.id
            }
            onCancel={() => {
              if (!deletingViajeId) setViajeDeleteImpacto(null);
            }}
            onConfirm={() => void confirmDeleteViajeForzado()}
          >
            <ul className="space-y-1.5 rounded border border-black/10 bg-vialto-mist/60 p-2.5 text-xs text-vialto-charcoal">
              {viajeDeleteImpacto?.conflicto.liquidaciones.map((l) => (
                <li key={l.id} className="flex flex-col">
                  <span className="font-medium">
                    Liquidación a {l.transportistaNombre}
                  </span>
                  <span className="text-vialto-steel">
                    Período{" "}
                    {fmtDateUtc(l.periodoDesde)} –{" "}
                    {fmtDateUtc(l.periodoHasta)} ·
                    estado: {l.estado}
                  </span>
                </li>
              ))}
            </ul>
          </ConfirmDialog>
        )}

        {facturarMultiClienteViaje && (
          <FacturarSelectorMultiClienteModal
            viaje={facturarMultiClienteViaje}
            onClose={() => setFacturarMultiClienteViaje(null)}
            onSelect={(clienteId) => {
              const v = facturarMultiClienteViaje;
              setFacturarMultiClienteViaje(null);
              proceedAfterMultiClientSelector(v, clienteId);
            }}
          />
        )}

        {verFacturasMultiClienteViaje && (
          <VerFacturasMultiClienteModal
            viaje={verFacturasMultiClienteViaje}
            onClose={() => setVerFacturasMultiClienteViaje(null)}
            onFacturar={
              puedeFacturarDesdeGrilla
                ? () => {
                    const v = verFacturasMultiClienteViaje;
                    setVerFacturasMultiClienteViaje(null);
                    facturarViaje(v);
                  }
                : undefined
            }
            onVerFactura={(facturaId, clienteId) => {
              void abrirFacturaModalEnContexto(
                verFacturasMultiClienteViaje,
                facturaId,
                clienteId,
              );
            }}
          />
        )}

        {exportModalOpen && (
          <ExcelExportModal
            columns={viajesExportColumnsDisponibles}
            rowCount={meta?.total ?? rows?.length ?? 0}
            onExport={handleExportarExcel}
            onClose={() => !exportandoExcel && setExportModalOpen(false)}
          />
        )}

        {viewingFactura && (
          <FacturaViewModal
            getToken={getToken}
            factura={viewingFactura}
            idPropio2Habilitado={idPropio2Habilitado(currentTenant)}
            idPropio2Label={idPropio2Label(currentTenant)}
            cliente={
              clientes.find((c) => c.id === viewingFactura.clienteId) ??
              (viewingFactura as any).cliente ??
              ({
                condicionIva:
                  (viewingFactura as any).letraComprobante === "a"
                    ? "responsable_inscripto"
                    : "consumidor_final",
              } as any)
            }
            clienteNombre={
              clientes.find((c) => c.id === viewingFactura.clienteId)?.nombre ??
              (viewingFactura as any).clienteNombre ??
              (viewingFactura as any).nombreCliente ??
              "—"
            }
            hasArca={true}
            onClose={() => setViewingFactura(null)}
            onVerComprobante={
              viewingFactura.comprobanteUrl?.trim()
                ? () => abrirAdjunto({ url: viewingFactura.comprobanteUrl!.trim() })
                : undefined
            }
            onEditar={() => {
              setViewingFactura(null);
              navigate("/facturacion", {
                state: {
                  ...facturacionNavExtras(),
                  expandFacturaId: viewingFactura.id,
                },
              });
            }}
            onMarcarCobrada={() => {
              setViewingFactura(null);
              navigate("/facturacion", {
                state: {
                  ...facturacionNavExtras(),
                  viewFacturaId: viewingFactura.id,
                },
              });
            }}
            onEmitirArca={() => {
              setViewingFactura(null);
              navigate("/facturacion", {
                state: {
                  ...facturacionNavExtras(),
                  viewFacturaId: viewingFactura.id,
                },
              });
            }}
            onAnular={() => {
              setViewingFactura(null);
              navigate("/facturacion", {
                state: {
                  ...facturacionNavExtras(),
                  viewFacturaId: viewingFactura.id,
                },
              });
            }}
          />
        )}

        {viewingLiquidacion && (
          <LiquidacionViewModal
            liq={viewingLiquidacion}
            hasArca={
              hasLiquidoProductoArca ||
              viewingLiquidacion.cbteNro != null ||
              viewingLiquidacion.cae != null
            }
            canEdit={false}
            onEditar={() => {
              setViewingLiquidacion(null);
              const params = new URLSearchParams();
              if (platform && tid) params.set("tenantId", tid);
              params.set("liquidacion", viewingLiquidacion.id);
              navigate(`/liquidaciones?${params.toString()}`);
            }}
            onClose={() => setViewingLiquidacion(null)}
            onDescargarPdfLiquidacion={() =>
              descargarPdfLiquidacion(
                viewingLiquidacion.id,
                () => getToken(),
                platform && tid ? tid : undefined,
              )
            }
            onEmitir={
              hasLiquidoProductoArca
                ? () => {
                    setEmitirLiquidacion(viewingLiquidacion);
                    setViewingLiquidacion(null);
                  }
                : undefined
            }
            onVerComprobante={
              viewingLiquidacion.cbteNro != null ||
              viewingLiquidacion.cae != null
                ? () => {
                    const url =
                      platform && tid
                        ? `/api/platform/integracion-arca/liquidaciones/${encodeURIComponent(viewingLiquidacion.id)}/pdf?tenantId=${encodeURIComponent(tid)}`
                        : `/api/integracion-arca/liquidaciones/${encodeURIComponent(viewingLiquidacion.id)}/pdf`;

                    const ventana = window.open("", "_blank");

                    apiFetch(url, () => getToken())
                      .then((res) => {
                        if (!res.ok) throw new Error("Error al generar PDF");
                        return res.blob();
                      })
                      .then((blob) => {
                        const blobUrl = URL.createObjectURL(blob);
                        if (ventana) ventana.location.href = blobUrl;
                        else window.open(blobUrl, "_blank");
                      })
                      .catch(() => {
                        ventana?.close();
                        showToast(
                          "No se pudo cargar el PDF del comprobante",
                          "error",
                        );
                      });
                  }
                : viewingLiquidacion.comprobanteUrl?.trim()
                  ? () => abrirAdjunto({ url: viewingLiquidacion.comprobanteUrl!.trim() })
                  : undefined
            }
          />
        )}

        {isFacturaModalOpen && (
          <FacturaCreateModal
            open={isFacturaModalOpen}
            draft={facturaDraft}
            setDraft={setFacturaDraft}
            viajeOrigen={facturaViajeOrigen}
            clienteBloqueado={facturaClienteBloqueado}
            clientes={clientes}
            viajes={viajesFactura}
            viajesNueva={viajesNuevaFactura}
            viajesLoading={viajesFacturaLoading}
            onClose={() => {
              setIsFacturaModalOpen(false);
              setFacturaViajeOrigen(null);
              setFacturaClienteBloqueado(false);
            }}
            hasArca={hasFacturasArca}
            tenantId={platform ? tid : undefined}
            idSistemaHabilitado={idSistemaHabilitado(currentTenant)}
            idPropio1Habilitado={idPropio1Habilitado(currentTenant)}
            idPropio1Label={labelIdentificacionPersonalizadaViajes(currentTenant)}
            idPropio2Habilitado={idPropio2Habilitado(currentTenant)}
            idPropio2Label={idPropio2Label(currentTenant)}
            getToken={getToken}
            facturasCreateUrl={
              platform
                ? `/api/platform/facturas?tenantId=${encodeURIComponent(tid)}`
                : "/api/facturacion/facturas"
            }
            onFacturaGuardada={() => {
              setIdsSeleccionLote([]);
              setListadoQueryVersion((v) => v + 1);
              refrescarResumen();
            }}
            onFacturaEmitida={() => {
              setIdsSeleccionLote([]);
              setListadoQueryVersion((v) => v + 1);
              refrescarResumen();
            }}
          />
        )}
      </div>
      {ordenColumnasAbierto && (
        <ViajesColumnasOrdenModal
          ordenInicial={tenantEfectivo?.viajesColumnasOrden}
          habilitadas={columnasHabilitadasGrilla}
          labels={{
            idPropio1: labelIdentificacionPersonalizadaViajes(currentTenant),
            idPropio2: idPropio2Label(currentTenant),
            productos: productoLabelsTenant.plural,
          }}
          guardar={guardarOrdenColumnas}
          onClose={() => setOrdenColumnasAbierto(false)}
        />
      )}
    </div>
    </ProductoLabelsProvider>
  );
}
