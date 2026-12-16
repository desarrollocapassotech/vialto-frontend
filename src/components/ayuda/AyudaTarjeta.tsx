import { CircleHelp } from 'lucide-react';
import { AYUDAS, type IdAyuda } from '@/ayuda';
import { abrirAyuda } from '@/ayuda/estado';
import { BreadcrumbAyuda } from '@/hooks/useBreadcrumbOverride';

/**
 * El "?" de ayuda (igual que en Faktia): muy sutil, al lado de un título. Al tocarlo marca una por una
 * las partes de esa pantalla, bloque o modal y explica qué es y qué hace cada una. Los textos están en
 * src/ayuda/guias; lo que no está a la vista (por módulos, permisos o falta de datos) no se explica.
 *
 * - `alcance="pantalla"` (por defecto): explica lo que está en la pantalla, o en el modal si está adentro de uno.
 * - `alcance="bloque"`: solo lo que está dentro del bloque del título (la `section`/`article` más cercana).
 */
export function AyudaTarjeta({ id, alcance = 'pantalla', className = '' }: { id: IdAyuda; alcance?: 'pantalla' | 'bloque'; className?: string }) {
  function abrir(el: HTMLElement) {
    const raiz =
      (alcance === 'bloque' ? el.closest<HTMLElement>('[data-ayuda-bloque], section, article') : null) ??
      el.closest<HTMLElement>('[role="dialog"], [data-ayuda-raiz]') ??
      document.querySelector<HTMLElement>('main');
    if (raiz) abrirAyuda(AYUDAS[id], raiz);
  }
  return (
    // No es un <button>: dentro de un <fieldset disabled> o de un <label> quedaría apagado o tomaría el click.
    <span
      role="button"
      tabIndex={0}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        abrir(e.currentTarget);
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        e.stopPropagation();
        abrir(e.currentTarget);
      }}
      aria-label="Ayuda"
      title="Ayuda"
      data-ayuda
      className={`relative inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded align-middle font-sans text-vialto-steel opacity-45 transition-opacity before:absolute before:-inset-2 before:content-[''] hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vialto-fire/40 ${className}`}
    >
      <CircleHelp className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden />
    </span>
  );
}

/**
 * La ayuda de una página (dic 2026): en vez del "?" al lado del título, un "? ¿Cómo se usa?" sutil arriba,
 * en la línea del breadcrumb. Se pone en cualquier lugar de la página (va por portal). Los modales y los
 * pasos dentro de un modal siguen con `AyudaTarjeta`.
 */
export function AyudaPagina({ id }: { id: IdAyuda }) {
  return (
    <BreadcrumbAyuda>
      <button
        type="button"
        onClick={() => {
          const raiz = document.querySelector<HTMLElement>('main');
          if (raiz) abrirAyuda(AYUDAS[id], raiz);
        }}
        title="Ver qué es y qué hace cada parte de esta pantalla"
        data-ayuda
        className="inline-flex items-center gap-1 rounded text-sm text-vialto-steel opacity-60 transition-opacity hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vialto-fire/40"
      >
        <CircleHelp className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden />
        <span className="whitespace-nowrap">¿Cómo se usa?</span>
      </button>
    </BreadcrumbAyuda>
  );
}
