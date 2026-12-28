/** Forma alineada con el modelo Prisma expuesto por el backend. */

export interface PagoTransportista {
  monto: number;
  moneda: "ARS" | "USD";
  fecha: string;
  observaciones?: string;
  metodo?: string;
  createdBy?: string;
  createdAt?: string;
  comprobante?: string;
  /** PAGO de Cuenta corriente creado desde este pago del viaje. */
  ccPagoId?: string;
  /** Imputación de Cuenta corriente de la que sale este pago (cargado en CC). */
  ccImputacionId?: string;
}

/** Documento adjunto de un viaje (máx. 3 y 10 MB entre todos, lo controla el backend). */
export interface ViajeAdjunto {
  id: string;
  url: string;
  titulo: string;
  /** Nombre original del archivo. */
  nombre: string;
  bytes: number;
  mimeType: string;
  createdAt: string;
  createdBy: string;
  /** Borrado lógico (ver `adjuntosActivosViaje`): no se muestra. */
  borradoAt?: string;
  borradoPor?: string;
  /** Si el archivo ya se borró de Cloudinary. */
  archivoEliminado?: boolean;
}

export interface OtroGasto {
  descripcion: string;
  monto: number;
  moneda: "ARS" | "USD";
  fecha?: string;
  createdBy?: string;
  /** Nombre o correo resuelto vía Clerk (solo en detalle). */
  createdByLabel?: string | null;
  /**
   * Gasto que viene de una compra de Cuenta corriente vinculada al viaje: no se edita ni
   * se borra desde el viaje (se cambia desde la compra). Ver `vialto-backend/.../compra-viajes.ts`.
   */
  ccCompraId?: string;
}

/** Cliente adicional de un viaje multi-cliente: origen/destino(s)/productos y cobro propios. */
export interface ViajeCliente {
  id: string;
  orden: number;
  clienteId: string;
  cliente?: { id: string; nombre: string; condicionIva?: number | null };
  origen: string | null;
  /** Denormalizado: último destino de la ruta de este cliente (legacy/compat). */
  destino: string | null;
  /** Destinos ordenados de este cliente (orden = secuencia de la ruta). */
  destinosCliente?: Array<{
    id: string;
    orden: number;
    etiqueta: string;
    createdAt?: string;
  }>;
  /** Productos que le corresponden a este cliente (orden operativo). */
  productosCliente?: Array<{
    id: string;
    productoId: string | null;
    orden: number;
    cantidad: number | null;
    pesoKg: number | null;
    pesoTn?: number | null;
    presentacionId?: string | null;
    presentacion?: { id: string; nombre: string; activo?: boolean } | null;
    producto: { id: string; nombre: string; activo: boolean } | null;
  }>;
  /** Igual que Viaje.cantidadFactura/precioUnitarioFactura: si ambos vienen, `monto` = cantidad × precioUnitario. */
  monto: number | null;
  monedaMonto: string;
  cantidad: number | null;
  precioUnitario: number | null;
  facturaId?: string | null;
  facturacionEstado: string;
  factura?: { ivaPct: number | null; arcaEstado?: string | null } | null;
}

export type RemitoFisicoEstado = "si" | "no" | "foto";

