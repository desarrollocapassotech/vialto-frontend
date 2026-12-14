import type { Producto, Viaje } from '@/types/api';

export type ViajeProductoItem = {
  productoId: string;
  cantidad?: number | null;
  /** Texto del input de cantidad mientras se edita (permite escribir "1,5"). */
  cantidadStr?: string;
  pesoKg?: number | null;
  pesoTn?: number | null;
  /** Texto del input de peso mientras se edita (permite escribir decimales con coma como "0,7"). */
  pesoTnStr?: string;
  presentacionId?: string | null;
  presentacion?: { id: string; nombre: string } | null;
};

const FACTOR_REDONDEO_TN = 1_000_000;

function redondearTn(n: number): number {
  return Math.round(n * FACTOR_REDONDEO_TN) / FACTOR_REDONDEO_TN;
}

/** Parsea un número decimal no negativo admitiendo coma o punto ("0,7" o "0.7"). */
export function parseDecimalViaje(raw: string): number | null {
  const s = raw.trim().replace(',', '.');
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? redondearTn(n) : null;
}

/** Formatea toneladas para mostrar en inputs decimales en español ("0,7", "2"). */
export function formatPesoTnInput(pesoTn: number): string {
  return String(redondearTn(pesoTn)).replace('.', ',');
}

/** Formatea toneladas para lectura en detalle ("0,7 tn"); null si no tiene peso > 0. */
export function formatPesoTnTexto(pesoTn: number | null | undefined): string | null {
  if (pesoTn == null || !Number.isFinite(pesoTn) || pesoTn <= 0) return null;
  return `${redondearTn(pesoTn).toLocaleString('es-AR', { maximumFractionDigits: 6 })} tn`;
}

/** Suma de los pesos (> 0) de las cargas de un cliente, o null si ninguna tiene peso cargado. */
export function sumaPesosTn(
  items: readonly Pick<ViajeProductoItem, 'pesoTn'>[],
): number | null {
  let suma = 0;
  let alguno = false;
  for (const item of items) {
    if (item.pesoTn != null && Number.isFinite(item.pesoTn) && item.pesoTn > 0) {
      suma += item.pesoTn;
      alguno = true;
    }
  }
  return alguno ? redondearTn(suma) : null;
}

/**
 * Al abrir la edición de un viaje: detecta si las toneladas guardadas del cliente habían sido
 * cargadas a mano (difieren de la suma de pesos de sus cargas) para no pisarlas.
 */
export function esCantidadManualInicial(
  cantidadStr: string,
  items: readonly Pick<ViajeProductoItem, 'pesoTn'>[],
): boolean {
  const cant = parseDecimalViaje(cantidadStr);
  if (cant == null) return false;
  const suma = sumaPesosTn(items);
  if (suma == null) return true;
  return Math.abs(cant - suma) > 1e-6;
}

/**
 * Calcula el nuevo valor del campo "Toneladas" al cambiar las cargas de un cliente:
 * respeta el valor si fue editado a mano; si no, lo actualiza con la suma de pesos.
 */
export function resolverCantidadConPesos(
  actualCantidadStr: string,
  cantidadManual: boolean,
  nextItems: readonly Pick<ViajeProductoItem, 'pesoTn'>[],
  prevItems?: readonly Pick<ViajeProductoItem, 'pesoTn'>[],
): string {
  if (cantidadManual) return actualCantidadStr;
  const suma = sumaPesosTn(nextItems);
  if (suma != null) return formatPesoTnInput(suma);
  if (prevItems && sumaPesosTn(prevItems) != null) return '';
  return actualCantidadStr;
}

/** Indica si una fila de carga cumple los requisitos mínimos según si la empresa usa unidad. */
export function esCargaItemValida(
  item: Pick<ViajeProductoItem, 'productoId' | 'presentacionId'>,
  mostrarUnidad: boolean,
): boolean {
  if (item.productoId.trim()) return true;
  return mostrarUnidad && Boolean(item.presentacionId?.trim());
}

/** Índices de filas repetidas (mismo producto y misma unidad, o misma unidad sin producto). */
export function indicesCargaDuplicada(
  items: readonly Pick<ViajeProductoItem, 'productoId' | 'presentacionId'>[],
  mostrarUnidad: boolean,
): Set<number> {
  const seen = new Set<string>();
  const dup = new Set<number>();
  items.forEach((item, i) => {
    if (!esCargaItemValida(item, mostrarUnidad)) return;
    const prod = item.productoId.trim();
    const pres = mostrarUnidad ? (item.presentacionId?.trim() ?? '') : '';
    const key = `${prod}::${pres}`;
    if (seen.has(key)) {
      dup.add(i);
    } else {
      seen.add(key);
    }
  });
  return dup;
}

/** Filtra filas incompletas y limpia campos de solo UI antes de enviar a la API. */
export function productoItemsParaApi(
  items: readonly ViajeProductoItem[],
  mostrarUnidad = false,
): Array<{
  productoId: string | null;
  cantidad?: number;
  pesoKg?: number;
  pesoTn?: number;
  presentacionId?: string | null;
}> {
  return items
    .filter((x) => esCargaItemValida(x, mostrarUnidad))
    .map((x) => ({
      productoId: x.productoId.trim() || null,
      ...(x.cantidad != null ? { cantidad: x.cantidad } : {}),
      ...(x.pesoKg != null ? { pesoKg: x.pesoKg } : {}),
      ...(x.pesoTn != null ? { pesoTn: x.pesoTn } : {}),
      presentacionId: x.presentacionId?.trim() || null,
    }));
}

