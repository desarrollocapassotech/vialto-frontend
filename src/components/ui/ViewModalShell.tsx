import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useLockBodyScroll } from '@/hooks/useLockBodyScroll';
import { modalOverlayClass } from '@/lib/modalLayers';
import type { IdAyuda } from '@/ayuda';
import { AyudaTarjeta } from '@/components/ayuda/AyudaTarjeta';

type ViewModalShellProps = {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  maxWidthClass?: string;
  scrollBody?: boolean;
  /**
   * Modal con formulario: resultado de `useConfirmarDescarte`; se renderiza el
   * diálogo de confirmación. `onClose` y los botones "Cancelar" del footer
   * deben ser `descarte.solicitarCierre`.
   */
  descarte?: { dialogo: ReactNode };
  /** "?" sutil al lado del título que explica cada parte del modal (src/ayuda/guias). */
  ayuda?: IdAyuda;
};

export function ViewModalShell({
  title,
  onClose,
  children,
  footer,
  maxWidthClass = 'sm:max-w-xl',
  scrollBody = false,
  descarte,
  ayuda,
}: ViewModalShellProps) {
  useLockBodyScroll(true);

  const panelClass = [
    'flex w-full min-h-0 flex-col overflow-hidden rounded-t-xl border border-black/10 bg-white shadow-lg sm:rounded',
    scrollBody
      ? 'h-[min(92dvh,100%)] max-h-[92dvh] sm:h-auto sm:max-h-[90vh]'
      : 'max-h-[95dvh] sm:max-h-[90vh]',
    maxWidthClass,
  ].join(' ');

  // El click afuera no cierra: solo ×, los botones del footer o Escape.
  const modal = (
    <div className={modalOverlayClass} role="presentation">
      <div
        role="dialog"
        aria-modal="true"
        className={panelClass}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-black/10 px-4 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-1">
            <h2 className="min-w-0 truncate font-[family-name:var(--font-display)] text-lg tracking-wide sm:text-xl">
              {title}
            </h2>
            {ayuda && <AyudaTarjeta id={ayuda} />}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center text-vialto-steel hover:bg-vialto-mist text-xl leading-none"
          >
            ×
          </button>
        </div>

        <div
          className={[
            'min-h-0 px-4 py-5 sm:px-6',
            scrollBody ? 'flex-1 overflow-y-auto overscroll-contain' : 'overflow-y-auto',
          ].join(' ')}
        >
          {children}
        </div>

        {footer && (
          <div className="flex shrink-0 flex-col gap-2 border-t border-black/10 bg-white px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:flex-wrap sm:items-center sm:justify-end sm:px-6 [&_button]:w-full sm:[&_button]:w-auto [&_a]:flex [&_a]:w-full [&_a]:justify-center sm:[&_a]:w-auto">
            {footer}
          </div>
        )}
      </div>
      {descarte?.dialogo}
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}

export const viewModalGridClass = 'grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2';

export const viewModalBtnGhost =
  'inline-flex min-h-11 items-center justify-center px-3 text-xs uppercase tracking-wider border border-black/20 bg-white hover:bg-vialto-mist';

/** Acción destructiva (Eliminar, Anular): mismo alto que los otros botones del pie. */
export const viewModalBtnDanger =
  'inline-flex min-h-11 items-center justify-center gap-1.5 px-3 text-xs uppercase tracking-wider border border-red-300 bg-white text-red-700 hover:bg-red-50 disabled:opacity-50';

export const viewModalBtnPrimary =
  'inline-flex min-h-11 items-center justify-center px-3 text-xs uppercase tracking-wider bg-vialto-charcoal text-white hover:bg-vialto-graphite disabled:bg-gray-300 disabled:text-gray-500';
