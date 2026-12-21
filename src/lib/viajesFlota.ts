import { normalizeViajeMoneda } from "@/lib/currencyMask";
import { facturacionPermiteVincular, tramoDisponibleParaFacturaNueva } from "@/lib/viajesIndicadores";
import {
  importeACobrarFactura,
  importeNetoViajeParaFactura,
} from "@/lib/facturaTotales";

import type {
  Chofer,
  Cliente,
  Tenant,
  Transportista,
  Vehiculo,
  Viaje,
} from "@/types/api";

/** ID que se muestra en toda vista/documento humano de un viaje: el ID personalizado del
 * cliente (ej. CTG) si está cargado, o el correlativo interno autogenerado si no. */
export function numeroVisibleViaje(v: {
  numero: string;
  numeroIdentificacionPersonalizado?: string | null;
}): string {
  return v.numeroIdentificacionPersonalizado?.trim() || v.numero;
}

/** `true` si el viaje no tiene ID personalizado cargado y se está mostrando el número interno. */
export function viajeUsaNumeroInterno(v: {
  numeroIdentificacionPersonalizado?: string | null;
}): boolean {
  return !v.numeroIdentificacionPersonalizado?.trim();
}

/** Label del campo de ID personalizado de viaje, configurable por tenant (default: "ID propio"). */
export function labelIdentificacionPersonalizadaViajes(
  tenant: Pick<Tenant, "labelIdentificacionPersonalizadaViajes"> | null | undefined,
): string {
  return (
    tenant?.labelIdentificacionPersonalizadaViajes?.trim() ||
    "ID propio"
  );
}

/** `true` si el tenant muestra la columna/campo dedicado "ID Sistema" (default: true). */
export function idSistemaHabilitado(
  tenant: Pick<Tenant, "idSistemaHabilitado"> | null | undefined,
): boolean {
  return tenant?.idSistemaHabilitado ?? true;
}

/** `true` si el tenant muestra el campo/columna dedicado "ID Propio 1" (default: true). */
export function idPropio1Habilitado(
  tenant: Pick<Tenant, "idPropio1Habilitado"> | null | undefined,
): boolean {
  return tenant?.idPropio1Habilitado ?? true;
}

/** `true` si el tenant habilitó el campo "ID Propio 2" (deshabilitado por defecto). */
export function idPropio2Habilitado(
  tenant: Pick<Tenant, "idPropio2Habilitado"> | null | undefined,
): boolean {
  return !!tenant?.idPropio2Habilitado;
}

/** Label configurable del campo "ID Propio 2" (default: "ID Propio 2"). */
export function idPropio2Label(
  tenant: Pick<Tenant, "idPropio2Label"> | null | undefined,
): string {
  return tenant?.idPropio2Label?.trim() || "ID Propio 2";
}

/**
 * Label del campo/columna "Cantidad" (cantidadFactura/cantidadTransportista) según la
 * unidad de cantidad de flete del tenant, con el nombre completo: "Toneladas" si factura
 * por TN (default), "Unidades" si factura por unidades (`Tenant.unidadCantidadViajes`).
 */
export function labelCantidadViajes(
  tenant: Pick<Tenant, "unidadCantidadViajes"> | null | undefined,
): string {
  return tenant?.unidadCantidadViajes === "UD" ? "Unidades" : "Toneladas";
}

/** Choferes con flota propia (`transportistaId` vacío en maestro). */
export function choferesFlotaPropia(choferes: Chofer[]): Chofer[] {
  return choferes.filter((c) => !c.transportistaId?.trim());
}

/**
 * Choferes elegibles en un viaje con transportista externo:
 * sin transportista asignado o vinculados al contratante seleccionado.
 */
export function choferesParaTransportistaExterno(
  choferes: Chofer[],
  transportistaId: string,
): Chofer[] {
  const tid = transportistaId.trim();
  if (!tid) return choferes;
  return choferes.filter(
    (c) => !c.transportistaId?.trim() || c.transportistaId.trim() === tid,
  );
}

/** Vehículos con flota propia. */
export function vehiculosFlotaPropia(vehiculos: Vehiculo[]): Vehiculo[] {
  return vehiculos.filter((v) => !v.transportistaId?.trim());
}

