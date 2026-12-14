import { labelModulo } from '@/lib/platformLabels';

export type TenantModuleCard = {
  code: string;
  title: string;
  description: string;
  route?: string;
};

const MODULE_DESCRIPTIONS: Record<string, string> = {
  viajes: 'Planificación y seguimiento operativo de viajes.',
  facturacion: 'Gestión de emisión y control de cobranzas.',
  'cuenta-corriente': 'Seguimiento de saldo y movimientos por cliente.',
  stock: 'Control de inventario y movimientos de carga.',
  combustible: 'Registro de cargas y control de consumo.',
  mantenimiento: 'Servicios de flota y alertas operativas.',
};

const MODULE_ROUTES: Record<string, string> = {
  viajes: '/viajes',
  facturacion: '/facturacion',
  'cuenta-corriente': '/cuenta-corriente',
};

export function toTenantModuleCards(modules: string[]): TenantModuleCard[] {
  const unique = Array.from(new Set(modules.map((m) => m.toLowerCase())));
  return unique.map((code) => ({
    code,
    title: labelModulo(code),
    description:
      MODULE_DESCRIPTIONS[code] ?? 'Módulo habilitado para esta empresa.',
    route: MODULE_ROUTES[code],
  }));
}

export function canAccessViajes(modules: string[]): boolean {
  return modules.some((m) => m.toLowerCase() === 'viajes');
}

export const MODULOS_FACTURACION = [
  'facturacion',
  'emision-facturas-arca',
] as const;

export function canAccessFacturacion(modules: readonly string[]): boolean {
  return modules.some((m) => m.toLowerCase() === 'facturacion');
}

export function canAccessLiquidaciones(modules: string[]): boolean {
  return modules.some((m) => m.toLowerCase() === 'liquidaciones');
}

export function canAccessCuentaCorriente(modules: string[]): boolean {
  return modules.some((m) => m.toLowerCase() === 'cuenta-corriente');
}

/**
 * La empresa tiene forma de registrar que una factura se cobró: Cuenta corriente (cobros
 * imputados) o "Marcar como cobrada" (switch de superadmin). Sin ninguna de las dos no se
 * muestran cobro ni vencimiento de facturas (dic 2026): toda factura pasada de fecha
 * quedaría "Vencida" para siempre sin forma de resolverlo.
 */
export function seguimientoCobroFacturas(
  tenant: { modules?: readonly string[] | null; marcarCobradaHabilitada?: boolean } | null | undefined,
): boolean {
  if (!tenant) return false;
  return (
    tenant.marcarCobradaHabilitada === true ||
    (tenant.modules ?? []).some((m) => m.toLowerCase() === 'cuenta-corriente')
  );
}

export function canAccessStock(modules: string[]): boolean {
  return modules.some((m) => m.toLowerCase() === 'stock');
}

export function canAccessEmisionFacturasArca(modules: readonly string[]): boolean {
  return modules.some((m) => m.toLowerCase() === 'emision-facturas-arca');
}

/** Empresa con el módulo Facturación habilitado (manual o emisión ARCA). */
export function canAccessModuloFacturacion(modules: readonly string[]): boolean {
  return canAccessFacturacion(modules) || canAccessEmisionFacturasArca(modules);
}

export function canAccessEmisionLiquidoProductoArca(modules: string[]): boolean {
  return modules.some((m) => m.toLowerCase() === 'emision-liquido-producto-arca');
}

/**
 * Cuenta corriente: con Facturación (manual o ARCA) las ventas nacen solo de las facturas,
 * así que no se ofrece "Nueva venta". Espejo de `assertCargoManualPermitido` del backend.
 */
export function ventasNacenDeFacturas(modules: readonly string[]): boolean {
  return canAccessModuloFacturacion(modules);
}

/** Cuenta corriente: con Liquidaciones (manual o ARCA) las compras nacen solo de las liquidaciones. */
export function comprasNacenDeLiquidaciones(modules: string[]): boolean {
  return canAccessLiquidaciones(modules) || canAccessEmisionLiquidoProductoArca(modules);
}

export function canAccessCombustible(modules: string[]): boolean {
  return modules.some((m) => m.toLowerCase() === 'combustible');
}

export function canAccessMantenimiento(modules: string[]): boolean {
  return modules.some((m) => m.toLowerCase() === 'mantenimiento');
}

/**
 * Planes de Mantenimiento (y con ellos vencimientos, panel y avisos), switch de superadmin
 * `Tenant.mantenimientoPlanesHabilitados`, prendido por defecto. Apagado: solo órdenes de trabajo.
 */
export function planesMantenimientoHabilitados(tenant: { mantenimientoPlanesHabilitados?: boolean } | null | undefined): boolean {
  return tenant?.mantenimientoPlanesHabilitados !== false;
}

/**
 * Módulos que tienen al menos un tipo de notificación. Espejo de los `requiereModulo` de
 * `NOTIFICACIONES_CATALOG` en el backend (`notificaciones-catalog.ts`): si se suma un tipo
 * de notificación para un módulo nuevo, agregarlo también acá.
 */
const MODULOS_CON_NOTIFICACIONES = [
  'facturacion',
  'cuenta-corriente',
  'combustible',
  'mantenimiento',
  'emision-liquido-producto-arca',
];

export function tieneModulosConNotificaciones(modules: string[]): boolean {
  return modules.some((m) => MODULOS_CON_NOTIFICACIONES.includes(m.toLowerCase()));
}