export interface Viaje {
  id: string;
  tenantId: string;
  numero: string;
  /** ID propio del cliente para identificar el viaje (ej. CTG). Si está cargado, reemplaza a `numero` en toda vista/documento humano. */
  numeroIdentificacionPersonalizado: string | null;
  /** Segundo ID propio, opcional y no único (ej. CPE, Referencia Cliente). Visible solo si el tenant tiene idPropio2Habilitado. */
  idPropio2: string | null;
  /** @deprecated Reemplazado por `etapa` + `facturacionEstado` + `liquidacionEstado`. */
  estado: string;
  /** Etapa operativa del viaje: pendiente | en_curso | finalizado | cancelado. */
  etapa: string;
  /** True si un usuario reabrió manualmente el viaje finalizado (evita auto-finalización). */
  etapaManual?: boolean;
  /** Estado de facturación al cliente (derivado, no editable a mano). */
  facturacionEstado: string;
  /** Estado de liquidación al transportista (derivado); null si no aplica (sin transportista externo o tenant sin integración ARCA). */
  liquidacionEstado: string | null;
  clienteId: string;
  /** Presente en listados/detalle cuando el backend incluye la relación. */
  cliente?: { id: string; nombre: string; condicionIva?: number | null };
  transportistaId: string | null;
  transportista?: {
    id: string;
    nombre: string;
    condicionIva?: number | null;
  } | null;
  transportistaEfectivoId?: string | null;
  transportistaEfectivo?: { id: string; nombre: string } | null;
  choferId: string | null;
  /** Presente en listados/detalle cuando el backend incluye la relación. */
  chofer?: Pick<
    Chofer,
    "id" | "nombre" | "dni" | "cuit" | "telefono" | "transportistaId"
  > | null;
  /** Vehículos asociados al viaje (orden = orden operativo). */
  vehiculosViaje?: Array<{
    id: string;
    vehiculoId: string;
    orden: number;
    vehiculo: Pick<Vehiculo, "id" | "patente" | "tipo">;
  }>;
  origen: string | null;
  /** Denormalizado: último destino de la ruta (legacy / compat). */
  destino: string | null;
  /** Destinos ordenados del viaje (orden = secuencia de la ruta). */
  destinosViaje?: Array<{
    id: string;
    orden: number;
    etiqueta: string;
    createdAt?: string;
  }>;
  /** Clientes adicionales del viaje (multi-cliente, opcional) — conviven con `clienteId`, no lo reemplazan. */
  clientesViaje?: ViajeCliente[];
  fechaCarga: string | null;
  fechaDescarga: string | null;
  /** Productos vinculados al viaje (orden operativo). */
  productosViaje?: Array<{
    id: string;
    productoId: string | null;
    orden: number;
    cantidad: number | null;
    pesoKg: number | null;
    pesoTn?: number | null;
    presentacionId?: string | null;
    presentacion?: { id: string; nombre: string; activo?: boolean } | null;
    producto: {
      id: string;
      nombre: string;
      activo: boolean;
    } | null;
  }>;
  detalleCarga: string | null;
  kmRecorridos: number | null;
  litrosConsumidos: number | null;
  monto: number | null;
  cantidadFactura?: number | null;
  precioUnitarioFactura?: number | null;
  /** ARS | USD (omitido en respuestas antiguas -> se trata como ARS). */
  monedaMonto?: string;
  precioTransportistaExterno: number | null;
  cantidadTransportista?: number | null;
  precioUnitarioTransportista?: number | null;
  /** ARS | USD */
  monedaPrecioTransportistaExterno?: string;
  /** % de IVA que el transportista suma en efectivo por encima de precioTransportistaExterno (que siempre es neto). 0 = no suma IVA. No afecta el cálculo de la Liquidación/CVLP, solo el pago en efectivo y la ganancia bruta. */
  precioTransportistaIvaIncluidoPct?: number;
  /** Tramos del pago al transportista con su propio % de IVA; lo no cubierto usa el % general. Vacío = un solo % para todo. */
  tramosTransportista?: { detalle: string; monto: number; ivaPct: number }[];
  /** Solo cuando monedaMonto != monedaPrecioTransportistaExterno (transporte externo). */
  gananciaBrutaManual?: number | null;
  monedaGananciaBrutaManual?: string | null;
  observaciones: string | null;
  numeroContenedor?: string | null;
  despacho?: string | null;
  numeroRemito?: string | null;
  remitoFisico?: RemitoFisicoEstado | null;
  escaneado?: boolean | null;
  otrosGastos?: OtroGasto[];
  pagosTransportista?: PagoTransportista[];
  adjuntos?: ViajeAdjunto[];
  fechaFinalizado: string | null;
  facturaId?: string | null;
  /** Denormalizado en el viaje; si falta, usar `factura.numero` del include. */
  nroFactura: string | null;
  factura?: {
    id: string;
    numero: string;
    importe?: number;
    moneda?: string;
    estado: string;
    arcaEstado?: string | null;
    arcaError?: string | null;
    cae?: string | null;
    caeFechaVto?: string | null;
    cbteNro?: number | null;
    ptoVenta?: number | null;
    fechaEmision?: string;
    ivaPct?: number | null;
    /** Comprobante adjunto (facturas manuales, Cloudinary). */
    comprobanteUrl?: string | null;
  } | null;
  liquidacionesViaje?: {
    liquidacionId: string;
    monto?: number;
    liquidacion: {
      id: string;
      estado: string;
      transportistaId?: string;
      liquido: number;
      arcaError?: string | null;
      cae?: string | null;
      caeFechaVto?: string | null;
      cbteNro?: number | null;
      ptoVenta?: number | null;
      ambiente?: string | null;
      periodoDesde?: string;
      periodoHasta?: string;
      motivoAnulacion?: string | null;
      anuladoAt?: string | null;
      /** Comprobante adjunto (liquidaciones manuales, Cloudinary). */
      comprobanteUrl?: string | null;
      /** Alta de la liquidación: es la fecha que lleva el PDF del CVLP. */
      createdAt?: string;
    };
  }[];
  createdAt: string;
  createdBy: string;
  montoFacturadoReal?: number | null;
  /** Moneda de la factura */
  monedaMontoFacturadoReal?: string | null;
  /** Costo real prorrateado a partir del líquido de la liquidación emitida (sin anulaciones) */
  costoLiquidadoReal?: number | null;
  /** Moneda de la liquidación (generalmente ARS para AFIP) */
  monedaCostoLiquidadoReal?: string | null;
}

/** Liquidación asociada a un viaje, devuelta por DELETE /viajes/:id cuando hay impacto. */
export interface ViajeEliminacionLiquidacionImpacto {
  id: string;
  transportistaNombre: string;
  estado: LiquidacionEstado;
  tieneCae: boolean;
  cbteNro: number | null;
  ptoVenta: number | null;
  periodoDesde: string;
  periodoHasta: string;
}

/** Body de error 409 de DELETE /viajes/:id cuando el viaje tiene liquidaciones asociadas. */
export interface ViajeEliminacionConflicto {
  message: string;
  code: "VIAJE_LIQUIDACION_AUTORIZADA" | "VIAJE_TIENE_LIQUIDACIONES";
  liquidaciones: ViajeEliminacionLiquidacionImpacto[];
}

/** Respuesta de GET /api/platform/* (superadmin). */
export type ConEmpresa<T> = T & { empresaNombre: string };

export interface Cliente {
  id: string;
  tenantId: string;
  nombre: string;
  idFiscal: string | null;
  email: string | null;
  telefono: string | null;
  direccion: string | null;
  pais: string | null;
  condicionIva: number | null;
  condicionTributaria: string | null;
  createdAt: string;
}

export interface Chofer {
  id: string;
  tenantId: string;
  nombre: string;
  dni: string | null;
  cuit: string | null;
  licencia: string | null;
  licenciaVence: string | null;
  telefono: string | null;
  transportistaId: string | null;
  /** true si el chofer tiene PIN configurado para la app vialto-combustible. El hash nunca se expone. */
  pinConfigured?: boolean;
  /** false = no puede loguearse en la app vialto-combustible. */
  activo: boolean;
  createdAt: string;
}

export type Pais = {
  id: string;
  tenantId: string;
  nombre: string;
  codigo: string | null;
  esPredefinido: boolean;
  createdAt: string;
  createdBy: string | null;
};

export interface Destinatario {
  id: string;
  tenantId: string;
  nombre: string;
  createdAt: string;
}

export interface DireccionEntrega {
  id: string;
  tenantId: string;
  direccion: string;
  createdAt: string;
}

export interface Vehiculo {
  id: string;
  tenantId: string;
  patente: string;
  tipo: string;
  marca: string | null;
  modelo: string | null;
  año?: number | null;
  anio: number | null;
  kmActual: number;
  nroChasis: string | null;
  poliza: string | null;
  vencimientoPoliza: string | null;
  tara: number | null;
  precinto: string | null;
  transportistaId: string | null;
  activo: boolean;
  createdAt: string;
}

/** Vehículo asignado a un chofer, con historial (COMB). `fechaHasta: null` = asignación vigente. */
export interface AsignacionVehiculo {
  id: string;
  tenantId: string;
  choferId: string;
  vehiculoId: string;
  fechaDesde: string;
  fechaHasta: string | null;
  createdAt: string;
  createdBy: string;
  chofer: { id: string; nombre: string; dni: string | null };
  vehiculo: { id: string; patente: string; tipo: string; kmActual: number };
}

