import {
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
  type Localizador,
} from '../localizar';
import type { Ayuda, PasoAyuda } from '../tipos';

// Ayudas de los maestros: Base de datos (clientes, proveedores, choferes, vehículos, productos,
// depósitos, presentaciones, países, destinatarios, direcciones), sus altas y ediciones,
// usuarios, notificaciones, importar datos y suscripción.

/** El embudo de la primera columna (escritorio) o el botón Filtros (celular). */
const filtros = primero(boton('Mostrar u ocultar filtro'), boton('Filtros'));
/** El embudo de una columna puntual. */
const filtroDe = (columna: string) => boton(`Mostrar u ocultar filtro: ${columna}`);
/** El menú de secciones de Base de datos (escritorio) o su selector (celular). */
const secciones = primero(nombrado('Secciones de base de datos'), boton('Sección'));
/** El número fiscal, que cambia de nombre según el país. */
const idFiscal = primero(campo('CUIT'), campo('RUT'), campo('RUC'), campo('CNPJ'), campo('ID Fiscal'));
const condicionFiscal = primero(campo('Condición frente al IVA'), campo('Condición tributaria'), campo('Condición IVA'));
/** Un dato de un modal "Ver": la etiqueta y su valor. */
const dato = (etiqueta: string): Localizador => contenedorDe(texto(etiqueta));
const datoFiscal = primero(dato('CUIT'), dato('RUT'), dato('RUC'), dato('CNPJ'), dato('ID Fiscal'));
const datoCondicion = primero(dato('Condición IVA'), dato('Condición tributaria'));
const desactivar = primero(boton('Desactivar'), boton('Reactivar'));
/** El recuadro rojo para eliminar (CrudDangerZone). */
const zonaBorrar = contenedorDe(texto('Danger Zone'));

const pasoSecciones: PasoAyuda = {
  titulo: 'Otras listas',
  texto: 'En este menú pasás a las demás listas de tu empresa.',
  en: secciones,
};
const pasoLimpiar: PasoAyuda = {
  titulo: 'Limpiar filtros',
  texto: 'Saca todos los filtros y la búsqueda de una vez.',
  en: boton('Limpiar filtros'),
};
const pasoEstado = (quienes: string): PasoAyuda => ({
  titulo: 'Activos e inactivos',
  texto: `Podés ver solo los ${quienes} activos, solo los inactivos o todos.`,
  en: filtroDe('Estado'),
});
const pasoIdFiscal = (para: string): PasoAyuda => ({
  titulo: 'Número fiscal',
  texto: `En Argentina es el CUIT; en otros países cambia de nombre. Hace falta para ${para}.`,
  en: idFiscal,
});
const pasoCondicion: PasoAyuda = {
  titulo: 'Condición frente al IVA',
  texto: 'Si es responsable inscripto, monotributista, exento o consumidor final. Con esto se sabe qué comprobante corresponde.',
  en: condicionFiscal,
};
const pasoSinFiscales: PasoAyuda = {
  titulo: 'Guardar sin CUIT',
  texto: 'Si falta el país o el CUIT te avisa. Podés guardar igual tildando esta casilla y completarlo después.',
  en: campo('Entiendo, guardar igual'),
};
const pasoNomina: PasoAyuda = {
  titulo: 'Datos para Nómina',
  texto: 'Solo para transportistas: el PAUT y el permiso internacional, que van en la Nómina del viaje.',
  en: contenedorDe(texto('Datos para Nómina')),
};
const pasoPertenencia = (que: string): PasoAyuda => ({
  titulo: 'De quién es',
  texto: `Flota propia si ${que} es de tu empresa. Si es de un transportista, elegilo en la lista.`,
  en: primero(campo('Pertenencia'), campo('Transportista')),
});
const pasoGuardarCambios: PasoAyuda = { titulo: 'Guardar', texto: 'Guarda los cambios.', en: boton('Guardar cambios') };
const pasoEditarDatos: PasoAyuda = {
  titulo: 'Cambiar datos',
  texto: 'Abre el formulario para corregir o completar lo que falte.',
  en: boton('Editar'),
};
const rolAdministrador: PasoAyuda = {
  titulo: 'Administrador',
  texto: 'Puede todo: cargar, anular, configurar y manejar los usuarios.',
  en: campo('Administrador'),
};
const rolMiembro: PasoAyuda = {
  titulo: 'Miembro',
  texto: 'Mira casi todo y carga algunas cosas, pero no entra a la base de datos ni a la configuración.',
  en: campo('Miembro'),
};

