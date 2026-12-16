import type { Ayuda } from '../tipos';
import {
  boton,
  buscador,
  campo,
  contenedorDe,
  css,
  dentroDe,
  nombrado,
  primero,
  seVe,
  tabla,
  texto,
  titulo,
  type Localizador,
} from '../localizar';

// Ayudas del "?" de Stock, Combustible y Mantenimiento.

/** El título de una columna de la grilla (solo en escritorio; en celular no hay encabezados). */
const columna = (t: string) => dentroDe(css('thead'), texto(t));
/** El renglón entero de un dato (etiqueta + valor), no solo la etiqueta. */
const fila = (t: string) => contenedorDe(texto(t));
/** Fecha y hora de un movimiento (los dos campos juntos). */
const fechaHora = contenedorDe(contenedorDe(campo('Fecha de carga')));
/** Una acción de la fila: el ícono en escritorio o el botón "Acciones" en celular. */
const accion = (t: string) => primero(boton(t), boton('Acciones'));
/** El renglón de un dato cuya etiqueta es exactamente ese texto (ej.: "N° Remito" y no "N° Remito Proveedor"). */
const filaExacta =
  (t: string): Localizador =>
  (raiz) => {
    const buscado = t.trim().toLowerCase();
    const etiqueta = Array.from(raiz.querySelectorAll<HTMLElement>('dt')).find(
      (el) => (el.textContent ?? '').trim().toLowerCase() === buscado && seVe(el),
    );
    return etiqueta?.parentElement ?? null;
  };

/**
 * La cantidad que sale de un lote en el egreso. Las etiquetas dicen "{bultos} que salen" y
 * "{sueltas} que salen", con los nombres que use el producto; `n` es 0 (bultos) o 1 (sueltas).
 */
const cantidadQueSale =
  (n: number): Localizador =>
  (raiz) =>
    Array.from(raiz.querySelectorAll<HTMLElement>('label')).filter(
      (el) => (el.textContent ?? '').trim().toLowerCase().endsWith('que salen') && seVe(el),
    )[n] ?? null;

const seccionesCombustible = primero(nombrado('Secciones de combustible'), boton('Sección'));
const seccionesMantenimiento = primero(nombrado('Secciones de mantenimiento'), boton('Sección'));

