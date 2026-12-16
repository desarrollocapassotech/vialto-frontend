import { AYUDAS_FINANZAS } from './guias/finanzas';
import { AYUDAS_MAESTROS } from './guias/maestros';
import { AYUDAS_STOCK } from './guias/stock';
import { AYUDAS_VIAJES } from './guias/viajes';
import type { Ayuda } from './tipos';

/** Todas las ayudas del "?", por id. Cada `<AyudaTarjeta id>` apunta a una de estas. */
export const AYUDAS = {
  ...AYUDAS_VIAJES,
  ...AYUDAS_FINANZAS,
  ...AYUDAS_STOCK,
  ...AYUDAS_MAESTROS,
} satisfies Record<string, Ayuda>;

export type IdAyuda = keyof typeof AYUDAS;