/** Textos de ayuda cuando no hay recursos de flota propia pero sí hay registros “externos”. */
export function mensajesAyudaFlotaPropia(
  choferes: Chofer[],
  vehiculos: Vehiculo[],
): { chofer?: string; vehiculo?: string } {
  const cp = choferesFlotaPropia(choferes);
  const vp = vehiculosFlotaPropia(vehiculos);
  const out: { chofer?: string; vehiculo?: string } = {};
  if (cp.length === 0 && choferes.length > 0) {
    out.chofer =
      "Todos los choferes están asignados a transportistas externos. Para usarlos en flota propia, editá el chofer y elegí «Flota propia», o creá uno nuevo.";
  }
  if (vp.length === 0 && vehiculos.length > 0) {
    out.vehiculo =
      "Todos los vehículos están asignados a transportistas externos. Para flota propia, editá el vehículo y elegí «Flota propia», o cargá uno nuevo.";
  }
  return out;
}

/**
 * Alinea el id guardado con una opción real del `<select>` (evita estado vacío cuando el API
 * devolvió un id obsoleto o tipos distintos string/number).
 */
export function normalizarIdEnLista(
  raw: string | number | null | undefined,
  lista: { id: string }[],
): string {
  const s = raw != null && raw !== "" ? String(raw).trim() : "";
  if (s && lista.some((x) => x.id === s)) return s;
  return lista[0]?.id ?? "";
}

/** Si `raw` está vacío o ya no está en `lista`, devuelve `''`. No elige el primer ítem por defecto. */
export function mantenerIdSiEnLista<T extends { id: string }>(
  raw: string | number | null | undefined,
  lista: T[],
): string {
  const s = raw != null && raw !== "" ? String(raw).trim() : "";
  if (!s) return "";
  return lista.some((x) => x.id === s) ? s : "";
}

/** Une listas de maestro sin duplicar por `id` (p. ej. entidades creadas en la sesión). */
export function mergeMaestroPorId<T extends { id: string }>(
  base: T[],
  extras: T[],
): T[] {
  if (extras.length === 0) return base;
  const ids = new Set(base.map((x) => x.id));
  return [...base, ...extras.filter((x) => !ids.has(x.id))];
}

function stubCliente(v: Viaje, c: { id: string; nombre: string }): Cliente {
  return {
    id: c.id,
    tenantId: v.tenantId,
    nombre: c.nombre,
    pais: null,
    idFiscal: null,
    email: null,
    telefono: null,
    direccion: null,
    condicionIva: null,
    condicionTributaria: null,
    createdAt: "",
  };
}

function stubTransportista(
  v: Viaje,
  t: { id: string; nombre: string },
): Transportista {
  return {
    id: t.id,
    tenantId: v.tenantId,
    nombre: t.nombre,
    tipo: "transportista",
    activo: true,
    pais: null,
    idFiscal: null,
    email: null,
    telefono: null,
    domicilio: null,
    condicionIva: null,
    condicionTributaria: null,
    paut: null,
    permisoInternacional: null,
    fechaVencimientoPermiso: null,
    comisionPct: null,
    createdAt: "",
  };
}

function stubChofer(
  v: Viaje,
  ch: Pick<Chofer, "id" | "nombre"> &
    Partial<Pick<Chofer, "dni" | "cuit" | "telefono" | "transportistaId">>,
): Chofer {
  return {
    id: ch.id,
    tenantId: v.tenantId,
    nombre: ch.nombre,
    dni: ch.dni ?? null,
    cuit: ch.cuit ?? null,
    licencia: null,
    licenciaVence: null,
    telefono: ch.telefono ?? null,
    transportistaId: ch.transportistaId ?? null,
    activo: true,
    createdAt: "",
  };
}

function stubVehiculo(
  v: Viaje,
  veh: Pick<Vehiculo, "id" | "patente" | "tipo">,
): Vehiculo {
  return {
    id: veh.id,
    tenantId: v.tenantId,
    patente: veh.patente,
    tipo: veh.tipo,
    marca: null,
    modelo: null,
    año: null,
    anio: null,
    kmActual: 0,
    nroChasis: null,
    poliza: null,
    vencimientoPoliza: null,
    tara: null,
    precinto: null,
    transportistaId: null,
    activo: true,
    createdAt: "",
  };
}