export const AYUDAS_STOCK = {
  // ── Stock ──────────────────────────────────────────────────────────────────
  'stock-inventario': {
    pasos: [
      {
        titulo: 'Inventario',
        texto: 'Acá ves cuánta mercadería hay guardada en cada depósito, por cliente y por producto.',
      },
      {
        titulo: 'Depósitos',
        texto: 'Cada pestaña es un depósito. Tocá uno para ver lo que hay adentro.',
        en: primero(nombrado('Depósitos'), boton('Depósito')),
      },
      {
        titulo: 'Filtros',
        texto: 'Elegí un cliente o un producto, o dejá solo lo que todavía tiene stock.',
        en: boton('Filtros'),
      },
      {
        titulo: 'De quién es',
        texto: 'Cada renglón es la mercadería de un cliente. Con el embudo ves solo la de uno.',
        en: columna('Cliente'),
      },
      {
        titulo: 'El producto',
        texto: 'Abajo del nombre va cómo viene embalado. Si elegís un producto con el embudo, arriba aparece su total en kilos.',
        en: columna('Producto'),
      },
      {
        titulo: 'Cuánto hay',
        texto: 'Los bultos que quedan, y al lado los kilos. Con el embudo dejás solo lo que tiene stock.',
        en: columna('Stock total'),
      },
      {
        titulo: 'Sueltos',
        texto: 'Las unidades que están fuera de un bulto, por ejemplo después de abrir una caja.',
        en: columna('Sueltos'),
      },
      {
        titulo: 'Por lote',
        texto: 'Abre el detalle por lote, con su vencimiento y un acceso a sus movimientos.',
        en: primero(boton('Ver desglose por lote'), boton('Ver lotes')),
      },
      {
        titulo: 'Ver el producto',
        texto: 'Muestra el total en kilos y cuántos bultos y sueltas hay de cada presentación.',
        en: accion('Ver producto'),
      },
      {
        titulo: 'Exportar',
        texto: 'Baja a Excel lo que estás viendo, con las columnas que elijas.',
        en: boton('Exportar'),
      },
    ],
  },

  'stock-producto-detalle': {
    pasos: [
      {
        titulo: 'Detalle del producto',
        texto: 'Cuánto hay de este producto en el depósito y cómo se compone.',
      },
      {
        titulo: 'Total',
        texto: 'El peso total en kilos de este producto en el depósito.',
        en: fila('Total en stock'),
      },
      {
        titulo: 'Composición',
        texto: 'Cuántos bultos y sueltas hay de cada presentación, con sus kilos.',
        en: css('table'),
      },
    ],
  },

  'stock-movimientos': {
    pasos: [
      {
        titulo: 'Movimientos',
        texto: 'Todo lo que entró, salió o se dividió en los depósitos, en una sola lista.',
      },
      {
        titulo: 'Viniste desde un lote',
        texto: 'Si llegaste desde el inventario, la lista muestra solo ese lote. Tocá Quitar filtro para ver todo.',
        en: contenedorDe(texto('Filtrado por lote')),
      },
      {
        titulo: 'Cuándo',
        texto: 'El día y la hora del movimiento. Con el embudo elegís desde y hasta qué fecha.',
        en: columna('Fecha'),
      },
      {
        titulo: 'Qué pasó',
        texto: 'El ícono dice si fue un ingreso, un egreso o una división de bultos. Pasá el mouse para ver el nombre.',
        en: columna('Tipo'),
      },
      {
        titulo: 'Cuánto movió',
        texto: 'Lo que sumó o restó en bultos y sueltas. En una división muestra qué se abrió y en qué se convirtió.',
        en: columna('Impacto'),
      },
      {
        titulo: 'Remito',
        texto: 'Con el embudo buscás un movimiento por su número de remito.',
        en: columna('Remito'),
      },
      {
        titulo: 'Filtrar',
        texto: 'Con el embudo de Productos, Cliente o Depósito ves solo lo que te interesa.',
        en: columna('Productos'),
      },
      {
        titulo: 'Lote',
        texto: 'Los lotes que se movieron. Escribí un lote en el embudo para ver todo lo que pasó con él.',
        en: columna('Lotes'),
      },
      {
        titulo: 'Ver el detalle',
        texto: 'Abre el movimiento completo. En los egresos también podés ver el remito.',
        en: accion('Ver movimiento'),
      },
      {
        titulo: 'Exportar',
        texto: 'Baja la lista a Excel, con las columnas que elijas.',
        en: boton('Exportar'),
      },
    ],
  },

  'stock-movimiento-ver': {
    pasos: [
      {
        titulo: 'El movimiento',
        texto: 'Todo lo que se registró: cuándo, de quién era la mercadería, en qué depósito y qué productos se movieron.',
      },
      {
        titulo: 'Qué se abrió',
        texto: 'En una división, cuántos bultos salieron y cuántas sueltas entraron.',
        en: fila('Transformación'),
      },
      {
        titulo: 'Número de remito',
        texto: 'El remito que se generó con este egreso.',
        en: filaExacta('N° Remito'),
      },
      {
        titulo: 'Remito del proveedor',
        texto: 'El número del remito con el que llegó la mercadería.',
        en: fila('N° Remito Proveedor'),
      },
      {
        titulo: 'Pedido o nota',
        texto: 'El número del pedido del cliente o de la nota de despacho que acompañó la entrega.',
        en: fila('Nº documento externo'),
      },
      {
        titulo: 'La entrega',
        texto: 'Quién se llevó la mercadería. Abajo van a quién se entregó y a dónde.',
        en: fila('Conductor'),
      },
      {
        titulo: 'Fotos',
        texto: 'Las fotos que se sacaron al recibir la mercadería. Tocá una para verla grande.',
        en: fila('Fotos del producto'),
      },
      {
        titulo: 'El remito',
        texto: 'Abre el remito en PDF, listo para imprimir o mandar.',
        en: fila('Remito PDF'),
      },
      {
        titulo: 'Los productos',
        texto: 'Qué se movió de cada producto: presentación, cantidades, lote y vencimiento.',
        en: css('table'),
      },
    ],
  },

  'stock-movimiento-detalle': {
    pasos: [
      {
        titulo: 'Movimiento de stock',
        texto: 'El detalle de un solo producto dentro de un ingreso o un egreso.',
      },
      {
        titulo: 'Número de remito',
        texto: 'El remito al que pertenece este movimiento, si tiene.',
        en: fila('Número de remito'),
      },
      {
        titulo: 'De quién es',
        texto: 'El cliente dueño de la mercadería.',
        en: fila('Empresa / Cliente'),
      },
      {
        titulo: 'Lote',
        texto: 'El lote que se movió y, abajo, su vencimiento.',
        en: fila('Lote'),
      },
      {
        titulo: 'Pedido o nota',
        texto: 'El número del pedido del cliente o de la nota de despacho, en los egresos.',
        en: fila('Nº documento externo'),
      },
      {
        titulo: 'El remito',
        texto: 'Abre el remito en PDF.',
        en: fila('Remito PDF'),
      },
      {
        titulo: 'Quién lo cargó',
        texto: 'La persona que registró el movimiento y, abajo, en qué momento.',
        en: fila('Registrado por'),
      },
    ],
  },

  'stock-ingreso-datos': {
    pasos: [
      {
        titulo: 'Ingreso al depósito',
        texto: 'Acá registrás mercadería que llega a un depósito. Primero van los datos del ingreso y después los productos.',
      },
      {
        titulo: 'De quién es',
        texto: 'Elegí el cliente dueño de la mercadería.',
        en: campo('Cliente'),
      },
      {
        titulo: 'Dónde entra',
        texto: 'El depósito donde se va a guardar.',
        en: campo('Depósito'),
      },
      {
        titulo: 'Cuándo llegó',
        texto: 'La fecha y la hora en que entró la mercadería.',
        en: fechaHora,
      },
      {
        titulo: 'Remito del proveedor',
        texto: 'El número del remito con el que te mandaron la mercadería, si lo tiene.',
        en: campo('N° de remito del proveedor'),
      },
      {
        titulo: 'Fotos',
        texto: 'Sacá o subí fotos de cómo llegó la mercadería. Quedan guardadas en el ingreso.',
        en: contenedorDe(texto('Fotos del producto')),
      },
      {
        titulo: 'Notas',
        texto: 'Cualquier aclaración interna sobre este ingreso.',
        en: campo('Observaciones'),
      },
      {
        titulo: 'Historial',
        texto: 'Ves todos los ingresos que ya se cargaron.',
        en: boton('Historial'),
      },
      {
        titulo: 'Seguir',
        texto: 'Pasa a cargar los productos. Todavía no guarda nada.',
        en: boton('Continuar'),
      },
    ],
  },

  'stock-ingreso-productos': {
    pasos: [
      {
        titulo: 'Los productos',
        texto: 'Cargá cada producto que entró: qué es, cuánto vino y de qué lote.',
      },
      {
        titulo: 'El producto',
        texto: 'Buscalo por nombre o código. Abajo te dice cuánto hay ya de ese producto en el depósito.',
        en: campo('Producto'),
      },
      {
        titulo: 'Cómo viene',
        texto: 'La forma en que viene embalado (caja, bolsa, pallet) y cuántas unidades trae cada bulto.',
        en: campo('Presentación'),
      },
      {
        titulo: 'Bultos',
        texto: 'Cuántos bultos cerrados entraron.',
        en: campo('Bultos'),
      },
      {
        titulo: 'Sueltas',
        texto: 'Las unidades que vienen fuera de un bulto. Con bultos y sueltas se calcula el peso.',
        en: campo('Sueltas'),
      },
      {
        titulo: 'Lote',
        texto: 'El lote que trae la mercadería de fábrica. Si no tiene, tildá Sin lote y el sistema le pone uno propio.',
        en: campo('Lote'),
      },
      {
        titulo: 'Vencimiento',
        texto: 'Hasta cuándo sirve la mercadería de ese lote.',
        en: campo('Vencimiento'),
      },
      {
        titulo: 'Otro producto',
        texto: 'Suma otro renglón para cargar otro producto en el mismo ingreso.',
        en: boton('+ Agregar otro producto'),
      },
      {
        titulo: 'Total',
        texto: 'El peso de todo lo que estás ingresando.',
        en: contenedorDe(texto('Total del ingreso')),
      },
      {
        titulo: 'Guardar',
        texto: 'Registra el ingreso y suma la mercadería al stock del depósito.',
        en: boton('Guardar ingreso'),
      },
    ],
  },

  'stock-egreso-cliente': {
    pasos: [
      {
        titulo: 'Egreso / despacho',
        texto: 'Acá registrás mercadería que sale del depósito. Son tres pasos: el cliente, los productos y la entrega.',
      },
      {
        titulo: 'De quién es',
        texto: 'Solo aparecen los clientes que tienen mercadería guardada.',
        en: campo('Cliente'),
      },
      {
        titulo: 'De dónde sale',
        texto: 'El depósito de donde sale. Si el cliente tiene stock en uno solo, ya viene elegido.',
        en: campo('Depósito'),
      },
      {
        titulo: 'Historial',
        texto: 'Ves todos los egresos que ya se cargaron, con su remito.',
        en: boton('Historial'),
      },
      {
        titulo: 'Seguir',
        texto: 'Pasa a elegir los productos. Todavía no guarda nada.',
        en: boton('Continuar'),
      },
    ],
  },

  'stock-egreso-productos': {
    pasos: [
      {
        titulo: 'Qué sale',
        texto: 'Elegí los productos que salen y de qué lote sale cada uno.',
      },
      {
        titulo: 'El producto',
        texto: 'Solo aparecen los productos de ese cliente que tienen stock en el depósito.',
        en: campo('Producto'),
      },
      {
        titulo: 'Cómo sale',
        texto: 'Elegí cómo está embalado. Los lotes que ves dependen de esto.',
        en: campo('Presentación'),
      },
      {
        titulo: 'De qué lote',
        texto: 'Elegí un lote con stock. Si hay uno solo, ya viene elegido, y abajo te dice cuánto queda.',
        en: campo('Lote'),
      },
      {
        titulo: 'Bultos',
        texto: 'Cuántos bultos cerrados salen de ese lote.',
        en: cantidadQueSale(0),
      },
      {
        titulo: 'Sueltas',
        texto: 'Las unidades sueltas que salen. Si no alcanzan, podés abrir un bulto sin salir de acá.',
        en: cantidadQueSale(1),
      },
      {
        titulo: 'Otro lote',
        texto: 'Si un lote no alcanza, sumá otro para el mismo producto.',
        en: boton('+ Sacar también de otro lote'),
      },
      {
        titulo: 'Otro producto',
        texto: 'Suma otro producto al mismo egreso.',
        en: boton('+ Agregar otro producto'),
      },
      {
        titulo: 'Total',
        texto: 'El peso de todo lo que sale.',
        en: contenedorDe(texto('Total del egreso')),
      },
      {
        titulo: 'Seguir',
        texto: 'Pasa a los datos de la entrega. Todavía no guarda nada.',
        en: boton('Continuar'),
      },
    ],
  },

  'stock-egreso-entrega': {
    pasos: [
      {
        titulo: 'La entrega',
        texto: 'Último paso: cuándo sale, quién lo lleva y a dónde va.',
      },
      {
        titulo: 'Cuándo sale',
        texto: 'La fecha y la hora del despacho.',
        en: fechaHora,
      },
      {
        titulo: 'Quién lo lleva',
        texto: 'El chofer que se lleva la mercadería.',
        en: campo('Chofer'),
      },
      {
        titulo: 'A quién',
        texto: 'Quién recibe la mercadería.',
        en: campo('Destinatario'),
      },
      {
        titulo: 'Pedido o nota',
        texto: 'El número del pedido del cliente o de la nota de despacho. Si no hay ninguno, marcá No tiene.',
        en: contenedorDe(texto('Nº de pedido')),
      },
      {
        titulo: 'A dónde',
        texto: 'La dirección o el recorrido de la entrega.',
        en: campo('Dirección / Ruta'),
      },
      {
        titulo: 'Notas',
        texto: 'Cualquier aclaración interna sobre este egreso.',
        en: campo('Observaciones'),
      },
      {
        titulo: 'Registrar',
        texto: 'Guarda el egreso, descuenta la mercadería del stock y genera el número de remito.',
        en: boton('Registrar egreso'),
      },
    ],
  },

  'stock-division': {
    pasos: [
      {
        titulo: 'División de bultos',
        texto: 'Sirve para abrir bultos cerrados y pasarlos a unidades sueltas, por ejemplo para entregar de a una.',
      },
      {
        titulo: 'De quién es',
        texto: 'Elegí el cliente y el depósito de la mercadería.',
        en: campo('Cliente'),
      },
      {
        titulo: 'El producto',
        texto: 'Qué producto vas a abrir.',
        en: campo('Producto'),
      },
      {
        titulo: 'Cómo viene',
        texto: 'El embalaje del bulto. De acá sale cuántas unidades trae cada uno.',
        en: campo('Presentación'),
      },
      {
        titulo: 'El lote',
        texto: 'De qué lote salen los bultos.',
        en: campo('Lote'),
      },
      {
        titulo: 'Cuánto hay',
        texto: 'Los bultos que quedan en ese lote.',
        en: contenedorDe(texto('Stock disponible')),
      },
      {
        titulo: 'Cuántos abrir',
        texto: 'Usá los botones o escribí el número.',
        en: contenedorDe(texto('¿Cuántos bultos')),
      },
      {
        titulo: 'Lo que cambia',
        texto: 'A la izquierda los bultos que se descuentan y a la derecha las sueltas que se suman.',
        en: contenedorDe(contenedorDe(texto('Sale'))),
      },
      {
        titulo: 'Registrar',
        texto: 'Guarda la división y actualiza el stock del lote.',
        en: boton('Registrar división'),
      },
      {
        titulo: 'Historial',
        texto: 'Ves todas las divisiones que ya se hicieron.',
        en: boton('Historial'),
      },
    ],
  },

  'stock-ingresos-historial': {
    pasos: [
      {
        titulo: 'Historial de ingresos',
        texto: 'Todos los ingresos de mercadería que se cargaron.',
      },
      {
        titulo: 'Cuándo',
        texto: 'Con el embudo elegís desde y hasta qué fecha.',
        en: columna('Fecha'),
      },
      {
        titulo: 'Remito del proveedor',
        texto: 'El número del remito con el que llegó la mercadería.',
        en: columna('N° Remito Proveedor'),
      },
      {
        titulo: 'Filtrar',
        texto: 'Con el embudo de Cliente, Depósito o Productos ves solo lo que te interesa.',
        en: columna('Cliente'),
      },
      {
        titulo: 'Lotes',
        texto: 'Los lotes que entraron en ese ingreso.',
        en: columna('Lotes'),
      },
      {
        titulo: 'Ver el ingreso',
        texto: 'Abre el detalle con los productos, las fotos y quién lo cargó.',
        en: accion('Ver ingreso'),
      },
      {
        titulo: 'Exportar',
        texto: 'Baja la lista a Excel, con las columnas que elijas.',
        en: boton('Exportar'),
      },
    ],
  },

  'stock-egresos-historial': {
    pasos: [
      {
        titulo: 'Historial de egresos',
        texto: 'Todos los despachos de mercadería que se cargaron.',
      },
      {
        titulo: 'Cuándo',
        texto: 'Con el embudo elegís desde y hasta qué fecha.',
        en: columna('Fecha'),
      },
      {
        titulo: 'Remito',
        texto: 'El número de remito de cada egreso.',
        en: columna('Remito'),
      },
      {
        titulo: 'Filtrar',
        texto: 'Con el embudo de Cliente, Depósito o Productos ves solo lo que te interesa.',
        en: columna('Cliente'),
      },
      {
        titulo: 'Pedido o nota',
        texto: 'El número del pedido del cliente o de la nota de despacho.',
        en: columna('Nº doc. externo'),
      },
      {
        titulo: 'Ver el egreso',
        texto: 'Abre el detalle con los productos, los lotes y la entrega.',
        en: accion('Ver egreso'),
      },
      {
        titulo: 'Ver el remito',
        texto: 'Abre el remito en PDF para imprimirlo o mandarlo.',
        en: boton('Ver remito'),
      },
      {
        titulo: 'Exportar',
        texto: 'Baja la lista a Excel, con las columnas que elijas.',
        en: boton('Exportar'),
      },
    ],
  },

  'stock-divisiones-historial': {
    pasos: [
      {
        titulo: 'Historial de divisiones',
        texto: 'Todas las veces que se abrieron bultos para pasarlos a sueltas.',
      },
      {
        titulo: 'Cuándo',
        texto: 'Con el embudo elegís desde y hasta qué fecha.',
        en: columna('Fecha'),
      },
      {
        titulo: 'Filtrar',
        texto: 'Con el embudo de Cliente, Depósito o Producto ves solo lo que te interesa.',
        en: columna('Cliente'),
      },
      {
        titulo: 'Qué se abrió',
        texto: 'Cuántos bultos salieron y cuántas sueltas entraron.',
        en: columna('Transformación'),
      },
      {
        titulo: 'Ver la división',
        texto: 'Abre el detalle completo, con el lote y quién la cargó.',
        en: accion('Ver división'),
      },
    ],
  },

  'stock-producto': {
    pasos: [
      {
        titulo: 'El producto',
        texto: 'Cargá los datos del producto. Después lo elegís de la lista cuando lo necesites.',
      },
      {
        titulo: 'Nombre',
        texto: 'Cómo se llama, tal como lo vas a buscar.',
        en: campo('Nombre'),
      },
      {
        titulo: 'Descripción',
        texto: 'Cualquier detalle extra que ayude a reconocerlo.',
        en: campo('Descripción'),
      },
      {
        titulo: 'Peso por unidad',
        texto: 'Cuánto pesa una unidad suelta, en kilos. Con esto se calculan los kilos del stock.',
        en: campo('Peso unitario'),
      },
      {
        titulo: 'Presentaciones',
        texto: 'Cómo viene embalado (caja, bolsa, pallet) y cuántas unidades trae cada bulto. Podés cargar varias.',
        en: contenedorDe(texto('Presentaciones')),
      },
    ],
  },

  'stock-producto-ver': {
    pasos: [
      {
        titulo: 'El producto',
        texto: 'Los datos de este producto.',
      },
      {
        titulo: 'Peso por unidad',
        texto: 'Cuánto pesa una unidad suelta. Con esto se calculan los kilos del stock.',
        en: fila('Peso unitario'),
      },
      {
        titulo: 'Presentaciones',
        texto: 'Las formas en que viene embalado y cuántas unidades trae cada bulto.',
        en: fila('Presentaciones'),
      },
      {
        titulo: 'Editar',
        texto: 'Cambiá los datos del producto.',
        en: boton('Editar'),
      },
    ],
  },

  'stock-nueva-presentacion': {
    pasos: [
      {
        titulo: 'Nueva presentación',
        texto: 'Sumale a este producto otra forma de venir embalado.',
      },
      {
        titulo: 'Cuál',
        texto: 'Elegí el embalaje, por ejemplo caja, bolsa o pallet.',
        en: campo('Presentación'),
      },
      {
        titulo: 'Cuántas trae',
        texto: 'Cuántas unidades sueltas hay dentro de cada bulto.',
        en: campo('Unidades por bulto'),
      },
    ],
  },

  'stock-desarmar-bultos': {
    pasos: [
      {
        titulo: 'Desarmar bultos',
        texto: 'Abrí bultos cerrados para sacar unidades sueltas, sin salir del egreso.',
      },
      {
        titulo: 'Cuánto hay',
        texto: 'Los bultos y las sueltas que quedan en ese lote.',
        en: fila('Disponible'),
      },
      {
        titulo: 'Cuántos abrir',
        texto: 'Usá los botones o escribí el número. Abajo ves lo que sale y lo que entra.',
        en: contenedorDe(contenedorDe(texto('¿Cuántos'))),
      },
      {
        titulo: 'Registrar',
        texto: 'Guarda la división y actualiza el stock del lote. Después seguís con el egreso.',
        en: boton('Registrar división'),
      },
    ],
  },

  'stock-exportar': {
    pasos: [
      {
        titulo: 'Exportar a Excel',
        texto: 'Bajá a un archivo de Excel la lista que estás viendo.',
      },
      {
        titulo: 'Columnas',
        texto: 'Tildá las columnas que querés en el archivo.',
        en: campo('Seleccionar todo'),
      },
      {
        titulo: 'Descargar',
        texto: 'Baja el archivo. Entre paréntesis ves cuántas filas tiene.',
        en: boton('Descargar'),
      },
    ],
  },

  // ── Combustible ────────────────────────────────────────────────────────────
  'combustible-cargas': {
    pasos: [
      {
        titulo: 'Combustible',
        texto: 'Acá cargás y controlás lo que gasta la flota en combustible: cada carga con sus litros, el monto y los kilómetros.',
      },
      {
        titulo: 'Secciones',
        texto: 'En Cargas ves cada carga. En Asignación de vehículos anotás qué vehículo maneja cada chofer.',
        en: seccionesCombustible,
      },
      {
        titulo: 'Cargas sospechosas',
        texto: 'Las cargas con algún dato raro, por ejemplo litros o precios fuera de lo normal. Tocá para ver solo esas.',
        en: primero(boton('Sospechosas'), boton('Cargas sospechosas')),
      },
      {
        titulo: 'Buscar',
        texto: 'Escribí la patente, el chofer o la estación. La lista se achica sola.',
        en: buscador('Buscar patente'),
      },
      {
        titulo: 'Ordenar',
        texto: 'Elegí cómo ordenar la lista. También podés tocar el título de una columna.',
        en: boton('Ordenar por'),
      },
      {
        titulo: 'Exportar',
        texto: 'Baja la lista a Excel o a CSV.',
        en: boton('Exportar'),
      },
      {
        titulo: 'Cargar',
        texto: 'Registrá una carga con los datos del ticket.',
        en: boton('Nueva carga'),
      },
      {
        titulo: 'El triángulo',
        texto: 'Marca una carga sospechosa. Pasá el mouse para ver qué tiene de raro.',
        en: dentroDe(css('tbody'), texto('⚠')),
      },
      {
        titulo: 'Forma de pago',
        texto: 'Cómo se pagó cada carga. Con el embudo ves solo una forma de pago.',
        en: columna('Pago'),
      },
      {
        titulo: 'La lista',
        texto: 'Desde cada renglón abrís la carga completa, con las fotos del ticket y del tacómetro.',
        en: tabla,
      },
    ],
  },

  'combustible-asignaciones': {
    pasos: [
      {
        titulo: 'Asignación de vehículos',
        texto: 'Acá anotás qué vehículo maneja cada chofer y desde cuándo.',
      },
      {
        titulo: 'Secciones',
        texto: 'Volvé a Cargas para ver las cargas de combustible.',
        en: seccionesCombustible,
      },
      {
        titulo: 'Asignar',
        texto: 'Le das un vehículo a un chofer. Si ya tenía otro, el anterior pasa al historial.',
        en: boton('Asignar veh'),
      },
      {
        titulo: 'Qué maneja',
        texto: 'El vehículo que tiene hoy cada chofer.',
        en: columna('Vehículo asignado'),
      },
      {
        titulo: 'Km actual',
        texto: 'Los kilómetros que tiene cargados hoy ese vehículo.',
        en: columna('Km actual'),
      },
      {
        titulo: 'Desde',
        texto: 'Desde qué día lo tiene asignado.',
        en: columna('Desde'),
      },
      {
        titulo: 'Historial y más',
        texto: 'Ves qué vehículos tuvo el chofer, corregís el km o quitás la asignación.',
        en: accion('Historial'),
      },
    ],
  },

  'combustible-carga-nueva': {
    pasos: [
      {
        titulo: 'Nueva carga',
        texto: 'Cargá los datos del ticket de la estación de servicio.',
      },
      {
        titulo: 'Dónde',
        texto: 'La estación de servicio.',
        en: campo('Estación'),
      },
      {
        titulo: 'Qué vehículo',
        texto: 'El camión o vehículo que cargó.',
        en: campo('Vehículo'),
      },
      {
        titulo: 'Quién',
        texto: 'El chofer que hizo la carga.',
        en: campo('Chofer'),
      },
      {
        titulo: 'Litros',
        texto: 'Cuántos litros se cargaron.',
        en: campo('Litros'),
      },
      {
        titulo: 'Cuánto se pagó',
        texto: 'El total del ticket.',
        en: campo('Monto total'),
      },
      {
        titulo: 'Precio por litro',
        texto: 'Se calcula solo con los litros y el monto. Tildá Editar si lo querés poner a mano.',
        en: campo('Precio por litro'),
      },
      {
        titulo: 'Kilómetros',
        texto: 'Lo que marca el tacómetro. No puede ser menos que la carga anterior del vehículo ni más que la siguiente.',
        en: campo('Kilómetros'),
      },
      {
        titulo: 'Cómo se pagó',
        texto: 'Elegí la forma de pago de esta carga.',
        en: campo('Forma de pago'),
      },
    ],
  },

  'combustible-carga-ver': {
    pasos: [
      {
        titulo: 'La carga',
        texto: 'Todo lo que se registró de esta carga de combustible.',
      },
      {
        titulo: 'Fecha de registro',
        texto: 'Te muestra cuándo se anotó la carga en el sistema.',
        en: boton('Ver fecha de registro'),
      },
      {
        titulo: 'El vehículo',
        texto: 'Abre más datos del vehículo.',
        en: boton('Ver info completa'),
      },
      {
        titulo: 'Precio por litro',
        texto: 'Si dice calculado, sale de dividir el monto por los litros.',
        en: fila('Precio/L'),
      },
      {
        titulo: 'Kilometraje',
        texto: 'Lo que marcaba el tacómetro al cargar.',
        en: fila('Kilometraje'),
      },
      {
        titulo: 'Fotos',
        texto: 'Las fotos del ticket y del tacómetro, si se subieron.',
        en: contenedorDe(titulo('Documentación respaldatoria')),
      },
      {
        titulo: 'Editar',
        texto: 'Corregí los datos de la carga.',
        en: boton('Editar'),
      },
    ],
  },

  'combustible-carga-editar': {
    pasos: [
      {
        titulo: 'Editar la carga',
        texto: 'Corregí lo que haga falta y guardá.',
      },
      {
        titulo: 'Monto',
        texto: 'El total del ticket.',
        en: campo('Monto Total'),
      },
      {
        titulo: 'Precio por litro',
        texto: 'Se calcula solo con los litros y el monto. Tildá Editar manualmente si lo querés poner vos.',
        en: campo('Precio / L'),
      },
      {
        titulo: 'Kilometraje',
        texto: 'Lo que marcaba el tacómetro. Tiene que cerrar con las otras cargas del mismo vehículo.',
        en: campo('Kilometraje'),
      },
    ],
  },

  'combustible-asignar-vehiculo': {
    pasos: [
      {
        titulo: 'Asignar vehículo',
        texto: 'Anotá qué vehículo maneja un chofer. Si ya tenía otro, esa asignación pasa al historial.',
      },
      {
        titulo: 'El chofer',
        texto: 'A quién le das el vehículo.',
        en: campo('Chofer'),
      },
      {
        titulo: 'El vehículo',
        texto: 'El vehículo que va a manejar.',
        en: campo('Vehículo'),
      },
    ],
  },

  // ── Mantenimiento ──────────────────────────────────────────────────────────
  'mantenimiento-vencimientos': {
    pasos: [
      {
        titulo: 'Vencimientos',
        texto: 'El semáforo de la flota: cada renglón es un plan de un vehículo y te dice si está al día, si se acerca o si ya venció.',
      },
      {
        titulo: 'Secciones',
        texto: 'Acá ves qué toca hacer. En Órdenes de trabajo cargás lo que se hizo y en Planes definís cada cuánto se hace cada cosa.',
        en: seccionesMantenimiento,
      },
      {
        titulo: 'Lo urgente',
        texto: 'Tocá Vencidos o Próximos para ver solo lo que necesita atención.',
        en: nombrado('Filtrar vencimientos por estado'),
      },
      {
        titulo: 'Buscar',
        texto: 'Escribí una patente o el nombre de un plan.',
        en: buscador('Buscar patente o plan'),
      },
      {
        titulo: 'Estado',
        texto: 'AL DÍA, PRÓXIMO cuando se acerca, VENCIDO, o SIN DATOS si todavía no hay con qué calcularlo.',
        en: columna('Estado'),
      },
      {
        titulo: 'Cuánto falta',
        texto: 'Los km o los días que quedan hasta el próximo service.',
        en: columna('Faltan'),
      },
      {
        titulo: 'Próximo service',
        texto: 'La fecha estimada. Tocá el título para ordenar por esta columna.',
        en: boton('Próximo service'),
      },
      {
        titulo: 'Registrar service',
        texto: 'Abre una orden de trabajo con el vehículo y el plan ya puestos.',
        en: accion('Registrar service'),
      },
      {
        titulo: 'Nueva orden',
        texto: 'Cargá un trabajo hecho a un vehículo, aunque no sea de un plan.',
        en: boton('Nueva orden de trabajo'),
      },
    ],
  },

  'mantenimiento-ordenes': {
    pasos: [
      {
        titulo: 'Órdenes de trabajo',
        texto: 'Cada trabajo que se le hizo a un vehículo, con su taller y su costo.',
      },
      {
        titulo: 'Secciones',
        texto: 'Desde acá también vas a las otras partes de mantenimiento.',
        en: seccionesMantenimiento,
      },
      {
        titulo: 'Buscar',
        texto: 'Escribí una patente, un taller o el número de orden.',
        en: buscador('Buscar patente, taller'),
      },
      {
        titulo: 'Nueva orden',
        texto: 'Cargá un trabajo hecho: el vehículo, la fecha, las tareas y los costos.',
        en: boton('Nueva orden de trabajo'),
      },
      {
        titulo: 'Tipo',
        texto: 'Preventivo es lo planificado, como un service. Correctivo es un arreglo.',
        en: columna('Tipo'),
      },
      {
        titulo: 'Costo',
        texto: 'La suma de los costos cargados en la orden.',
        en: columna('Costo'),
      },
      {
        titulo: 'Estado',
        texto: 'Una orden anulada queda en la lista, pero ya no cuenta.',
        en: columna('Estado'),
      },
      {
        titulo: 'Ver la orden',
        texto: 'Abre la orden completa. Desde ahí la podés editar.',
        en: accion('Ver orden de trabajo'),
      },
      {
        titulo: 'Historial',
        texto: 'Todo lo que se le hizo a ese vehículo y sus lecturas de km.',
        en: boton('Historial del vehículo'),
      },
    ],
  },

  'mantenimiento-planes': {
    pasos: [
      {
        titulo: 'Planes',
        texto: 'Cada plan dice qué hay que hacerle a un vehículo y cada cuánto: un service cada tantos km, la VTV (verificación técnica) cada año.',
      },
      {
        titulo: 'Secciones',
        texto: 'Desde acá también vas a las otras partes de mantenimiento.',
        en: seccionesMantenimiento,
      },
      {
        titulo: 'Buscar',
        texto: 'Escribí el nombre de un plan.',
        en: buscador('Buscar plan'),
      },
      {
        titulo: 'Nuevo plan',
        texto: 'Creá un plan propio.',
        en: boton('Nuevo plan'),
      },
      {
        titulo: 'Sugeridos',
        texto: 'Cargá planes habituales para flotas de transporte y después los ajustás.',
        en: boton('Cargar planes sugeridos'),
      },
      {
        titulo: 'Cada cuánto',
        texto: 'Cada cuántos km o días toca. Vence con lo que llegue primero.',
        en: columna('Intervalo'),
      },
      {
        titulo: 'Aviso',
        texto: 'Cuánto antes pasa a PRÓXIMO, para que tengas tiempo de organizarte.',
        en: columna('Aviso'),
      },
      {
        titulo: 'Vehículos',
        texto: 'A cuántos vehículos se aplica.',
        en: columna('Vehículos'),
      },
      {
        titulo: 'Asignar',
        texto: 'Elegí a qué vehículos se les aplica el plan.',
        en: accion('Asignar vehículos'),
      },
    ],
  },

  'mantenimiento-orden': {
    pasos: [
      {
        titulo: 'Orden de trabajo',
        texto: 'Registrá un trabajo hecho a un vehículo: qué se hizo, dónde y cuánto costó.',
      },
      {
        titulo: 'El vehículo',
        texto: 'El vehículo al que se le hizo el trabajo.',
        en: campo('Vehículo'),
      },
      {
        titulo: 'Tipo',
        texto: 'Preventivo si era algo planificado, como un service. Correctivo si fue un arreglo.',
        en: campo('Tipo'),
      },
      {
        titulo: 'Cuándo',
        texto: 'El día que se hizo el trabajo. No puede ser una fecha futura.',
        en: campo('Fecha del trabajo'),
      },
      {
        titulo: 'Km',
        texto: 'Lo que marcaba el vehículo cuando se hizo el trabajo.',
        en: campo('Km del vehículo'),
      },
      {
        titulo: 'Taller',
        texto: 'Dónde se hizo. Si no está en la lista, lo agregás desde ahí.',
        en: fila('Taller'),
      },
      {
        titulo: 'Planes que cumple',
        texto: 'Tildá los planes que quedaron hechos con este trabajo. Su vencimiento se vuelve a contar desde acá.',
        en: fila('Planes que cumple'),
      },
      {
        titulo: 'Tareas',
        texto: 'Lo que se hizo en este trabajo.',
        en: fila('Tareas realizadas'),
      },
      {
        titulo: 'Costos',
        texto: 'Un renglón por cada gasto, como repuestos o mano de obra.',
        en: fila('Costos'),
      },
      {
        titulo: 'Adjuntos',
        texto: 'Subí la factura del taller o fotos, en PDF o imagen.',
        en: fila('Adjuntos'),
      },
    ],
  },

  'mantenimiento-orden-ver': {
    pasos: [
      {
        titulo: 'La orden',
        texto: 'El detalle de un trabajo hecho al vehículo.',
      },
      {
        titulo: 'Datos principales',
        texto: 'Fecha, tipo, km y taller.',
        en: css('dl'),
      },
      {
        titulo: 'Planes que cumple',
        texto: 'Los planes que quedaron hechos con esta orden.',
        en: fila('Planes que cumple'),
      },
      {
        titulo: 'Costos',
        texto: 'Cada gasto y el total de la orden.',
        en: fila('Costos'),
      },
      {
        titulo: 'Adjuntos',
        texto: 'Facturas o fotos del trabajo. Tocá uno para abrirlo.',
        en: fila('Adjuntos'),
      },
      {
        titulo: 'Editar',
        texto: 'Corregí la orden. Las anuladas no se pueden editar.',
        en: boton('Editar'),
      },
    ],
  },

  'mantenimiento-plan': {
    pasos: [
      {
        titulo: 'Plan de mantenimiento',
        texto: 'Definí qué hay que hacer y cada cuánto. Después lo asignás a los vehículos.',
      },
      {
        titulo: 'Nombre',
        texto: 'Cómo lo vas a reconocer, por ejemplo Service motor.',
        en: campo('Nombre'),
      },
      {
        titulo: 'Categoría',
        texto: 'Mecánico para trabajos en el vehículo. Documental para papeles que vencen, como la VTV (verificación técnica) o el seguro.',
        en: campo('Categoría'),
      },
      {
        titulo: 'Para qué vehículo',
        texto: 'Si es solo para un tipo de vehículo, elegilo. Si no, dejá Cualquiera.',
        en: campo('Tipo de vehículo'),
      },
      {
        titulo: 'Cada cuántos km',
        texto: 'Cada cuántos kilómetros toca hacerlo.',
        en: campo('Cada cuántos km'),
      },
      {
        titulo: 'Cada cuántos días',
        texto: 'Podés usar km, días o los dos. Vence con lo que llegue primero.',
        en: campo('Cada cuántos días'),
      },
      {
        titulo: 'Aviso',
        texto: 'Cuánto antes pasa de AL DÍA a PRÓXIMO, para que tengas tiempo de organizarte.',
        en: campo('Avisar cuántos km antes'),
      },
      {
        titulo: 'Tareas',
        texto: 'Qué se hace cada vez. En los planes mecánicos es obligatorio.',
        en: fila('Tareas'),
      },
    ],
  },

  'mantenimiento-plan-ver': {
    pasos: [
      {
        titulo: 'El plan',
        texto: 'Qué incluye este plan y a qué vehículos se aplica.',
      },
      {
        titulo: 'Cada cuánto',
        texto: 'Cada cuántos km o días toca. Vence con lo que llegue primero.',
        en: fila('Intervalo'),
      },
      {
        titulo: 'Aviso',
        texto: 'Cuánto antes pasa a PRÓXIMO.',
        en: fila('Aviso anticipado'),
      },
      {
        titulo: 'Vehículos',
        texto: 'Los vehículos que tienen este plan.',
        en: fila('Vehículos asignados'),
      },
      {
        titulo: 'Asignar',
        texto: 'Sumá vehículos a este plan.',
        en: boton('Asignar vehículos'),
      },
      {
        titulo: 'Editar',
        texto: 'Cambiá el nombre, los intervalos o las tareas.',
        en: boton('Editar'),
      },
    ],
  },

  'mantenimiento-asignar-vehiculos': {
    pasos: [
      {
        titulo: 'Asignar el plan',
        texto: 'Tildá los vehículos que van a tener este plan y, si lo sabés, cuándo fue su último service.',
      },
      {
        titulo: 'Lo mismo para todos',
        texto: 'Si varios hicieron el último service el mismo día o con los mismos km, ponelo acá.',
        en: campo('Fecha para los tildados'),
      },
      {
        titulo: 'Aplicar',
        texto: 'Copia esa fecha y ese km a todos los vehículos tildados.',
        en: boton('Aplicar a tildados'),
      },
      {
        titulo: 'Buscar',
        texto: 'Encontrá un vehículo por patente o marca.',
        en: buscador('Buscar patente o marca'),
      },
      {
        titulo: 'Los vehículos',
        texto: 'Tildá cada uno y cargá la fecha o el km de su último service.',
        en: css('table'),
      },
    ],
  },

  'mantenimiento-historial-vehiculo': {
    pasos: [
      {
        titulo: 'Historial del vehículo',
        texto: 'Todo lo que pasó con este vehículo: órdenes de trabajo y lecturas de km.',
      },
      {
        titulo: 'Km actual',
        texto: 'Los km que tiene cargados hoy.',
        en: fila('Km actual'),
      },
      {
        titulo: 'Editar km',
        texto: 'Corregí el kilometraje si está mal.',
        en: boton('Editar km'),
      },
      {
        titulo: 'Qué ver',
        texto: 'Elegí ver solo las órdenes, solo las lecturas de km o todo junto.',
        en: nombrado('Qué mostrar'),
      },
    ],
  },

  'mantenimiento-planes-sugeridos': {
    pasos: [
      {
        titulo: 'Planes sugeridos',
        texto: 'Planes habituales para flotas de transporte. Cargá los que te sirvan y después los editás y los asignás.',
      },
      {
        titulo: 'La lista',
        texto: 'Cada plan con cada cuánto toca. Tocá Cargar en el que quieras.',
        en: css('table'),
      },
      {
        titulo: 'Todos juntos',
        texto: 'Carga de una vez todos los de la lista.',
        en: boton('Cargar todos'),
      },
    ],
  },
} satisfies Record<string, Ayuda>;
