import { AyudaIcono } from "@/components/ui/AyudaIcono";
import { useEffect, type ReactNode } from "react";
import { transportistaEnFrase, transportistaLabels } from "@/lib/transportistaLabel";
import { useAuth, useUser } from "@clerk/clerk-react";
import { puedeGestionarComoAdminEmpresa } from "@/lib/roleLabels";
import { abrirAdjuntoEnPestana } from "@/lib/abrirAdjunto";
import { useAbrirAdjunto } from "@/hooks/useAbrirAdjunto";
import { descargarPdfLiquidacion } from "@/lib/liquidacionContratoPdf";
import { verPdfFacturaArca } from "@/lib/facturaPdfArca";
import { ComprobanteAdjuntoClip } from "@/components/shared/ComprobanteAdjuntoClip";
import { Banknote, Copy, Receipt } from "lucide-react";
import {
  ViewModalShell,
  viewModalBtnGhost,
  viewModalBtnPrimary,
} from "@/components/ui/ViewModalShell";
import { ListadoDatos } from "@/components/listado/ListadoDatos";
import { listadoTablaTdClass, listadoTablaThClass } from "@/lib/listadoTabla";
import {
  textoRutaViaje,
  etiquetasDestinosDesdeViaje,
} from "@/lib/viajesDestinos";
import type { ViajeCliente } from "@/types/api";
import { OtroGastoAutorDisplay } from "@/components/viajes/OtrosGastosFieldset";
import { useOrgUserLabels } from "@/hooks/useOrgUserLabels";
import type { Viaje } from "@/types/api";
import { useFieldConfig } from "@/hooks/useFieldConfig";
import { useProductoLabels } from "@/hooks/useProductoLabels";
import {
  etapaViajeBadgeClass,
  etapaViajeBadgeClassDefault,
  etapaViajeLabel,
  facturacionEstadoAgregado,
  facturacionEstadoBadgeClass,
  facturacionEstadoLabel,
  facturacionPermiteVincular,
  liquidacionEstadoBadgeClass,
  liquidacionEstadoLabel,
  tooltipFacturacionEstado,
  tooltipLiquidacionEstado,
  type LiquidacionEstado,
} from "@/lib/viajesIndicadores";
import { ViajeFacturacionIndicador } from "@/components/viajes/ViajeFacturacionIndicador";
import { ViajeLiquidacionIndicador } from "@/components/viajes/ViajeLiquidacionIndicador";
import { ViajeValorizacionIndicador } from "@/components/viajes/ViajeValorizacionIndicador";
import { ViajePagoTransportistaIndicador } from "@/components/viajes/ViajePagoTransportistaIndicador";
import {
  labelCantidadViajes,
  numeroVisibleViaje,
  viajeUsaNumeroInterno,
} from "@/lib/viajesFlota";
import { evaluarValorizacionViaje } from "@/lib/viajesValorizacion";
import { useTenantPaisFijo } from "@/hooks/useTenantPaisFijo";
import { fmtDateUtc } from "@/lib/fmtDateUtc";
import { Dato, DatosCabecera } from "@/components/shared/DetalleComprobante";
import {
  AccionSeccionViaje,
  BadgeEstadoViaje,
  FilaDetalleViaje,
  SeccionDetalleViaje,
  VerComprobanteAdjunto,
  VerPdfLiquidacionLink,
} from "@/components/viajes/ViajeDetalleSecciones";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { ViajeAdjuntosSeccion } from "@/components/viajes/ViajeAdjuntosSeccion";
import {
  canAccessEmisionFacturasArca,
  canAccessEmisionLiquidoProductoArca,
  canAccessFacturacion,
  canAccessLiquidaciones,
  canAccessStock,
} from "@/lib/tenantModules";
import { calcularSaldoTransportista } from "@/lib/viajesTransportistaPagos";
import { formatPesoTnTexto } from "@/lib/productosViaje";
import { datosRemitoColumnasDetalle } from "@/components/viajes/ViajeDatosRemitoFieldset";
import { nroComprobante } from "@/lib/arcaCbteTipo";

function fmtDate(iso: string | null | undefined) {
  return fmtDateUtc(iso);
}

function fmtMonto(monto: number | null | undefined, moneda?: string | null) {
  if (monto == null) return "—";
  const prefix = moneda === "USD" ? "USD " : "$ ";
  return `${prefix}${monto.toLocaleString("es-AR")}`;
}

function rutaClienteAdicional(c: ViajeCliente): string {
  return textoRutaViaje(
    c.origen,
    [...(c.destinosCliente ?? [])]
      .sort((a, b) => a.orden - b.orden)
      .map((d) => d.etiqueta)
      .filter(Boolean),
  );
}

function textoLineaCargaDetalle(
  p: {
    producto?: { nombre: string } | null;
    cantidad?: number | null;
    pesoTn?: number | null;
    presentacion?: { nombre: string } | null;
  },
  opts: { mostrarUnidad?: boolean; mostrarPeso?: boolean },
): string {
  const prod = p.producto?.nombre?.trim() || null;
  const pres = p.presentacion?.nombre?.trim() || null;
  const peso = opts.mostrarPeso ? formatPesoTnTexto(p.pesoTn) : null;
  let base = "";
  if (prod) {
    const unidad = opts.mostrarUnidad && pres ? ` ${pres}` : "";
    base = `${prod}${p.cantidad != null ? ` × ${p.cantidad}${unidad}` : unidad ? ` (${pres})` : ""}`;
  } else if (pres) {
    base = p.cantidad != null ? `${p.cantidad} ${pres}` : pres;
  } else if (p.cantidad != null) {
    base = String(p.cantidad);
  }
  if (!base) return peso ?? "—";
  return `${base}${peso ? ` · ${peso}` : ""}`;
}

function cargaClienteAdicional(
  c: ViajeCliente,
  opts: { mostrarUnidad?: boolean; mostrarPeso?: boolean },
): ReactNode {
  const productos = [...(c.productosCliente ?? [])].sort((a, b) => a.orden - b.orden);
  if (!productos.length) return "—";
  return (
    <div className="flex flex-col gap-0.5">
      {productos.map((p, idx) => (
        <span key={p.id ?? idx}>{textoLineaCargaDetalle(p, opts)}</span>
      ))}
    </div>
  );
}

