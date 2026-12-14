/**
 * Clases compartidas con listados de productos, viajes y facturación (tabla + envoltorio).
 */
export const pageTitleClass =
  'font-[family-name:var(--font-display)] text-3xl sm:text-4xl tracking-wide';

export const listadoDatosWrapperClass =
  'rounded border border-black/5 bg-white';

export const listadoCardListClass = 'flex flex-col gap-3 p-3 lg:hidden';

export const listadoCardClass =
  'rounded-lg border border-black/8 bg-vialto-mist/40 p-4';

export const listadoCardPrimaryClass =
  'mb-3 border-b border-black/10 pb-3 font-medium text-base text-vialto-charcoal';

export const listadoCardFieldLabelClass =
  'font-[family-name:var(--font-ui)] text-[10px] uppercase tracking-[0.14em] text-vialto-steel';

export const listadoCardFieldValueClass = 'min-w-0 break-words text-sm text-vialto-charcoal';

export const listadoCardActionsClass =
  'mt-4 flex flex-wrap justify-end gap-2 border-t border-black/10 pt-3';

export const listadoTablaWrapperClass =
  'overflow-x-auto rounded border border-black/5 bg-white [-webkit-overflow-scrolling:touch]';

export const listadoTablaClass = 'w-full border-collapse text-left text-sm';

export const listadoTablaTheadClass = '[&_th]:border-b [&_th]:border-black/10';

export const listadoTablaTbodyClass = '[&_td]:border-b [&_td]:border-black/5';

export const listadoTablaHeadRowClass =
  'bg-vialto-mist font-[family-name:var(--font-ui)] text-[13px] uppercase tracking-[0.08em] text-vialto-fire';

// `group/fila`: la celda fija de acciones copia el hover de la fila (ver `listadoTablaFijaDerTdClass`).
export const listadoTablaBodyRowClass = 'group/fila hover:bg-vialto-mist';

/**
 * Columna de acciones fija a la derecha (dic 2026): con muchas columnas, los botones quedan
 * siempre a la vista sin mover la grilla de costado. Fondo propio (si no, se ve lo que pasa
 * por debajo) y una sombra suave que marca el borde.
 */
export const listadoTablaFijaDerThClass =
  'sticky right-0 z-[1] bg-vialto-mist shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.18)]';
export const listadoTablaFijaDerTdClass =
  'sticky right-0 z-[1] bg-white group-hover/fila:bg-vialto-mist shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.18)]';

export const listadoTablaThClass = 'px-3 py-2.5';

/** Filas compactas: el alto mínimo (h-8) es el mismo que el de los botones de acciones. */
export const listadoTablaTdClass = 'h-8 px-3 py-1 text-vialto-charcoal';

/**
 * Celda de acciones (botones h-8): sin padding vertical, así una fila con acciones no
 * queda más alta que una sin acciones. Sumar `text-right` si corresponde.
 */
export const listadoTablaAccionesTdClass = 'px-3 py-0 align-middle';

export const listadoTablaEmptyCellClass = 'px-4 py-8 text-vialto-steel';

/** Oculta columna en mobile (<768px). */
export const listadoColHideMobile = 'hidden md:table-cell';

/** Oculta columna en mobile y tablet (<1024px). */
export const listadoColHideUntilLg = 'hidden lg:table-cell';

/**
 * Botón de texto. No usar para la columna de acciones de una grilla: ahí van íconos con
 * `AccionesFila` (`rowActions` de `ListadoDatos`), ver CLAUDE.md.
 */
export const listadoTablaAccionClass =
  'inline-flex min-h-11 min-w-11 items-center justify-center text-xs uppercase tracking-wider px-3 py-2 border border-black/20 hover:bg-vialto-mist md:min-h-0 md:min-w-0 md:px-2 md:py-1';

/** @deprecated Usar listadoTablaAccionClass para acciones en tablas. */
export const listadoTablaLinkClass =
  'text-xs uppercase tracking-wider text-vialto-fire hover:underline font-[family-name:var(--font-ui)]';