/** Corrección manual de km de un vehículo, con auditoría (COMB). */
export interface VehiculoKmEdicion {
  id: string;
  tenantId: string;
  vehiculoId: string;
  kmAnterior: number;
  kmNuevo: number;
  fecha: string;
  createdBy: string;
  createdAt: string;
}

/** Espejo de `PROVEEDOR_TIPOS` del backend (`shared/util/proveedor-tipo.ts`). */
export type ProveedorTipo = 'transportista' | 'intermediario' | 'taller' | 'otro';

/** Proveedor (tabla `transportistas`): transportista, intermediario, taller u otro. */
export interface Transportista {
  id: string;
  tenantId: string;
  nombre: string;
  pais: string | null;
  idFiscal: string | null;
  email: string | null;
  telefono: string | null;
  domicilio: string | null;
  condicionIva: number | null;
  condicionTributaria: string | null;
  /**
   * Tipo de proveedor: la tabla guarda todos los proveedores de la empresa.
   * `transportista` e `intermediario` se ofrecen en Viajes y Liquidaciones (sin ARCA);
   * solo `transportista` en Choferes y Vehículos; y solo `taller` en órdenes de trabajo.
   * Ver `lib/proveedorTipo.ts`.
   */
  tipo: ProveedorTipo;
  /** Solo tipo `otro`: nombre del tipo que cargó la empresa (ej. "Combustible"). */
  categoria?: string | null;
  /** false = desactivado: no se ofrece en los selectores, conserva el historial. */
  activo: boolean;
  paut: string | null;
  permisoInternacional: string | null;
  fechaVencimientoPermiso: string | null;
  comisionPct: number | null;
  createdAt: string;
}

export interface Deposito {
  id: string;
  tenantId: string;
  nombre: string;
  descripcion: string | null;
  activo: boolean;
  createdAt: string;
}

/** Empresa registrada en Vialto. */
/** 'mixta' = flota propia + transportistas externos; 'propia' / 'externa' = solo uno de los dos. */
export type TipoFlota = "mixta" | "propia" | "externa";

export interface Tenant {
  id: string;
  clerkOrgId: string;
  name: string;
  idFiscal: string | null;
  modules: string[];
  /** Label del campo "ID propio" en el módulo de viajes, personalizable por tenant (ej. "Nro de CTG"). */
  labelIdentificacionPersonalizadaViajes: string | null;
  /** true = muestra la columna/campo dedicado "ID Sistema" en Viajes. Default true. */
  idSistemaHabilitado?: boolean;
  /** true = muestra el campo/columna dedicado "ID Propio 1" en Viajes. Default true. */
  idPropio1Habilitado?: boolean;
  /** true = habilita el campo "ID Propio 2" (texto libre, no único) en Viajes. Deshabilitado por defecto. */
  idPropio2Habilitado?: boolean;
  /** Label configurable del campo "ID Propio 2" (ej. "CPE", "Referencia Cliente"). */
  idPropio2Label?: string | null;
  /** true = el admin del tenant no ve la pantalla de import masivo (superadmin sigue pudiendo usarla). */
  importacionesOcultas: boolean;
  habilitarExportacionPautMicCrt?: boolean;
  /**
   * Método de anulación del CVLP (060) — 'nota_credito_debito' (default, todo tenant nuevo) |
   * 'manual'. Solo editable desde superadmin (panel Empresas). Ver Liquidacion.estado.
   */
  liquidacionAnulacionMetodo: string;
  /** true = oculta el selector de país en origen/destino de Viajes (queda solo el buscador de ciudad). */
  paisOrigenDestinoOculto?: boolean;
  /** Id de Pais (catálogo propio del tenant) a usar cuando paisOrigenDestinoOculto=true. */
  paisOrigenDestinoFijoId?: string | null;
  /** Código de 2 letras resuelto de paisOrigenDestinoFijoId (computado por el backend, no se persiste). */
  paisOrigenDestinoFijoCodigo?: string | null;
  /** Nombre resuelto de paisOrigenDestinoFijoId (computado por el backend, no se persiste). */
  paisOrigenDestinoFijoNombre?: string | null;
  /** true = valida el CUIT de clientes/transportistas contra ARCA y autocompleta datos. Default false; solo lo cambia superadmin. */
  validacionCuitArcaHabilitada?: boolean;
  /** Con qué flota trabaja la empresa. Default 'mixta'; solo lo cambia superadmin (ver `useTipoFlotaVisible`). */
  tipoFlota?: TipoFlota;
  /**
   * Solo con tipoFlota 'mixta': opción marcada por defecto al crear Viaje/Chofer/Vehículo.
   * null = la de siempre (Viajes: externa; Choferes/Vehículos: propia). Ver `useTipoFlotaVisible`.
   */
  tipoFlotaDefault?: "propia" | "externa" | null;
  /** false = sin dashboard; el inicio es el primer módulo contratado (`lib/tenantHome.ts`). Default true; solo lo cambia superadmin. */
  dashboardHabilitado?: boolean;
  /** Bloques del dashboard en orden ([] = set recomendado por módulos). Leer con `bloquesEfectivos` (`lib/dashboardBloques.ts`). */
  dashboardBloques?: string[];
  /** Suscripción: TRIAL (prueba gratis), ACTIVE (default, empresas cargadas a mano), PAST_DUE, CANCELED. */
  estadoSuscripcion?: "TRIAL" | "ACTIVE" | "PAST_DUE" | "CANCELED";
  /** Fin de la prueba gratis (solo TRIAL). */
  trialEndsAt?: string | null;
  /** 'autoservicio' = se dio de alta sola desde la landing de la prueba. */
  origenAlta?: string | null;
  /** Default true. false = origen/destino de Viajes en texto libre, sin buscador de ciudades ni validación en el import. */
  recomendacionCiudadesHabilitada?: boolean;
  /** Default false (se oculta "Marcar como cobrada" en Facturas). true = habilitada; solo lo cambia superadmin. */
  marcarCobradaHabilitada?: boolean;
  /** false = Mantenimiento solo con órdenes de trabajo (sin planes, vencimientos ni avisos). Default true. */
  mantenimientoPlanesHabilitados?: boolean;
  /**
   * Unidad de cantidad de flete del tenant — 'TN' (default, toneladas) | 'UD' (unidades).
   * Afecta los PDFs de Factura A/B, Liquidación (CVLP) y Contrato de liquidación, y los
   * formularios de alta/edición de Viajes.
   */
  unidadCantidadViajes?: string;
  /** Opciones configuradas de entidades/proveedores para el contrato comercial PDF. */
  opcionesProveedorLiquidacion?: string[];
  /** Orden de columnas de la grilla de Viajes ([] = estándar). Leer con `ordenColumnasViajes` (`lib/viajesColumnasOrden.ts`). */
  viajesColumnasOrden?: string[];
  /** true = la grilla de Viajes muestra la columna de productos. Default false; solo lo cambia superadmin. */
  viajesColumnaProductosHabilitada?: boolean;
  /** true = la grilla de Viajes muestra la columna de observaciones. Default false; solo lo cambia superadmin. */
  viajesObservaciones?: boolean;
  /** Label que reemplaza a "Producto" fuera de Stock (ej. "Grano"). Leer con `useProductoLabels`. */
  productoLabel?: string | null;
  /** Plural de productoLabel (ej. "Granos"); lo genera la IA al guardar el singular. */
  productoLabelPlural?: string | null;
  /** Cómo llama la empresa al transportista externo (ej. "Fletero"); null = "Transportista". Ver `lib/transportistaLabel.ts`. */
  transportistaLabel?: string | null;
  /** Plural de transportistaLabel; lo genera la IA al guardar el singular. */
  transportistaLabelPlural?: string | null;
  createdAt: string;
}

