import {
  bloque,
  boton,
  buscador,
  campo,
  contenedorDe,
  css,
  dentroDe,
  nombrado,
  primero,
  tabla,
  texto,
  titulo,
  type Localizador,
} from '../localizar';
import type { Ayuda } from '../tipos';

// Ayudas del "?" de Inicio (panel de la empresa), Viajes, Crear viaje y los modales de un viaje.
// Muchas etiquetas de estas pantallas son <span> (no <label>): se buscan con `texto` y se sube
// al contenedor para marcar el campo entero.

/** El campo entero (etiqueta + control), cuando la etiqueta es hija directa del campo. */
const campoDe = (etiqueta: string): Localizador => contenedorDe(texto(etiqueta));

/** La columna de un selector con buscador (botón → envoltorio → columna con su etiqueta). */
const columnaDe = (loc: Localizador): Localizador => contenedorDe(contenedorDe(loc));

/** Una sección con título chico arriba (título → encabezado → sección). */
const seccionDe = (t: string): Localizador => contenedorDe(contenedorDe(texto(t)));

/** El bloque vertical (`flex-col`) que contiene a lo que encuentra `loc`. */
const bloqueVerticalDe =
  (loc: Localizador): Localizador =>
  (raiz) =>
    loc(raiz)?.parentElement?.closest<HTMLElement>('.flex-col') ?? null;

/** La celda de encabezado (th) que contiene a lo que encuentra `loc`. */
const columnaTabla =
  (loc: Localizador): Localizador =>
  (raiz) =>
    loc(raiz)?.closest<HTMLElement>('th') ?? null;

/** El selector del transporte: el primero de "Tipo de flota" que no es un chofer. */
const selectorTransporte: Localizador = (raiz) => {
  const b = dentroDe(css('fieldset'), css('button[aria-haspopup="listbox"]'))(raiz);
  return b && !(b.getAttribute('aria-label') ?? '').startsWith('Chofer') ? b : null;
};

/** "Tipo de flota": las opciones (radio → label → fila → columna con su título). */
const tipoDeFlota: Localizador = primero(
  contenedorDe(contenedorDe(contenedorDe(css('fieldset input[type="radio"]')))),
  campo('Tipo de flota'),
);

/** Carga y descarga (fecha y hora de cada una). */
const fechasDelViaje: Localizador = primero(
  contenedorDe(contenedorDe(texto('Descarga'))),
  contenedorDe(contenedorDe(nombrado('Fecha de carga'))),
);

/** Bloques del inicio, por el id de su celda en la grilla. */
const tarjetaDelPanel = css('[id^="bloque-"]:not([id^="bloque-pendientes-"]):not([id^="bloque-analisis-"])');
const pendienteDelPanel = css('[id^="bloque-pendientes-"]:not(#bloque-pendientes-combustible)');
const analisisDelPanel = primero(css('[id^="bloque-analisis-"]'), css('#bloque-pendientes-combustible'));