type ColumnaDetalle = { key: string; label: string; numero?: boolean };
type CeldaDetalle = { value: ReactNode; sub?: ReactNode; subClassName?: string };

/**
 * Tabla compacta de las secciones del detalle (Facturación, Liquidación): encabezados
 * chicos en mayúscula, números a la derecha, un subtexto opcional por celda.
 */
function tablaDetalle(
  key: string,
  columnas: ColumnaDetalle[],
  filas: Record<string, CeldaDetalle | undefined>[],
) {
  return (
    <div key={key} className="-mx-1 overflow-x-auto">
      <table className="w-full min-w-max text-sm">
        <thead>
          <tr className="border-b border-black/10">
            {columnas.map((c) => (
              <th
                key={c.key}
                className={`px-1 pb-1.5 text-[10px] font-normal uppercase tracking-[0.15em] text-vialto-steel ${c.numero ? "text-right" : "text-left"}`}
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((fila, i) => (
            <tr key={i} className={i > 0 ? "border-t border-black/5" : undefined}>
              {columnas.map((c) => {
                const celda = fila[c.key];
                return (
                  <td
                    key={c.key}
                    className={`px-1 py-2 align-top text-vialto-charcoal ${c.numero ? "text-right tabular-nums" : "text-left"}`}
                  >
                    {celda?.value}
                    {celda?.sub && (
                      <span className={`mt-0.5 block text-xs ${celda.subClassName ?? "text-vialto-steel"}`}>
                        {celda.sub}
                      </span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ViajeViewModal({
  viaje,
  onClose,
  onEditar,
  onCopiar,
  tenantId,
  hasLiquidoProductoArca = false,
  editando = false,
  onFacturar,
  facturando = false,
  onVerFactura,
  onLiquidar,
  liquidando = false,
  onRegistrarPago,
  modulos,
  puedeEditarAdjuntos = false,
  onViajeActualizado,
}: {
  viaje: Viaje;
  /** Admin/superadmin: puede agregar y quitar documentos del viaje (se guardan al momento). */
  puedeEditarAdjuntos?: boolean;
  /** El viaje cambió desde el detalle (ej. documentos): el host actualiza su listado. */
  onViajeActualizado?: (viaje: Viaje) => void;
  /**
   * Módulos de la empresa del viaje. Desde superadmin pasar los de la empresa elegida
   * (`useCurrentTenant()` ahí resuelve la org del superadmin). Si no se pasa se usan los
   * del tenant actual; sin ninguno (superadmin sin dato) se decide por los datos del viaje.
   */
  modulos?: string[] | null;
  onClose: () => void;
  onEditar: () => void;
  /** Si se pasa, muestra un botón "Copiar" junto a "Editar". */
  onCopiar?: () => void;
  onVerFactura?: () => void;
  /** Clerk org id para resolver nombres en vista superadmin. */
  tenantId?: string;
  /** Tenant con módulo emision-liquido-producto-arca activo: define si se muestra el badge de liquidación o el de pago al transportista. */
  hasLiquidoProductoArca?: boolean;
  /** El editor se está preparando (fetch de listas maestras, etc.): bloquea el modal hasta que esté listo. */
  editando?: boolean;
  /** Si se pasa, muestra un botón "Facturar" junto a "Editar" (hoy solo desde el dashboard). */
  onFacturar?: () => void;
  /** El creador de factura se está preparando: bloquea el modal hasta que esté listo. */
  facturando?: boolean;
  /** Si se pasa, muestra un botón "Liquidar" (abre la liquidación electrónica CVLP vía ARCA — hoy solo desde el dashboard). */
  onLiquidar?: () => void;
  /** El registro de pago se está preparando: bloquea el modal hasta que esté listo. */
  liquidando?: boolean;
  /**
   * Si se pasa, el badge de pago al transportista (tenants sin ARCA) se vuelve
   * clickeable y abre "Registrar pago". Distinto de `onLiquidar`, que es la
   * liquidación electrónica vía ARCA.
   */
  onRegistrarPago?: () => void;
}) {
  const userLabelMap = useOrgUserLabels(tenantId);
  const { isVisible } = useFieldConfig("viajes");
  const productoLabelsTenant = useProductoLabels();
  const { tenant: currentTenant } = useCurrentTenant();
  // Empresa del viaje (la elegida en superadmin, o la propia): unidad de la cantidad.
  const { tenant: tenantEfectivo } = useTenantPaisFijo(tenantId || undefined);
  // Nombre que la empresa le da al transportista (superadmin).
  const tl = transportistaLabels(tenantEfectivo);
  const transpFrase = transportistaEnFrase(tl.singular);
  const { getToken, orgRole } = useAuth();
  const { user } = useUser();
  const esAdmin = puedeGestionarComoAdminEmpresa(orgRole, user?.publicMetadata);
  const { abrirAdjunto, visorAdjunto } = useAbrirAdjunto();
  /** Comprobante adjunto: foto en el visor, documento en pestaña nueva. */
  function verAdjunto(url: string | null | undefined) {
    if (url?.trim()) abrirAdjunto({ url });
  }
  /** Valor de fila + clip clickeable si el comprobante tiene adjunto. */
  function conAdjunto(abrir: (() => void) | undefined, children: ReactNode) {
    if (!abrir) return <>{children}</>;
    return (
      <span className="inline-flex items-center gap-1.5">
        <ComprobanteAdjuntoClip onClick={abrir} />
        {children}
      </span>
    );
  }
  /**
   * Comprobante de una liquidación: el adjunto si es manual, o el PDF del CVLP que
   * genera la API si se emitió por ARCA (no tiene URL guardada).
   */
  function abrirComprobanteLiquidacion(l: {
    id: string;
    comprobanteUrl?: string | null;
    cbteNro?: number | null;
  }): (() => void) | undefined {
    if (l.comprobanteUrl?.trim()) return () => verAdjunto(l.comprobanteUrl);
    if (l.cbteNro == null) return undefined;
    const q = tenantId ? `?tenantId=${encodeURIComponent(tenantId)}` : "";
    const apiPath = `/api/integracion-arca/liquidaciones/${encodeURIComponent(l.id)}/pdf${q}`;
    return () => void abrirAdjuntoEnPestana({ apiPath }, () => getToken(), "Liquidación");
  }
  /**
   * Comprobante de la factura: si se emitió en ARCA, el PDF se genera en el momento (mismo
   * diseño que su nota de crédito, ver `verPdfFacturaArca`); si es manual, el adjunto.
   */
  function abrirComprobanteFactura(
    f: { id: string; cae?: string | null; comprobanteUrl?: string | null } | null | undefined,
  ): (() => void) | undefined {
    if (!f) return undefined;
    if (f.cae) {
      return () =>
        void verPdfFacturaArca(f.id, "factura", () => getToken(), tenantId || undefined).catch(
          () => undefined,
        );
    }
    if (f.comprobanteUrl?.trim()) return () => verAdjunto(f.comprobanteUrl);
    return undefined;
  }
  const mods = modulos ?? currentTenant?.modules ?? null;
  // Mismo criterio que la grilla de Viajes: Facturación (manual o ARCA) y Liquidaciones
  // (registro manual o CVLP por ARCA). Sin módulos conocidos, decide el dato del viaje.
  const tieneFacturacion =
    mods == null ||
    canAccessFacturacion(mods) ||
    canAccessEmisionFacturasArca(mods) ||
    !!viaje.facturaId ||
    (viaje.clientesViaje ?? []).some((c) => !!c.facturaId);
  const tieneLiqArca =
    hasLiquidoProductoArca ||
    (mods != null && canAccessEmisionLiquidoProductoArca(mods));
  const tieneLiquidaciones =
    mods == null
      ? tieneLiqArca || viaje.liquidacionEstado != null
      : tieneLiqArca || canAccessLiquidaciones(mods);
  const bloqueado = editando || facturando || liquidando;
  useEffect(() => {
    function handler(e: KeyboardEvent) {
      if (e.key === "Escape" && !bloqueado) onClose();
    }
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose, bloqueado]);

  const clienteNombre = viaje.cliente?.nombre ?? viaje.clienteId;
  const transportistaNombre =
    viaje.transportista?.nombre ??
    (viaje.transportistaId ? viaje.transportistaId : "—");
  const vehiculoPatentes =
    viaje.vehiculosViaje?.map((v) => v.vehiculo.patente).join(", ") ?? null;
  const ver = (key: string) => isVisible("detalle_viaje", key);
  const tieneStock = canAccessStock(tenantEfectivo?.modules ?? currentTenant?.modules ?? []);
  const mostrarUnidad = tieneStock && ver("unidadCarga");
  const mostrarPeso = ver("pesoCarga");
  const opcionesCargaDetalle = { mostrarUnidad, mostrarPeso };
  const productosDetalle = viaje.productosViaje?.length ? (
    <div className="flex flex-col gap-0.5">
      {viaje.productosViaje.map((p, idx) => (
        <span key={p.id ?? idx}>
          {textoLineaCargaDetalle(p, opcionesCargaDetalle)}
        </span>
      ))}
    </div>
  ) : null;

  // Con más de un cliente en el viaje no hay uno "principal" — se listan todos
  // por igual en una sola tabla (ver "Clientes del viaje" más abajo) en vez de
  // destacar uno arriba y el resto como "otros".
  const clientesExtra = viaje.clientesViaje ?? [];
  const esMultiCliente = clientesExtra.length > 0;
  /** Facturado: el monto a mostrar incluye el IVA de la factura. Sin facturar: neto tal cual. */
  function montoConIva(monto: number | null, ivaPct: number | null, facturado: boolean) {
    if (monto == null) return monto;
    if (!facturado || ivaPct == null) return monto;
    return Math.round(monto * (1 + ivaPct / 100) * 100) / 100;
  }
  const clientesDetalle = esMultiCliente
    ? [
      {
        id: "principal",
        nombre: clienteNombre,
        ruta: textoRutaViaje(
          viaje.origen,
          etiquetasDestinosDesdeViaje(viaje),
        ),
        carga: productosDetalle || "—",
        monedaMonto: viaje.monedaMonto ?? null,
        facturado: !facturacionPermiteVincular(viaje.facturacionEstado),
        ivaPct: viaje.factura?.ivaPct ?? null,
        monto: montoConIva(
          viaje.monto,
          viaje.factura?.ivaPct ?? null,
          !facturacionPermiteVincular(viaje.facturacionEstado),
        ),
      },
      ...clientesExtra.map((c) => ({
        id: c.id,
        nombre: c.cliente?.nombre || "—",
        ruta: rutaClienteAdicional(c),
        carga: cargaClienteAdicional(c, opcionesCargaDetalle),
        monedaMonto: c.monedaMonto,
        facturado: !facturacionPermiteVincular(c.facturacionEstado),
        ivaPct: c.factura?.ivaPct ?? null,
        monto: montoConIva(
          c.monto,
          c.factura?.ivaPct ?? null,
          !facturacionPermiteVincular(c.facturacionEstado),
        ),
      })),
    ]
    : [];

  const fechaCargaTxt =
    ver("fechaCarga") && viaje.fechaCarga ? fmtDate(viaje.fechaCarga) : null;
  const fechaDescargaTxt =
    ver("fechaDescarga") && viaje.fechaDescarga
      ? fmtDate(viaje.fechaDescarga)
      : null;
  const montoClienteTxt =
    !esMultiCliente && viaje.monto != null
      ? fmtMonto(viaje.monto, viaje.monedaMonto)
      : null;
  const montoClienteSub =
    viaje.cantidadFactura != null && viaje.precioUnitarioFactura != null
      ? `${viaje.cantidadFactura.toLocaleString("es-AR")} ${labelCantidadViajes(tenantEfectivo).toLowerCase()} × ${fmtMonto(viaje.precioUnitarioFactura, viaje.monedaMonto)}`
      : undefined;

  /** Datos generales del viaje en el bloque compacto (montos y estados van en sus secciones). */
  const datos: {
    key: string;
    label: string;
    value: ReactNode;
    sub?: string;
    className?: string;
    truncate?: boolean;
  }[] = [
    ...(esMultiCliente
      ? []
      : [{ key: "clienteId", label: "Cliente", value: clienteNombre }]),
    {
      key: "transportistaId",
      label: tl.singular,
      value: viaje.transportistaId ? transportistaNombre : "Flota propia",
    },
    {
      key: "choferId",
      label: "Chofer",
      value: viaje.chofer?.nombre?.trim() || null,
    },
    ...(esMultiCliente
      ? []
      : [
        {
          key: "origen",
          label: "Ruta",
          value: textoRutaViaje(
            viaje.origen,
            etiquetasDestinosDesdeViaje(viaje),
          ),
        },
      ]),
    // Carga y descarga en un solo dato; si no hay carga, la descarga va sola.
    fechaCargaTxt
      ? {
        key: "fechaCarga",
        label: "Fecha de carga",
        value: fechaCargaTxt,
        sub: fechaDescargaTxt ? `Descarga ${fechaDescargaTxt}` : undefined,
      }
      : { key: "fechaDescarga", label: "Fecha de descarga", value: fechaDescargaTxt },
    { key: "vehiculosRows", label: "Vehículos", value: vehiculoPatentes },
    ...(esMultiCliente
      ? []
      : [{
          key: "productoItems",
          label: productoLabelsTenant.plural,
          value: productosDetalle,
          truncate: false,
        }]),
    // Sin módulo de facturación no hay sección "Facturación": el monto queda acá.
    ...(tieneFacturacion
      ? []
      : [
        {
          key: "monto",
          label: "Tarifa cliente",
          value: montoClienteTxt,
          sub: montoClienteSub,
        },
      ]),
  ].filter((c) => c.value != null && c.value !== "" && ver(c.key));

  // ── Estado ───────────────────────────────────────────────────────────────
  const valorizacion = evaluarValorizacionViaje(viaje);
  const edicionBloqueadaPorValorizacion = !esAdmin && valorizacion.valorizado;
  const filasEstado = [
    // La etapa (pendiente / en curso / finalizado / cancelado) va siempre: es el dato
    // central de la sección, aunque la empresa oculte su badge en el encabezado.
    viaje.etapa && (
      <FilaDetalleViaje
        key="etapa"
        label="Etapa"
        value={
          <div className="inline-flex items-center gap-1.5">
            <BadgeEstadoViaje
              className={etapaViajeBadgeClass[viaje.etapa] ?? etapaViajeBadgeClassDefault}
            >
              {etapaViajeLabel[viaje.etapa] ?? viaje.etapa}
            </BadgeEstadoViaje>
            {ver("valorizacion") && viaje.etapa?.toLowerCase() !== "cancelado" && (
              <ViajeValorizacionIndicador valorizacion={valorizacion} />
            )}
          </div>
        }
      />
    ),
    ver("fechaFinalizado") && viaje.fechaFinalizado && (
      <FilaDetalleViaje
        key="fin"
        label="Finalizado"
        value={fmtDate(viaje.fechaFinalizado)}
      />
    ),
    ver("kmRecorridos") && viaje.kmRecorridos != null && (
      <FilaDetalleViaje
        key="km"
        label="KM recorridos"
        value={viaje.kmRecorridos.toLocaleString("es-AR")}
      />
    ),
    ver("litrosConsumidos") && viaje.litrosConsumidos != null && (
      <FilaDetalleViaje
        key="litros"
        label="Litros consumidos"
        value={viaje.litrosConsumidos.toLocaleString("es-AR")}
      />
    ),
  ].filter(Boolean);

  // ── Facturación ──────────────────────────────────────────────────────────
  // Con un solo cliente la factura se abre encima de este modal (como la liquidación).
  // Multi-cliente: el host elige cuál de las facturas abrir (`onVerFactura`).
  const verFacturaOverride = esMultiCliente ? onVerFactura : undefined;
  const estadoFact = facturacionEstadoAgregado(viaje);
  const factura = viaje.factura;
  const nroFactura =
    factura?.cbteNro != null
      ? nroComprobante(factura.ptoVenta, factura.cbteNro)
      : factura?.numero || viaje.nroFactura;
  const totalMultiCliente =
    Object.entries(
      clientesDetalle.reduce<Record<string, number>>((acc, c) => {
        if (c.monto == null) return acc;
        const moneda = c.monedaMonto === "USD" ? "USD" : "ARS";
        acc[moneda] = (acc[moneda] ?? 0) + c.monto;
        return acc;
      }, {}),
    )
      .map(([moneda, total]) => fmtMonto(total, moneda))
      .join(" + ") || "—";
  // Tabla de una fila: Estado | Toneladas/Unidades | Tarifa cliente | Total, y Factura /
  // Facturado cuando ya hay comprobante. Solo las columnas con dato.
  const columnasFacturacion: {
    key: string;
    label: string;
    value: ReactNode;
    sub?: ReactNode;
    subClassName?: string;
    numero?: boolean;
  }[] = !tieneFacturacion
      ? []
      : [
        ...(ver("facturacionEstado")
          ? [
            {
              key: "estado",
              label: "Estado",
              value: (
                <BadgeEstadoViaje className={facturacionEstadoBadgeClass[estadoFact]}>
                  {facturacionEstadoLabel[estadoFact]}
                </BadgeEstadoViaje>
              ),
              // Error de AFIP / anulada: el texto largo explica qué pasó.
              sub:
                !esMultiCliente &&
                  (estadoFact === "error_afip" || estadoFact === "anulado")
                  ? tooltipFacturacionEstado(viaje)
                  : undefined,
              subClassName:
                estadoFact === "error_afip" ? "text-red-700" : "text-vialto-steel",
            },
          ]
          : []),
        ...(ver("monto") && !esMultiCliente && viaje.cantidadFactura != null
          ? [
            {
              key: "cantidad",
              label: labelCantidadViajes(tenantEfectivo),
              value: viaje.cantidadFactura.toLocaleString("es-AR"),
              numero: true,
            },
          ]
          : []),
        ...(ver("monto") && !esMultiCliente && viaje.precioUnitarioFactura != null
          ? [
            {
              key: "tarifa",
              label: "Tarifa cliente",
              value: fmtMonto(viaje.precioUnitarioFactura, viaje.monedaMonto),
              numero: true,
            },
          ]
          : []),
        ...(ver("monto") && montoClienteTxt
          ? [
            {
              key: "monto",
              // Sin desglose el monto es la tarifa del viaje; con desglose, el total.
              label: viaje.precioUnitarioFactura != null ? "Total" : "Tarifa cliente",
              value: <span className="font-semibold">{montoClienteTxt}</span>,
              numero: true,
            },
          ]
          : ver("monto") && !esMultiCliente && (viaje.monto == null || viaje.monto <= 0)
            ? [
              {
                key: "monto",
                label: "Tarifa cliente",
                value: (
                  <span className="inline-flex items-center rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-900">
                    Pendiente de carga
                  </span>
                ),
              },
            ]
            : []),
        ...(ver("facturacionEstado") && !esMultiCliente && nroFactura
          ? [
            {
              key: "factura",
              label: "Factura",
              value: conAdjunto(abrirComprobanteFactura(factura), `N° ${nroFactura}`),
              sub: (
                <>
                  {[
                    factura?.fechaEmision ? `Emitida ${fmtDate(factura.fechaEmision)}` : null,
                    factura?.cae ? `CAE ${factura.cae}` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ") || null}
                  {abrirComprobanteFactura(factura) && (
                    <span className="block">
                      <VerComprobanteAdjunto onClick={abrirComprobanteFactura(factura)!} />
                    </span>
                  )}
                </>
              ),
            },
          ]
          : []),
        ...(ver("facturacionEstado") && !esMultiCliente && viaje.montoFacturadoReal != null
          ? [
            {
              key: "facturadoReal",
              label: "Facturado",
              value: fmtMonto(viaje.montoFacturadoReal, viaje.monedaMontoFacturadoReal),
              numero: true,
            },
          ]
          : []),
      ];
  const filasFacturacion =
    columnasFacturacion.length === 0
      ? []
      : [
        tablaDetalle(
          "tabla-facturacion",
          columnasFacturacion,
          [Object.fromEntries(columnasFacturacion.map((c) => [c.key, c]))],
        ),
      ];

  // ── Liquidación / pago al transportista ──────────────────────────────────
  const conTransportista = !!viaje.transportistaId;
  const monedaTransp = viaje.monedaPrecioTransportistaExterno;
  const tramosIva = viaje.tramosTransportista ?? [];
  const ivaEfectivoTxt = !ver("precioTransportistaIvaIncluidoPct")
    ? undefined
    : tramosIva.length > 0
      ? `IVA por tramo: ${tramosIva
          .map(
            (t) =>
              `${t.detalle} ${t.monto.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} al ${t.ivaPct}%`,
          )
          .join(" · ")}${viaje.precioTransportistaIvaIncluidoPct ? ` · resto al ${viaje.precioTransportistaIvaIncluidoPct}%` : ""}`
      : viaje.precioTransportistaIvaIncluidoPct
        ? `+${viaje.precioTransportistaIvaIncluidoPct}% IVA en efectivo`
        : undefined;
  const verPrecioTransp = ver("precioTransportistaExterno");
  /** Celdas del precio al transportista: Toneladas/Unidades | Tarifa transportista | Total. */
  const celdasPrecioTransp: Record<string, CeldaDetalle> = {};
  const columnasPrecioTransp: ColumnaDetalle[] = [];
  if (verPrecioTransp && viaje.cantidadTransportista != null) {
    columnasPrecioTransp.push({
      key: "cantidad",
      label: labelCantidadViajes(tenantEfectivo),
      numero: true,
    });
    celdasPrecioTransp.cantidad = { value: viaje.cantidadTransportista.toLocaleString("es-AR") };
  }
  if (verPrecioTransp && viaje.precioUnitarioTransportista != null) {
    columnasPrecioTransp.push({ key: "tarifa", label: `Tarifa ${transpFrase}`, numero: true });
    celdasPrecioTransp.tarifa = { value: fmtMonto(viaje.precioUnitarioTransportista, monedaTransp) };
  }
  if (verPrecioTransp && viaje.precioTransportistaExterno != null && viaje.precioTransportistaExterno > 0) {
    columnasPrecioTransp.push({
      key: "precio",
      // Sin desglose el precio es la tarifa del viaje; con desglose, el total.
      label: viaje.precioUnitarioTransportista != null ? "Total" : `Tarifa ${transpFrase}`,
      numero: true,
    });
    celdasPrecioTransp.precio = {
      value: (
        <span className="font-semibold">
          {fmtMonto(viaje.precioTransportistaExterno, monedaTransp)}
        </span>
      ),
      sub: ivaEfectivoTxt,
    };
  } else if (
    verPrecioTransp &&
    conTransportista &&
    (viaje.precioTransportistaExterno == null || viaje.precioTransportistaExterno <= 0) &&
    (viaje.precioUnitarioTransportista == null || viaje.precioUnitarioTransportista <= 0)
  ) {
    columnasPrecioTransp.push({
      key: "precio",
      label: `Tarifa ${transpFrase}`,
    });
    celdasPrecioTransp.precio = {
      value: (
        <span className="inline-flex items-center rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-900">
          Pendiente de carga
        </span>
      ),
    };
  }

  const estadoLiq = viaje.liquidacionEstado as LiquidacionEstado | null;
  const saldoTransportista =
    !tieneLiquidaciones && ver("pagosTransportista")
      ? calcularSaldoTransportista(viaje)
      : null;

  /** Liquidaciones a listar (ya liquidado: las anuladas, reemplazadas, no se listan). */
  const liquidacionesListadas =
    tieneLiquidaciones && ver("liquidacionEstado")
      ? (viaje.liquidacionesViaje ?? []).filter(
        (lv) =>
          estadoLiq !== "liquidado" ||
          (lv.liquidacion.estado !== "anulado" && !lv.liquidacion.anuladoAt),
      )
      : [];
  const celdasLiquidacion: Record<string, CeldaDetalle>[] = liquidacionesListadas.map((lv) => {
    const l = lv.liquidacion;
    const subComprobante =
      [
        // Misma fecha que el PDF del CVLP (alta de la liquidación).
        l.createdAt
          ? `${l.cbteNro != null ? "Emitida" : "Cargada"} ${fmtDate(l.createdAt)}`
          : null,
        l.cae ? `CAE ${l.cae}` : null,
        l.anuladoAt ? "Anulada" : null,
      ]
        .filter(Boolean)
        .join(" · ") || null;
    const abrirComprobante = abrirComprobanteLiquidacion(l);
    // Sin ARCA el comprobante es el adjunto: el PDF que arma Vialto va aparte.
    const verPdfLiq =
      !tieneLiqArca && l.cbteNro == null
        ? () => void descargarPdfLiquidacion(l.id, () => getToken(), tenantId || undefined)
        : undefined;
    return {
      liquidacion: {
        value: conAdjunto(
          abrirComprobante,
          l.cbteNro != null ? `N° ${nroComprobante(l.ptoVenta, l.cbteNro)}` : "Manual",
        ),
        sub:
          subComprobante || abrirComprobante || verPdfLiq ? (
            <>
              {subComprobante}
              {abrirComprobante && (
                <span className="block">
                  <VerComprobanteAdjunto onClick={abrirComprobante} />
                </span>
              )}
              {verPdfLiq && (
                <span className="block">
                  <VerPdfLiquidacionLink onClick={verPdfLiq} />
                </span>
              )}
            </>
          ) : undefined,
      },
      liquidado: { value: fmtMonto(lv.monto ?? l.liquido) },
    };
  });

  // Tabla como la de Facturación: Estado | Toneladas | Tarifa transportista | Total |
  // Liquidación | Liquidado (una fila por liquidación). Sin módulo de liquidaciones:
  // ... | Pagado | Saldo. Solo las columnas con dato.
  let filasLiquidacion: ReactNode[] = [];
  if (conTransportista) {
    const columnas: ColumnaDetalle[] = [];
    const primera: Record<string, CeldaDetalle> = {};
    if (tieneLiquidaciones && ver("liquidacionEstado") && estadoLiq) {
      columnas.push({ key: "estado", label: "Estado" });
      primera.estado = {
        value: (
          <BadgeEstadoViaje className={liquidacionEstadoBadgeClass[estadoLiq]}>
            {liquidacionEstadoLabel[estadoLiq] ?? estadoLiq}
          </BadgeEstadoViaje>
        ),
        sub:
          estadoLiq === "error_afip" || estadoLiq === "anulado"
            ? tooltipLiquidacionEstado(viaje)
            : undefined,
        subClassName: estadoLiq === "error_afip" ? "text-red-700" : "text-vialto-steel",
      };
    }
    columnas.push(...columnasPrecioTransp);
    Object.assign(primera, celdasPrecioTransp);
    let filas: Record<string, CeldaDetalle>[] = [primera];
    if (tieneLiquidaciones) {
      if (celdasLiquidacion.length > 0) {
        columnas.push(
          { key: "liquidacion", label: "Liquidación" },
          { key: "liquidado", label: "Liquidado", numero: true },
        );
        // La 1ª liquidación va en la misma fila; las siguientes, en filas aparte.
        filas = celdasLiquidacion.map((c, i) => (i === 0 ? { ...primera, ...c } : c));
      }
    } else if (saldoTransportista && saldoTransportista.totalAcordado > 0) {
      columnas.push(
        { key: "pagado", label: "Pagado", numero: true },
        { key: "saldo", label: "Saldo", numero: true },
      );
      primera.pagado = {
        value: fmtMonto(saldoTransportista.totalPagado, saldoTransportista.moneda),
      };
      primera.saldo = {
        value: saldoTransportista.pagado ? (
          <BadgeEstadoViaje className="border-emerald-500/80 bg-emerald-100 text-emerald-950">
            Pagado
          </BadgeEstadoViaje>
        ) : (
          fmtMonto(saldoTransportista.saldo, saldoTransportista.moneda)
        ),
      };
    }
    if (columnas.length > 0) {
      filasLiquidacion = [tablaDetalle("tabla-liquidacion", columnas, filas)];
    }
  }

  // El estado va embebido en la cabecera (bloque aparte a la derecha), no como sección.
  const estadoCabecera =
    filasEstado.length > 0 ? (
      <div>
        <p className="text-[10px] font-[family-name:var(--font-ui)] uppercase tracking-[0.18em] text-vialto-steel">
          Estado
        </p>
        <div className="mt-0.5">{filasEstado}</div>
      </div>
    ) : undefined;

  const columnasRemito = datosRemitoColumnasDetalle(viaje, ver);

  const secciones = [
    columnasRemito.length > 0 && (
      <SeccionDetalleViaje key="datos-remito" titulo="Datos del remito">
        {tablaDetalle(
          "tabla-datos-remito",
          columnasRemito.map(({ key, label }) => ({ key, label })),
          [
            Object.fromEntries(
              columnasRemito.map(({ key, value }) => [key, { value }]),
            ),
          ],
        )}
      </SeccionDetalleViaje>
    ),
    filasFacturacion.length > 0 && (
      <SeccionDetalleViaje
        key="facturacion"
        titulo="Facturación a cliente"
        accion={
          !bloqueado && ver("facturacionEstado") ? (
            <ViajeFacturacionIndicador
              viaje={viaje}
              tenantId={tenantId}
              onClickOverride={verFacturaOverride}
              variante="link"
            />
          ) : undefined
        }
      >
        {filasFacturacion}
      </SeccionDetalleViaje>
    ),
    filasLiquidacion.length > 0 && (
      <SeccionDetalleViaje
        key="liquidacion"
        titulo={tieneLiquidaciones ? `Liquidación a ${transpFrase}` : `Pago al ${transpFrase}`}
        accion={
          tieneLiquidaciones ? (
            !bloqueado && ver("liquidacionEstado") ? (
              <ViajeLiquidacionIndicador
                viaje={viaje}
                tenantId={tenantId}
                hasArca={tieneLiqArca}
                variante="link"
              />
            ) : undefined
          ) : !tieneLiquidaciones &&
            onRegistrarPago &&
            !bloqueado &&
            saldoTransportista &&
            !saldoTransportista.pagado ? (
            <AccionSeccionViaje onClick={onRegistrarPago}>Registrar pago</AccionSeccionViaje>
          ) : undefined
        }
      >
        {filasLiquidacion}
      </SeccionDetalleViaje>
    ),
  ].filter(Boolean);

  return (
    <ViewModalShell
      title={
        <span className="inline-flex items-center gap-3">
          <span>Viaje #{numeroVisibleViaje(viaje)}</span>
          {viajeUsaNumeroInterno(viaje) && (
            <AyudaIcono texto="Número interno: lo generó el sistema automáticamente." />
          )}
          {isVisible("detalle_viaje", "etapa") && (
            <span
              className={`text-xs uppercase tracking-[0.1em] border rounded-sm px-2 py-0.5 ${etapaViajeBadgeClass[viaje.etapa] ?? etapaViajeBadgeClassDefault
                }`}
            >
              {etapaViajeLabel[viaje.etapa] ?? viaje.etapa}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            {tieneFacturacion && isVisible("detalle_viaje", "facturacionEstado") && (
              <ViajeFacturacionIndicador viaje={viaje} tenantId={tenantId} onClickOverride={verFacturaOverride} />
            )}
            {isVisible("detalle_viaje", "liquidacionEstado") && (
              tieneLiquidaciones ? (
                <ViajeLiquidacionIndicador
                  viaje={viaje}
                  tenantId={tenantId}
                  hasArca={tieneLiqArca}
                  onRegistrarPago={onRegistrarPago}
                />
              ) : (
                <ViajePagoTransportistaIndicador
                  viaje={viaje}
                  onClick={onRegistrarPago}
                />
              )
            )}
          </span>
        </span>
      }
      onClose={bloqueado ? () => { } : onClose}
      ayuda="viaje-ver"
      maxWidthClass="sm:max-w-6xl"
      scrollBody
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={bloqueado}
            className={`${viewModalBtnGhost} disabled:cursor-not-allowed disabled:opacity-50`}
          >
            Cerrar
          </button>
          {tieneFacturacion && onFacturar && (
            <button
              type="button"
              onClick={onFacturar}
              disabled={bloqueado}
              className={`${viewModalBtnGhost} disabled:cursor-wait disabled:opacity-50`}
            >
              {facturando ? (
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  Abriendo…
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5">
                  <Receipt
                    className="h-3.5 w-3.5"
                    strokeWidth={1.75}
                    aria-hidden
                  />
                  Facturar
                </span>
              )}
            </button>
          )}
          {onLiquidar && (
            <button
              type="button"
              onClick={onLiquidar}
              disabled={bloqueado}
              className={`${viewModalBtnGhost} disabled:cursor-wait disabled:opacity-50`}
            >
              {liquidando ? (
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  Abriendo…
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5">
                  <Banknote
                    className="h-3.5 w-3.5"
                    strokeWidth={1.75}
                    aria-hidden
                  />
                  Liquidar
                </span>
              )}
            </button>
          )}
          {onCopiar && (
            <button
              type="button"
              onClick={onCopiar}
              disabled={bloqueado}
              className={`${viewModalBtnGhost} disabled:cursor-wait disabled:opacity-50`}
            >
              <span className="inline-flex items-center gap-1.5">
                <Copy
                  className="h-3.5 w-3.5"
                  strokeWidth={1.75}
                  aria-hidden
                />
                Copiar
              </span>
            </button>
          )}
          <span className="group relative inline-block">
            <button
              type="button"
              onClick={edicionBloqueadaPorValorizacion ? undefined : onEditar}
              disabled={bloqueado || edicionBloqueadaPorValorizacion}
              className={`${viewModalBtnPrimary}${bloqueado ? " cursor-wait" : ""}${edicionBloqueadaPorValorizacion
                  ? " cursor-not-allowed opacity-60 hover:border-vialto-charcoal/20 hover:bg-white hover:text-vialto-charcoal"
                  : ""
                }`}
            >
              {editando ? (
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  Abriendo…
                </span>
              ) : (
                "Editar"
              )}
            </button>
            {edicionBloqueadaPorValorizacion && (
              <div
                role="tooltip"
                className="pointer-events-none absolute bottom-full right-0 z-50 mb-2 w-max max-w-[220px] whitespace-normal rounded bg-vialto-charcoal px-2.5 py-1.5 text-center text-[11px] font-normal normal-case leading-tight tracking-normal text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100"
              >
                Viaje valorizado: solo editable por administradores
              </div>
            )}
          </span>
        </>
      }
    >
      <div className="flex flex-col divide-y divide-black/5">
        <div className="flex flex-col gap-4 pb-5">
          {/* Datos generales del viaje en un bloque compacto (igual que Facturas/Liquidaciones). */}
          {(datos.length > 0 || estadoCabecera) && (
            <DatosCabecera aside={estadoCabecera}>
              {datos.map((d) => (
                <Dato
                  key={d.key}
                  label={d.label}
                  value={d.value}
                  sub={d.sub}
                  className={d.className}
                  truncate={d.truncate}
                />
              ))}
            </DatosCabecera>
          )}
          {((ver("detalleCarga") && viaje.detalleCarga) ||
            (ver("observaciones") && viaje.observaciones)) && (
              <div className="grid gap-3 sm:grid-cols-2">
                {ver("detalleCarga") && viaje.detalleCarga && (
                  <div className="min-w-0">
                    <p className="text-[10px] font-[family-name:var(--font-ui)] uppercase tracking-[0.18em] text-vialto-steel">
                      Detalle de la mercadería
                    </p>
                    <p className="mt-0.5 whitespace-pre-line text-sm">{viaje.detalleCarga}</p>
                  </div>
                )}
                {ver("observaciones") && viaje.observaciones && (
                  <div className="min-w-0">
                    <p className="text-[10px] font-[family-name:var(--font-ui)] uppercase tracking-[0.18em] text-vialto-steel">
                      Observaciones
                    </p>
                    <p className="mt-0.5 whitespace-pre-line text-sm">{viaje.observaciones}</p>
                  </div>
                )}
              </div>
            )}
          {secciones.length > 0 && (
            // Una debajo de la otra (Facturación, después Liquidación): cada tabla usa
            // todo el ancho.
            <div className="flex flex-col gap-4">{secciones}</div>
          )}
        </div>

        {ver("adjuntos") && (
          <ViajeAdjuntosSeccion
            key={viaje.id}
            viaje={viaje}
            tenantId={tenantId}
            puedeEditar={puedeEditarAdjuntos && !bloqueado}
            onViajeActualizado={onViajeActualizado}
          />
        )}

        {esMultiCliente && (
          <div className="py-5">
            <p className="text-xs uppercase tracking-[0.12em] text-vialto-steel mb-3">
              Clientes del viaje
              <span className="ml-2 font-normal normal-case tracking-normal">
                ({clientesDetalle.length})
              </span>
            </p>
            <ListadoDatos
              columns={[
                {
                  id: "cliente",
                  header: "Cliente",
                  primary: true,
                  cell: (c) => c.nombre,
                  tdClassName: listadoTablaTdClass,
                },
                {
                  id: "ruta",
                  header: "Ruta",
                  cell: (c) => c.ruta,
                  tdClassName: `${listadoTablaTdClass} text-vialto-steel`,
                },
                {
                  id: "carga",
                  header: "Carga",
                  cell: (c) => c.carga,
                  tdClassName: `${listadoTablaTdClass} text-vialto-steel`,
                },
                ...(tieneFacturacion
                  ? [
                      {
                        id: "facturado",
                        header: "Facturado",
                        cell: (c: (typeof clientesDetalle)[number]) =>
                          c.facturado
                            ? `Sí${c.ivaPct != null ? ` (${c.ivaPct}% IVA)` : ""}`
                            : "No",
                        tdClassName: `${listadoTablaTdClass} text-vialto-steel whitespace-nowrap`,
                      },
                    ]
                  : []),
                {
                  id: "monto",
                  header: "Monto",
                  cell: (c) => (
                    <span className="inline-flex items-center justify-end gap-1.5">
                      {tieneFacturacion && c.facturado && c.ivaPct != null && (
                        <span
                          className="rounded-sm border border-black/10 px-1 py-px text-[9px] font-normal uppercase tracking-wide text-vialto-steel"
                          title={`Incluye ${c.ivaPct}% de IVA`}
                        >
                          Con IVA
                        </span>
                      )}
                      {c.monto != null ? (
                        fmtMonto(c.monto, c.monedaMonto)
                      ) : (
                        <span className="inline-flex items-center rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-900">
                          Pendiente
                        </span>
                      )}
                    </span>
                  ),
                  thClassName: `${listadoTablaThClass} text-right`,
                  tdClassName: `${listadoTablaTdClass} text-right tabular-nums whitespace-nowrap font-medium`,
                },
              ]}
              rows={clientesDetalle}
              rowKey={(c) => c.id}
              emptyMessage="Sin clientes."
            />
            <p className="mt-2 text-right text-xs text-vialto-steel">
              Total del viaje: {totalMultiCliente}
            </p>
          </div>
        )}

        {isVisible("detalle_viaje", "otrosGastos") &&
          viaje.otrosGastos &&
          viaje.otrosGastos.length > 0 && (
            <div className="py-5">
              <p className="text-xs uppercase tracking-[0.12em] text-vialto-steel mb-3">
                Gastos adicionales
                <span className="ml-2 font-normal normal-case tracking-normal">
                  ({viaje.otrosGastos.length})
                </span>
              </p>
              <ListadoDatos
                columns={[
                  {
                    id: "descripcion",
                    header: "Descripción",
                    primary: true,
                    cell: (g) => g.descripcion || "—",
                    tdClassName: listadoTablaTdClass,
                  },
                  {
                    id: "fecha",
                    header: "Fecha",
                    cell: (g) => fmtDate(g.fecha),
                    tdClassName: `${listadoTablaTdClass} text-vialto-steel whitespace-nowrap`,
                  },
                  {
                    id: "cargadoPor",
                    header: "Cargado por",
                    cell: (g) => (
                      <OtroGastoAutorDisplay
                        row={g}
                        labelMap={userLabelMap}
                        className="max-w-[11rem]"
                      />
                    ),
                    tdClassName: `${listadoTablaTdClass} text-vialto-steel`,
                  },
                  {
                    id: "monto",
                    header: "Monto",
                    cell: (g) => fmtMonto(g.monto, g.moneda),
                    thClassName: `${listadoTablaThClass} text-right`,
                    tdClassName: `${listadoTablaTdClass} text-right tabular-nums whitespace-nowrap font-medium`,
                  },
                ]}
                rows={viaje.otrosGastos}
                rowKey={(g) =>
                  `${g.descripcion ?? ""}-${g.fecha ?? ""}-${g.monto ?? ""}`
                }
                emptyMessage="Sin gastos registrados."
              />
            </div>
          )}

        {isVisible("detalle_viaje", "pagosTransportista") &&
          viaje.pagosTransportista &&
          viaje.pagosTransportista.length > 0 && (
            <div className="pt-5">
              <p className="text-xs uppercase tracking-[0.12em] text-vialto-steel mb-3">
                Pagos al transportista
                <span className="ml-2 font-normal normal-case tracking-normal">
                  ({viaje.pagosTransportista.length})
                </span>
              </p>
              <ListadoDatos
                columns={[
                  {
                    id: "fecha",
                    header: "Fecha",
                    primary: true,
                    cell: (p) => fmtDate(p.fecha),
                    tdClassName: `${listadoTablaTdClass} text-vialto-steel whitespace-nowrap`,
                  },
                  {
                    id: "metodo",
                    header: "Método",
                    cell: (p) => p.metodo || "—",
                    tdClassName: `${listadoTablaTdClass} text-vialto-steel`,
                  },
                  {
                    id: "observaciones",
                    header: "Observaciones",
                    cell: (p) => p.observaciones || "—",
                    tdClassName: `${listadoTablaTdClass} text-vialto-steel`,
                  },
                  {
                    id: "monto",
                    header: "Monto",
                    cell: (p) => fmtMonto(p.monto, p.moneda),
                    thClassName: `${listadoTablaThClass} text-right`,
                    tdClassName: `${listadoTablaTdClass} text-right tabular-nums whitespace-nowrap font-medium`,
                  },
                ]}
                rows={viaje.pagosTransportista}
                rowKey={(p) =>
                  `${p.fecha ?? ""}-${p.metodo ?? ""}-${p.monto ?? ""}`
                }
                emptyMessage="Sin pagos registrados."
              />
            </div>
          )}
      </div>
      {visorAdjunto}
    </ViewModalShell>
  );
}