export interface PaginatedMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  hasPrev: boolean;
  hasNext: boolean;
}

export interface PaginatedResponse<T> {
  items: T[];
  meta: PaginatedMeta;
}

export interface PaginatedTenantsResponse {
  items: Tenant[];
  meta: PaginatedMeta;
}

export interface CargaCombustible {
  id: string;
  tenantId: string;
  vehiculoId: string | null;
  vehiculo: { patente: string } | null;
  choferId: string | null;
  chofer: { nombre: string } | null;
  estacion: string;
  litros: number;
  precioPorLitro: number;
  importe: number;
  km: number;
  formaPago: string | null;
  fecha: string;
  createdAt: string;
  createdBy: string;
  fotoTacometro?: string | null;
  fotoTicket?: string | null;
  sospechoso: boolean;
  motivoSospecha: string | null;
}

export interface Pago {
  id: string;
  tenantId: string;
  facturaId: string;
  importe: number;
  fecha: string;
  formaPago: string | null;
  createdAt: string;
}

export interface FacturaTramo {
  id: string;
  viajeId: string;
  detalle: string;
  monto: number;
  ivaPct: number;
  orden: number;
}

export interface ViajeFacturacionItem {
  id: string;
  numero: string;
  numeroIdentificacionPersonalizado: string | null;
  idPropio2: string | null;
  fechaCarga: string | null;
  origen: string | null;
  destino: string | null;
  monto: number | null;
  monedaMonto: string;
  cantidadFactura: number | null;
  precioUnitarioFactura: number | null;
}

export interface Factura {
  id: string;
  tenantId: string;
  /** Null para tenants con integracion-arca hasta que se emite (el número real lo asigna AFIP). */
  numero: string | null;
  /** Siempre "cliente" — el pago a transportistas externos se gestiona en Liquidaciones, no como Factura. */
  tipo: "cliente";
  /** Empresa con ARCA: factura hecha por fuera del sistema (no se emite). Ver `facturaConArca`. */
  manual?: boolean;
  /** Factura manual: tipo AFIP, punto de venta y número por separado (Libro IVA). */
  manualCbteTipo?: number | null;
  manualPtoVenta?: number | null;
  manualCbteNro?: number | null;
  clienteId: string | null;
  transportistaId: string | null;
  viajeIds: string[];
  viajes?: ViajeFacturacionItem[];
  /** Neto: suma completa de los viajes, sin IVA. */
  importe: number;
  /**
   * IVA total persistido al guardar (solo facturas por tramo sin ARCA).
   * Null = no aplica o todavía no backfilleado.
   */
  ivaMonto?: number | null;
  /**
   * Monto contra el que se mide el cobro. En facturas por tramo de tenants
   * sin ARCA es neto + `ivaMonto`; en el resto coincide con `importe`.
   */
  importeACobrar?: number;
  /** `max(0, importeACobrar − pagos)`. */
  saldoPendiente?: number;
  moneda: string;
  fechaEmision: string;
  fechaVencimiento: string | null;
  /** Ciclo de vida del comprobante. Independiente de `cobrado`/`vencida` — no se reemplazan entre sí. */
  estado: "borrador" | "esperando_afip" | "facturado" | "error_afip" | "anulado";
  /** Se puede estar cobrado en cualquier `estado` (ej. cobrado antes de anular). */
  cobrado: boolean;
  /** Solo relevante mientras no está cobrado y ya se llegó a "facturado". */
  vencida: boolean;
  diferencia: number | null;
  ivaPct: number | null;
  /**
   * Si true, el IVA se arma por tramo; el neto (`importe`) sigue siendo la
   * suma completa de los viajes (la parte no cubierta usa `ivaPct`).
   */
  facturarPorTramo?: boolean;
  tramos?: FacturaTramo[];
  /** Renglones de texto sin importe que van en el PDF debajo de los viajes. */
  observaciones?: string[];
  /** Conceptos además de los viajes (estadía, gastos del viaje…): neto e IVA de cada uno. */
  conceptos?: {
    descripcion: string;
    cantidad?: number;
    precioUnitario?: number;
    importe: number;
    ivaPct: number;
  }[];
  comprobanteUrl: string | null;
  cbteTipo?: number | null;
  cbteNro?: number | null;
  ptoVenta?: number | null;
  cae?: string | null;
  caeFechaVto?: string | null;
  arcaEstado?: "pendiente_cae" | "autorizado" | "error" | "anulado" | null;
  arcaError?: string | null;
  /** Ambiente ARCA con el que se autorizó (snapshot; homologacion | produccion). Null si no aplica. */
  ambiente?: string | null;
  /** Datos del comprobante de anulación (Nota de Crédito A/B); la factura original se conserva arriba. */
  anulacionCbteTipo?: number | null;
  anulacionCbteNro?: number | null;
  anulacionPtoVenta?: number | null;
  anulacionCae?: string | null;
  anulacionCaeFechaVto?: string | null;
  anulacionFecha?: string | null;
  motivoAnulacion?: string | null;
  anuladoPor?: string | null;
  anuladoPorNombre?: string | null;
  anuladoAt?: string | null;
  /** PDF de la NC en Cloudinary (equivalente a comprobanteUrl del original). */
  notaCreditoUrl?: string | null;
  createdAt: string;
}

