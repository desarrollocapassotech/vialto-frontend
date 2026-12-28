import type { ProveedorTipo, Transportista } from "@/types/api";
import type { TransportistaLabels } from "@/lib/transportistaLabel";

/**
 * Tipos de proveedor. Espejo de `vialto-backend/src/shared/util/proveedor-tipo.ts`.
 *
 * `GET /api/transportistas` sin `tipo` devuelve solo transportistas (Choferes y
 * Vehículos); con `tipo=flete` devuelve transportistas e intermediarios (Viajes y
 * Liquidaciones sin ARCA); Base de datos y Cuenta corriente piden `tipo=todos`.
 */
export const PROVEEDOR_TIPOS: readonly ProveedorTipo[] = [
  "transportista",
  "intermediario",
  "taller",
  "otro",
];

/** Tipos de proveedor habilitados para asignar viajes y liquidar fletes (empresas sin ARCA). */
export const PROVEEDOR_TIPOS_FLETE: readonly ProveedorTipo[] = [
  "transportista",
  "intermediario",
];

export function esProveedorFlete(tipo: ProveedorTipo | null | undefined): boolean {
  return tipo === "transportista" || tipo === "intermediario";
}

/** "Transportista" sale del label de la empresa (ej. "Fletero"). */
export function proveedorTipoLabel(tipo: ProveedorTipo, labels: TransportistaLabels): string {
  if (tipo === "transportista") return labels.singular;
  if (tipo === "intermediario") return "Intermediario";
  if (tipo === "taller") return "Taller";
  return "Otro";
}

export function proveedorTipoOpciones(labels: TransportistaLabels) {
  return PROVEEDOR_TIPOS.map((id) => ({ id, label: proveedorTipoLabel(id, labels) }));
}

/** Lo que se muestra como tipo de un proveedor: la categoría propia si es "otro" con nombre. */
export function etiquetaTipoProveedor(
  p: Pick<Transportista, "tipo" | "categoria">,
  labels: TransportistaLabels,
): string {
  if (p.tipo === "otro" && p.categoria?.trim()) return p.categoria.trim();
  return proveedorTipoLabel(p.tipo ?? "transportista", labels);
}

/** Tipo elegido en el selector: el tipo de fondo y, si es "otro", su nombre. */
export type TipoProveedorElegido = { tipo: ProveedorTipo; categoria: string };

/**
 * Valor del `<select>` de tipo: `transportista`, `intermediario`, `taller`, `cat:<nombre>`
 * (tipo propio ya usado) o `nuevo` (escribir uno). Un "otro" sin nombre no tiene opción
 * propia: muestra el campo para escribirlo.
 */
export function valorSelectTipo(t: TipoProveedorElegido, categorias: string[], nuevo: boolean): string {
  if (t.tipo !== "otro") return t.tipo;
  if (nuevo) return "nuevo";
  const c = t.categoria.trim();
  return c && categorias.includes(c) ? `cat:${c}` : "nuevo";
}

/** Opciones del filtro de tipo del listado (tipos + categorías propias). */
export function opcionesFiltroTipo(
  labels: TransportistaLabels,
  categorias: string[],
  incluirIntermediario = true,
) {
  return [
    { id: "transportista", label: proveedorTipoLabel("transportista", labels) },
    ...(incluirIntermediario ? [{ id: "intermediario", label: "Intermediario" }] : []),
    { id: "taller", label: "Taller" },
    ...categorias.map((c) => ({ id: `cat:${c}`, label: c })),
  ];
}

/** Para qué se usa cada tipo (texto de ayuda debajo del selector de tipo). */
export const AYUDA_TIPO: Record<ProveedorTipo, string> = {
  transportista: "Se puede asignar a viajes, choferes y vehículos, y liquidarle fletes.",
  intermediario: "Se puede asignar a viajes y liquidarle fletes.",
  taller: "Se puede elegir en las órdenes de trabajo de Mantenimiento.",
  otro: "Cualquier otro proveedor, para llevar su cuenta corriente.",
};

/** Query de los listados que tienen que traer todos los tipos. */
export const QUERY_TODOS_LOS_PROVEEDORES = "tipo=todos";

/** Query para traer proveedores habilitados para fletes (transportistas + intermediarios). */
export const QUERY_PROVEEDORES_FLETE = "tipo=flete";

/**
 * Opciones para un selector: solo los activos, más el que ya está elegido (aunque esté
 * desactivado) para que no quede en blanco al editar un registro viejo.
 */
export function proveedoresActivos<T extends Pick<Transportista, "id" | "activo">>(
  lista: T[],
  seleccionadoId?: string | null,
): T[] {
  return lista.filter((p) => p.activo !== false || (!!seleccionadoId && p.id === seleccionadoId));
}
