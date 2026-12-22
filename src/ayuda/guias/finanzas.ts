import type { Ayuda, PasoAyuda } from '../tipos';
import {
  bloque,
  boton,
  buscador,
  campo,
  contenedorDe,
  css,
  dentroDe,
  primero,
  seVe,
  tabla,
  texto,
  type Localizador,
} from '../localizar';

// Ayudas del "?" de Facturas, Liquidaciones, Cuenta corriente, Configuración ARCA y Conceptos.
// Los localizadores buscan por el texto que ve el usuario: si cambia un texto de esas pantallas,
// hay que cambiarlo también acá.

const normal = (t: string | null | undefined) => (t ?? '').replace(/\s+/g, ' ').trim().toLowerCase();

/** Un botón con exactamente ese texto (para no confundir "Guardar" con "Guardar borrador"). */
const botonExacto =
  (t: string): Localizador =>
  (raiz) =>
    Array.from(raiz.querySelectorAll<HTMLElement>('button, a')).find((el) => normal(el.textContent) === normal(t) && seVe(el)) ??
    null;

/** Un dato de un bloque de cabecera o de un resumen: su etiqueta y lo que tiene abajo. */
const dato = (etiqueta: string): Localizador => contenedorDe(texto(etiqueta));

/** Filtros de la grilla: el embudo de cada columna (escritorio) o el botón "Filtros" (celular). */
const filtrosGrilla = primero(boton('Mostrar u ocultar filtro'), boton('Filtros'));

/** Filtros rápidos al lado del título: la cápsula abierta o el botón "Más filtros". */
const filtrosRapidos = primero(css('[role="tablist"][aria-label^="Filtros rápidos"]'), boton('Más filtros'));

/** El panel de detalle de "Nueva factura": abierto, o el botón que lo abre. */
const panelDetalle = primero(contenedorDe(contenedorDe(texto('Detalle del comprobante'))), boton('Ver detalle'));

/** Primer campo del formulario (en Nueva liquidación, el transportista: su nombre lo elige cada empresa). */
const primerCampoDelForm = dentroDe(css('form'), css('label'));

// ─── Conceptos de liquidación (en Configuración ARCA y en Configuración de conceptos) ───

const pasosConceptosConfig: PasoAyuda[] = [
  {
    titulo: 'Agregar uno',
    texto: 'Tocá acá para cargar un concepto nuevo: un extra o un descuento que se suma o se resta al liquidar.',
    en: boton('+ Nuevo concepto'),
  },
  { titulo: 'Nombre', texto: 'Cómo se va a ver en la liquidación y en el PDF. Por ejemplo, "Seguro" o "Peaje".', en: campo('Nombre') },
  {
    titulo: 'Sumar o restar',
    texto: 'Sumar le agrega plata al transportista. Restar se la descuenta, como un adelanto o un gasto que pagaste vos.',
    en: campo('Operación'),
  },
  { titulo: 'El IVA', texto: 'El porcentaje de IVA que lleva este concepto.', en: campo('IVA (%)') },
  {
    titulo: 'Cuánto es',
    texto: 'El monto de una unidad. Se multiplica por la cantidad y da el total.',
    en: campo('Monto base unitario'),
  },
  {
    titulo: 'Uno por viaje',
    texto: 'Tildalo si va una vez por cada viaje: la cantidad sale sola de los viajes que liquidás.',
    en: campo('Igual a la cantidad de viajes'),
  },
  {
    titulo: 'Que se cargue solo',
    texto: 'Tildado, el concepto aparece solo en cada liquidación nueva, sin que lo tengas que agregar.',
    en: campo('Bloqueado'),
  },
  {
    titulo: 'Los que tenés',
    texto: 'Acá ves los conceptos cargados. Desde cada renglón los editás o los borrás.',
    en: css('table'),
  },
];

