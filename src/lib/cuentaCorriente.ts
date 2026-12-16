import { apiFetch, apiJson, ApiError, extractApiErrorMessage } from '@/lib/api';
import { formatCurrencyArFromNumber } from '@/lib/currencyMask';
import { descargarRespuesta } from '@/lib/downloadFilename';
import { roundMoney2 } from '@/lib/facturaTotales';

/** Lo que se carga a mano: venta/compra (cargo) o cobro/pago. */
export type TipoMovimientoCc = 'cargo' | 'pago';
/**
 * Tipo de un movimiento guardado. `credito` = anulación (nota de crédito): va en el Haber
 * como un cobro pero no es cobranza ni se imputa — ya está aplicada al movimiento que anula.
 */
export type TipoMovimientoCcRegistrado = TipoMovimientoCc | 'credito';
export type TipoContraparte = 'cliente' | 'proveedor';

export type MovimientoCc = {
  id: string;
  clienteId: string | null;
  proveedorId: string | null;
  contraparteId: string;
  viajeId: string | null;
  facturaId: string | null;
  tipo: TipoMovimientoCcRegistrado;
  origen: string;
  concepto: string;
  /** Total del movimiento (con IVA incluido, si se cargó con IVA). Es lo que suma al saldo. */
  importe: number;
  /** Solo ventas/compras manuales cargadas con IVA: importe sin IVA, % y monto de IVA. */
  importeNeto?: number | null;
  ivaPct?: number | null;
  ivaMonto?: number | null;
  /** Solo ventas/compras manuales cargadas por líneas (con alícuotas distintas, `ivaPct` es null). */
  lineas?: { descripcion: string; importe: number; ivaPct: number }[] | null;
  moneda: string;
  fecha: string;
  fechaVencimiento: string | null;
  numeroComprobante: string | null;
  /** Archivo adjunto de un movimiento manual (las facturas/liquidaciones lo traen en `*Comprobantes`). */
  comprobanteUrl?: string | null;
  referencia: string | null;
  estadoDisponibilidad: string;
  estadoImputacion: string;
  createdAt: string;
  liquidacionId?: string | null;
  /** Solo anulaciones (origen `anulacion`, `tipo: credito`, en el Haber): el movimiento que compensan. */
  anulaMovimientoId?: string | null;
  anulaMovimiento?: { id: string; fecha: string; concepto: string } | null;
  /** Movimiento anulado con su crédito de anulación (VTO-431). */
  anuladoPor?: { id: string; fecha: string } | null;
  /** Se puede cargar/corregir el N° de comprobante desde Cuenta corriente (liquidación sin ARCA o manual). */
  comprobanteEditable?: boolean;
  /** Se puede cargar/corregir el vencimiento desde Cuenta corriente (compra de liquidación o manual). */
  vencimientoEditable?: boolean;
  /** Cobro/pago: cargos a los que está imputado (sin repetir). */
  cargosImputadosIds?: string[];
  /**
   * ID de los viajes del movimiento (ID propio o número): los de su factura, liquidación o
   * compra, o el del viaje del que salió el pago. Una anulación trae los del original.
   */
  viajesReferencia?: string[];
  /** Cobro/pago: cuánto se aplicó a cada cargo, con el id de la imputación (para deshacerla). */
  imputacionesPorCargo?: { imputacionId: string; cargoId: string; importe: number }[];
  /**
   * Cuánto de ESTE movimiento puntual sigue sin resolverse (cargo: sin cobrar/pagar;
   * pago: sin imputar). Solo viene poblado en `fetchMovimientos` (`GET .../movimientos`).
   */
  pendiente?: number;
  /** Factura de origen: datos para los clips de la columna Comprobante. */
  facturaComprobantes?: {
    cae: string | null;
    comprobanteUrl: string | null;
    arcaEstado: string | null;
    anulacionCae: string | null;
    notaCreditoUrl: string | null;
  } | null;
  /** Liquidación de origen: datos para los clips de la columna Comprobante. */
  liquidacionComprobantes?: {
    cbteNro: number | null;
    comprobanteUrl: string | null;
    estado: string;
    anulacionMetodo: string | null;
    anulacionCae: string | null;
    anulacionManualComprobanteUrl: string | null;
  } | null;
  /** Compra manual vinculada (opcional) a viajes: parte del neto que se carga a cada uno. */
  viajesCompra?: ViajeCompraCc[];
};