/** Stubs mínimos desde relaciones del viaje (para que los selectores muestren la etiqueta). */
export function entidadesMaestroStubsDesdeViaje(v: Viaje): {
  clientes: Cliente[];
  choferes: Chofer[];
  transportistas: Transportista[];
  vehiculos: Vehiculo[];
} {
  const clientes: Cliente[] = [];
  const choferes: Chofer[] = [];
  const transportistas: Transportista[] = [];
  const vehiculos: Vehiculo[] = [];

  if (v.cliente) clientes.push(stubCliente(v, v.cliente));
  if (v.chofer) {
    choferes.push(stubChofer(v, v.chofer));
  } else if (v.choferId?.trim()) {
    choferes.push(
      stubChofer(v, {
        id: v.choferId.trim(),
        nombre: `Chofer #${v.choferId.trim().slice(0, 8)}`,
      }),
    );
  }
  if (v.transportista)
    transportistas.push(stubTransportista(v, v.transportista));
  if (v.transportistaEfectivo) {
    transportistas.push(stubTransportista(v, v.transportistaEfectivo));
  }
  for (const vv of v.vehiculosViaje ?? []) {
    if (vv.vehiculo) vehiculos.push(stubVehiculo(v, vv.vehiculo));
  }

  return { clientes, choferes, transportistas, vehiculos };
}

export type MaestroListasViaje = {
  clientes: Cliente[];
  choferes: Chofer[];
  transportistas: Transportista[];
  vehiculos: Vehiculo[];
};

/** Listas de maestro para edición: catálogo + stubs del viaje. */
export function maestroListasParaEdicionViaje(
  v: Viaje,
  base: MaestroListasViaje,
): MaestroListasViaje {
  const stubs = entidadesMaestroStubsDesdeViaje(v);
  return {
    clientes: mergeMaestroPorId(base.clientes, stubs.clientes),
    transportistas: mergeMaestroPorId(
      base.transportistas,
      stubs.transportistas,
    ),
    choferes: mergeMaestroPorId(base.choferes, stubs.choferes),
    vehiculos: mergeMaestroPorId(base.vehiculos, stubs.vehiculos),
  };
}

