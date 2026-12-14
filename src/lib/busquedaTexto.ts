/** Sin mayúsculas ni acentos, para comparar lo que se escribe en un buscador. */
export function normalizarBusqueda(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/**
 * Buscador general en el navegador (`BuscadorListado`): cada palabra tiene que
 * aparecer en alguno de los textos de la fila. Sin texto buscado, todo coincide.
 */
export function coincideBusqueda(q: string, textos: (string | number | null | undefined)[]): boolean {
  const palabras = normalizarBusqueda(q).trim().split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return true;
  const campos = textos.filter((t) => t != null && t !== '').map((t) => normalizarBusqueda(String(t)));
  return palabras.every((p) => campos.some((c) => c.includes(p)));
}