/** Viaje vinculado a una compra (o elegible para vincular), con su parte del neto. */
export type ViajeCompraCc = {
  viajeId: string;
  /** ID propio 1 del viaje, o su número interno. */
  numero: string;
  fechaCarga: string | null;
  origen: string | null;
  destino: string | null;
  cliente: string | null;
  importe: number;
};

/** Viajes para elegir en una compra (`GET cuenta-corriente/viajes-para-compra`). */
export async function fetchViajesParaCompra(
  getToken: () => Promise<string | null>,
  q: string,
): Promise<Omit<ViajeCompraCc, 'importe'>[]> {
  const qs = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
  return apiJson(`/api/cuenta-corriente/viajes-para-compra${qs}`, getToken);
}

/** Neto (sin IVA) de una compra: lo que se reparte entre sus viajes. */
export function netoCompraCc(mov: Pick<MovimientoCc, 'importe' | 'importeNeto'>): number {
  return roundMoney2(mov.importeNeto ?? mov.importe);
}

/**
 * Reparte `total` en partes iguales entre `n` viajes (en centavos, el sobrante en los
 * primeros) — el reparto por defecto al elegir viajes.
 */
export function repartirEnPartesIguales(total: number, n: number): number[] {
  if (n <= 0) return [];
  const centavos = Math.round(total * 100);
  const base = Math.floor(centavos / n);
  const resto = centavos - base * n;
  return Array.from({ length: n }, (_, i) => (base + (i < resto ? 1 : 0)) / 100);
}

export type SaldoPorMoneda = { moneda: string; saldo: number };

export type SaldoContraparteResponse = {
  clienteId?: string;
  proveedorId?: string;
  saldos: SaldoPorMoneda[];
};

export type TableroItem = {
  id: string;
  contraparteId: string;
  contraparteNombre: string | null;
  tipoContraparte: TipoContraparte;
  concepto: string;
  importe: number;
  pendiente: number;
  moneda: string;
  fecha: string;
  fechaVencimiento: string | null;
  estadoDisponibilidad: string;
  numeroComprobante: string | null;
  referencia: string | null;
  vencido: boolean;
};

export type TableroGrupo = { cobrar: TableroItem[]; pagar: TableroItem[] };

export type TableroCcResponse = {
  vencidos: TableroGrupo;
  proximosVencimientos: TableroGrupo;
  sinVencimiento: TableroGrupo;
  totales: {
    porCobrarPendiente: { moneda: string; total: number }[];
    porPagarPendiente: { moneda: string; total: number }[];
  };
};

type GetToken = () => Promise<string | null>;

/**
 * Empresa que consulta el superadmin en su vista de SOLO LECTURA de Cuenta corriente
 * (`CuentaCorrienteSuperadminPage` la fija al montar y la limpia al salir). Solo las
 * funciones de lectura la agregan como `?tenantId=`; el backend la acepta únicamente en
 * sus GET y únicamente para superadmin. Las escrituras siempre van a la empresa del token.
 */
let tenantLecturaSuperadmin: string | null = null;

export function setTenantLecturaCc(tenantId: string | null) {
  tenantLecturaSuperadmin = tenantId?.trim() || null;
}