export const AYUDAS_VIAJES = {
  // ── Inicio ────────────────────────────────────────────────────────────
  inicio: {
    pasos: [
      {
        titulo: 'El panel',
        texto: 'Es el resumen de tu empresa: cuánto facturaste, qué falta cobrar o pagar y qué quedó pendiente. Los bloques dependen de lo que usa tu empresa.',
      },
      {
        titulo: 'Qué período mirar',
        texto: 'Elegí esta semana, este mes, los últimos 3 meses o dos fechas a mano. Todos los números del panel se recalculan.',
        en: primero(nombrado('Período del panel'), boton('Período')),
      },
      {
        titulo: 'Armar el panel',
        texto: 'Elegí qué bloques ver y en qué orden. Lo que guardes lo ven igual todos los usuarios de la empresa.',
        en: boton('Personalizar panel'),
      },
      {
        titulo: 'Sumar bloques',
        texto: 'Agregá bloques nuevos. Para moverlos, arrastralos; para sacarlos, tocá la cruz de cada uno.',
        en: boton('Agregar bloques'),
      },
      {
        titulo: 'Lo recomendado',
        texto: 'Deja los bloques que te recomendamos para los módulos de tu empresa.',
        en: boton('Recomendado'),
      },
      {
        titulo: 'Las tarjetas',
        texto: 'Cada una muestra un número del período. Algunas lo comparan con el período anterior. Tocala para ir al detalle.',
        en: tarjetaDelPanel,
      },
      {
        titulo: 'Lo pendiente',
        texto: 'Listas de lo que hay que resolver, como facturas vencidas o viajes sin facturar. Ver todo te lleva a la pantalla completa.',
        en: pendienteDelPanel,
      },
      {
        titulo: 'Los análisis',
        texto: 'Bloques más grandes, con tablas y gráficos. Cada uno tiene su propio signo de pregunta que explica qué muestra.',
        en: analisisDelPanel,
      },
    ],
  },
  'inicio-margen': {
    pasos: [
      {
        titulo: 'Margen',
        texto: 'Cuánto facturaste en el período y cuánto te quedó después de pagarle al transportista, abierto de varias formas.',
      },
      {
        titulo: 'Los totales',
        texto: 'Lo facturado y el margen del período, en pesos y en dólares.',
        en: contenedorDe(contenedorDe(texto('Facturado'))),
      },
      {
        titulo: 'Por cliente',
        texto: 'Cuántos viajes hiciste para cada cliente, cuánto le facturaste y cuánto margen dejó.',
        en: campoDe('Por cliente'),
      },
      {
        titulo: 'Por transportista',
        texto: 'Lo mismo, pero según quién hizo el viaje.',
        en: campoDe('Por transportista'),
      },
      {
        titulo: 'Rutas y cargas',
        texto: 'Qué recorridos y qué tipos de carga te dejan más.',
        en: campoDe('Por ruta'),
      },
      {
        titulo: 'Ordenar',
        texto: 'Tocá el título de una columna para ordenar la tabla por ese dato.',
        en: css('th button'),
      },
    ],
  },
  'inicio-viajes-etapa': {
    pasos: [
      {
        titulo: 'Viajes por etapa',
        texto: 'Cuántos viajes hay en cada etapa en el período y cuáles quedan por facturar o por liquidar.',
      },
      {
        titulo: 'Cada etapa',
        texto: 'Pendiente, en curso, finalizado o cancelado. Tocá un recuadro para ver esos viajes.',
        en: contenedorDe(contenedorDe(texto('Liquidados'))),
      },
      {
        titulo: 'Liquidados',
        texto: 'Los viajes que ya se le pagaron al transportista, con el monto total.',
        en: contenedorDe(texto('Liquidados')),
      },
      {
        titulo: 'Sin liquidar',
        texto: 'Viajes terminados que todavía no se liquidaron al transportista.',
        en: contenedorDe(texto('Finalizados sin liquidar')),
      },
      {
        titulo: 'Sin facturar',
        texto: 'Viajes terminados que todavía no tienen factura al cliente.',
        en: contenedorDe(texto('Finalizados sin facturar')),
      },
    ],
  },
  'inicio-facturacion': {
    pasos: [
      {
        titulo: 'Facturación',
        texto: 'Las facturas del período: de qué tipo son, cuánto se cobró y a qué clientes les facturaste más.',
      },
      {
        titulo: 'Por tipo',
        texto: 'Cuántas facturas A y B se emitieron, cuántas se cargaron sin ARCA (sin pasar por el sistema de facturas del fisco) y cuántas quedan pendientes de emitir.',
        en: contenedorDe(contenedorDe(texto('Factura A'))),
      },
      {
        titulo: 'Facturado y cobrado',
        texto: 'Lo que facturaste, lo que ya cobraste y lo que todavía te deben.',
        en: contenedorDe(contenedorDe(texto('Pendiente de cobro'))),
      },
      {
        titulo: 'Mejores clientes',
        texto: 'Los clientes ordenados por lo que les facturaste, con lo cobrado y la cantidad de facturas.',
        en: contenedorDe(texto('Ranking de clientes')),
      },
    ],
  },
  'inicio-liquidaciones': {
    pasos: [
      {
        titulo: 'Liquidaciones',
        texto: 'Lo que se acordó pagarles a los transportistas en el período, lo que ya se pagó y lo que falta.',
      },
      {
        titulo: 'Cantidades',
        texto: 'Con cuántos transportistas y viajes trabajaste, y cuántas liquidaciones CVLP hiciste (el comprobante con el que le liquidás el viaje al transportista).',
        en: contenedorDe(contenedorDe(texto('Transportistas'))),
      },
      {
        titulo: 'Acordado y pagado',
        texto: 'Lo acordado con los transportistas, lo que ya les pagaste y lo que queda pendiente.',
        en: contenedorDe(contenedorDe(texto('Acordado'))),
      },
      {
        titulo: 'Bruto, comisión y líquido',
        texto: 'El total de las liquidaciones, la comisión que te quedás y lo que le llega al transportista.',
        en: contenedorDe(contenedorDe(texto('Bruto (CVLP)'))),
      },
    ],
  },
  'inicio-cuenta-corriente': {
    pasos: [
      {
        titulo: 'Cuenta corriente',
        texto: 'Lo que te deben tus clientes y lo que les debés a tus proveedores, ordenado por cuándo vence.',
      },
      {
        titulo: 'Bajar en PDF',
        texto: 'Baja la lista de lo pendiente de cobro o de pago, para mandarla o imprimirla.',
        en: boton('Pendientes de cobro'),
      },
      {
        titulo: 'Los totales',
        texto: 'Todo lo que falta cobrar y todo lo que falta pagar.',
        en: contenedorDe(contenedorDe(texto('Por cobrar (pendiente)'))),
      },
      {
        titulo: 'Vencidos',
        texto: 'Comprobantes que ya pasaron su fecha. Tocá un renglón para ir a la cuenta de esa persona.',
        en: contenedorDe(texto('Vencidos')),
      },
      {
        titulo: 'Por vencer',
        texto: 'Lo que vence pronto, para adelantarte.',
        en: contenedorDe(texto('Próximos a vencer')),
      },
      {
        titulo: 'Sin vencimiento',
        texto: 'Comprobantes que no tienen fecha de vencimiento cargada.',
        en: contenedorDe(texto('Sin vencimiento configurado')),
      },
    ],
  },
  'inicio-combustible': {
    pasos: [
      {
        titulo: 'Combustible',
        texto: 'Cuánto gastaste en combustible en el período y cómo se movió el precio.',
      },
      {
        titulo: 'Los números',
        texto: 'Cuántas cargas hubo, cuánto costó en promedio cada kilómetro y cada litro, los kilómetros hechos y el gasto total.',
        en: contenedorDe(contenedorDe(texto('Cargas'))),
      },
      {
        titulo: 'El gráfico',
        texto: 'Cómo fue cambiando el costo por kilómetro o el precio por litro. Arriba elegís cuál ver.',
        en: contenedorDe(nombrado('Métrica del gráfico')),
      },
    ],
  },
  'inicio-combustible-vehiculos': {
    pasos: [
      {
        titulo: 'Por vehículo',
        texto: 'Cuánto cargó y cuánto gastó cada vehículo en el período.',
      },
      {
        titulo: 'La tabla',
        texto: 'Litros, costo por kilómetro, litros cada 100 km, monto y cantidad de cargas. Tocá un renglón para ver sus cargas.',
        en: css('table'),
      },
      {
        titulo: 'Consume de más',
        texto: 'Esta marca aparece cuando el vehículo consume más que los de su mismo tipo.',
        en: texto('Consume más que su categoría'),
      },
      {
        titulo: 'Ordenar',
        texto: 'Tocá el título de una columna para ordenar por ese dato.',
        en: css('th button'),
      },
    ],
  },
  'inicio-combustible-choferes': {
    pasos: [
      {
        titulo: 'Por chofer',
        texto: 'Cuánto cargó y cuánto gastó cada chofer en el período.',
      },
      {
        titulo: 'La tabla',
        texto: 'Litros, monto y cantidad de cargas de cada uno. Tocá un renglón para ver sus cargas.',
        en: css('table'),
      },
      {
        titulo: 'Ordenar',
        texto: 'Tocá el título de una columna para ordenar por ese dato.',
        en: css('th button'),
      },
    ],
  },
  'inicio-combustible-distribucion': {
    pasos: [
      {
        titulo: 'Estación y forma de pago',
        texto: 'Cómo se reparte el gasto de combustible del período.',
      },
      {
        titulo: 'Por estación',
        texto: 'En qué estaciones se cargó más.',
        en: contenedorDe(texto('Por estación')),
      },
      {
        titulo: 'Por forma de pago',
        texto: 'Cuánto se pagó con cada medio de pago.',
        en: contenedorDe(texto('Por forma de pago')),
      },
    ],
  },
  'inicio-combustible-viajes': {
    pasos: [
      {
        titulo: 'Combustible y viajes',
        texto: 'Compara lo que cargó cada vehículo con los kilómetros de sus viajes del período.',
      },
      {
        titulo: 'Es aproximado',
        texto: 'Si un viaje usa dos vehículos, los kilómetros cuentan para los dos. Los viajes sin kilómetros cargados no entran.',
        en: texto('Aproximado'),
      },
      {
        titulo: 'La tabla',
        texto: 'Litros cargados, kilómetros de los viajes y cuántos litros gastó cada 100 km.',
        en: css('table'),
      },
    ],
  },
  'inicio-alertas-combustible': {
    pasos: [
      {
        titulo: 'Alertas de combustible',
        texto: 'Cargas que conviene revisar: las que parecen raras y las que mandó un chofer y no se pudieron registrar.',
      },
      {
        titulo: 'La lista',
        texto: 'Tipo de alerta, fecha, vehículo, chofer, litros y monto. Tocá un renglón para ver el detalle de la carga o del error.',
        en: css('table'),
      },
      {
        titulo: 'Ordenar',
        texto: 'Tocá el título de una columna para ordenar por ese dato.',
        en: css('th button'),
      },
    ],
  },

  // ── Viajes (listado) ──────────────────────────────────────────────────
  viajes: {
    pasos: ({ modulos }) => [
      {
        titulo: 'Viajes',
        texto: modulos.includes('facturacion')
          ? 'Todos los viajes de tu empresa: para quién, de dónde a dónde, quién lo hizo y si ya se facturó y se pagó.'
          : 'Todos los viajes de tu empresa: para quién, de dónde a dónde, quién lo hizo y cómo va cada uno.',
      },
      {
        titulo: 'Filtros rápidos',
        texto: 'Con un toque ves solo una parte de los viajes, como los que faltan facturar o pagar. El número dice cuántos hay.',
        en: primero(nombrado('Filtros rápidos de viajes'), boton('Más filtros')),
      },
      {
        titulo: 'Buscar',
        texto: 'Escribí el cliente, una ciudad o el número de viaje. La lista se achica sola.',
        en: buscador('Buscar cliente'),
      },
      {
        titulo: 'Bajar o subir viajes',
        texto: 'Exportar baja en Excel los viajes de la lista. Importar, si lo tenés, carga muchos viajes de una vez desde una planilla.',
        en: primero(boton('Importar / Exportar'), boton('Exportar')),
      },
      {
        titulo: 'Ordenar',
        texto: 'Elegí en qué orden ver los viajes: por fecha, por número y más.',
        en: boton('Ordenar por:'),
      },
      {
        titulo: 'Cargar un viaje',
        texto: 'Abre el alta en tres pasos: clientes y destinos, quién lo hace y el cierre.',
        en: boton('Crear viaje'),
      },
      {
        titulo: 'Filtrar por columna',
        texto: 'El embudo de cada columna filtra por ese dato: cliente, chofer, fecha, ciudad y más.',
        en: primero(boton('Mostrar u ocultar filtro: Cliente'), boton('Mostrar u ocultar filtro'), boton('Filtros')),
      },
      {
        titulo: 'Cómo va cada viaje',
        texto: 'Los íconos dicen la etapa, si tiene precio (verde completo, amarillo le falta una parte, gris sin precio), la factura y el pago al transportista. Tocá uno para ver más o cambiarlo.',
        en: columnaTabla(
          primero(boton('Ordenar por Etapa'), boton('Ordenar por Factura'), boton('Ordenar por Liquidación'), texto('Precios')),
        ),
      },
      {
        titulo: 'Varios a la vez',
        texto: 'Marcá varios viajes para facturarlos o liquidarlos juntos. Arriba aparecen los botones para hacerlo.',
        en: nombrado('Marcar o desmarcar todos'),
      },
      {
        titulo: 'La lista',
        texto: 'Tocá un viaje para ver qué podés hacer: verlo, copiarlo, facturarlo, sumarle un gasto, exportarlo y más.',
        en: tabla,
      },
    ],
  },

  // ── Crear viaje (un "?" por paso) ─────────────────────────────────────
  'viaje-nuevo-clientes': {
    pasos: [
      {
        titulo: 'Paso 1: clientes',
        texto: 'Cargás para quién es el viaje, qué lleva, de dónde sale, a dónde va y cuánto le cobrás. Después siguen el transporte y el cierre.',
      },
      {
        titulo: 'En qué paso estás',
        texto: 'Son tres pasos. Podés volver atrás sin perder lo que cargaste.',
        en: contenedorDe(contenedorDe(contenedorDe(texto('Clientes y destinos')))),
      },
      {
        titulo: 'El cliente',
        texto: 'Elegí a quién le hacés el viaje. Si no está, lo creás desde la misma lista.',
        en: campoDe('Cliente *'),
      },
      {
        titulo: 'La carga',
        texto: 'Qué lleva y cuánto. Si el producto no existe, lo creás desde la lista.',
        en: bloqueVerticalDe(texto('Carga')),
      },
      {
        titulo: 'Origen',
        texto: 'Desde qué ciudad sale. Primero el país y después la ciudad.',
        en: contenedorDe(campoDe('Origen')),
      },
      {
        titulo: 'Destinos',
        texto: 'A dónde va. Si hace varias paradas, sumalas con Agregar destino.',
        en: campoDe('Destino'),
      },
      {
        titulo: 'Cuánto cobrás',
        texto: 'Lo que le cobrás al cliente por el viaje. Si trabajás por cantidad, cargás la cantidad y la tarifa y el total sale solo.',
        en: primero(campoDe('Monto'), campoDe('Tarifa')),
      },
      {
        titulo: 'Completar rápido',
        texto: 'En el segundo cliente te propone salir de donde terminó el anterior o volver al origen. Tocá para completarlo.',
        en: boton('Autocompletar con'),
      },
      {
        titulo: 'Otro cliente',
        texto: 'Si en el mismo viaje llevás carga de otro cliente, sumalo acá, con su ruta y su precio.',
        en: boton('+ Agregar cliente'),
      },
      {
        titulo: 'Seguir',
        texto: 'Pasa al paso 2. Si falta algo obligatorio, te lo marca en rojo.',
        en: boton('Continuar'),
      },
    ],
  },
  'viaje-nuevo-operacion': {
    pasos: [
      {
        titulo: 'Paso 2: el transporte',
        texto: 'Elegís si el viaje lo hace un transporte contratado o tu flota propia, con qué chofer y vehículos, y cuánto le pagás.',
      },
      {
        titulo: 'Tipo de flota',
        texto: 'Transporte contratado (un tercero que te hace el flete) o flota propia (tus camiones y tus choferes).',
        en: tipoDeFlota,
      },
      {
        titulo: 'El transporte',
        texto: 'La empresa o persona que hace el viaje. Si no está, la creás desde la lista.',
        en: columnaDe(selectorTransporte),
      },
      {
        titulo: '¿Lo hace él?',
        texto: 'Si el transporte que contratás le pasa el viaje a otro, marcá No y elegí quién lo hace de verdad.',
        en: contenedorDe(texto('¿El ')),
      },
      {
        titulo: 'Cuánto le pagás',
        texto: 'Lo que le pagás al transporte por el viaje. Al lado ves el total a pagarle.',
        en: primero(campoDe('Precio unitario'), campoDe('Precio')),
      },
      {
        titulo: 'IVA del transporte',
        texto: 'Si el transportista te suma IVA, poné el porcentaje. Con tramos, el IVA va solo sobre una parte del recorrido.',
        en: primero(campoDe('% de IVA'), texto('Tramos de IVA')),
      },
      {
        titulo: 'Chofer',
        texto: 'Quién maneja. En flota propia es obligatorio.',
        en: primero(columnaDe(nombrado('Chofer flota propia')), columnaDe(nombrado('Chofer transporte'))),
      },
      {
        titulo: 'Vehículos',
        texto: 'Las patentes del camión y del acoplado. Sumá todos los que usa el viaje.',
        en: campoDe('Vehículos del viaje'),
      },
      {
        titulo: 'Ganancia a mano',
        texto: 'Aparece si cobrás en una moneda y pagás en otra. Escribí cuánto te queda del viaje.',
        en: campoDe('Ganancia bruta manual'),
      },
      {
        titulo: 'Pagos al transportista',
        texto: 'Anotá lo que ya le pagaste o le adelantaste. Te muestra lo acordado, lo pagado y lo que falta.',
        en: seccionDe('Pagos al transportista'),
      },
    ],
  },
  'viaje-nuevo-cierre': {
    pasos: [
      {
        titulo: 'Paso 3: cierre',
        texto: 'Las fechas y los datos del viaje: remito, kilómetros, notas y gastos. Al final lo guardás.',
      },
      {
        titulo: 'Tu número',
        texto: 'El número con el que tu empresa identifica el viaje, si usás uno propio.',
        en: contenedorDe(buscador('Ej: CTG')),
      },
      {
        titulo: 'Fechas',
        texto: 'Cuándo carga y cuándo descarga. La fecha de carga es obligatoria; la hora y la descarga, no.',
        en: fechasDelViaje,
      },
      {
        titulo: 'Kilómetros y litros',
        texto: 'Lo que recorrió y lo que gastó de combustible. Sirven para compararlo con las cargas de combustible.',
        en: primero(contenedorDe(campoDe('Km recorridos')), contenedorDe(campoDe('Litros consumidos'))),
      },
      {
        titulo: 'El remito',
        texto: 'El número de remito, si tenés el papel o una foto, si está escaneado, y el contenedor o el despacho de aduana si los hay.',
        en: campoDe('Datos del remito'),
      },
      {
        titulo: 'Mercadería y notas',
        texto: 'El detalle de lo que lleva (pallets, frío, precinto) y cualquier otra nota del viaje.',
        en: primero(contenedorDe(campoDe('Detalle de la mercadería')), contenedorDe(campoDe('Observaciones'))),
      },
      {
        titulo: 'Otros gastos',
        texto: 'Peajes, estadías y otros gastos del viaje, cada uno con su monto y su fecha.',
        en: primero(contenedorDe(seccionDe('Otros gastos')), boton('+ Agregar gasto')),
      },
      {
        titulo: 'Guardar',
        texto: 'Crea el viaje. Si falta algo obligatorio, te lleva al paso donde está.',
        en: boton('Crear viaje'),
      },
    ],
  },

  // ── Modales de un viaje ───────────────────────────────────────────────
  'viaje-ver': {
    pasos: ({ modulos }) => [
      {
        titulo: 'El viaje',
        texto: modulos.includes('facturacion')
          ? 'Todo el viaje en un lugar: los datos, la facturación, el pago al transportista, los documentos y los gastos.'
          : 'Todo el viaje en un lugar: los datos, el pago al transportista, los documentos y los gastos.',
      },
      {
        titulo: 'Cómo está',
        texto: 'Al lado del número ves la etapa y los íconos de la factura y del pago. Tocá un ícono para ver ese comprobante.',
        en: dentroDe(titulo('Viaje #'), css('span')),
      },
      {
        titulo: 'Los datos',
        texto: 'Cliente, transportista, chofer, ruta, fechas, vehículos, carga y tarifa.',
        en: contenedorDe(contenedorDe(primero(texto('Cliente'), texto('Ruta'), texto('Vehículos')))),
      },
      {
        titulo: 'Estado',
        texto: 'La etapa y si el viaje ya tiene precio: verde completo, amarillo le falta una parte, gris sin precio.',
        en: contenedorDe(texto('Estado')),
      },
      {
        titulo: 'Facturación',
        texto: 'Lo que se le cobra al cliente y, si ya está facturado, la factura.',
        en: seccionDe('Facturación a cliente'),
      },
      {
        titulo: 'Pago al transportista',
        texto: 'Lo acordado con el transportista, lo pagado y lo que falta, o su liquidación.',
        en: primero(seccionDe('Liquidación a'), seccionDe('Pago al')),
      },
      {
        titulo: 'Documentos',
        texto: 'Remitos, fotos u otros papeles del viaje. Hasta 3 archivos y 10 MB entre todos.',
        en: seccionDe('Documentos'),
      },
      {
        titulo: 'Gastos',
        texto: 'Los gastos extra del viaje, con quién los cargó.',
        en: contenedorDe(texto('Gastos adicionales')),
      },
      {
        titulo: 'Facturar o liquidar',
        texto: 'Facturar arma la factura del cliente. Liquidar arma la liquidación del transportista.',
        en: primero(boton('Facturar'), boton('Liquidar')),
      },
      {
        titulo: 'Copiar o editar',
        texto: 'Copiar arma un viaje nuevo con los mismos datos. Editar abre este viaje para cambiarlo.',
        en: primero(boton('Copiar'), boton('Editar')),
      },
    ],
  },
  'viaje-editar': {
    pasos: [
      {
        titulo: 'Editar el viaje',
        texto: 'Cambiás cualquier dato del viaje. Nada se guarda hasta que tocás Guardar cambios.',
      },
      {
        titulo: 'Partes bloqueadas',
        texto: 'Si el viaje ya está facturado o liquidado, el cliente, el transportista y los montos no se pueden tocar. Para cambiarlos hay que anular el comprobante.',
        en: contenedorDe(texto('Campos comerciales bloqueados')),
      },
      {
        titulo: 'Etapa',
        texto: 'Pendiente, en curso, finalizado o cancelado. Cambiala a medida que avanza el viaje.',
        en: campoDe('Etapa'),
      },
      {
        titulo: 'Clientes',
        texto: 'Para quién es, qué lleva, la ruta y cuánto le cobrás. Podés sumar otro cliente al mismo viaje.',
        en: campoDe('Clientes del viaje'),
      },
      {
        titulo: 'Tipo de flota',
        texto: 'Transporte contratado o flota propia, con su chofer y sus vehículos.',
        en: tipoDeFlota,
      },
      {
        titulo: 'El transporte',
        texto: 'Quién hace el viaje. Abajo cargás cuánto le pagás.',
        en: columnaDe(selectorTransporte),
      },
      {
        titulo: 'Fechas',
        texto: 'Cuándo carga y cuándo descarga.',
        en: fechasDelViaje,
      },
      {
        titulo: 'Remito',
        texto: 'El número de remito, si está el papel o escaneado, el contenedor y el despacho.',
        en: campoDe('Datos del remito'),
      },
      {
        titulo: 'Gastos y pagos',
        texto: 'Los gastos extra del viaje y lo que ya le pagaste al transportista.',
        en: primero(seccionDe('Otros gastos'), seccionDe('Pagos al transportista')),
      },
      {
        titulo: 'Guardar',
        texto: 'Guarda los cambios. Si falta algo obligatorio, te lo marca en rojo.',
        en: boton('Guardar cambios'),
      },
    ],
  },
  'viaje-exportar': {
    pasos: [
      {
        titulo: 'Exportar',
        texto: 'Los papeles de los viajes internacionales, armados con los datos del viaje.',
      },
      {
        titulo: 'Nómina',
        texto: 'Baja la nómina del viaje en PDF. Si el viaje lo hace otro transportista, te pregunta con cuál emitirla.',
        en: boton('NOMINA'),
      },
      {
        titulo: 'MIC/CRT',
        texto: 'Abre el formulario del documento aduanero. Los viajes cancelados no lo tienen.',
        en: boton('MIC/CRT'),
      },
      {
        titulo: 'Si falta algo',
        texto: 'Si al viaje le faltan datos, te los pide acá. Los completás y sigue.',
        en: boton('Guardar y'),
      },
    ],
  },
  'viaje-mic-crt': {
    pasos: [
      {
        titulo: 'MIC/CRT',
        texto: 'El documento aduanero del viaje internacional: el MIC es el manifiesto de la carga y el CRT, la carta de porte. Muchos datos ya vienen del viaje.',
      },
      {
        titulo: 'Identificación',
        texto: 'La fecha y los números del MIC y del CRT.',
        en: bloque('1 · Identificación'),
      },
      {
        titulo: 'Quiénes intervienen',
        texto: 'Quién manda la carga, quién la recibe y a quién va consignada, con su CUIT o RUT (el número fiscal) y su domicilio.',
        en: bloque('2 · Actores'),
      },
      {
        titulo: 'La mercadería',
        texto: 'Bultos, peso, volumen y descripción de lo que lleva. El NCM es el código aduanero del producto.',
        en: bloque('3 · Detalle aduanero'),
      },
      {
        titulo: 'Valores',
        texto: 'Cuánto vale la mercadería (valor FOT), el flete, el seguro y quién paga el flete.',
        en: bloque('4 · Valores comerciales'),
      },
      {
        titulo: 'Aduanas',
        texto: 'Por dónde sale y por dónde entra, y los datos que van en la segunda hoja del CRT.',
        en: bloque('5 · Anexos y aduanas'),
      },
      {
        titulo: 'Seguir después',
        texto: 'Guarda lo cargado en este equipo, para terminarlo más tarde.',
        en: boton('Guardar borrador'),
      },
      {
        titulo: 'Generar',
        texto: 'Baja el PDF del MIC/CRT. Si falta algo obligatorio, te lo marca.',
        en: boton('Generar PDF'),
      },
    ],
  },
  'viaje-gasto': {
    pasos: [
      {
        titulo: 'Agregar gasto',
        texto: 'Anotá un gasto extra del viaje, como un peaje o una estadía. Queda guardado en el viaje.',
      },
      {
        titulo: 'Los anteriores',
        texto: 'Mirá los gastos que ya tiene el viaje, para no cargar uno dos veces.',
        en: texto('Gastos registrados'),
      },
      {
        titulo: 'Qué fue',
        texto: 'Escribí en qué se gastó.',
        en: nombrado('Descripción del gasto'),
      },
      {
        titulo: 'Cuánto',
        texto: 'El monto y la moneda del gasto.',
        en: nombrado('Monto del gasto'),
      },
      {
        titulo: 'Cuándo',
        texto: 'El día del gasto.',
        en: nombrado('Fecha del gasto'),
      },
    ],
  },
  'viaje-pago-transportista': {
    pasos: [
      {
        titulo: 'Registrar pago',
        texto: 'Anotá un pago o un adelanto que le hiciste al transportista por este viaje.',
      },
      {
        titulo: 'Cómo viene',
        texto: 'Lo acordado con el transportista y lo que falta pagarle.',
        en: contenedorDe(texto('Acordado')),
      },
      {
        titulo: 'Cuánto',
        texto: 'El monto y la moneda de lo que pagaste.',
        en: nombrado('Monto del pago'),
      },
      {
        titulo: 'Cuándo',
        texto: 'El día del pago.',
        en: nombrado('Fecha del pago'),
      },
      {
        titulo: 'Notas',
        texto: 'Cómo pagaste o el número de comprobante, si querés dejarlo anotado.',
        en: nombrado('Observaciones del pago'),
      },
    ],
  },
} satisfies Record<string, Ayuda>;