export type OpcionProducto = {
  id: string;
  nombre: string;
  activo: boolean;
  /** Código del sistema (P-001…), para identificarlo en el selector. */
  codigo?: string | null;
  /** Descripción del producto, se muestra debajo del nombre en el selector. */
  descripcion?: string | null;
};

/** Opción del selector de productos a partir del producto del catálogo. */
export function opcionDesdeProducto(
  p: Pick<Producto, 'id' | 'nombre' | 'activo'> &
    Partial<Pick<Producto, 'codigo' | 'descripcion'>>,
  nombre: string = p.nombre,
): OpcionProducto {
  return {
    id: p.id,
    nombre,
    activo: p.activo,
    codigo: p.codigo ?? null,
    descripcion: p.descripcion?.trim() || null,
  };
}

export type CargaNombrada = {
  producto?: { nombre?: string | null } | null;
  presentacion?: { nombre?: string | null } | null;
  cantidad?: number | null;
  pesoTn?: number | null;
};

export type OpcionesCargaGrilla = {
  mostrarUnidad?: boolean;
  mostrarPeso?: boolean;
};

/**
 * Etiqueta visible de una línea de carga en grilla/Excel.
 * Sin producto: "1 × 40 HC · 26 tn". Con producto: nombre (y unidad/peso si están habilitados).
 */
export function etiquetaCargaGrilla(
  p: CargaNombrada,
  opts?: OpcionesCargaGrilla,
): string | null {
  const prod = p.producto?.nombre?.trim() || null;
  const pres = p.presentacion?.nombre?.trim() || null;
  const incluirPeso = opts?.mostrarPeso ?? !prod;
  const peso = incluirPeso ? formatPesoTnTexto(p.pesoTn) : null;

  if (prod) {
    if (!opts?.mostrarUnidad && !opts?.mostrarPeso) return prod;
    let base = prod;
    if (opts?.mostrarUnidad && pres) {
      base =
        p.cantidad != null
          ? `${prod} · ${p.cantidad} × ${pres}`
          : `${prod} · ${pres}`;
    }
    return peso ? `${base} · ${peso}` : base;
  }

  if (pres) {
    const base = p.cantidad != null ? `${p.cantidad} × ${pres}` : pres;
    return peso ? `${base} · ${peso}` : base;
  }

  return peso;
}

/**
 * Etiquetas de las cargas del viaje, sin repetir: las del viaje y las de cada
 * cliente adicional (multi-cliente), en ese orden.
 */
export function nombresProductosViaje(
  v: {
    productosViaje?: CargaNombrada[];
    clientesViaje?: { productosCliente?: CargaNombrada[] }[];
  },
  opts?: OpcionesCargaGrilla,
): string[] {
  const filas = [
    ...(v.productosViaje ?? []),
    ...(v.clientesViaje ?? []).flatMap((c) => c.productosCliente ?? []),
  ];
  const nombres = filas
    .map((f) => etiquetaCargaGrilla(f, opts))
    .filter((n): n is string => Boolean(n));
  return [...new Set(nombres)];
}

/** Nombres buscables de producto/unidad de un viaje (para autocompletar el filtro de carga). */
export function terminosCargaViaje(v: {
  productosViaje?: CargaNombrada[];
  clientesViaje?: { productosCliente?: CargaNombrada[] }[];
}): string[] {
  const filas = [
    ...(v.productosViaje ?? []),
    ...(v.clientesViaje ?? []).flatMap((c) => c.productosCliente ?? []),
  ];
  const res: string[] = [];
  for (const f of filas) {
    const prod = f.producto?.nombre?.trim();
    if (prod) res.push(prod);
    const pres = f.presentacion?.nombre?.trim();
    if (pres) res.push(pres);
  }
  return res;
}

/** Items de producto del viaje en orden guardado. */
export function productoItemsDesdeViaje(v: Viaje): ViajeProductoItem[] {
  const rows = v.productosViaje ?? [];
  if (!rows.length) return [];
  return [...rows]
    .sort((a, b) => a.orden - b.orden)
    .map((x) => ({
      productoId: x.productoId ?? '',
      cantidad: x.cantidad,
      pesoKg: x.pesoKg,
      pesoTn: x.pesoTn ?? null,
      pesoTnStr: x.pesoTn != null ? formatPesoTnInput(x.pesoTn) : '',
      presentacionId: x.presentacionId,
      presentacion: x.presentacion,
    }));
}

/** Catálogo activo + productos ya vinculados al viaje si quedaron inactivos (para no perder selección al editar). */
export function mergeOpcionesProducto(
  activos: Producto[],
  viaje?: Viaje | null,
): OpcionProducto[] {
  const m = new Map<string, OpcionProducto>();
  for (const p of activos) {
    m.set(p.id, opcionDesdeProducto(p));
  }
  const desdeViaje = viaje?.productosViaje?.length
    ? [...viaje.productosViaje].sort((a, b) => a.orden - b.orden)
    : [];
  for (const row of desdeViaje) {
    const cur = row.producto;
    if (cur?.id && !m.has(cur.id)) {
      m.set(
        cur.id,
        opcionDesdeProducto(
          cur,
          cur.activo ? cur.nombre : `${cur.nombre} (inactivo)`,
        ),
      );
    }
  }
  return [...m.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}