export interface FacturaLineaPayload {
  descripcion: string;
  importe: number;
  ivaPct?: number;
}

export interface ImportRowError {
  fila: number;
  campo?: string;
  error: string;
  valor?: unknown;
  /** Si el error es un lookup no encontrado: qué modelo se buscó (clientes/transportistas/choferes/vehiculos/productos). */
  lookupModel?: string;
}

export interface ImportCiudadAdvertencia {
  fila: number;
  campo: "origen" | "destino";
  valor: string;
  mensaje: string;
}

export interface ImportPreviewViaje {
  fila: number;
  cliente: string;
  transporte: string | null;
  origen: string | null;
  destino: string | null;
  chofer: string | null;
  vehiculo: string | null;
  fechaCarga: string | null;
  fechaDescarga: string | null;
  detalleCarga: string | null;
  monto: number | null;
  monedaMonto: string | null;
  nroFactura: string | null;
  precioTransportistaExterno: number | null;
  monedaPrecioTransportistaExterno: string | null;
  /** Advertencias de validación de catálogo (no bloquean la importación). */
  advertenciasCiudad?: ImportCiudadAdvertencia[];
  /** true = este viaje no existe todavía (alta nueva). false = actualiza uno existente. */
  nuevo: boolean;
  /** Si esta fila representa un grupo de filas fusionadas, contiene los números de fila del grupo. */
  filasAgrupadas?: number[];
  /** true = los datos del grupo eran distintos y se sobrescribieron con los de la última fila. */
  advertenciaSobrescritura?: boolean;
  /** Solo si hay sobrescritura: campos que se pierden de la primera fila. */
  cambiosSobrescritura?: { campo: string; antes: string | number | null; despues: string | number | null }[];
  /** Solo si `nuevo` es false: campos que cambian respecto al valor actual en base de datos. */
  cambios?: { campo: string; antes: string | number | null; despues: string | number | null }[];
  /** El viaje existente ya está "facturado" / "liquidado" / "facturado y liquidado": no se reimporta (se excluye solo al confirmar). */
  bloqueadoPor?: string | null;
}

export interface ImportPreviewFactura {
  /** Siempre "cliente": el pago al transportista se liquida por afuera (Liquidaciones), no como Factura. */
  tipo: "cliente";
  numero: string;
  nombre: string | null;
  importe: number;
  fechaEmision: string | null;
  fechaVencimiento: string | null;
}

export interface ImportPreviewEntidad {
  nombre: string;
  esNuevo: boolean;
}

export interface ImportPreviewFilaCampo {
  campo: string;
  label: string;
  valor: string;
}

export interface ImportFilaRepetidaArchivo {
  campoLabel: string;
  valor: string;
  filaOriginal: number;
  nombreOriginal: string;
}

/** Detalle fila por fila de un módulo "simple" (Clientes/Transportistas/Choferes/Vehículos): todas las columnas configuradas con su valor tal como viene del Excel, no solo el nombre. */
export interface ImportPreviewFilaEntidad {
  fila: number;
  /** true = alta nueva, false = actualiza un registro ya existente. */
  esNuevo: boolean;
  /** Solo si `esNuevo` es false: la fila no cambia nada del registro existente. */
  sinCambios?: boolean;
  /** Solo si actualiza un registro existente: qué campos cambian (valor actual → valor del Excel). */
  cambios?: ImportPreviewFilaCambio[];
  /** Presente si la fila repite el mismo documento único (CUIT/RUT/DNI) que una fila anterior del mismo archivo. */
  repetidaEnArchivo?: ImportFilaRepetidaArchivo;
  campos: ImportPreviewFilaCampo[];
}

export interface ImportPreviewFilaCambio {
  campo: string;
  /** Encabezado de la columna en el Excel. */
  label: string;
  antes: string | null;
  despues: string | null;
}

/** Clientes/Transportistas/Choferes: fila cuyo campo único (ID Fiscal o DNI) ya pertenece a otra entidad existente (nombre distinto) — requiere elegir "ignorar" o "actualizar" antes de confirmar. */
export interface ImportCampoUnicoConflicto {
  fila: number;
  /** Nombre del campo en conflicto, para mostrar (ej. "ID Fiscal", "DNI"). */
  campoLabel: string;
  valor: string;
  entidadExistenteId: string;
  entidadExistenteNombre: string;
}

export interface ImportEntidadFaltante {
  valor: string;
  /** Sugerencia por una regla simple (posición en el par tractor/semirremolque), no IA. */
  tipoSugerido?: string | null;
}

export interface ImportEntidadesFaltantesModelo {
  modelo: string;
  valores: ImportEntidadFaltante[];
}

/** Una columna que el importador espera de un módulo — según el template activo del tenant, o el default. */
export interface ImportColumnaEsperada {
  excelHeader: string;
  campoLabel: string;
  tipo: "string" | "number" | "date" | "boolean" | "lookup" | "enum";
  requerido: boolean;
  recomendado?: boolean;
  allowedValues?: string[];
  lookupModel?: string;
}

/** Hoja del Excel asignada a un módulo por `POST /importaciones/detectar-hojas`. */
export interface ImportDeteccionHoja {
  modulo: string;
  /** Nombre real de la hoja — se manda como `hoja` al preview. */
  hoja: string;
  /** Filas con datos. */
  filas: number;
  /** Encabezados obligatorios que faltan (solo si se detectó por nombre). */
  faltantes: string[];
  detectadaPor: "nombre" | "encabezados";
}

export interface ImportDeteccionHojas {
  /** En orden de importación. */
  hojas: ImportDeteccionHoja[];
  /** Hojas con datos sin asignar; `candidatos` = módulos empatados (vacío = no se parece a ninguno). */
  sinIdentificar: { hoja: string; filas: number; candidatos: string[] }[];
}