export function vehiculoIdsDesdeRows(rows: { vehiculoId: string }[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const r of rows) {
    const id = String(r.vehiculoId ?? "").trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

/** Flota propia: chofer válido y al menos un vehículo de la lista de flota propia. */
export function flotaPropiaVehiculosListaValida(
  choferId: unknown,
  vehiculoIds: string[],
  choferes: Chofer[],
  vehiculos: Vehiculo[],
): boolean {
  const c = String(choferId ?? "").trim();
  if (!c || vehiculoIds.length === 0) return false;
  if (!choferes.some((x) => x.id === c)) return false;
  const vp = vehiculosFlotaPropia(vehiculos);
  const permitidos = new Set(vp.map((x) => x.id));
  return vehiculoIds.every((id) => permitidos.has(id));
}

/** Número a mostrar en listados: denormalizado en el viaje o el de la factura vinculada (include). */
export function numeroFacturaVisibleViaje(
  v: Pick<Viaje, "nroFactura"> & { factura?: { numero?: string } | null },
): string {
  const a = v.nroFactura?.trim();
  if (a) return a;
  return (v.factura?.numero ?? "").trim();
}

/**
 * El viaje está actualmente facturado (no disponible para vincular a una factura nueva).
 * Una factura anulada NO cuenta — el viaje vuelve a estar disponible para re-facturar
 * (fix del bug histórico: antes se miraba solo la presencia de `facturaId`, sin
 * importar si esa factura seguía vigente).
 */
export function viajeTieneFacturaAsignada(v: Pick<Viaje, "facturacionEstado">): boolean {
  return !facturacionPermiteVincular(v.facturacionEstado);
}

export type ViajesFiltradosParaFacturaOpciones = {
  /**
   * Al editar una factura, los viajes ya vinculados a esa factura no deben excluirse
   * por `viajeTieneFacturaAsignada` (si no, la lista queda vacía y se pierde la selección).
   */
  facturaEdicionId?: string | null;
  /** IDs guardados en la factura (por si el listado de viajes no trae `facturaId` en cada fila). */
  viajeIdsFacturaEdicion?: readonly string[] | null;
};

function viajePerteneceAFacturaEnEdicion(
  v: Viaje,
  facturaId: string,
  viajeIdsFacturaEdicion?: readonly string[] | null,
): boolean {
  if (viajeIdsFacturaEdicion?.includes(v.id)) return true;
  if (v.facturaId === facturaId) return true;
  if (v.factura?.id === facturaId) return true;
  return false;
}

/**
 * Disponibilidad real de un viaje para UN cliente puntual (principal o adicional vía
 * `clientesViaje`): no cancelado, sin factura vigente (`tramoDisponibleParaFacturaNueva`,
 * que a diferencia de `facturacionPermiteVincular` no cuenta un borrador ARCA sin emitir
 * como disponible) y no cobrado. `pertenece` indica si el viaje corresponde a ese cliente
 * (como principal o adicional), independiente de si está facturable ahora mismo.
 */
function tramoFacturableParaCliente(
  v: Viaje,
  clienteId: string,
): { pertenece: boolean; facturable: boolean } {
  const tramo:
    | {
        facturacionEstado: string;
        facturaId?: string | null;
        factura?: { arcaEstado?: string | null } | null;
        monto?: number | null;
        cantidadFactura?: number | null;
        precioUnitarioFactura?: number | null;
        cantidad?: number | null;
        precioUnitario?: number | null;
      }
    | undefined =
    v.clienteId === clienteId
      ? v
      : v.clientesViaje?.find((vc) => vc.clienteId === clienteId);
  if (!tramo) return { pertenece: false, facturable: false };
  if (v.etapa === "cancelado") return { pertenece: true, facturable: false };

  const cantidad = tramo.cantidadFactura ?? tramo.cantidad;
  const precioUnitario = tramo.precioUnitarioFactura ?? tramo.precioUnitario;
  const tieneMonto =
    (typeof tramo.monto === "number" && tramo.monto > 0) ||
    (typeof cantidad === "number" &&
      cantidad > 0 &&
      typeof precioUnitario === "number" &&
      precioUnitario > 0);

  const facturable =
    tieneMonto &&
    tramoDisponibleParaFacturaNueva(tramo) &&
    facturacionPermiteVincular(tramo.facturacionEstado) &&
    tramo.facturacionEstado !== "cobrado";
  return { pertenece: true, facturable };
}

/**
 * El tramo del viaje correspondiente a `clienteId` se puede incluir en una factura nueva.
 * Mismo criterio que `viajesFiltradosParaFactura` (los viajes que muestra "Nueva factura"):
 * mira solo la facturación al cliente, no la liquidación al transportista.
 */
export function viajeFacturableParaCliente(v: Viaje, clienteId: string): boolean {
  const cid = clienteId.trim();
  return Boolean(cid) && tramoFacturableParaCliente(v, cid).facturable;
}

/**
 * Viajes que se pueden vincular a una factura de cliente: viajes del
 * `clienteId` elegido. Excluye viajes que ya tienen factura asignada,
 * cobrados y cancelados. Con `opciones` de edición, mantiene visibles los
 * viajes ya vinculados a esa factura.
 */
export function viajesFiltradosParaFactura(
  todos: Viaje[],
  clienteId: string,
  opciones?: ViajesFiltradosParaFacturaOpciones,
): Viaje[] {
  const cid = clienteId.trim();
  if (!cid) return [];
  const list = todos.filter((v) => tramoFacturableParaCliente(v, cid).pertenece);

  const fid = opciones?.facturaEdicionId?.trim() || null;
  const idsFactura = opciones?.viajeIdsFacturaEdicion;

  const base = list.filter((v) => {
    const enEstaFactura = Boolean(
      fid && viajePerteneceAFacturaEnEdicion(v, fid, idsFactura),
    );
    if (enEstaFactura) return true;
    return tramoFacturableParaCliente(v, cid).facturable;
  });

  if (!fid || !idsFactura?.length) return base;

  const seen = new Set(base.map((v) => v.id));
  const extra: Viaje[] = [];
  for (const id of idsFactura) {
    if (seen.has(id)) continue;
    const v = todos.find((x) => x.id === id);
    if (!v) continue;
    const perteneceAlCliente =
      v.clienteId === cid ||
      (v.clientesViaje ?? []).some((vc) => vc.clienteId === cid);
    if (!perteneceAlCliente) continue;
    seen.add(id);
    extra.push(v);
  }
  return [...base, ...extra];
}

/**
 * IDs de clientes con al menos un viaje disponible para vincular a una factura nueva
 * (mismo criterio de disponibilidad que `viajesFiltradosParaFactura`, pero sin acotar a
 * un cliente puntual). Contempla tanto el cliente principal del viaje (`clienteId`) como
 * los clientes adicionales de un viaje multi-cliente (`clientesViaje`), cada uno con su
 * propio `facturacionEstado`. Usado para no listar en el select de "Nueva factura"
 * clientes que no tienen nada pendiente de facturar.
 */
export function clientesConViajesPendientesFactura(
  todos: Viaje[],
  opciones?: { hasArca?: boolean },
): Set<string> {
  const ids = new Set<string>();
  for (const v of todos) {
    // Con ARCA no se factura en USD: esos viajes no aparecen en la tabla de la factura
    // (`viajesNueva` filtra con `arcaBloqueaFacturarUsd` sobre la moneda del viaje), así
    // que tampoco cuentan para ofrecer al cliente — si no, se elegía y la tabla quedaba vacía.
    if (opciones?.hasArca && normalizeViajeMoneda(v.monedaMonto) === "USD") continue;
    if (v.clienteId && tramoFacturableParaCliente(v, v.clienteId).facturable) {
      ids.add(v.clienteId);
    }
    for (const vc of v.clientesViaje ?? []) {
      if (vc.clienteId && tramoFacturableParaCliente(v, vc.clienteId).facturable) {
        ids.add(vc.clienteId);
      }
    }
  }
  return ids;
}

/**
 * Clientes de un viaje puntual con tramo disponible para facturar (mismo criterio que
 * `clientesConViajesPendientesFactura`, respetando el bloqueo de USD con ARCA por tramo).
 * Conserva el orden del viaje (principal primero, luego adicionales) y cae al stub del
 * viaje si el cliente todavía no está en `clientesCatalogo`.
 */
export function clientesFacturablesDeViaje(
  v: Viaje,
  clientesCatalogo: Cliente[],
  opciones?: { hasArca?: boolean },
): Cliente[] {
  const out: Cliente[] = [];
  const seen = new Set<string>();

  const agregar = (
    cid: string | null | undefined,
    stub: { id: string; nombre: string; condicionIva?: number | null } | undefined,
    monedaTramo: string | null | undefined,
  ) => {
    const id = cid?.trim();
    if (!id || seen.has(id)) return;
    if (opciones?.hasArca && normalizeViajeMoneda(monedaTramo) === "USD") return;
    if (!tramoFacturableParaCliente(v, id).facturable) return;
    seen.add(id);

    const delCatalogo = clientesCatalogo.find((c) => c.id === id);
    if (delCatalogo) {
      out.push(delCatalogo);
      return;
    }

    const base = stubCliente(v, { id, nombre: stub?.nombre ?? id });
    out.push(
      stub?.condicionIva !== undefined
        ? { ...base, condicionIva: stub.condicionIva }
        : base,
    );
  };

  agregar(v.clienteId, v.cliente, v.monedaMonto);
  for (const vc of v.clientesViaje ?? []) {
    agregar(vc.clienteId, vc.cliente, vc.monedaMonto ?? v.monedaMonto);
  }
  return out;
}

/**
 * Formato de importe de viaje alineado con listados (ARS / USD).
 * `conMoneda: false` = solo "$" (cuando la moneda ya figura en el encabezado de la columna).
 */
export function formatViajeImporteForListado(
  m: number,
  moneda?: string | null,
  conMoneda = true,
): string {
  const mon = normalizeViajeMoneda(moneda);
  const locale = mon === "USD" ? "en-US" : "es-AR";
  const formatted = m.toLocaleString(locale);
  if (!conMoneda) return `$ ${formatted}`;
  return mon === "USD" ? `US$ ${formatted}` : `ARS $ ${formatted}`;
}

/** Celda de tabla: monto a facturar. */
export function textoMontoFacturarListado(v: Viaje, conMoneda = true): string {
  const hasDesglose =
    v.cantidadFactura != null && v.precioUnitarioFactura != null;
  if (!hasDesglose && v.monto == null) return "—";
  return formatViajeImporteForListado(
    importeNetoViajeParaFactura(v),
    v.monedaMonto,
    conMoneda,
  );
}

/**
 * Nombre del cliente en tablas de viajes: relación del API o búsqueda por `clienteId` en el maestro cargado.
 */
export function nombreClienteListadoViaje(
  v: Viaje,
  clientes?: Cliente[],
): string {
  const desdeApi = v.cliente?.nombre?.trim();
  if (desdeApi) return desdeApi;
  const cid = v.clienteId?.trim();
  if (cid && clientes?.length) {
    const c = clientes.find((x) => x.id === cid);
    if (c?.nombre?.trim()) return c.nombre.trim();
  }
  return "—";
}

/** Ruta/carga de un cliente del viaje (principal o adicional) para listados. */
export type ClienteRutaListadoViaje = {
  clienteId: string;
  nombre: string;
  origen: string | null;
  destino: string | null;
  destinosViaje?: Array<{ id: string; orden: number; etiqueta: string }>;
};

/**
 * Todos los clientes del viaje (principal primero, luego `clientesViaje` en orden) con
 * su propio nombre/origen/destino — para no mostrar en listados solo el primero.
 */
export function clientesRutaListadoViaje(
  v: Viaje,
  clientes?: Cliente[],
): ClienteRutaListadoViaje[] {
  const out: ClienteRutaListadoViaje[] = [
    {
      clienteId: v.clienteId,
      nombre: nombreClienteListadoViaje(v, clientes),
      origen: v.origen,
      destino: v.destino,
      destinosViaje: v.destinosViaje,
    },
  ];
  for (const c of v.clientesViaje ?? []) {
    const nombre =
      c.cliente?.nombre?.trim() ||
      clientes?.find((x) => x.id === c.clienteId)?.nombre?.trim() ||
      "—";
    out.push({
      clienteId: c.clienteId,
      nombre,
      origen: c.origen,
      destino: c.destino,
      destinosViaje: c.destinosCliente,
    });
  }
  return out;
}

export interface NavegacionCopiarViaje {
  to: string;
  state: {
    copiarDe: {
      clienteIds: string[];
      transportistaId: string | null;
      modo: 'propio' | 'externo';
    };
  };
}

/**
 * Construye la URL y el estado de navegación para duplicar/copiar un viaje en el alta (/viajes/nuevo),
 * preservando los clientes (principal y adicionales) y el porteador/modo operativo.
 */
export function armarNavegacionCopiarViaje(
  v: Pick<Viaje, 'clienteId' | 'clientesViaje' | 'transportistaId'>,
  options?: { tenantId?: string },
): NavegacionCopiarViaje {
  const clienteIds = [
    ...(v.clienteId ? [v.clienteId] : []),
    ...(v.clientesViaje ?? []).map((c) => c.clienteId),
  ].filter(Boolean);
  const isPropio = !v.transportistaId;
  const modo: 'propio' | 'externo' = isPropio ? 'propio' : 'externo';
  const transportistaId = v.transportistaId ?? '';

  const params = new URLSearchParams();
  if (options?.tenantId) {
    params.set('tenantId', options.tenantId);
  }
  if (clienteIds.length === 1) {
    params.set('clienteId', clienteIds[0]);
  } else if (clienteIds.length > 1) {
    params.set('clienteIds', clienteIds.join(','));
  }
  if (transportistaId) {
    params.set('transportistaId', transportistaId);
  } else {
    params.set('modo', 'propio');
  }

  return {
    to: `/viajes/nuevo?${params.toString()}`,
    state: {
      copiarDe: {
        clienteIds,
        transportistaId: transportistaId || null,
        modo,
      },
    },
  };
}

/**
 * Nombre del chofer en tablas de viajes: relación del API o búsqueda por `choferId` en el maestro cargado.
 */
export function nombreChoferListadoViaje(v: Viaje, choferes?: Chofer[]): string {
  const desdeApi = v.chofer?.nombre?.trim();
  if (desdeApi) return desdeApi;
  const chid = v.choferId?.trim();
  if (chid && choferes?.length) {
    const c = choferes.find((x) => x.id === chid);
    if (c?.nombre?.trim()) return c.nombre.trim();
  }
  return "—";
}

const FLOTA_PROPIA_LISTADO = "Flota propia";

/**
 * Transportista externo (nombre) o «Flota propia» si el viaje no tiene `transportistaId`.
 */
export function nombreTransportistaExternoListadoViaje(
  v: Viaje,
  transportistas?: Transportista[],
): string {
  const tid = v.transportistaId?.trim();
  if (!tid) return FLOTA_PROPIA_LISTADO;

  const desdeApi = v.transportista?.nombre?.trim();
  if (desdeApi) return desdeApi;
  if (transportistas?.length) {
    const t = transportistas.find((x) => x.id === tid);
    if (t?.nombre?.trim()) return t.nombre.trim();
  }
  return "—";
}

/** Id del transportista que realiza el flete (scalar API o relación incluida). */
export function transportistaEfectivoIdDesdeViaje(
  v: Pick<Viaje, "transportistaEfectivoId" | "transportistaEfectivo">,
): string {
  return (
    v.transportistaEfectivoId ??
    v.transportistaEfectivo?.id ??
    ""
  ).trim();
}

export type ViajeTransportistaExternoDraft = {
  operacionModo: "externo" | "propio" | null;
  transportistaId: string;
  realizaFlete: boolean;
  transportistaEfectivoId: string;
};

/** Validación cuando el contratante no realiza el flete (subcontratación). */
export function mensajeErrorTransportistaEfectivoExterno(
  slice: ViajeTransportistaExternoDraft,
): string | null {
  if (slice.operacionModo !== "externo") return null;
  if (!slice.transportistaId.trim()) return null;
  if (slice.realizaFlete) return null;
  if (!slice.transportistaEfectivoId.trim()) {
    return "Campo obligatorio";
  }
  if (slice.transportistaEfectivoId.trim() === slice.transportistaId.trim()) {
    return "El transportista que realiza el flete debe ser distinto del contratante.";
  }
  return null;
}

/**
 * Transportista que efectivamente realiza el flete (si difiere del contratante).
 * Devuelve null si el transportista contratante es el mismo que realiza el flete.
 */
export function nombreTransportistaEfectivoListadoViaje(
  v: Viaje,
  transportistas?: Transportista[],
): string | null {
  const eid = transportistaEfectivoIdDesdeViaje(v);
  if (!eid) return null;

  const desdeApi = v.transportistaEfectivo?.nombre?.trim();
  if (desdeApi) return desdeApi;
  if (transportistas?.length) {
    const t = transportistas.find((x) => x.id === eid);
    if (t?.nombre?.trim()) return t.nombre.trim();
  }
  return null;
}

/**
 * Devuelve la moneda única si todos los viajes seleccionados comparten la misma,
 * null si hay mezcla, o 'ARS' si no hay viajes seleccionados.
 */
export function monedaUnicaDeViajes(
  viajeIds: string[],
  viajes: Viaje[],
): string | null {
  if (viajeIds.length === 0) return "ARS";
  const monedas = new Set<string>();
  for (const id of viajeIds) {
    const v = viajes.find((x) => x.id === id);
    if (!v) continue;
    monedas.add(normalizeViajeMoneda(v.monedaMonto));
  }
  if (monedas.size === 0) return "ARS";
  if (monedas.size > 1) return null;
  return [...monedas][0];
}

/**
 * Suma importes de viajes seleccionados, separando ARS y USD (no mezcla montos entre monedas).
 */
export function textoImporteFacturaSeleccion(
  viajeIds: string[],
  viajes: Viaje[],
): string {
  let ars = 0;
  let usd = 0;
  for (const id of viajeIds) {
    const v = viajes.find((x) => x.id === id);
    if (!v) continue;

    const monto = importeNetoViajeParaFactura(v);
    const moneda = v.monedaMonto;

    if (monto <= 0 && v.monto == null) continue;
    if (normalizeViajeMoneda(moneda) === "USD") usd += monto;
    else ars += monto;
  }
  const parts: string[] = [];
  if (ars > 0) {
    parts.push(
      `$ ${ars.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ARS`,
    );
  }
  if (usd > 0) {
    parts.push(
      `US$ ${usd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    );
  }
  if (parts.length === 0) return "—";
  return parts.join(" · ");
}

export function textoImporteMonedaFactura(
  moneda: string | null | undefined,
  monto: number,
): string {
  const n = Number.isFinite(monto) ? monto : 0;
  if (moneda === "USD") {
    return `US$ ${n.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  return `$ ${n.toLocaleString("es-AR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Importe mostrado en tabla de facturas y exportaciones.
 * Siempre muestra el total real con IVA incluido (empresas con y sin ARCA).
 */
export function textoImporteFacturaListado(
  f: {
    viajeIds: string[];
    importe: number;
    moneda?: string;
    facturarPorTramo?: boolean;
    tramos?: { monto: number; ivaPct: number }[];
    ivaPct?: number | null;
    ivaMonto?: number | null;
    importeACobrar?: number;
  },
  _viajes?: Viaje[],
  opts?: { hasArca?: boolean },
): string {
  const total = importeACobrarFactura(f, opts?.hasArca);
  if (total <= 0 && (!f.importe || f.importe === 0)) {
    return "—";
  }
  return textoImporteMonedaFactura(f.moneda, total);
}
