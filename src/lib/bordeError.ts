/**
 * Clases de un input con el borde en rojo si `error`: saca el `border-black/NN` de la
 * clase base (si quedaran los dos, el color depende del orden del CSS) y suma
 * `border-red-400`. Mismo criterio que `CiudadCombobox`.
 */
export function conBordeError(clase: string, error: boolean | undefined): string {
  if (!error) return clase;
  return `${clase.replace(/\bborder-black\/\d+\b/g, '').replace(/\s+/g, ' ').trim()} border-red-400`;
}

/**
 * Lleva la pantalla al primer campo marcado en rojo (`conBordeError`) y le da el foco si es un
 * campo de texto. Se llama al mostrar "Completá los campos marcados en rojo.": espera a que se
 * dibujen los bordes (y el paso nuevo, si la validación cambió de paso). Si no hay ninguno
 * (ej. un error de servidor), no hace nada.
 */
export function irAlPrimerCampoConError(raiz: ParentNode = document): void {
  window.setTimeout(() => {
    const el = raiz.querySelector<HTMLElement>('.border-red-400');
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
      el.focus({ preventScroll: true });
    }
  }, 80);
}