export interface ImportColumnasEsperadasModulo {
  modulo: string;
  sheet: string;
  columnas: ImportColumnaEsperada[];
}

export interface ImportPreviewResult {
  sessionId: string;
  modulo: string;
  nombreArchivo: string;
  totalFilas: number;
  exitosas: number;
  errores: number;
  detalleErrores: ImportRowError[];
  /** Columnas del Excel que no matchean ningún campo del template — van a texto libre en Observaciones. */
  headersNoMapeados: string[];
  /** Columnas del template (no obligatorias) que no se encontraron en el Excel. */
  columnasOpcionalesFaltantes: string[];
  /** Entidades referenciadas por lookup que no existen todavía, agrupadas por modelo. */
  entidadesFaltantes: ImportEntidadesFaltantesModelo[];
  /** Filas que se importarían igual pero con algún campo recomendado (ej. CUIT/país) vacío — requieren confirmación explícita. */
  advertenciasCamposFaltantes: { fila: number; campos: string[] }[];
  /** Desglose de `exitosas` entre altas y actualizaciones (upsert por nombre/patente) — no viene para todos los módulos. */
  entidadesNuevas?: number;
  entidadesActualizadas?: number;
  /** Cantidad de filas que se ignoran automáticamente por ser duplicados internos del mismo lote (solo viajes). */
  filasFusionadas?: number;

  /** Solo viajes: facturas que están asignadas a múltiples clientes distintos (inconsistencia que bloquea la importación). */
  erroresConsistenciaFacturas?: { numero: string; clientes: string[] }[];
  /** Clientes/Transportistas/Choferes: filas con un conflicto de campo único (ID Fiscal/DNI) — requieren elegir "ignorar" o "actualizar" por fila antes de confirmar. */
  advertenciasCampoUnicoDuplicado?: ImportCampoUnicoConflicto[];
  /** Viajes: grupos de filas detectadas como el mismo viaje (misma entidad/fecha) que se consolidan. */
  advertenciasViajesFusionados?: { filas: number[]; identificador: string; motivo: "id" | "datos" }[];
  /** Advertencias de ciudades no reconocidas en el catálogo (solo viajes). */
  advertenciasCiudad?: ImportCiudadAdvertencia[];
  totalAdvertenciasCiudad?: number;
  viajes?: ImportPreviewViaje[];
  facturas?: ImportPreviewFactura[];
  clientes?: ImportPreviewEntidad[];
  transportistas?: ImportPreviewEntidad[];
  /** Solo módulos "simples" (Clientes, Transportistas, Choferes, Vehículos): detalle fila por fila con todas las columnas del Excel + si es alta nueva o actualiza uno existente. */
  filasDetalle?: ImportPreviewFilaEntidad[];
}

export interface ImportLogDetalle {
  fila: number;
  estado: "ok" | "error" | "omitida";
  id?: string;
  /** Solo cuando estado="ok": true = alta nueva, false = actualizó un registro existente. */
  creado?: boolean;
  /** Solo viajes: true = esta fila quedó con una factura individual adjunta (por nroFactura). */
  facturado?: boolean;
  mensaje?: string;
}

export interface ImportLog {
  id: string;
  tenantId: string;
  modulo: string;
  nombreArchivo: string;
  estado: "completado" | "con_errores" | "fallido";
  totalFilas: number;
  exitosas: number;
  errores: number;
  detalles: ImportLogDetalle[];
  createdAt: string;
  createdBy: string;
}

/** Preview de una liquidación borrador a generar (agrupada por transportista), etapa opcional posterior a Viajes. */
export interface ImportLiquidacionPreviewGrupo {
  transportistaId: string;
  transportistaNombre: string;
  cantidadViajes: number;
  periodoDesde: string;
  periodoHasta: string;
  bruto: number;
  moneda: string;
}

export interface ImportLiquidacionesPreviewRespuesta {
  grupos: ImportLiquidacionPreviewGrupo[];
  viajesOmitidosUsdCount: number;
}

/** Preview de una factura a cliente a generar (agrupada por cliente), etapa opcional posterior a Viajes. */
export interface ImportFacturaClientePreviewGrupo {
  clienteId: string;
  clienteNombre: string;
  cantidadViajes: number;
  importe: number;
  moneda: string;
}

export interface ImportFacturasClientesPreviewRespuesta {
  grupos: ImportFacturaClientePreviewGrupo[];
  viajesOmitidosUsdCount: number;
}

export interface ImportTemplate {
  id: string;
  modulo: string;
  nombre: string;
  activo: boolean;
  config: {
    sheet?: string | number;
    headerRow?: number;
    columns: Array<{
      field: string;
      excelHeader: string;
      required?: boolean;
      defaultValue?: string;
      createIfNotFound?: boolean;
    }>;
  };
  updatedAt: string;
}

export interface ProductoPresentacion {
  id: string;
  presentacionId: string;
  presentacion?: { id: string; nombre: string };
  unidadesPorBulto: number;
  activo: boolean;
}

export interface Producto {
  id: string;
  tenantId: string;
  nombre: string;
  codigo: string | null;
  descripcion: string | null;
  pesoUnitarioKg: number | null;
  activo: boolean;
  createdAt: string;
  updatedAt: string;
  productoPresentaciones: ProductoPresentacion[];
}

export interface PlatformUser {
  userId: string | null;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  role: string;
  platformRole?: string | null;
  createdAt: number | string;
}