/** Agrega `tenantId` a una URL de lectura cuando el superadmin está viendo otra empresa. */
function urlLectura(url: string): string {
  if (!tenantLecturaSuperadmin) return url;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}tenantId=${encodeURIComponent(tenantLecturaSuperadmin)}`;
}

export function fetchTablero(
  getToken: GetToken,
  opts: { diasProximos?: number; desde?: string; hasta?: string } = {},
) {
  const params = new URLSearchParams();
  params.set('diasProximos', String(opts.diasProximos ?? 15));
  if (opts.desde) params.set('desde', opts.desde);
  if (opts.hasta) params.set('hasta', opts.hasta);
  return apiJson<TableroCcResponse>(
    urlLectura(`/api/cuenta-corriente/tablero?${params.toString()}`),
    getToken,
  );
}

export function fetchMovimientos(
  getToken: GetToken,
  filtros: {
    clienteId?: string;
    proveedorId?: string;
    estado?: string;
    desde?: string;
    hasta?: string;
  } = {},
) {
  const params = new URLSearchParams();
  if (filtros.clienteId) params.set('clienteId', filtros.clienteId);
  if (filtros.proveedorId) params.set('proveedorId', filtros.proveedorId);
  if (filtros.estado) params.set('estado', filtros.estado);
  if (filtros.desde) params.set('desde', filtros.desde);
  if (filtros.hasta) params.set('hasta', filtros.hasta);
  const qs = params.toString();
  return apiJson<MovimientoCc[]>(
    urlLectura(`/api/cuenta-corriente/movimientos${qs ? `?${qs}` : ''}`),
    getToken,
  );
}

/**
 * Saldo por moneda y próximo vencimiento sin imputar de todas las cuentas de un lado.
 * Una cuenta sin movimientos no viene.
 */
export function fetchSaldosCuentas(getToken: GetToken, lado: TipoContraparte) {
  return apiJson<{ contraparteId: string; saldos: SaldoPorMoneda[]; proximoVencimiento: string | null }[]>(
    urlLectura(`/api/cuenta-corriente/saldos?lado=${lado}`),
    getToken,
  );
}

/** La cuenta debe o le deben algo en alguna moneda (menos de medio centavo cuenta como cero). */
export function tieneSaldoCc(saldos: SaldoPorMoneda[]): boolean {
  return saldos.some((s) => Math.abs(s.saldo) >= 0.005);
}

/** Preferencia "Solo con saldo" del listado de cuentas: queda guardada en el navegador. */
const LS_SOLO_CON_SALDO = 'vialto_cc_solo_con_saldo';

export function leerSoloConSaldoCc(): boolean {
  try {
    return localStorage.getItem(LS_SOLO_CON_SALDO) === '1';
  } catch {
    return false;
  }
}

export function guardarSoloConSaldoCc(valor: boolean) {
  try {
    if (valor) localStorage.setItem(LS_SOLO_CON_SALDO, '1');
    else localStorage.removeItem(LS_SOLO_CON_SALDO);
  } catch {
    /* modo privado: vale solo mientras la pantalla está abierta */
  }
}

/** Saldo con signo pesos adelante: "$ 1.234,00" / "-$ 1.234,00". */
export function fmtSaldoCc(valor: number): string {
  return valor < 0
    ? `-$ ${formatCurrencyArFromNumber(-valor)}`
    : `$ ${formatCurrencyArFromNumber(valor)}`;
}

export function fetchSaldoCliente(getToken: GetToken, clienteId: string) {
  return apiJson<SaldoContraparteResponse>(
    urlLectura(`/api/cuenta-corriente/saldo/cliente/${encodeURIComponent(clienteId)}`),
    getToken,
  );
}

export function fetchSaldoProveedor(getToken: GetToken, proveedorId: string) {
  return apiJson<SaldoContraparteResponse>(
    urlLectura(`/api/cuenta-corriente/saldo/proveedor/${encodeURIComponent(proveedorId)}`),
    getToken,
  );
}

export type MovimientoExport = {
  id: string;
  fecha: string;
  tipo: TipoMovimientoCcRegistrado;
  origen: string;
  concepto: string;
  referencia: string | null;
  numeroComprobante: string | null;
  moneda: string;
  importe: number;
  estadoDisponibilidad: string;
  estadoImputacion: string;
  saldoAcumulado: number;
};

export type ExportarMovimientosResponse = {
  clienteId: string | null;
  proveedorId: string | null;
  periodo: { desde: string; hasta: string };
  /** Un saldo por moneda (nunca se suman pesos con dólares). */
  saldoInicial: { moneda: string; saldo: number }[];
  saldoFinal: { moneda: string; saldo: number }[];
  /** `saldoAcumulado` de cada movimiento es el de SU moneda. */
  movimientos: MovimientoExport[];
};

/** Movimientos de un período con saldo acumulado ya calculado — usado para el export a Excel. */
export function fetchExportarMovimientos(
  getToken: GetToken,
  params: { clienteId?: string; proveedorId?: string; desde: string; hasta: string },
) {
  const qs = new URLSearchParams();
  if (params.clienteId) qs.set('clienteId', params.clienteId);
  if (params.proveedorId) qs.set('proveedorId', params.proveedorId);
  qs.set('desde', params.desde);
  qs.set('hasta', params.hasta);
  return apiJson<ExportarMovimientosResponse>(
    urlLectura(`/api/cuenta-corriente/movimientos/exportar?${qs.toString()}`),
    getToken,
  );
}

export type CreateMovimientoCcInput = {
  clienteId?: string;
  proveedorId?: string;
  tipo: TipoMovimientoCc;
  concepto?: string;
  /** Con `ivaPct`, es el importe SIN IVA: el backend registra el total (neto + IVA). Con `lineas`, se omite. */
  importe?: number;
  /** % de IVA, solo ventas/compras. Omitido = sin IVA. */
  ivaPct?: number;
  /** Solo ventas/compras: líneas como en una factura (importe neto + IVA %); el backend registra el total. */
  lineas?: { descripcion: string; importe: number; ivaPct: number }[];
  moneda?: string;
  fecha: string;
  fechaVencimiento?: string;
  numeroComprobante?: string;
  /** true = el backend asigna el siguiente número interno (se ignora `numeroComprobante`). */
  numeroAutomatico?: boolean;
  /** Archivo ya subido (`uploadComprobante(…, 'cuenta-corriente')`). */
  comprobanteUrl?: string;
  formaPago?: string;
  referencia?: string;
  /** Cobro/pago: facturas/liquidaciones a imputar (el backend reparte del más viejo al más nuevo). */
  imputarACargoIds?: string[];
  /** Compra (opcional): viajes a los que se carga como gasto, con su parte del neto. */
  viajes?: { viajeId: string; importe: number }[];
};

/** PDF de la orden de pago de un pago a proveedor (lo genera la API al pedirlo). */
export function apiPathOrdenPago(movimientoId: string): string {
  return urlLectura(
    `/api/cuenta-corriente/movimientos/${encodeURIComponent(movimientoId)}/orden-pago/pdf`,
  );
}

/** Pago a proveedor cargado a mano: tiene orden de pago. */
export function tieneOrdenPago(m: Pick<MovimientoCc, 'tipo' | 'origen' | 'proveedorId'>): boolean {
  return m.tipo === 'pago' && m.origen === 'manual' && !!m.proveedorId;
}

export function createMovimiento(getToken: GetToken, input: CreateMovimientoCcInput) {
  return apiJson<MovimientoCc>('/api/cuenta-corriente/movimientos', getToken, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

/**
 * Edita una venta/compra/cobro/pago manual. Cada campo solo se toca si viene. Importe,
 * líneas y moneda solo se aceptan sin imputaciones (el backend lo valida).
 */
export function actualizarMovimiento(
  getToken: GetToken,
  id: string,
  datos: {
    numeroComprobante?: string;
    /** Archivo ya subido; `null` lo quita. */
    comprobanteUrl?: string | null;
    fecha?: string;
    /** `null` quita el vencimiento. */
    fechaVencimiento?: string | null;
    moneda?: string;
    importe?: number;
    lineas?: { descripcion: string; importe: number; ivaPct: number }[];
    formaPago?: string;
    /** Solo compras: reemplaza los viajes vinculados (`[]` = sin viajes). */
    viajes?: { viajeId: string; importe: number }[];
  },
) {
  return apiJson<MovimientoCc>(`/api/cuenta-corriente/movimientos/${encodeURIComponent(id)}`, getToken, {
    method: 'PATCH',
    body: JSON.stringify(datos),
  });
}

export type ResultadoImportarAfip = {
  creados: number;
  filas: {
    fila: number;
    numeroComprobante: string;
    fecha: string;
    cuit: string;
    denominacion: string | null;
    contraparteNombre: string | null;
    moneda: string;
    total: number | null;
    estado: 'importar' | 'importado' | 'omitido';
    motivo?: string;
  }[];
};

/**
 * Importa ventas (Excel "Mis Comprobantes Emitidos" de AFIP) o compras ("Recibidos") ya
 * leídos con `leerExcelMisComprobantes`. `simular: true` = vista previa sin crear nada.
 */
export function importarAfip(
  getToken: GetToken,
  input: {
    lado: TipoContraparte;
    simular: boolean;
    filas: {
      fila: number;
      cuit: string;
      denominacion?: string;
      numeroComprobante: string;
      fecha: string;
      moneda: string;
      lineas: { descripcion: string; importe: number; ivaPct: number }[];
    }[];
  },
) {
  return apiJson<ResultadoImportarAfip>('/api/cuenta-corriente/movimientos/importar-afip', getToken, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

/** Color del monto de un cobro (entra plata: verde) o de un pago (sale plata: rojo). */
export function claseMontoCobroPago(esCobro: boolean): string {
  return esCobro ? 'text-emerald-700' : 'text-red-700';
}

export function eliminarMovimiento(getToken: GetToken, id: string) {
  return apiJson<void>(`/api/cuenta-corriente/movimientos/${encodeURIComponent(id)}`, getToken, {
    method: 'DELETE',
  });
}

export function crearImputacion(
  getToken: GetToken,
  input: { pagoId: string; cargoId: string; importe: number },
) {
  return apiJson<{ id: string }>('/api/cuenta-corriente/imputaciones', getToken, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

/** Imputa un cargo con dos cobros/pagos a la vez; el reparto lo decide el servidor (`repartirImputacion`). */
export function crearImputacionMultiple(
  getToken: GetToken,
  input: { cargoId: string; pagoIds: string[] },
) {
  return apiJson<{ imputaciones: Array<{ id: string; pagoId: string; importe: number }> }>(
    '/api/cuenta-corriente/imputaciones/multiple',
    getToken,
    { method: 'POST', body: JSON.stringify(input) },
  );
}

/**
 * Reparto de una imputación con varios cobros/pagos: primero se consume el de menor
 * disponible (desempate: más antiguo por fecha y luego por carga) y el siguiente cubre
 * solo lo que falta. Espejo de `repartirImputacion` del backend
 * (`cuenta-corriente/imputacion-reparto.util.ts`) — mantener ambas iguales.
 */
export function repartirImputacion(
  pendienteCargo: number,
  pagos: Array<{ id: string; disponible: number; fecha: string; createdAt: string }>,
): Array<{ pagoId: string; importe: number }> {
  const ordenados = [...pagos].sort(
    (a, b) =>
      a.disponible - b.disponible ||
      new Date(a.fecha).getTime() - new Date(b.fecha).getTime() ||
      new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
  let restante = roundMoney2(Math.max(0, pendienteCargo));
  return ordenados.map((p) => {
    const importe = roundMoney2(Math.max(0, Math.min(p.disponible, restante)));
    restante = roundMoney2(restante - importe);
    return { pagoId: p.id, importe };
  });
}

/**
 * Carga/corrige el N° de comprobante y/o el vencimiento de un movimiento. Cada campo solo
 * se toca si viene (`null` lo borra). Fecha en `YYYY-MM-DD`.
 */
export function actualizarComprobanteMovimiento(
  getToken: GetToken,
  id: string,
  datos: {
    numeroComprobante?: string | null;
    fechaVencimiento?: string | null;
    /** Archivo ya subido (Cloudinary); solo factura o liquidación sin ARCA. */
    comprobanteUrl?: string | null;
  },
) {
  return apiJson<MovimientoCc>(
    `/api/cuenta-corriente/movimientos/${encodeURIComponent(id)}/comprobante`,
    getToken,
    { method: 'PATCH', body: JSON.stringify(datos) },
  );
}

export function eliminarImputacion(getToken: GetToken, id: string) {
  return apiJson<{ id: string }>(
    `/api/cuenta-corriente/imputaciones/${encodeURIComponent(id)}`,
    getToken,
    { method: 'DELETE' },
  );
}

export const ESTADO_DISPONIBILIDAD_LABEL: Record<string, string> = {
  pendiente: 'Pendiente',
  parcial: 'Parcial',
  cancelado: 'Cancelado',
  anulado: 'Anulado',
};

/** Estados que se muestran además de los de `estadoDisponibilidad`/`estadoImputacion`. */
export const ESTADO_MOVIMIENTO_EXTRA_LABEL: Record<string, string> = {
  anulacion: 'Anulación',
};

/**
 * Estado a mostrar (y filtrar) de un movimiento. Una anulación (crédito en el Haber)
 * tiene su propio estado; el resto usa el estado de cobro/imputación de siempre.
 */
export function estadoMovimientoCc(m: MovimientoCc): string {
  if (m.origen === 'anulacion') return 'anulacion';
  return m.tipo === 'cargo' ? m.estadoDisponibilidad : m.estadoImputacion;
}

export function estadoMovimientoCcLabel(m: MovimientoCc): string {
  const estado = estadoMovimientoCc(m);
  return (
    ESTADO_MOVIMIENTO_EXTRA_LABEL[estado] ??
    ESTADO_DISPONIBILIDAD_LABEL[estado] ??
    ESTADO_IMPUTACION_LABEL[estado] ??
    estado
  );
}

/**
 * ¿El movimiento suma en el saldo acumulado del historial? Todo suma salvo un cargo
 * anulado SIN su crédito (anulaciones previas a VTO-431, o movimientos de viaje
 * unificados en una factura/liquidación). Espejo de `cuentaEnHistorialCc` del backend.
 */
export function cuentaEnHistorialCc(m: MovimientoCc): boolean {
  if (m.tipo !== 'cargo' || m.estadoDisponibilidad !== 'anulado') return true;
  return !!m.anulaMovimientoId || !!m.anuladoPor;
}

/** Va en el Debe (suma al saldo) o en el Haber (resta: cobro/pago o crédito de anulación). */
export function esDebeCc(m: { tipo: TipoMovimientoCcRegistrado }): boolean {
  return m.tipo === 'cargo';
}

/** Estado de imputación de un comprobante, para el filtro de la cuenta. */
export type EstadoImputacionComprobanteCc = 'sin_imputar' | 'parcial' | 'imputado';

export const ESTADO_IMPUTACION_COMPROBANTE_LABEL: Record<EstadoImputacionComprobanteCc, string> = {
  sin_imputar: 'Sin imputar',
  parcial: 'Imputado en parte',
  imputado: 'Imputado',
};

const EPS_CC = 0.005;

/**
 * Estado de imputación de una venta/compra (cuánto de su importe cubren los cobros/pagos)
 * o de un cobro/pago (cuánto se aplicó a ventas/compras). Sale solo de `pendiente`, que el
 * backend calcula como importe − lo imputado, así que cada comprobante cae en un único estado.
 * Anulaciones y comprobantes anulados no tienen estado de imputación (`null`).
 */
export function estadoImputacionComprobanteCc(
  m: Pick<MovimientoCc, 'tipo' | 'importe' | 'pendiente' | 'estadoDisponibilidad'>,
): EstadoImputacionComprobanteCc | null {
  if (m.tipo !== 'cargo' && m.tipo !== 'pago') return null;
  if (m.estadoDisponibilidad === 'anulado') return null;
  const pendiente = m.pendiente ?? m.importe;
  const imputado = m.importe - pendiente;
  if (imputado <= EPS_CC) return 'sin_imputar';
  if (pendiente <= EPS_CC) return 'imputado';
  return 'parcial';
}

export const ESTADO_IMPUTACION_LABEL: Record<string, string> = {
  no_imputado: 'A cuenta',
  imputado_parcial: 'Imputado parcial',
  imputado: 'Imputado',
};

/** Descarga el blob de una respuesta exitosa, o levanta un `ApiError` legible si falló. */
async function descargarBlobODescartarError(res: Response, fallbackFilename: string) {
  if (!res.ok) {
    let data: unknown;
    try {
      data = await res.json();
    } catch {
      data = undefined;
    }
    throw new ApiError(extractApiErrorMessage(data, res.statusText), res.status, data);
  }
  await descargarRespuesta(res, fallbackFilename);
}

/** Descarga el PDF del estado de cuenta de una contraparte, por período (dispara el download del navegador). */
export async function descargarEstadoCuentaPdf(
  getToken: GetToken,
  params: { clienteId?: string; proveedorId?: string; desde: string; hasta: string },
) {
  const qs = new URLSearchParams();
  if (params.clienteId) qs.set('clienteId', params.clienteId);
  if (params.proveedorId) qs.set('proveedorId', params.proveedorId);
  qs.set('desde', params.desde);
  qs.set('hasta', params.hasta);
  const res = await apiFetch(
    urlLectura(`/api/cuenta-corriente/estado-cuenta/pdf?${qs.toString()}`),
    getToken,
  );
  await descargarBlobODescartarError(res, 'estado-cuenta.pdf');
}

/** Descarga el PDF del listado completo de deudores (todos los pendientes de cobro y de pago). */
/** PDF "Pendientes de cobro" (clientes) o "Pendientes de pago" (proveedores). */
export async function descargarListadoDeudoresPdf(getToken: GetToken, lado: TipoContraparte) {
  const res = await apiFetch(
    urlLectura(`/api/cuenta-corriente/listado-deudores/pdf?lado=${lado}`),
    getToken,
  );
  await descargarBlobODescartarError(
    res,
    lado === 'cliente' ? 'pendientes-de-cobro.pdf' : 'pendientes-de-pago.pdf',
  );
}