export const AYUDAS_FINANZAS = {
  // ─── Facturas ───────────────────────────────────────────────────────────────

  facturas: {
    pasos: ({ modulos }) => [
      {
        titulo: 'Facturas',
        texto: 'Acá están las facturas que les hacés a tus clientes. Desde acá las armás, las revisás y bajás sus comprobantes.',
      },
      // Los atajos "Sin cobrar" y "Vencidas" son de las empresas que siguen el cobro.
      ...(modulos.includes('cuenta-corriente')
        ? [
            {
              titulo: 'Atajos',
              texto: 'Tocá "Más filtros" para ver solo las que falta cobrar o las vencidas. El número dice cuántas hay.',
              en: filtrosRapidos,
            },
          ]
        : []),
      {
        titulo: 'Buscar',
        texto: 'Escribí el número de factura, el cliente o el viaje. La lista se achica sola.',
        en: buscador('Buscar n° de factura'),
      },
      {
        titulo: 'Exportar',
        texto: 'Baja a Excel las facturas que estás viendo, con los filtros que tengas puestos. Elegís qué columnas van.',
        en: boton('Exportar'),
      },
      {
        titulo: 'Libro IVA',
        texto: 'Genera los archivos del Libro IVA Ventas de un período, para pasarle a tu contador o cargar en ARCA.',
        en: boton('Libro IVA'),
      },
      {
        titulo: 'Nueva factura',
        texto: 'Tocá acá para armar una factura: elegís el cliente, los viajes que entran y la fecha.',
        en: boton('Nueva factura'),
      },
      {
        titulo: 'Filtrar',
        texto: 'Con el embudo de cada columna filtrás por número, cliente, fechas o estado.',
        en: filtrosGrilla,
      },
      {
        titulo: 'El estado',
        texto: 'Dice en qué anda cada factura: borrador, esperando a AFIP, con error o anulada. Una vez emitida, puede decir también si falta cobrarla o si ya se cobró.',
        en: texto('Estado'),
      },
      {
        titulo: 'La lista',
        texto: 'Tocá un renglón para ver la factura o lo que podés hacer con ella: emitir, anular, ver el PDF y más.',
        en: tabla,
      },
    ],
  },

  'factura-nueva': {
    pasos: [
      {
        titulo: 'Nueva factura',
        texto: 'Acá armás una factura a un cliente con los viajes que le hiciste.',
      },
      {
        titulo: 'Hecha por fuera',
        texto: 'Tildalo si la factura ya la hiciste en otro lado. No se manda a ARCA: solo la registrás con su número y el archivo.',
        en: campo('Factura hecha por fuera del sistema'),
      },
      {
        titulo: 'El cliente',
        texto: 'Elegí a quién le facturás. Recién ahí aparecen sus viajes pendientes de facturar.',
        en: campo('Cliente'),
      },
      {
        titulo: 'Fechas',
        texto: 'La de emisión es la fecha de la factura. La de vencimiento es hasta cuándo tiene el cliente para pagarte.',
        en: campo('Fecha de emisión'),
      },
      {
        titulo: 'Los viajes',
        texto: 'Tildá los viajes que entran en esta factura. Tienen que estar todos en la misma moneda.',
        en: primero(campo('Viajes vinculados'), contenedorDe(texto('Viajes'))),
      },
      {
        titulo: 'Por tramo',
        texto: 'Tildalo si un viaje se factura en partes, cada una con su descripción, importe e IVA.',
        en: campo('Facturar por tramo'),
      },
      {
        titulo: 'Conceptos',
        texto: 'Para sumar algo que no es un viaje, como un gasto o un extra. Los gastos de los viajes elegidos aparecen solos.',
        en: contenedorDe(texto('Conceptos')),
      },
      {
        titulo: 'Ver cómo queda',
        texto: 'Muestra el detalle del comprobante: a quién va, los viajes y los totales.',
        en: panelDetalle,
      },
      {
        titulo: 'Guardar',
        texto: 'Guarda lo que cargaste. Si emitís con ARCA, queda como borrador para terminarla o emitirla después.',
        en: primero(boton('Guardar borrador'), boton('Marcar como facturada'), botonExacto('Guardar')),
      },
      {
        titulo: 'Emitir',
        texto: 'La manda a ARCA y te devuelve el CAE, el código que hace válida la factura. Antes te pide confirmar.',
        en: boton('Emitir a ARCA'),
      },
    ],
  },

  'factura-emitida': {
    pasos: [
      {
        titulo: 'Factura emitida',
        texto: 'ARCA aceptó la factura. Ya es válida y no se puede editar: si hay un error, se anula con una nota de crédito.',
      },
      {
        titulo: 'El CAE',
        texto: 'Es el código que da ARCA para que la factura sea válida. Abajo está hasta cuándo vale.',
        en: contenedorDe(texto('Comprobante autorizado')),
      },
      { titulo: 'Resumen', texto: 'El tipo de factura, el cliente y los importes que quedaron.', en: dato('Resumen') },
      { titulo: 'El PDF', texto: 'Bajá el PDF para mandárselo al cliente.', en: boton('Descargar PDF') },
    ],
  },

  'factura-editar': {
    pasos: [
      {
        titulo: 'Editar factura',
        texto: 'Cambiás los datos de una factura que todavía no se emitió. Nada se guarda hasta que tocás "Guardar cambios".',
      },
      {
        titulo: 'Hecha por fuera',
        texto: 'Tildalo si la factura ya la hiciste en otro lado. No se manda a ARCA: la registrás con su número y el archivo.',
        en: campo('Factura hecha por fuera del sistema'),
      },
      { titulo: 'El cliente', texto: 'Si lo cambiás, se sacan los viajes elegidos y elegís los del nuevo cliente.', en: campo('Cliente') },
      {
        titulo: 'Fechas',
        texto: 'La de emisión es la fecha de la factura. La de vencimiento es hasta cuándo tiene el cliente para pagarte.',
        en: campo('Fecha de emisión'),
      },
      {
        titulo: 'Archivo',
        texto: 'Adjuntá la factura en PDF o imagen. Si se puede leer, el número se completa solo.',
        en: boton('Adjuntar archivo'),
      },
      {
        titulo: 'Los viajes',
        texto: 'Tildá o destildá los viajes que entran en esta factura. Tienen que estar en la misma moneda.',
        en: campo('Viajes vinculados'),
      },
      { titulo: 'Por tramo', texto: 'Tildalo si un viaje se factura en partes, cada una con su importe e IVA.', en: campo('Facturar por tramo') },
      {
        titulo: 'Conceptos',
        texto: 'Para sumar algo que no es un viaje, como un gasto o un extra.',
        en: contenedorDe(texto('Conceptos')),
      },
      { titulo: 'Guardar', texto: 'Guarda todo lo que cambiaste.', en: boton('Guardar cambios') },
    ],
  },

  'factura-ver': {
    pasos: [
      {
        titulo: 'La factura',
        texto: 'Acá ves todo de esta factura. Al lado del título está su estado.',
      },
      { titulo: 'El cliente', texto: 'A quién se le hizo, con su CUIT.', en: dato('Cliente') },
      { titulo: 'Fechas', texto: 'Cuándo se emitió y hasta cuándo tiene el cliente para pagarla.', en: dato('Emisión') },
      {
        titulo: 'El CAE',
        texto: 'Es el código que dio ARCA para que la factura sea válida. Abajo está hasta cuándo vale.',
        en: dato('CAE'),
      },
      {
        titulo: 'Los montos',
        texto: 'El neto, el IVA y el total. Tocá "Neto" para ver qué viajes y conceptos lo forman.',
        en: contenedorDe(texto('Detalle del comprobante')),
      },
      { titulo: 'Ver el PDF', texto: 'Abre el comprobante tal como lo recibe el cliente.', en: boton('Ver comprobante') },
      {
        titulo: 'Emitir',
        texto: 'La manda a ARCA para que te dé el CAE. Antes te muestra todo para revisar.',
        en: boton('Emitir a ARCA'),
      },
      { titulo: 'Marcar cobrada', texto: 'Anotá que el cliente ya te pagó esta factura.', en: boton('Marcar como cobrada') },
      {
        titulo: 'Anular',
        texto: 'Deja la factura sin efecto con una nota de crédito. Sus viajes quedan libres para volver a facturarlos.',
        en: botonExacto('Anular'),
      },
      { titulo: 'Editar', texto: 'Mientras no esté emitida, podés cambiarle los datos.', en: botonExacto('Editar') },
    ],
  },

  'factura-emitir': {
    pasos: [
      {
        titulo: 'Emitir a ARCA',
        texto: 'Revisá la factura antes de mandarla. Una vez emitida no se puede cambiar: solo se anula con una nota de crédito.',
      },
      { titulo: 'El tipo', texto: 'Factura A o B. Sale sola de tu condición de IVA y la del cliente.', en: contenedorDe(texto('Tipo:')) },
      { titulo: 'Quién la hace', texto: 'Tus datos como emisor, los que cargaste en Configuración, en Datos de facturación.', en: dato('Emisor') },
      {
        titulo: 'A quién',
        texto: 'Los datos del cliente. Pasá el mouse por el nombre para ver su CUIT y su domicilio.',
        en: dato('Receptor'),
      },
      { titulo: 'Los viajes', texto: 'El detalle de cada viaje que se factura, con su importe.', en: dato('Detalles del viaje') },
      { titulo: 'Total', texto: 'Lo que va a decir la factura, con el IVA incluido.', en: contenedorDe(texto('Total a facturar')) },
      {
        titulo: 'Confirmar',
        texto: 'La manda a ARCA. Si sale bien, te devuelve el CAE y ya podés bajar el PDF.',
        en: boton('Confirmar y emitir'),
      },
    ],
  },

  'factura-anular': {
    pasos: [
      {
        titulo: 'Anular factura',
        texto: 'Para dejar sin efecto una factura se hace una nota de crédito por el mismo importe. Los viajes quedan libres para facturar de nuevo.',
      },
      {
        titulo: 'Qué se hace',
        texto: 'El tipo de nota de crédito que corresponde. Va asociada a la factura original.',
        en: dato('Se emite'),
      },
      { titulo: 'La original', texto: 'La factura que se anula, con su número y su fecha.', en: dato('Factura original') },
      {
        titulo: 'Qué se revierte',
        texto: 'Los renglones de la factura y el total que vuelve a favor del cliente.',
        en: contenedorDe(texto('Líneas a revertir')),
      },
      { titulo: 'El motivo', texto: 'Contá por qué la anulás. Queda guardado en la factura.', en: campo('Motivo de anulación') },
      { titulo: 'Confirmar', texto: 'Hace la nota de crédito y deja la factura anulada.', en: boton('Confirmar y anular') },
    ],
  },

  // ─── Liquidaciones ──────────────────────────────────────────────────────────

  liquidaciones: {
    pasos: [
      {
        titulo: 'Liquidaciones',
        texto: 'Acá están las liquidaciones a los transportistas: lo que les pagás por los viajes que hicieron, menos tu comisión.',
      },
      {
        titulo: 'Atajo',
        texto: 'Tocá "Más filtros" para ver solo las que marcaste para anular y todavía no anulaste.',
        en: filtrosRapidos,
      },
      {
        titulo: 'Buscar',
        texto: 'Escribí el número de comprobante o el nombre. La lista se achica sola.',
        en: buscador('Buscar n° de comprobante'),
      },
      { titulo: 'Exportar', texto: 'Baja a Excel las liquidaciones de la lista. Elegís qué columnas van.', en: boton('Exportar') },
      {
        titulo: 'Libro IVA',
        texto: 'Genera los archivos del Libro IVA Compras de un período, para tu contador o para cargar en ARCA.',
        en: boton('Libro IVA'),
      },
      {
        titulo: 'Nueva liquidación',
        texto: 'Tocá acá para liquidar: elegís el transportista, sus viajes y la comisión.',
        en: boton('Nueva liquidación'),
      },
      { titulo: 'Filtrar', texto: 'Con el embudo de cada columna filtrás por número, fechas o estado.', en: filtrosGrilla },
      {
        titulo: 'Los montos',
        texto: 'Bruto es lo que valen los viajes. Comisión es lo que te quedás vos. A liquidar es lo que le pagás al transportista.',
        en: texto('A liquidar'),
      },
      {
        titulo: 'El estado',
        texto: 'Borrador, esperando a AFIP, liquidado, anulado o pendiente de anular. Al lado puede decir si ya se la pagaste.',
        en: texto('Estado'),
      },
      {
        titulo: 'La lista',
        texto: 'Tocá un renglón para verla o para lo que podés hacer con ella: emitir, ver el PDF, anular y más.',
        en: tabla,
      },
    ],
  },

  'liquidacion-nueva': {
    pasos: [
      {
        titulo: 'Liquidación',
        texto: 'Acá armás lo que le pagás a un transportista por sus viajes. Con "Ver detalle" ves cómo va quedando el comprobante.',
      },
      {
        titulo: 'El transportista',
        texto: 'Elegí a quién le liquidás. Recién ahí aparecen sus viajes pendientes.',
        en: primerCampoDelForm,
      },
      {
        titulo: 'Número interno',
        texto: 'Tildado, el sistema le pone un número propio y no se manda nada a ARCA.',
        en: campo('Comprobante interno'),
      },
      {
        titulo: 'Tu comisión',
        texto: 'El porcentaje del flete que te quedás vos. Viene la del transportista o, si no tiene, la de tu empresa.',
        en: campo('Comisión por flete'),
      },
      {
        titulo: 'IVA de la comisión',
        texto: 'El IVA que se aplica a tu comisión. Pasá el mouse por el signo de pregunta para ver los detalles.',
        en: campo('IVA sobre comisión'),
      },
      { titulo: 'El período', texto: 'Desde y hasta qué fecha abarca esta liquidación.', en: campo('Desde') },
      {
        titulo: 'Los viajes',
        texto: 'Tildá los viajes que entran. Solo aparecen los de este transportista que faltan liquidar.',
        en: tabla,
      },
      {
        titulo: 'Conceptos',
        texto: 'Extras que se suman o se restan, como un seguro o un adelanto. Los que se cargan solos ya vienen puestos.',
        en: contenedorDe(texto('Conceptos de liquidación')),
      },
      {
        titulo: 'Observaciones',
        texto: 'Anotaciones libres sin importe que salen impresas en el PDF. No se mandan a ARCA.',
        en: contenedorDe(texto('Observaciones')),
      },
      {
        titulo: 'Guardar',
        texto: 'Guarda lo que cargaste. Si emitís con ARCA, queda como borrador para terminarla o emitirla después.',
        en: primero(
          boton('Guardar borrador'),
          boton('Guardar cambios'),
          boton('Marcar como liquidada'),
          boton('Crear liquidación'),
        ),
      },
      {
        titulo: 'Emitir',
        texto: 'La manda a ARCA y te devuelve el CAE, el código que hace válido el comprobante. Antes te pide confirmar.',
        en: boton('Emitir comprobante a ARCA'),
      },
    ],
  },

  'liquidacion-emitida': {
    pasos: [
      {
        titulo: 'Liquidación emitida',
        texto: 'ARCA aceptó la liquidación. Ya es válida y no se puede cambiar: si hay un error, se anula.',
      },
      {
        titulo: 'El CAE',
        texto: 'Es el código que da ARCA para que el comprobante sea válido. Abajo está hasta cuándo vale.',
        en: contenedorDe(texto('Comprobante autorizado')),
      },
      { titulo: 'Resumen', texto: 'A quién se le liquidó y los importes que quedaron.', en: dato('Resumen') },
      { titulo: 'El PDF', texto: 'Bajá el PDF para mandárselo al transportista.', en: boton('Descargar PDF') },
    ],
  },

  'liquidacion-editar': {
    pasos: [
      {
        titulo: 'Editar liquidación',
        texto: 'Cambiás los datos de la liquidación. Si ya se emitió, los montos y el período quedan fijos.',
      },
      {
        titulo: 'El período',
        texto: 'Desde y hasta qué fecha abarca esta liquidación.',
        en: contenedorDe(css('#liq-periodo-desde')),
      },
      { titulo: 'Los viajes', texto: 'Mientras sea borrador, tildás o destildás los viajes que entran.', en: tabla },
      { titulo: 'Tu comisión', texto: 'El porcentaje del flete que te quedás vos.', en: campo('Comisión (%)') },
      { titulo: 'El IVA', texto: 'Se aplica a tu comisión. Para liquidar sin IVA, poné 0.', en: campo('IVA (%)') },
      {
        titulo: 'Conceptos',
        texto: 'Extras que se suman o se restan, como un seguro o un adelanto.',
        en: contenedorDe(texto('Conceptos de liquidación')),
      },
      {
        titulo: 'Observaciones',
        texto: 'Anotaciones libres sin importe que salen impresas en el PDF.',
        en: contenedorDe(texto('Observaciones')),
      },
      {
        titulo: 'Archivo',
        texto: 'Adjuntá el comprobante en PDF o imagen. Si se puede leer, el número se completa solo.',
        en: boton('Adjuntar archivo'),
      },
      { titulo: 'Guardar', texto: 'Guarda todo lo que cambiaste.', en: boton('Guardar cambios') },
    ],
  },

  'liquidacion-ver': {
    pasos: [
      {
        titulo: 'La liquidación',
        texto: 'Acá ves todo de esta liquidación. Al lado del título está su estado y si ya se pagó.',
      },
      { titulo: 'A quién', texto: 'El transportista al que se le liquida.', en: dato('Destinatario') },
      { titulo: 'El período', texto: 'Las fechas que abarca la liquidación.', en: dato('Período') },
      {
        titulo: 'El CAE',
        texto: 'Es el código que dio ARCA para que el comprobante sea válido. Abajo está hasta cuándo vale.',
        en: dato('CAE'),
      },
      {
        titulo: 'Los montos',
        texto: 'Lo que valen los viajes, tu comisión, los conceptos, el IVA y el total que le pagás.',
        en: contenedorDe(texto('Detalle del comprobante')),
      },
      { titulo: 'Ver el PDF', texto: 'Abre el comprobante tal como lo recibe el transportista.', en: boton('Ver comprobante') },
      {
        titulo: 'Emitir',
        texto: 'La manda a ARCA para que te dé el CAE.',
        en: primero(botonExacto('Emitir'), boton('Reintentar emisión')),
      },
      {
        titulo: 'Anular',
        texto: 'La deja sin efecto con una nota de crédito o de débito. Sus viajes quedan libres para liquidarlos de nuevo.',
        en: botonExacto('Anular'),
      },
      { titulo: 'Editar', texto: 'Cambiá los datos que se pueden tocar según su estado.', en: botonExacto('Editar') },
    ],
  },

  'liquidacion-anular': {
    pasos: [
      {
        titulo: 'Anular liquidación',
        texto: 'Se manda a ARCA un comprobante que anula el original. Los viajes quedan libres para una liquidación nueva.',
      },
      {
        titulo: 'Con qué se anula',
        texto: 'Nota de crédito o nota de débito. Si no sabés cuál corresponde, preguntale a tu contador.',
        en: campo('Comprobante de anulación'),
      },
      { titulo: 'El motivo', texto: 'Contá por qué la anulás. Queda guardado.', en: campo('Motivo de anulación') },
      { titulo: 'Confirmar', texto: 'Emite la anulación en ARCA.', en: botonExacto('Anular') },
    ],
  },

  'liquidacion-anulacion-manual': {
    pasos: [
      {
        titulo: 'Anulación a mano',
        texto: 'Para cuando la liquidación se anuló por fuera del sistema con un comprobante pre-impreso. No se manda nada a ARCA.',
      },
      { titulo: 'El motivo', texto: 'Contá por qué se anuló.', en: campo('Motivo de anulación') },
      { titulo: 'El comprobante', texto: 'Adjuntá el comprobante con el que se anuló.', en: boton('Adjuntar archivo') },
      {
        titulo: 'Sus datos',
        texto: 'El punto de venta, el número y la fecha de ese comprobante. Van al Libro IVA Compras en negativo.',
        en: campo('Punto de venta'),
      },
      { titulo: 'Confirmar', texto: 'Deja la liquidación anulada.', en: boton('Confirmar anulación') },
    ],
  },

  // ─── Cuenta corriente ───────────────────────────────────────────────────────

  'cuenta-corriente': {
    pasos: [
      {
        titulo: 'Cuenta corriente',
        texto: 'Acá ves cuánto te debe cada cliente y cuánto le debés a cada proveedor, y anotás lo que te pagan o pagás.',
      },
      {
        titulo: 'Clientes o proveedores',
        texto: 'Elegí qué lado querés ver: lo que tenés para cobrar o lo que tenés para pagar.',
        en: primero(css('nav[aria-label="Secciones de cuenta corriente"]'), boton('Sección')),
      },
      { titulo: 'Solo con saldo', texto: 'Prendido, esconde a los que no tienen nada pendiente.', en: boton('Solo con saldo') },
      { titulo: 'Buscar', texto: 'Escribí el nombre. La lista se achica sola.', en: buscador('Buscar') },
      {
        titulo: 'Registrar cobro',
        texto: 'Para anotar una plata que te pagaron o que pagaste. Primero elegís de quién es.',
        en: primero(boton('Registrar cobro'), boton('Registrar pago')),
      },
      {
        titulo: 'El saldo',
        texto: 'Lo que queda pendiente con cada uno, por moneda. En verde y con un menos adelante, es plata a favor.',
        en: texto('Saldo'),
      },
      {
        titulo: 'Próximo vencimiento',
        texto: 'La fecha más cercana en que vence algo pendiente. En rojo, si ya pasó.',
        en: texto('Próximo vencimiento'),
      },
      { titulo: 'La lista', texto: 'Tocá un renglón para entrar a la cuenta y ver todos sus movimientos.', en: tabla },
    ],
  },

  'cuenta-corriente-cuenta': {
    pasos: [
      {
        titulo: 'La cuenta',
        texto: 'Todos los movimientos con este cliente o proveedor: lo que se le vendió o compró y lo que se cobró o pagó.',
      },
      {
        titulo: 'Atajos',
        texto: 'Tocá "Más filtros" para ver solo lo que está sin imputar, lo vencido o lo que falta cobrar o pagar.',
        en: filtrosRapidos,
      },
      {
        titulo: 'Buscar',
        texto: 'Escribí un comprobante, un viaje o un importe. La lista se achica sola.',
        en: buscador('Buscar comprobante'),
      },
      { titulo: 'Exportar', texto: 'Baja el estado de cuenta de un período en PDF o en Excel.', en: boton('Exportar') },
      {
        titulo: 'Venta o compra',
        texto: 'Para cargar algo que le vendiste o le compraste por fuera de las facturas del sistema.',
        en: primero(boton('Nueva venta'), boton('Nueva compra')),
      },
      {
        titulo: 'Cobro o pago',
        texto: 'Anotá la plata que entró o salió. Ahí mismo elegís qué comprobantes cancela.',
        en: primero(boton('Registrar cobro'), boton('Registrar pago')),
      },
      {
        titulo: 'Debe y Haber',
        texto: 'Debe son las ventas o compras. Haber son los cobros, los pagos y las notas de crédito.',
        en: texto('Debe'),
      },
      {
        titulo: 'Pendiente',
        texto: 'Lo que falta cobrar o pagar de cada comprobante. Saldo acumulado es cómo queda la cuenta renglón a renglón.',
        en: texto('Pendiente'),
      },
      {
        titulo: 'La lista',
        texto: 'Tocá un renglón para verlo o imputarlo. Imputar es decir qué comprobante cancela cada cobro o pago.',
        en: tabla,
      },
    ],
  },

  'cuenta-corriente-cargo': {
    pasos: [
      { titulo: 'Venta o compra', texto: 'Cargás un comprobante que suma a lo que te deben o a lo que debés.' },
      {
        titulo: 'Desde AFIP',
        texto: 'Si tenés muchos, bajá el Excel de "Mis Comprobantes" de AFIP y cargalos todos juntos.',
        en: boton('Importar desde AFIP'),
      },
      {
        titulo: 'Archivo',
        texto: 'Adjuntá el comprobante en PDF o imagen. Si se puede leer, el número se completa solo.',
        en: boton('Adjuntar archivo'),
      },
      {
        titulo: 'Número',
        texto: 'El número del comprobante. Si tildás "Comprobante interno", lo pone el sistema.',
        en: campo('Número de comprobante'),
      },
      { titulo: 'Fechas', texto: 'Cuándo se hizo y hasta cuándo hay tiempo para pagarlo.', en: campo('Emisión') },
      {
        titulo: 'Los renglones',
        texto: 'Qué se vendió o compró, con su importe sin IVA y su IVA. El total sale solo.',
        en: contenedorDe(texto('Conceptos / líneas')),
      },
      {
        titulo: 'Repartir en viajes',
        texto: 'Si es un gasto de uno o más viajes, elegilos: el importe sin IVA se reparte y se suma a sus gastos.',
        en: campo('Viajes'),
      },
      { titulo: 'Guardar', texto: 'Lo suma a la cuenta.', en: botonExacto('Guardar') },
    ],
  },

  'cuenta-corriente-cobro': {
    pasos: [
      { titulo: 'Cobro o pago', texto: 'Anotás una plata que entró o salió y, si querés, qué comprobantes cancela.' },
      {
        titulo: 'Número de recibo',
        texto: 'El número del recibo. Si tildás "Comprobante interno", lo pone el sistema.',
        en: campo('Número de recibo'),
      },
      { titulo: 'Cuánto', texto: 'El importe que se cobró o se pagó.', en: campo('Importe') },
      { titulo: 'Moneda', texto: 'Si la cambiás, abajo aparecen solo los comprobantes en esa moneda.', en: campo('Moneda') },
      {
        titulo: 'Cómo',
        texto: 'Transferencia, cheque, efectivo o lo que te sirva para ubicarlo después.',
        en: campo('Medio de'),
      },
      {
        titulo: 'Qué cancela',
        texto: 'Tildá los comprobantes que se pagan con esta plata. Si no tildás ninguno, queda a cuenta.',
        en: campo('Comprobantes sin imputar'),
      },
      { titulo: 'Guardar', texto: 'Lo anota en la cuenta.', en: botonExacto('Guardar') },
    ],
  },

  'cuenta-corriente-imputar': {
    pasos: [
      { titulo: 'Imputar', texto: 'Imputar es decir con qué cobro o pago se cancela este comprobante.' },
      { titulo: 'Lo que falta', texto: 'El total del comprobante, cuánto falta y cuándo vence.', en: css('dl') },
      {
        titulo: 'Existente o nuevo',
        texto: 'Usá un cobro o pago que ya cargaste y quedó a cuenta, o cargá uno nuevo acá mismo.',
        en: css('[role="tablist"]'),
      },
      {
        titulo: 'Cuál usar',
        texto: 'Elegí el cobro o pago que tiene plata disponible. Si con uno no alcanza, podés sumar un segundo.',
        en: primero(campo('Cobro a imputar'), campo('Pago a imputar')),
      },
      {
        titulo: 'Cuánto',
        texto: 'Cuánto de esa plata va a este comprobante. Lo que sobra queda a cuenta.',
        en: campo('Importe'),
      },
      { titulo: 'Confirmar', texto: 'Aplica la plata al comprobante.', en: botonExacto('Imputar') },
    ],
  },

  'cuenta-corriente-movimiento': {
    pasos: [
      { titulo: 'El movimiento', texto: 'El detalle de un comprobante, un cobro o un pago de la cuenta.' },
      { titulo: 'Fechas', texto: 'Cuándo se hizo y, si tiene, cuándo vence.', en: dato('Emisión') },
      { titulo: 'El estado', texto: 'Si está pendiente, imputado en parte o cancelado del todo.', en: dato('Estado') },
      { titulo: 'Cuánto falta', texto: 'El total y lo que queda pendiente o sin imputar.', en: texto('Total:') },
      {
        titulo: 'Con qué se cruza',
        texto: 'Los cobros o pagos que cancelan este comprobante, o los comprobantes que cancela este cobro o pago.',
        en: primero(
          contenedorDe(texto('Imputado a')),
          contenedorDe(texto('Cobros imputados')),
          contenedorDe(texto('Pagos imputados')),
        ),
      },
      { titulo: 'Editar', texto: 'Corregí los datos si lo cargaste a mano.', en: botonExacto('Editar') },
      {
        titulo: 'Eliminar',
        texto: 'Lo borra de la cuenta. Si estaba imputado, esas imputaciones se deshacen.',
        en: botonExacto('Eliminar'),
      },
    ],
  },

  'cuenta-corriente-exportar': {
    pasos: [
      { titulo: 'Estado de cuenta', texto: 'Bajás los movimientos y el saldo de esta cuenta para mandarlos o guardarlos.' },
      { titulo: 'El período', texto: 'Elegí desde y hasta qué fecha incluir.', en: contenedorDe(css('#ec-desde')) },
      { titulo: 'Descargar', texto: 'Genera el archivo y lo baja.', en: boton('Descargar') },
    ],
  },

  'cuenta-corriente-importar-afip': {
    pasos: [
      {
        titulo: 'Importar de AFIP',
        texto: 'Cargás de una vez los comprobantes que bajás de "Mis Comprobantes" de AFIP. Los que ya están cargados no se duplican.',
      },
      {
        titulo: 'El archivo',
        texto: 'Elegí el Excel que bajaste de AFIP. Se lee solo y te muestra qué trae.',
        en: css('label:has(input[type="file"])'),
      },
      {
        titulo: 'Qué se carga',
        texto: 'Cada renglón dice si se importa o por qué se omite.',
        en: css('table'),
      },
      { titulo: 'Importar', texto: 'Carga los comprobantes que se importan.', en: boton('Importar') },
    ],
  },

  // ─── Configuración ──────────────────────────────────────────────────────────

  'arca-config': {
    pasos: [
      {
        titulo: 'Configuración ARCA',
        texto: 'Los datos de tu empresa para hacer facturas y liquidaciones electrónicas en ARCA, la ex AFIP.',
      },
      {
        titulo: 'Las secciones',
        texto: 'En Datos de facturación van tus datos y los del PDF. En Ambiente y certificados, si emitís de prueba o de verdad.',
        en: boton('Ambiente y certificados'),
      },
      {
        titulo: 'Tus datos',
        texto: 'CUIT, razón social, condición de IVA y domicilio. Salen así en cada comprobante.',
        en: bloque('Datos del emisor'),
      },
      {
        titulo: 'Puntos de venta',
        texto: 'El número de punto de venta que diste de alta en ARCA para cada tipo de comprobante.',
        en: bloque('Puntos de venta'),
      },
      {
        titulo: 'Comisión e IVA',
        texto: 'Los porcentajes que se ponen solos al liquidar. En cada liquidación los podés cambiar.',
        en: bloque('Comisiones e IVA'),
      },
      {
        titulo: 'Aplicar',
        texto: 'Guarda lo que cambiaste. Cada bloque también tiene su propio "Aplicar cambios" arriba a la derecha.',
        en: css('form > button[type="submit"]'),
      },
      {
        titulo: 'El ambiente',
        texto: 'Homologación es de prueba: lo que emitís no vale. Producción es de verdad, con validez fiscal.',
        en: bloque('Ambiente'),
      },
      {
        titulo: 'El certificado',
        texto: 'Lo da ARCA para que el sistema pueda emitir a tu nombre. Solo hace falta para producción.',
        en: bloque('Certificado y clave privada'),
      },
      // Subsección "Conceptos de liquidación" de Configuración.
      ...pasosConceptosConfig.slice(0, 1),
      ...pasosConceptosConfig.slice(-1),
    ],
  },

  'conceptos-config': {
    pasos: [
      {
        titulo: 'Conceptos',
        texto: 'Los extras que se suman o se restan al liquidar a un transportista, como un seguro o un adelanto. Los cargás una vez y después los usás.',
      },
      ...pasosConceptosConfig,
    ],
  },
} satisfies Record<string, Ayuda>;
