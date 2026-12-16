import {
  canAccessEmisionFacturasArca,
  canAccessEmisionLiquidoProductoArca,
  canAccessFacturacion,
  tieneModulosConNotificaciones,
} from "@/lib/tenantModules";

/**
 * Subsecciones de "Configuración" (`/configuracion?tab=`), una sola entrada del menú
 * lateral (dic 2026). Antes eran ítems sueltos: Configuración ARCA / Configuración de
 * conceptos / Notificaciones. Cada una aparece con la misma condición que tenía su ítem.
 */
export type SeccionConfiguracion =
  | "arca"
  | "ambiente"
  | "conceptos"
  | "notificaciones";

export function seccionesConfiguracion(modules: string[]): SeccionConfiguracion[] {
  const conArca =
    canAccessEmisionFacturasArca(modules) ||
    canAccessEmisionLiquidoProductoArca(modules);
  const secciones: SeccionConfiguracion[] = [];
  if (conArca) secciones.push("arca", "ambiente");
  // Con ARCA, los conceptos eran una pestaña de ARCA solo con Líquido producto;
  // sin ARCA, una página propia para cualquier empresa con facturación.
  if (
    canAccessEmisionLiquidoProductoArca(modules) ||
    (!conArca && canAccessFacturacion(modules))
  ) {
    secciones.push("conceptos");
  }
  if (tieneModulosConNotificaciones(modules)) secciones.push("notificaciones");
  return secciones;
}

/** Link a una subsección de Configuración. */
export function rutaConfiguracion(seccion: SeccionConfiguracion): string {
  return `/configuracion?tab=${seccion}`;
}
