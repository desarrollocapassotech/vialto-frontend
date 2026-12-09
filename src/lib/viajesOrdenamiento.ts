import type { Viaje } from "@/types/api";
import { etiquetaCargaGrilla } from "@/lib/productosViaje";
import {
  etiquetaEscaneado,
  etiquetaRemitoFisico,
} from "@/components/viajes/ViajeDatosRemitoFieldset";
import {
  etiquetaDirOrden,
  ordenarPorClaves,
  type TipoOrden,
  type ValorOrden,
} from "@/lib/ordenListado";

const TZ_LISTADOS_AR = "America/Argentina/Buenos_Aires";

function fechaSortKeyArgentina(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d
    .toLocaleString("sv-SE", {
      timeZone: TZ_LISTADOS_AR,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    })
    .replace(" ", "T");
}

function compareNullableFechaAr(
  aIso: string | null | undefined,
  bIso: string | null | undefined,
  dir: ViajeSortDir,
  tieBreak: () => number,
): number {
  const keyA = fechaSortKeyArgentina(aIso);
  const keyB = fechaSortKeyArgentina(bIso);
  if (keyA == null && keyB == null) return tieBreak();
  if (keyA == null) return 1;
  if (keyB == null) return -1;
  if (keyA === keyB) return tieBreak();
  const mult = dir === "asc" ? 1 : -1;
  return keyA < keyB ? -mult : mult;
}

/** Facturación y liquidación en orden del circuito (espejo del backend, `viajes-paginated-query.util.ts`). */
const FACTURACION_ORDEN: Record<string, string> = {
  sin_facturar: "1",
  borrador: "2",
  esperando_afip: "3",
  facturado: "4",
  cobrado: "5",
  error_afip: "6",
  anulado: "7",
};

const LIQUIDACION_ORDEN: Record<string, string> = {
  sin_liquidar: "1",
  borrador: "2",
  esperando_afip: "3",
  liquidado: "4",
  error_afip: "5",
  anulado: "6",
};

const ETAPA_ORDEN: Record<string, string> = {
  pendiente: "1",
  en_curso: "2",
  finalizado: "3",
  cancelado: "4",
};

/** Mismas claves que `findAllPaginatedOrdenTexto` del backend. */
function clavesOrdenColumna(
  v: Viaje,
  sortBy: ViajeSortFieldColumna,
): ValorOrden[] {
  switch (sortBy) {
    case "id_sistema":
      return [String(v.numero ?? "")];
    case "id_propio_1":
      return [v.numeroIdentificacionPersonalizado];
    case "id_propio_2":
      return [v.idPropio2];
    case "cliente":
      return [v.cliente?.nombre];
    case "transporte":
      return [v.transportistaId ? v.transportista?.nombre : "Flota propia"];
    case "chofer":
      return [v.chofer?.nombre];
    case "origen_destino": {
      const primerDestino = [...(v.destinosViaje ?? [])].sort(
        (x, y) => x.orden - y.orden,
      )[0]?.etiqueta;
      return [v.origen, v.destino ?? primerDestino];
    }
    case "productos": {
      const primero = [...(v.productosViaje ?? [])].sort(
        (x, y) => x.orden - y.orden,
      )[0];
      return [primero ? etiquetaCargaGrilla(primero) : null];
    }
    case "numero_contenedor":
      return [v.numeroContenedor];
    case "despacho":
      return [v.despacho];
    case "numero_remito":
      return [v.numeroRemito];
    case "remito_fisico":
      return [etiquetaRemitoFisico(v.remitoFisico)];
    case "escaneado":
      return [etiquetaEscaneado(v.escaneado)];
    case "etapa": {
      const e = v.etapa?.trim().toLowerCase();
      return [e ? (ETAPA_ORDEN[e] ?? `9${e}`) : null];
    }
    case "facturacion": {
      const e = v.facturacionEstado?.trim().toLowerCase();
      return [e ? (FACTURACION_ORDEN[e] ?? `9${e}`) : null];
    }
    case "liquidacion": {
      const e = v.liquidacionEstado?.trim().toLowerCase();
      return [e ? (LIQUIDACION_ORDEN[e] ?? `9${e}`) : null];
    }
    case "observaciones":
      return [v.observaciones];
  }
}

/** Ordena en cliente con la misma lógica que el backend (filtro pago transportista). */
export function sortViajesListado(
  items: Viaje[],
  sortBy: ViajeSortField,
  sortDir: ViajeSortDir,
): Viaje[] {
  const tie = (a: Viaje, b: Viaje) => a.id.localeCompare(b.id);
  if (esViajeSortColumna(sortBy)) {
    return ordenarPorClaves(items, (v) => clavesOrdenColumna(v, sortBy), sortDir);
  }
  return [...items].sort((a, b) => {
    switch (sortBy) {
      case "fecha_creacion":
        // NOTA: Asumo que la propiedad en el objeto Viaje es createdAt (o la que corresponda en tu API)
        // Si se llama distinto (ej. fechaCreacion), cambialo acá abajo:
        return compareNullableFechaAr(
          (a as any).createdAt,
          (b as any).createdAt,
          sortDir,
          () => tie(a, b),
        );
      case "fecha_carga":
        return compareNullableFechaAr(a.fechaCarga, b.fechaCarga, sortDir, () =>
          tie(a, b),
        );
      case "fecha_descarga":
        return compareNullableFechaAr(
          a.fechaDescarga,
          b.fechaDescarga,
          sortDir,
          () => tie(a, b),
        );
      default:
        return tie(a, b);
    }
  });
}

