// Cómo encuentra la ayuda cada parte de la pantalla: por el texto que ve el usuario (el título,
// la etiqueta del campo, el texto o el tooltip del botón). Así las pantallas no necesitan marcas propias.
// Si se cambia un texto de la UI, hay que cambiarlo también en su ayuda (src/ayuda/guias).

/** Busca un elemento visible dentro de `raiz` (la pantalla, el bloque o el modal abierto). */
export type Localizador = (raiz: ParentNode) => HTMLElement | null;

const normalizar = (t: string | null | undefined) => (t ?? '').replace(/\s+/g, ' ').trim().toLowerCase();

/**
 * Se ve de verdad: ocupa lugar, y no está en un menú cerrado ni es texto solo para lectores de pantalla.
 * Tampoco cuenta lo que está en un `[data-ayuda-fuera]` (el aviso de la prueba gratis, la ruta de
 * navegación) ni el propio "?" de la ayuda.
 */
export function seVe(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect();
  return (
    r.width > 4 &&
    r.height > 4 &&
    !el.closest('[inert], [data-ayuda-fuera], [data-ayuda]') &&
    getComputedStyle(el).visibility !== 'hidden'
  );
}

function buscar(raiz: ParentNode, selector: string, cumple: (el: HTMLElement) => boolean = () => true): HTMLElement | null {
  return Array.from(raiz.querySelectorAll<HTMLElement>(selector)).find((el) => cumple(el) && seVe(el)) ?? null;
}

const empieza = (texto: string | null | undefined, con: string) => {
  const t = normalizar(texto);
  return t.length > 0 && t.startsWith(normalizar(con));
};

/** El título que se ve (h1, h2, h3, h4). */
export const titulo =
  (texto: string): Localizador =>
  (raiz) =>
    buscar(raiz, 'h1, h2, h3, h4', (el) => empieza(el.textContent, texto));

/** El bloque (tarjeta, panel) cuyo título empieza con ese texto: el contenedor del título. */
export const bloque =
  (texto: string): Localizador =>
  (raiz) => {
    const t = titulo(texto)(raiz);
    if (!t) return null;
    const seccion = t.closest<HTMLElement>('section, article, fieldset');
    if (seccion && raiz instanceof Node && raiz.contains(seccion) && seccion !== raiz) return seccion;
    // El título suele estar en un encabezado (título + botones): se sube un nivel más.
    const padre = t.parentElement;
    const abuelo = padre?.parentElement;
    return abuelo && abuelo.children.length > 1 && padre!.children.length <= 3 ? abuelo : padre ?? t;
  };

/** El campo de un formulario, por su etiqueta (label, legend o el texto de arriba). */
export const campo =
  (etiqueta: string): Localizador =>
  (raiz) =>
    buscar(raiz, 'label, legend', (el) => empieza(el.textContent, etiqueta)) ??
    buscar(raiz, 'input, select, textarea', (el) => empieza(el.getAttribute('placeholder'), etiqueta) || empieza(el.getAttribute('aria-label'), etiqueta));

/** Un botón o link, por su texto, su nombre para lectores de pantalla o su tooltip. */
export const boton =
  (texto: string): Localizador =>
  (raiz) =>
    buscar(
      raiz,
      'button, a, [role="button"], [role="tab"]',
      (el) =>
        empieza(el.textContent, texto) ||
        empieza(el.getAttribute('aria-label'), texto) ||
        empieza(el.getAttribute('title'), texto) ||
        empieza(el.getAttribute('data-tooltip'), texto),
    );

/** Lo que tenga ese nombre para lectores de pantalla (buscadores, selectores, grupos). */
export const nombrado =
  (nombre: string): Localizador =>
  (raiz) =>
    buscar(raiz, '[aria-label]', (el) => empieza(el.getAttribute('aria-label'), nombre));

/** Un buscador u otro campo, por el texto gris de adentro. */
export const buscador =
  (placeholder: string): Localizador =>
  (raiz) =>
    buscar(raiz, 'input, textarea', (el) => empieza(el.getAttribute('placeholder'), placeholder));

/** Cualquier elemento chico con ese texto (una etiqueta, un número de resumen). */
export const texto =
  (t: string): Localizador =>
  (raiz) => {
    const candidatos = Array.from(raiz.querySelectorAll<HTMLElement>('span, p, dt, th, div, strong, li')).filter(
      (el) => empieza(el.textContent, t) && seVe(el),
    );
    // El más chico que lo contiene: el que no tiene otro candidato adentro.
    return candidatos.find((el) => !candidatos.some((o) => o !== el && el.contains(o))) ?? null;
  };

export const css =
  (selector: string): Localizador =>
  (raiz) =>
    buscar(raiz, selector);

/** `loc`, buscado solo dentro de lo que encuentre `donde`. */
export const dentroDe =
  (donde: Localizador, loc: Localizador): Localizador =>
  (raiz) => {
    const caja = donde(raiz);
    return caja && loc(caja);
  };

/** El primero que se vea (ej.: la tabla en escritorio o las tarjetas en celular). */
export const primero =
  (...locs: Localizador[]): Localizador =>
  (raiz) => {
    for (const loc of locs) {
      const el = loc(raiz);
      if (el) return el;
    }
    return null;
  };

/** El elemento que contiene a otro (ej.: la fila donde está un buscador). */
export const contenedorDe =
  (loc: Localizador): Localizador =>
  (raiz) =>
    loc(raiz)?.parentElement ?? null;

/** La grilla de la pantalla: la tabla en escritorio o la lista de tarjetas en celular. */
export const tabla: Localizador = primero(css('table'), contenedorDe(css('article')));
