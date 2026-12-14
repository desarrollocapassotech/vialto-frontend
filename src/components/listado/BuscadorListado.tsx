import { Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type Props = {
  /** Texto aplicado (el que se está buscando). Si cambia desde afuera (ej. "Limpiar filtros"), la caja lo copia. */
  valor: string;
  /** Se llama un momento después de dejar de escribir (o al borrar con la ✕ / Enter). */
  onBuscar: (texto: string) => void;
  placeholder: string;
  disabled?: boolean;
  className?: string;
};

const ESPERA_MS = 400;

/**
 * Buscador general de un listado (dic 2026, QA para usuarios no digitales): una caja siempre a
 * la vista para encontrar un registro escribiendo cualquier dato que se ve en la fila, sin abrir
 * el embudo de cada columna. Busca solo al dejar de escribir (no hace falta Enter).
 */
export function BuscadorListado({ valor, onBuscar, placeholder, disabled, className = "" }: Props) {
  const [texto, setTexto] = useState(valor);
  const ultimoAplicado = useRef(valor);
  const onBuscarRef = useRef(onBuscar);
  onBuscarRef.current = onBuscar;

  // Cambio desde afuera (Limpiar filtros, filtro guardado al recargar).
  useEffect(() => {
    if (valor !== ultimoAplicado.current) {
      ultimoAplicado.current = valor;
      setTexto(valor);
    }
  }, [valor]);

  useEffect(() => {
    const limpio = texto.trim();
    if (limpio === ultimoAplicado.current.trim()) return;
    const t = window.setTimeout(() => {
      ultimoAplicado.current = limpio;
      onBuscarRef.current(limpio);
    }, ESPERA_MS);
    return () => window.clearTimeout(t);
  }, [texto]);

  function aplicarYa(nuevo: string) {
    setTexto(nuevo);
    ultimoAplicado.current = nuevo.trim();
    onBuscarRef.current(nuevo.trim());
  }

  return (
    <div className={`relative ${className}`}>
      <Search
        className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-vialto-steel"
        aria-hidden
      />
      <input
        type="search"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") aplicarYa(texto);
          if (e.key === "Escape" && texto) aplicarYa("");
        }}
        placeholder={placeholder}
        aria-label={placeholder}
        disabled={disabled && !texto}
        // Sin la ✕ nativa del navegador: usamos la propia, igual en todos.
        className={`h-9 w-full border bg-white pl-8 pr-8 text-sm text-vialto-charcoal placeholder:text-vialto-steel/70 focus:border-vialto-fire focus:outline-none [&::-webkit-search-cancel-button]:hidden ${
          texto.trim() ? "border-vialto-fire" : "border-black/15"
        }`}
      />
      {texto ? (
        <button
          type="button"
          onClick={() => aplicarYa("")}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-vialto-steel hover:text-vialto-fire"
          aria-label="Borrar búsqueda"
          title="Borrar búsqueda"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      ) : null}
    </div>
  );
}