export interface Presentacion {
  id: string;
  tenantId: string;
  nombre: string;
  activo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MovimientoStock {
  id: string;
  tenantId: string;
  operacionId?: string;
  productoId: string;
  producto?: {
    id: string;
    nombre: string;
    unidad1Nombre: string;
    unidad2Nombre: string | null;
  };
  presentacionId?: string | null;
  presentacion?: ProductoPresentacion | null;
  clienteId: string;
  cliente?: { id: string; nombre: string };
  depositoId: string;
  deposito?: { id: string; nombre: string };
  tipo: "ingreso" | "egreso" | "division";
  cantidad1: number;
  cantidad2: number;
  numeroRemito?: string | null;
  lote?: string | null;
  fechaVencimiento?: string | null;
  observaciones: string | null;
  /** PDF del remito interno (solo egresos). */
  remitoUrl: string | null;
  movimientoVinculadoId?: string | null;
  createdBy: string;
  /** Nombre o correo resuelto via Clerk (solo en detalle). */
  createdByLabel?: string | null;
  fecha: string;
  createdAt: string;
  entregadoPor?: string | null;
  destinatario?: string | null;
  destinoFinal?: string | null;
  numeroDocumentoExterno?: string | null;
  /** Fotos del producto (solo ingresos). */
  fotosUrls?: string[];
}

export interface StockEgresoRemitoConfig {
  remitoPrefix: string;
  remitoDigitos: number;
}

// ARCA / Liquidaciones

export interface ArcaConfig {
  cuitEmisor: string;
  razonSocial: string | null;
  domicilioEmisor: string | null;
  condicionIvaEmisor: string | null;
  ingBrutos: string | null;
  inicActEmisor: string | null;
  logoUrl: string | null;
  /** Leyenda en letra chica bajo la condición de venta del PDF de factura (ej. mora). */
  leyendaFactura?: string | null;
  /** Color de acento del PDF de factura/NC ("#rrggbb"); null = blanco y negro. */
  colorFactura?: string | null;
  /** Color de acento del PDF de liquidación CVLP y su anulación; null = blanco y negro. */
  colorLiquidacion?: string | null;
  ptoVentaCvlp: number;
  ptoVentaFactura: number;
  ambiente: "homologacion" | "produccion";
  comisionPctDefault: number;
  ivaGastosAdmin: number;
  /** Comprobante con que se anula un CVLP: 'nota_credito' (tipo 3/8) | 'nota_debito' (tipo 2/7). */
  anulacionTipoComprobante?: "nota_credito" | "nota_debito";
  updatedAt: string;
  /** En homologación se usa el CUIT de prueba de AFIP sin certificado propio; solo hace falta para producción. */
  certConfiguradoProduccion: boolean;
  keyConfiguradoProduccion: boolean;
  /** Solo en la respuesta de guardar cuando cambió el ambiente: ajuste automático de los puntos de venta. */
  ajustePuntosVenta?: { ok: boolean; mensaje: string };
}

/** Pago de una liquidación según su movimiento en Cuenta corriente. */
export type EstadoPagoLiquidacion = 'pagada' | 'pago_parcial' | 'pendiente' | null;

export type LiquidacionEstado =
  | "borrador"
  | "pendiente_cae"
  | "autorizado"
  | "error"
  | "anulado"
  | "pendiente_anulacion";

export type ConceptoLiquidacionSigno = "favor" | "contra";

export interface ConceptoLiquidacion {
  id: string;
  tenantId: string;
  nombre: string;
  signo: ConceptoLiquidacionSigno;
  ivaPct: number;
  /** Monto base unitario. */
  monto: number | null;
  /** Cantidad por defecto (default 1). Se ignora si `cantidadIgualViajes`. */
  cantidad: number;
  /** true = la cantidad es siempre la cantidad de viajes de la liquidación. */
  cantidadIgualViajes: boolean;
  bloqueado: boolean;
  activo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LiquidacionConceptoLinea {
  id: string;
  conceptoLiquidacionId: string | null;
  nombreSnapshot: string;
  signo: ConceptoLiquidacionSigno;
  /** null = heredar el IVA de la liquidación; 0 = exento. */
  ivaPct: number | null;
  /** = montoUnitario × cantidad, salvo TODOS_LOS_VIAJES (= unitario × viajes). */
  monto: number;
  /** Cantidad cargada (1 en TODOS_LOS_VIAJES y en líneas viejas). */
  cantidad?: number;
  /** null = línea previa a la cantidad (unitario = monto). */
  montoUnitario?: number | null;
  orden: number;
  modoAplicacion: string;
  viajeId: string | null;
  /** Aclaración libre opcional (ej. "Faltante del viaje 10135713752"). */
  detalle?: string | null;
}

/** Viaje incluido en una liquidación (join liquidacion_viajes + viaje). */
export interface LiquidacionViajeItem {
  viajeId: string;
  subtotal: number;
  ivaPct?: number | null;
  viaje?: {
    id: string;
    numero: string | number | null;
    numeroIdentificacionPersonalizado?: string | null;
    idPropio2?: string | null;
    fechaCarga: string | null;
    origen: string | null;
    destino: string | null;
    precioTransportistaExterno?: number | null;
    precioTransportistaIvaIncluidoPct?: number | null;
    tramosTransportista?: unknown;
  } | null;
}

/** Libro IVA (Ventas = facturas, Compras = liquidaciones). Ver backend `shared/util/libro-iva.util.ts`. */
export type LibroIvaTipo = "ventas" | "compras";

export interface LibroIvaAlicuota {
  pct: number;
  neto: number;
  iva: number;
}

export interface LibroIvaComprobante {
  origenTipo: "factura" | "liquidacion";
  origenId: string;
  /** YYYY-MM-DD. */
  fecha: string;
  cbteTipo: number | null;
  ptoVenta: number | null;
  cbteNro: number | null;
  numeroTexto: string;
  docTipo: number;
  docNro: string;
  contraparte: string;
  alicuotas: LibroIvaAlicuota[];
  noGravado: number;
  exento: number;
  otrosTributos: number;
  total: number;
  /** PES | DOL. */
  moneda: string;
  cotizacion: number | null;
  cae: string | null;
  origen: "arca" | "manual";
  /** NC/ND que anula otro comprobante: en el Excel va en negativo. */
  anulacion: boolean;
  /** Emitido en homologación (solo con la configuración ARCA en homologación). */
  prueba: boolean;
  comision: number | null;
  ivaComision: number | null;
  observaciones: string[];
  /** Motivo por el que no entra al TXT (sí sale en el Excel). */
  incompleto: string | null;
}

export interface LibroIvaResultado {
  tipo: LibroIvaTipo;
  desde: string;
  hasta: string;
  /** Libro de prueba: la configuración ARCA está en homologación. */
  esPrueba: boolean;
  informante: { cuit: string | null; razonSocial: string | null };
  comprobantes: LibroIvaComprobante[];
}

export interface LibroIvaTxt {
  archivos: Array<{ nombre: string; contenidoBase64: string }>;
  excluidos: Array<{ comprobante: string; motivo: string }>;
}

export interface Liquidacion {
  id: string;
  tenantId: string;
  transportistaId: string;
  periodoDesde: string;
  periodoHasta: string;
  cantViajes: number;
  bruto: number;
  comisionPct: number;
  comision: number;
  /** Alícuota IVA (%) aplicada a esta liquidación (snapshot). */
  ivaPct?: number;
  gastosAdmin: number;
  gastosAdminIva: number;
  liquido: number;
  cbteTipo: number;
  cbteNro: number | null;
  ptoVenta: number | null;
  cae: string | null;
  caeFechaVto: string | null;
  /** Fecha del CVLP informada a ARCA (medianoche UTC); null si no se emitió o es anterior al campo. */
  fechaEmision?: string | null;
  /** Ambiente ARCA en el que se emitió el comprobante (homologacion | produccion). */
  ambiente?: string | null;
  /** Datos del comprobante de anulación (Nota de Crédito o Débito); el CVLP original se conserva arriba. */
  anulacionCbteTipo?: number | null;
  anulacionCbteNro?: number | null;
  anulacionPtoVenta?: number | null;
  anulacionCae?: string | null;
  anulacionCaeFechaVto?: string | null;
  anulacionFecha?: string | null;
  estado: LiquidacionEstado;
  arcaError: string | null;
  /** Detalle técnico crudo de AFIP SDK del último error (para "ver error completo"). */
  arcaErrorDetalle?: string | null;
  reintentos: number;
  comprobanteUrl: string | null;
  motivoAnulacion?: string | null;
  anuladoPor?: string | null;
  /** Nombre legible resuelto desde Clerk (virtual; no se persiste). */
  anuladoPorNombre?: string | null;
  anuladoAt?: string | null;
  /** Método usado en esta anulación puntual (snapshot): 'nota_credito_debito' | 'manual'. */
  anulacionMetodo?: string | null;
  /** Calculado desde Cuenta corriente (no se edita en Liquidaciones). null = no aplica. */
  estadoPago?: EstadoPagoLiquidacion;
  /** Anulación manual (Tenant.liquidacionAnulacionMetodo = 'manual'): auditoría del paso
   * "pendiente_anulacion" + comprobante pre-impreso adjunto al confirmar. */
  anulacionPendienteDesde?: string | null;
  anulacionPendientePor?: string | null;
  anulacionManualComprobanteUrl?: string | null;
  createdAt: string;
  createdBy: string;
  /** Opción de proveedor seleccionada para el encabezado del contrato comercial PDF. */
  proveedorContrato?: string | null;
  /** N° de la factura que emitió el proveedor (liquidaciones sin ARCA); se ve en Cuenta corriente. */
  numeroComprobanteProveedor?: string | null;
  /**
   * Liquidación manual en empresa con ARCA (transportista monotributista): no se emite ni se
   * anula en ARCA, se muestra y opera como la de una empresa sin ARCA. Ver `liquidacionConArca`.
   */
  manual?: boolean;
  /** Liquidación manual: factura del transportista por separado (Libro IVA). Fecha a medianoche UTC. */
  proveedorCbteTipo?: number | null;
  proveedorPtoVenta?: number | null;
  proveedorCbteNro?: number | null;
  proveedorCbteFecha?: string | null;
  conceptosLineas?: LiquidacionConceptoLinea[];
  /** Presente en GET detalle; no siempre en el listado. */
  viajes?: LiquidacionViajeItem[];
  /** Observaciones libres sin importe (impresas en el PDF, no se envían a ARCA). */
  observaciones?: string[];
}

export interface ArcaLog {
  id: string;
  tenantId: string;
  liquidacionId: string | null;
  facturaId: string | null;
  method: string;
  ambiente: string;
  cuit: string;
  httpStatus: number | null;
  durationMs: number;
  exitoso: boolean;
  error: string | null;
  createdAt: string;
}

export interface StockItem {
  id: string;
  tenantId: string;
  productoId: string;
  producto?: {
    id: string;
    nombre: string;
    unidad1Nombre: string;
    unidad2Nombre: string | null;
  };
  presentacionId: string;
  presentacion?: ProductoPresentacion;
  clienteId: string;
  cliente?: { id: string; nombre: string };
  depositoId: string;
  deposito?: { id: string; nombre: string };
  cantidad1: number;
  cantidad2: number;
  updatedAt: string;
  kg: number;
  /** Vencimiento más próximo entre sus lotes con saldo (solo `GET stock/disponible`). */
  proximoVencimiento?: string | null;
}

export interface StockOperacionLinea {
  id: string;
  productoId: string;
  producto?: {
    id: string;
    nombre: string;
    unidad1Nombre?: string;
    unidad2Nombre?: string | null;
  };
  presentacionId?: string | null;
  presentacion?: ProductoPresentacion | null;
  bultos: number;
  /** Unidades sueltas. */
  unidades: number;
  lote?: string | null;
  fechaVencimiento?: string | null;
  kg: number;
}

export interface StockOperacion {
  id: string;
  tenantId: string;
  tipo: "ingreso" | "egreso" | "division";
  fecha: string;
  clienteId: string;
  cliente?: { id: string; nombre: string };
  depositoId: string;
  deposito?: { id: string; nombre: string };
  /** PDF del remito interno generado al egresar. */
  remitoUrl?: string | null;
  numeroRemito?: string | null;
  /** Número de remito del proveedor, informado manualmente al registrar un ingreso. */
  numeroRemitoProveedor?: string | null;
  entregadoPor?: string | null;
  destinatario?: string | null;
  destinoFinal?: string | null;
  numeroDocumentoExterno?: string | null;
  observaciones?: string | null;
  /** Fotos del producto (solo ingresos). */
  fotosUrls?: string[];
  createdBy: string;
  /** Nombre del usuario que la cargó, resuelto en Clerk (solo en el listado paginado). */
  createdByNombre?: string | null;
  createdAt: string;
  movimientos: StockOperacionLinea[];
}

/** `GET /api/autoservicio/estado` — prueba gratis de Combustible. */
export interface PruebaEstado {
  estadoSuscripcion: "TRIAL" | "ACTIVE" | "PAST_DUE" | "CANCELED";
  trialEndsAt: string | null;
  diasRestantes: number | null;
  trialExtendido: boolean;
  soloLectura: boolean;
  activado: boolean;
  onboarding: {
    camionesReales: number;
    cargasReales: number;
    cargasParaActivar: number;
    tieneDatosEjemplo: boolean;
  };
}