export const AYUDAS_MAESTROS = {
  // ─── Clientes ─────────────────────────────────────────────────────────────
  clientes: {
    pasos: [
      { titulo: 'Clientes', texto: 'Las empresas o personas a las que les trabajás. Las cargás una vez y después las elegís de la lista.' },
      { titulo: 'Buscar', texto: 'Escribí el nombre, el CUIT o el teléfono. La lista se achica sola.', en: buscador('Buscar') },
      { titulo: 'Agregar', texto: 'Tocá acá para cargar un cliente nuevo.', en: boton('Crear cliente') },
      { titulo: 'Filtrar por columna', texto: 'Con el embudo de cada columna (o con Filtros, en el celular) ves solo los que coinciden.', en: filtros },
      pasoLimpiar,
      { titulo: 'La lista', texto: 'Tocá un renglón para ver todos los datos del cliente.', en: tabla },
      pasoSecciones,
    ],
  },
  'cliente-ver': {
    pasos: [
      { titulo: 'El cliente', texto: 'Todos los datos que tenés cargados de este cliente. Acá solo se miran.' },
      { titulo: 'Número fiscal', texto: 'En Argentina es el CUIT. Hace falta para facturarle.', en: datoFiscal },
      { titulo: 'Condición frente al IVA', texto: 'Con esto se sabe qué tipo de factura le corresponde.', en: datoCondicion },
      pasoEditarDatos,
    ],
  },
  'cliente-crear': {
    pasos: [
      { titulo: 'Nuevo cliente', texto: 'Solo el nombre es obligatorio. Lo demás lo podés completar después.' },
      { titulo: 'Nombre', texto: 'El nombre o la razón social, como lo querés ver en las listas.', en: campo('Nombre') },
      { titulo: 'País', texto: 'De dónde es el cliente. Según el país cambian el número fiscal y la condición frente al IVA.', en: campo('País') },
      pasoIdFiscal('facturarle'),
      pasoCondicion,
      pasoSinFiscales,
      { titulo: 'Guardar', texto: 'Crea el cliente y ya lo podés elegir en el resto del sistema.', en: boton('Crear cliente') },
    ],
  },
  'cliente-editar': {
    pasos: [
      { titulo: 'Editar cliente', texto: 'Corregí o completá los datos del cliente y guardá.' },
      pasoIdFiscal('facturarle'),
      pasoCondicion,
      pasoSinFiscales,
      pasoGuardarCambios,
      { titulo: 'Eliminar', texto: 'Para borrar el cliente escribí su nombre exacto y tocá Eliminar cliente.', en: zonaBorrar },
    ],
  },

  // ─── Proveedores ──────────────────────────────────────────────────────────
  proveedores: {
    pasos: [
      { titulo: 'Proveedores', texto: 'Quienes te dan un servicio: transportistas, intermediarios, talleres o cualquier otro proveedor.' },
      { titulo: 'Buscar', texto: 'Escribí el nombre, el CUIT o el teléfono. La lista se achica sola.', en: buscador('Buscar') },
      { titulo: 'Agregar', texto: 'Tocá acá para cargar un proveedor nuevo.', en: boton('Crear proveedor') },
      { titulo: 'Por tipo', texto: 'Elegí ver solo transportistas, intermediarios, talleres u otro tipo de proveedor.', en: primero(filtroDe('Tipo'), boton('Filtros')) },
      pasoEstado('proveedores'),
      pasoLimpiar,
      { titulo: 'La lista', texto: 'Tocá un renglón para ver, editar o desactivar al proveedor.', en: tabla },
      { titulo: 'Desactivar', texto: 'Deja de aparecer para elegirlo, pero no se borra nada de lo que ya tiene cargado. Lo podés reactivar cuando quieras.', en: desactivar },
      pasoSecciones,
    ],
  },
  'proveedor-ver': {
    pasos: [
      { titulo: 'El proveedor', texto: 'Todos los datos que tenés cargados de este proveedor. Acá solo se miran.' },
      { titulo: 'Tipo', texto: 'Si es transportista, intermediario, taller u otro. De eso depende dónde lo podés elegir.', en: dato('Tipo') },
      { titulo: 'Estado', texto: 'Si está inactivo no aparece para elegirlo, pero conserva todo lo cargado.', en: dato('Estado') },
      { titulo: 'PAUT', texto: 'Un dato del transportista que va en la Nómina del viaje.', en: dato('PAUT') },
      pasoEditarDatos,
    ],
  },
  'proveedor-crear': {
    pasos: [
      { titulo: 'Nuevo proveedor', texto: 'Solo el tipo y el nombre son obligatorios. Lo demás lo podés completar después.' },
      { titulo: 'Tipo', texto: 'Elegí si es transportista, intermediario, taller u otro. Abajo te dice para qué se usa cada uno.', en: campo('Tipo') },
      { titulo: 'Nombre', texto: 'El nombre o la razón social, como lo querés ver en las listas.', en: campo('Nombre') },
      pasoIdFiscal('liquidarle o llevar su cuenta'),
      pasoCondicion,
      pasoNomina,
      pasoSinFiscales,
      { titulo: 'Guardar', texto: 'Crea el proveedor y ya lo podés elegir en el resto del sistema.', en: boton('Crear proveedor') },
    ],
  },
  'proveedor-editar': {
    pasos: [
      { titulo: 'Editar proveedor', texto: 'Corregí o completá los datos del proveedor y guardá.' },
      { titulo: 'Tipo', texto: 'Si ya tiene viajes, liquidaciones u órdenes de trabajo cargadas, el tipo no se puede cambiar.', en: campo('Tipo') },
      pasoIdFiscal('liquidarle o llevar su cuenta'),
      pasoCondicion,
      pasoNomina,
      pasoGuardarCambios,
      { titulo: 'Eliminar', texto: 'Escribí su nombre exacto para borrarlo. Si ya tiene movimientos no se puede: desactivalo desde la lista.', en: zonaBorrar },
    ],
  },

  // ─── Choferes ─────────────────────────────────────────────────────────────
  choferes: {
    pasos: ({ modulos }) => [
      { titulo: 'Choferes', texto: 'Los choferes con los que trabajás, con sus datos y su licencia.' },
      { titulo: 'Buscar', texto: 'Escribí el nombre, el DNI o el teléfono. La lista se achica sola.', en: buscador('Buscar') },
      { titulo: 'Agregar', texto: 'Tocá acá para cargar un chofer nuevo.', en: boton('Crear chofer') },
      pasoEstado('choferes'),
      pasoLimpiar,
      { titulo: 'La lista', texto: 'Tocá un renglón para ver, editar o desactivar al chofer.', en: tabla },
      {
        titulo: 'Desactivar',
        texto: modulos.includes('combustible')
          ? 'Deja de aparecer para elegirlo, sin borrar nada. Tampoco puede entrar a la app de combustible hasta que lo reactives.'
          : 'Deja de aparecer para elegirlo, sin borrar nada. Lo podés reactivar cuando quieras.',
        en: desactivar,
      },
      pasoSecciones,
    ],
  },
  'chofer-ver': {
    pasos: [
      { titulo: 'El chofer', texto: 'Todos los datos que tenés cargados de este chofer. Acá solo se miran.' },
      { titulo: 'Vencimiento de licencia', texto: 'Hasta cuándo vale su registro de conducir.', en: dato('Vto. Licencia') },
      { titulo: 'De quién es', texto: 'Flota propia si trabaja para tu empresa, o el transportista para el que maneja.', en: dato('Pertenencia') },
      { titulo: 'PIN de combustible', texto: 'Con este PIN el chofer entra a la app para cargar combustible. Si dice Sin PIN, todavía no puede entrar.', en: dato('PIN combustible') },
      pasoEditarDatos,
    ],
  },
  'chofer-crear': {
    pasos: [
      { titulo: 'Nuevo chofer', texto: 'Solo el nombre es obligatorio. Lo demás lo podés completar después.' },
      { titulo: 'Vencimiento de licencia', texto: 'La fecha en que vence su registro de conducir.', en: campo('Vencimiento de licencia') },
      pasoPertenencia('el chofer'),
      { titulo: 'PIN de combustible', texto: 'Cuatro números con los que el chofer entra a la app de combustible. Si no usa la app, dejalo vacío.', en: campo('PIN app combustible') },
      { titulo: 'Guardar', texto: 'Crea el chofer y ya lo podés elegir en el resto del sistema.', en: boton('Crear chofer') },
    ],
  },
  'chofer-editar': {
    pasos: [
      { titulo: 'Editar chofer', texto: 'Corregí o completá los datos del chofer y guardá.' },
      { titulo: 'Vencimiento de licencia', texto: 'La fecha en que vence su registro de conducir.', en: campo('Vencimiento de licencia') },
      pasoPertenencia('el chofer'),
      { titulo: 'PIN de combustible', texto: 'Con este PIN entra a la app de combustible. Si cargás uno nuevo, reemplaza al anterior.', en: campo('PIN app combustible') },
      pasoGuardarCambios,
      { titulo: 'Eliminar', texto: 'Para borrar el chofer escribí su nombre y tocá Eliminar chofer.', en: zonaBorrar },
    ],
  },

  // ─── Vehículos ────────────────────────────────────────────────────────────
  vehiculos: {
    pasos: [
      { titulo: 'Vehículos', texto: 'Los camiones, acoplados y demás vehículos con los que trabajás.' },
      { titulo: 'Buscar', texto: 'Escribí la patente, la marca o el modelo. La lista se achica sola.', en: buscador('Buscar') },
      { titulo: 'Agregar', texto: 'Tocá acá para cargar un vehículo nuevo.', en: boton('Crear vehículo') },
      { titulo: 'Por tipo', texto: 'Elegí ver solo camiones, acoplados u otro tipo.', en: filtroDe('Tipo') },
      pasoEstado('vehículos'),
      pasoLimpiar,
      { titulo: 'La lista', texto: 'Tocá un renglón para ver, editar o desactivar el vehículo.', en: tabla },
      { titulo: 'Desactivar', texto: 'Deja de aparecer para elegirlo, sin borrar nada. Lo podés reactivar cuando quieras.', en: desactivar },
      pasoSecciones,
    ],
  },
  'vehiculo-ver': {
    pasos: [
      { titulo: 'El vehículo', texto: 'Todos los datos que tenés cargados de este vehículo. Acá solo se miran.' },
      { titulo: 'Kilometraje', texto: 'Los kilómetros que tiene hoy. Si nunca se cargaron, se toma la última carga de combustible.', en: dato('Kilometraje actual') },
      { titulo: 'Seguro', texto: 'El número de póliza y hasta cuándo vale.', en: primero(dato('Vto. Póliza'), dato('Póliza')) },
      { titulo: 'Tara', texto: 'El peso del vehículo vacío, en kilos.', en: dato('Tara') },
      { titulo: 'De quién es', texto: 'Flota propia si es de tu empresa, o el transportista al que pertenece.', en: dato('Pertenencia') },
      pasoEditarDatos,
    ],
  },
  'vehiculo-crear': {
    pasos: [
      { titulo: 'Nuevo vehículo', texto: 'Solo la patente es obligatoria. Lo demás lo podés completar después.' },
      { titulo: 'Patente', texto: 'Con la patente lo buscás y lo elegís en el resto del sistema.', en: campo('Patente') },
      { titulo: 'Tipo', texto: 'Si es camión, acoplado, semirremolque, tractor u otro.', en: campo('Tipo') },
      { titulo: 'Vencimiento del seguro', texto: 'La fecha en que vence la póliza del vehículo.', en: campo('Vencimiento de póliza') },
      { titulo: 'Tara', texto: 'El peso del vehículo vacío, en kilos.', en: campo('Tara') },
      pasoPertenencia('el vehículo'),
      { titulo: 'Guardar', texto: 'Crea el vehículo y ya lo podés elegir en el resto del sistema.', en: boton('Crear vehículo') },
    ],
  },
  'vehiculo-editar': {
    pasos: [
      { titulo: 'Editar vehículo', texto: 'Corregí o completá los datos del vehículo y guardá.' },
      { titulo: 'Vencimiento del seguro', texto: 'La fecha en que vence la póliza del vehículo.', en: campo('Vencimiento de póliza') },
      { titulo: 'Tara', texto: 'El peso del vehículo vacío, en kilos.', en: campo('Tara') },
      pasoPertenencia('el vehículo'),
      pasoGuardarCambios,
      { titulo: 'Eliminar', texto: 'Para borrarlo escribí la patente y tocá Eliminar vehículo. Si solo querés que no aparezca, desactivalo desde la lista.', en: zonaBorrar },
    ],
  },

  // ─── Destinatarios y direcciones de entrega (Stock) ──────────────────────
  destinatarios: {
    pasos: [
      { titulo: 'Destinatarios', texto: 'Las empresas o personas que reciben la mercadería cuando sacás stock.' },
      { titulo: 'Agregar', texto: 'Tocá acá para cargar un destinatario nuevo.', en: boton('Crear destinatario') },
      { titulo: 'Filtrar', texto: 'Con el embudo elegís un destinatario y la lista muestra solo ese.', en: filtros },
      { titulo: 'La lista', texto: 'Tocá un renglón para ver el destinatario y editarlo.', en: tabla },
      pasoSecciones,
    ],
  },
  'destinatario-crear': {
    pasos: [
      { titulo: 'Nuevo destinatario', texto: 'Quien recibe la mercadería en un egreso de stock. Solo hace falta el nombre.' },
      { titulo: 'Nombre', texto: 'El nombre como lo vas a elegir al cargar un egreso.', en: campo('Nombre') },
      { titulo: 'Guardar', texto: 'Crea el destinatario.', en: boton('Crear destinatario') },
    ],
  },
  'destinatario-editar': {
    pasos: [
      { titulo: 'Editar destinatario', texto: 'Cambiá el nombre y guardá.' },
      pasoGuardarCambios,
      { titulo: 'Eliminar', texto: 'Para borrarlo escribí su nombre y tocá Eliminar destinatario.', en: zonaBorrar },
    ],
  },
  'direcciones-entrega': {
    pasos: [
      { titulo: 'Direcciones y rutas', texto: 'Las direcciones o rutas de entrega que usás seguido al sacar stock. Las cargás una vez y después las elegís.' },
      { titulo: 'Agregar', texto: 'Tocá acá para cargar una dirección o ruta nueva.', en: boton('Crear dirección') },
      { titulo: 'Filtrar', texto: 'Con el embudo elegís una dirección y la lista muestra solo esa.', en: filtros },
      { titulo: 'La lista', texto: 'Tocá un renglón para ver la dirección y editarla.', en: tabla },
      pasoSecciones,
    ],
  },
  'direccion-entrega-crear': {
    pasos: [
      { titulo: 'Nueva dirección', texto: 'Una dirección o ruta de entrega que vas a usar seguido en los egresos de stock.' },
      { titulo: 'Dirección o ruta', texto: 'Escribila como la querés ver al elegirla. Puede ser una calle o el nombre de una ruta.', en: campo('Dirección / Ruta') },
      { titulo: 'Guardar', texto: 'Crea la dirección.', en: boton('Crear dirección') },
    ],
  },
  'direccion-entrega-editar': {
    pasos: [
      { titulo: 'Editar dirección', texto: 'Cambiá la dirección o ruta y guardá.' },
      pasoGuardarCambios,
      { titulo: 'Eliminar', texto: 'Para borrarla escribí la dirección exacta y tocá Eliminar dirección.', en: zonaBorrar },
    ],
  },

  // ─── Productos, presentaciones, depósitos y países ────────────────────────
  productos: {
    pasos: ({ modulos }) => [
      {
        titulo: 'Productos',
        texto: modulos.includes('stock')
          ? 'El catálogo de lo que guardás en stock. Cada ingreso y egreso usa un producto de esta lista.'
          : 'Lo que transportás. Lo elegís al cargar un viaje.',
      },
      { titulo: 'Agregar', texto: 'Tocá acá para cargar uno nuevo.', en: primero(boton('Nuevo producto'), boton('Crear')) },
      { titulo: 'Filtrar', texto: 'Con el embudo de cada columna (o con Filtros, en el celular) buscás por código, nombre o estado.', en: filtros },
      pasoLimpiar,
      { titulo: 'La lista', texto: 'Tocá un renglón para verlo y editarlo.', en: tabla },
      { titulo: 'Desactivar', texto: 'Deja de aparecer para elegirlo, sin borrar nada. Lo podés reactivar cuando quieras.', en: desactivar },
      pasoSecciones,
    ],
  },
  presentaciones: {
    pasos: [
      { titulo: 'Presentaciones', texto: 'Las unidades en que contás la mercadería, por ejemplo caja, bolsa o pallet. Después las elegís en cada producto.' },
      { titulo: 'Agregar', texto: 'Tocá acá para cargar una presentación nueva.', en: boton('Nueva presentación') },
      { titulo: 'Filtrar', texto: 'Con el embudo de cada columna buscás por nombre o ves solo las activas o las inactivas.', en: filtros },
      { titulo: 'La lista', texto: 'Desde cada renglón la editás o la eliminás.', en: tabla },
      pasoSecciones,
    ],
  },
  depositos: {
    pasos: [
      { titulo: 'Depósitos', texto: 'Los lugares donde guardás la mercadería. Cada ingreso y egreso de stock dice de qué depósito es.' },
      { titulo: 'Agregar', texto: 'Tocá acá para cargar un depósito nuevo.', en: boton('Nuevo depósito') },
      { titulo: 'Filtrar', texto: 'Con el embudo de cada columna buscás por nombre o ves solo los activos.', en: filtros },
      { titulo: 'La lista', texto: 'Tocá un renglón para editar el depósito. Si le sacás Activo, deja de aparecer para elegirlo.', en: tabla },
      pasoSecciones,
    ],
  },
  paises: {
    pasos: [
      { titulo: 'Países', texto: 'Los países que podés elegir como origen y destino de tus viajes.' },
      { titulo: 'Agregar', texto: 'Si falta alguno, tocá acá y cargalo con su nombre y su código.', en: boton('Crear país') },
      { titulo: 'La lista', texto: 'Los que vienen con el sistema solo se pueden ver. Los que agregaste vos se pueden editar o eliminar.', en: tabla },
      pasoSecciones,
    ],
  },

  // ─── Usuarios ─────────────────────────────────────────────────────────────
  usuarios: {
    pasos: [
      { titulo: 'Usuarios', texto: 'Las personas de tu empresa que entran a Vialto, y qué puede hacer cada una.' },
      { titulo: 'Agregar', texto: 'Tocá acá para darle acceso a alguien. Le ponés email, contraseña y rol.', en: boton('Crear usuario') },
      { titulo: 'Filtrar', texto: 'Con el embudo de cada columna buscás por nombre, email o rol.', en: filtros },
      { titulo: 'Rol', texto: 'Lo que puede hacer cada usuario. Administrador puede todo; los demás roles ven y cargan menos cosas.', en: texto('Rol') },
      { titulo: 'La lista', texto: 'Tocá un renglón para ver al usuario, cambiarle el rol o sacarlo.', en: tabla },
      pasoSecciones,
    ],
  },
  'usuario-ver': {
    pasos: [
      { titulo: 'El usuario', texto: 'Sus datos y su rol en tu empresa.' },
      { titulo: 'Rol', texto: 'Lo que puede hacer dentro de Vialto.', en: dato('Rol') },
      { titulo: 'Cambiar el rol', texto: 'Le das más o menos permisos. Tu propio rol no lo podés cambiar.', en: boton('Editar rol') },
      { titulo: 'Sacarlo', texto: 'Le quita el acceso a la empresa en el momento. Antes te pide que lo confirmes.', en: boton('Eliminar usuario') },
    ],
  },
  'usuario-rol': {
    pasos: [
      { titulo: 'Cambiar el rol', texto: 'Elegí qué va a poder hacer este usuario y guardá.' },
      rolAdministrador,
      rolMiembro,
      { titulo: 'Consulta de stock', texto: 'Solo ve el inventario y los movimientos de stock.', en: campo('Consulta de stock') },
      { titulo: 'Operador de stock', texto: 'Solo carga ingresos y egresos de stock.', en: campo('Operador de stock') },
      { titulo: 'Guardar', texto: 'Aplica el rol nuevo.', en: boton('Guardar rol') },
    ],
  },
  'usuario-crear': {
    pasos: [
      { titulo: 'Nuevo usuario', texto: 'Dale acceso a alguien de tu empresa. Después pasale vos el email y la contraseña.' },
      { titulo: 'Email', texto: 'Con este email va a entrar a Vialto.', en: campo('Email') },
      { titulo: 'Contraseña', texto: 'La que va a usar para entrar. Tiene que tener al menos 8 caracteres.', en: campo('Contraseña') },
      rolMiembro,
      rolAdministrador,
      { titulo: 'Roles de stock', texto: 'Consulta de stock solo mira el inventario; Operador de stock solo carga ingresos y egresos.', en: campo('Consulta de stock') },
      { titulo: 'Crear', texto: 'Crea el usuario y ya puede entrar.', en: boton('Crear usuario') },
    ],
  },

  // ─── Notificaciones ───────────────────────────────────────────────────────
  notificaciones: {
    pasos: [
      { titulo: 'Notificaciones', texto: 'Los avisos del sistema, agrupados por tema. Los nuevos aparecen resaltados.' },
      { titulo: 'Cada tema', texto: 'Tocá el título para abrir o cerrar ese grupo. Al abrirlo, sus avisos quedan como vistos.', en: css('section') },
      { titulo: 'Avisos nuevos', texto: 'El punto naranja marca lo que todavía no habías visto.', en: nombrado('Nueva') },
      { titulo: 'Ir al detalle', texto: 'Tocá un aviso para ir directo a lo que avisa.', en: primero(dentroDe(css('ul'), css('button')), css('ul')) },
      { titulo: 'Ver más', texto: 'Trae los avisos más viejos de ese grupo.', en: boton('Ver más') },
      { titulo: 'Avisos por email', texto: 'Elegí qué avisos te llegan por email y a quién.', en: boton('Ajustes') },
    ],
  },
  'notificaciones-ajustes': {
    pasos: [
      { titulo: 'Avisos por email', texto: 'Elegí qué avisos manda Vialto por email y a quién. Están agrupados por módulo.' },
      { titulo: 'Cada aviso', texto: 'Debajo del nombre te explica cuándo se manda.', en: dentroDe(css('section'), css('td')) },
      { titulo: 'Prender o apagar', texto: 'Con esta llave activás o desactivás ese aviso para toda la empresa.', en: primero(boton('Desactivar'), boton('Activar')) },
      {
        titulo: 'Quién lo recibe',
        texto: 'Elegí a qué usuarios les llega. Si no elegís a nadie, les llega a todos los administradores.',
        en: primero(boton('Todos los administradores'), dentroDe(css('section'), css('button[aria-expanded]'))),
      },
    ],
  },

  // ─── Importar datos ───────────────────────────────────────────────────────
  importar: {
    pasos: [
      { titulo: 'Importar datos', texto: 'Cargá de una vez muchos clientes, transportes, choferes, vehículos o viajes desde un Excel.' },
      { titulo: 'Los pasos', texto: 'Por dónde vas: primero el archivo y después cada cosa que trae. Tocá una que no empezó para no importarla.', en: css('ol.flex') },
      { titulo: 'Planilla modelo', texto: 'Baja un Excel con las columnas que espera Vialto para tu empresa. Completalo y subilo.', en: boton('Descargar planilla') },
      { titulo: 'Subir el archivo', texto: 'Arrastrá el Excel acá o tocá para elegirlo. Vialto reconoce solo qué tiene cada hoja.', en: contenedorDe(texto('Arrastrá el archivo')) },
      { titulo: 'Lo que encontró', texto: 'Cada hoja que reconoció y cuántas filas tiene.', en: contenedorDe(texto('Se va a importar')) },
      { titulo: 'Hojas dudosas', texto: 'Si una hoja no está clara, elegí vos qué tiene o marcá No importar.', en: contenedorDe(texto('¿Qué tiene cada una')) },
      { titulo: 'Seguir', texto: 'Pasa a revisar la primera hoja. Todavía no se guarda nada.', en: boton('Continuar') },
      { titulo: 'Resumen', texto: 'Lo que se creó, lo que se actualizó y si algo dio error.', en: contenedorDe(texto('Resumen de la importación')) },
      { titulo: 'Empezar de nuevo', texto: 'Vuelve al principio para subir otro Excel. Lo que ya guardaste queda guardado.', en: boton('Cambiar archivo') },
    ],
  },
  'importar-hoja': {
    pasos: [
      { titulo: 'Revisar la hoja', texto: 'Antes de guardar ves qué va a pasar con cada fila de esta hoja.' },
      { titulo: 'Los números', texto: 'Cuántas filas trae el Excel, cuántas son nuevas y cuántas cambian algo que ya tenías.', en: contenedorDe(contenedorDe(texto('Filas en el Excel'))) },
      { titulo: 'Ciudades', texto: 'Hay ciudades que no se reconocieron. Tocá acá para elegir la correcta; sin eso no podés seguir.', en: boton('Revisar ciudades') },
      { titulo: 'Saltear', texto: 'Pasa a la siguiente hoja sin guardar nada de esta.', en: boton('No importar esta hoja') },
      { titulo: 'Guardar', texto: 'Guarda esta hoja de verdad y pasa a la siguiente.', en: boton('Guardar y continuar') },
      { titulo: 'Sin cambios', texto: 'Todo lo de esta hoja ya estaba cargado. Tocá para seguir.', en: primero(boton('Continuar'), boton('Finalizar')) },
    ],
  },
  'importar-ciudades': {
    pasos: [
      { titulo: 'Ciudades a confirmar', texto: 'Estas ciudades del Excel no se reconocieron. Elegí la correcta para cada una.' },
      { titulo: 'Copiar', texto: 'Copia el texto que vino en el Excel, por si lo querés pegar en el buscador.', en: boton('Copiar') },
      { titulo: 'País', texto: 'En qué país buscar la ciudad.', en: nombrado('País') },
      { titulo: 'La ciudad correcta', texto: 'Escribí y elegí de la lista. Se aplica a todas las filas que tenían ese texto.', en: buscador('Elegí la ciudad correcta') },
      { titulo: 'Sacar una fila', texto: 'Si esa fila no es una sola ciudad (por ejemplo, varios destinos), tocala y no se importa.', en: contenedorDe(texto('Excluir del import')) },
    ],
  },

  // ─── Suscripción ──────────────────────────────────────────────────────────
  suscripcion: {
    pasos: [
      { titulo: 'Suscripción', texto: 'Acá pasás de la prueba gratis al abono mensual.' },
      { titulo: 'Tu prueba', texto: 'Cuántos días te quedan. Cuando termina, tus datos quedan pero ya no podés cargar.', en: primero(texto('Te quedan'), texto('Te queda'), texto('Tu prueba terminó')) },
      { titulo: 'El precio', texto: 'Lo que pagás por mes. No hay costo de implementación.', en: contenedorDe(texto('Sin costo de implementación')) },
      { titulo: 'Qué incluye', texto: 'Todo lo que tenés con la suscripción.', en: css('ul') },
      { titulo: 'Suscribirte', texto: 'Nos avisa que querés seguir. Te escribimos por WhatsApp para dejar todo andando.', en: boton('Quiero suscribirme') },
    ],
  },
} satisfies Record<string, Ayuda>;