export const VIAJE_SORT_FIELDS = [
  "fecha_creacion", // <-- NUEVO CAMPO
  "fecha_carga",
  "fecha_descarga",
] as const;

/**
 * Orden por columna de la grilla (click en el encabezado). Lo ordena el backend
 * sobre todos los viajes; espejo de `VIAJES_SORT_FIELDS_TEXTO` del backend.
 */
export const VIAJE_SORT_FIELDS_COLUMNA = [
  "id_sistema",
  "id_propio_1",
  "id_propio_2",
  "cliente",
  "transporte",
  "chofer",
  "origen_destino",
  "productos",
  "numero_contenedor",
  "despacho",
  "numero_remito",
  "remito_fisico",
  "escaneado",
  "etapa",
  "facturacion",
  "liquidacion",
  "observaciones",
] as const;

export type ViajeSortFieldColumna = (typeof VIAJE_SORT_FIELDS_COLUMNA)[number];
export type ViajeSortField =
  | (typeof VIAJE_SORT_FIELDS)[number]
  | ViajeSortFieldColumna;
export type ViajeSortDir = "asc" | "desc";

export function esViajeSortColumna(
  field: ViajeSortField,
): field is ViajeSortFieldColumna {
  return (VIAJE_SORT_FIELDS_COLUMNA as readonly string[]).includes(field);
}

// <-- DEFAULT ACTUALIZADO A FECHA CREACION Y DESCENDENTE
export const VIAJE_SORT_DEFAULT: {
  sortBy: ViajeSortField;
  sortDir: ViajeSortDir;
} = {
  sortBy: "fecha_creacion",
  sortDir: "desc",
};

export const VIAJE_SORT_LABELS: Record<ViajeSortField, string> = {
  fecha_creacion: "Fecha de creación", // <-- ETIQUETA NUEVA
  fecha_carga: "Fecha de carga",
  fecha_descarga: "Fecha de descarga",
  // Etiquetas por defecto; la grilla pasa las de la empresa (ID propio, Producto).
  id_sistema: "ID",
  id_propio_1: "ID propio",
  id_propio_2: "ID propio 2",
  cliente: "Cliente",
  transporte: "Transporte",
  chofer: "Chofer",
  origen_destino: "Origen — Destino",
  productos: "Productos",
  numero_contenedor: "Contenedor",
  despacho: "Despacho",
  numero_remito: "N° de remito",
  remito_fisico: "Remito físico",
  escaneado: "Escaneado",
  etapa: "Etapa",
  facturacion: "Factura",
  liquidacion: "Liquidación",
  observaciones: "Observaciones",
};

/** Tipo de dato de cada orden (tooltip del título y etiqueta del menú). */
export function tipoOrdenViaje(field: ViajeSortField): TipoOrden {
  if (esCampoFecha(field)) return "fecha";
  if (field === "id_sistema" || field === "id_propio_1" || field === "id_propio_2") {
    return "numero";
  }
  return "texto";
}

export function etiquetaViajeOrdenamiento(
  sortBy: ViajeSortField,
  sortDir: ViajeSortDir,
  base: string = VIAJE_SORT_LABELS[sortBy],
): string {
  return `${base} (${etiquetaDirOrden(tipoOrdenViaje(sortBy), sortDir)})`;
}

function esCampoFecha(field: ViajeSortField): boolean {
  return (
    field === "fecha_creacion" ||
    field === "fecha_carga" ||
    field === "fecha_descarga"
  );
}

export function etiquetaDirDesc(field: ViajeSortField): string {
  return esCampoFecha(field) ? "De nueva a vieja" : "Mayor primero";
}

export function etiquetaDirAsc(field: ViajeSortField): string {
  return esCampoFecha(field) ? "De vieja a nueva" : "Menor primero";
}

/** `sortBy` guardado/recibido validado (un valor desconocido cae al orden por defecto). */
export function parseViajeSortField(raw: unknown): ViajeSortField {
  const todos: readonly string[] = [...VIAJE_SORT_FIELDS, ...VIAJE_SORT_FIELDS_COLUMNA];
  return typeof raw === "string" && todos.includes(raw)
    ? (raw as ViajeSortField)
    : VIAJE_SORT_DEFAULT.sortBy;
}

export function appendViajeSortQuery(
  params: URLSearchParams,
  sortBy: ViajeSortField,
  sortDir: ViajeSortDir,
): void {
  params.set("sortBy", sortBy);
  params.set("sortDir", sortDir);
}
