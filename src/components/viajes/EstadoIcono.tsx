import type { LucideIcon } from 'lucide-react';

type Props = {
  icon: LucideIcon;
  /**
   * Clases de color (borde/fondo/texto). Criterio único de la columna Etapa (dic 2026):
   * gris = falta, ámbar = a medio camino, verde = hecho (verde lleno = terminado del todo,
   * ej. cobrado), rojo = problema. Sin símbolos superpuestos: el detalle va en el tooltip.
   */
  colorClass: string;
  /** Texto completo del estado; se muestra como tooltip. */
  title: string;
  onClick?: () => void;
  disabled?: boolean;
};

/**
 * Ícono de estado compacto para una celda de una sola línea: ícono principal con el
 * color del estado. Clickeable si se pasa `onClick`.
 */
export function EstadoIcono({ icon: Icon, colorClass, title, onClick, disabled }: Props) {
  const contenido = <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden />;
  const clase = `relative inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border ${colorClass}`;

  if (!onClick) {
    return (
      <span className={clase} title={title} aria-label={title} role="img">
        {contenido}
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={title}
      className={`${clase} cursor-pointer hover:brightness-95 disabled:cursor-wait disabled:opacity-60`}
    >
      {contenido}
    </button>
  );
}
