import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import type { OrdenColumna } from "@/components/viajes/ViajesListadoHeaderFiltro";
import { etiquetaDirOrden } from "@/lib/ordenListado";

export type EtapaColumnasVisibles = {
  mostrarEtapa: boolean;
  mostrarValorizacion: boolean;
  mostrarFactura: boolean;
  mostrarLiquidacion: boolean;
  /** Sin módulo Liquidaciones el último ícono es el pago al transportista. */
  liquidacionEsPago: boolean;
};

/** Orden por cada nombre. Precios y Pago se calculan en el momento: no ordenan (por ahora). */
export type EtapaOrdenes = {
  etapa?: OrdenColumna;
  factura?: OrdenColumna;
  liquidacion?: OrdenColumna;
};

type Slot = { id: "etapa" | "valorizacion" | "factura" | "pago" | "liquidacion"; label: string; titulo: string };

/** Íconos de la columna "Etapa" de Viajes, en el mismo orden que se dibujan en la fila. */
function slotsEtapa(v: EtapaColumnasVisibles): Slot[] {
  const slots: Slot[] = [];
  if (v.mostrarEtapa) slots.push({ id: "etapa", label: "Viaje", titulo: "Etapa del viaje" });
  if (v.mostrarValorizacion) slots.push({ id: "valorizacion", label: "Precios", titulo: "Precios" });
  if (v.mostrarFactura) slots.push({ id: "factura", label: "Factura", titulo: "Factura" });
  if (v.mostrarLiquidacion) {
    slots.push(
      v.liquidacionEsPago
        ? { id: "pago", label: "Pago", titulo: "Pago al transportista" }
        : { id: "liquidacion", label: "Liquid.", titulo: "Liquidación" },
    );
  }
  return slots;
}

/**
 * Nombres de los íconos de "Etapa", en lugar del título de la columna. Cada nombre se centra
 * sobre su ícono (w-7) con el mismo espacio que la celda (`ETAPA_GAP_CLASS`), así quedan
 * alineados. Alto mínimo igual al del embudo de los demás encabezados (26px), para que el
 * texto quede a la misma altura que "Fecha", "Observaciones", etc.
 */
export function ViajesEtapaNombres({ ordenes, ...v }: EtapaColumnasVisibles & { ordenes?: EtapaOrdenes }) {
  const slots = slotsEtapa(v);
  if (slots.length === 0) return null;
  return (
    <span className={`flex min-h-[26px] items-center ${ETAPA_GAP_CLASS}`}>
      {slots.map((s) => {
        const orden = s.id === "etapa" || s.id === "factura" || s.id === "liquidacion" ? ordenes?.[s.id] : undefined;
        return (
          <span key={s.id} className="flex w-7 shrink-0 justify-center whitespace-nowrap tracking-normal">
            {orden ? (
              <NombreOrdenable label={s.label} titulo={s.titulo} orden={orden} />
            ) : (
              <span className="leading-tight">{s.label}</span>
            )}
          </span>
        );
      })}
    </span>
  );
}

/** Espacio entre íconos de "Etapa": el mismo en el encabezado y en la celda. */
export const ETAPA_GAP_CLASS = "gap-5";

/**
 * Nombre que ordena con click. A diferencia de `TituloOrdenable`, la flecha flota debajo del
 * nombre (al costado pisaba al de al lado: entre nombres quedan ~4px) y solo se ve al pasar el mouse,
 * o en naranja si es el orden aplicado. Sin ✕: se vuelve al orden de siempre con "Ordenar por".
 */
function NombreOrdenable({ label, titulo, orden }: { label: string; titulo: string; orden: OrdenColumna }) {
  const Flecha = orden.dir === "desc" ? ArrowDown : orden.dir === "asc" ? ArrowUp : ArrowUpDown;
  const siguiente = etiquetaDirOrden(orden.tipo ?? "texto", orden.dir === "asc" ? "desc" : "asc");
  return (
    <button
      type="button"
      onClick={orden.onClick}
      disabled={orden.disabled}
      className="group relative uppercase leading-tight hover:text-vialto-charcoal disabled:pointer-events-none"
      title={`Ordenar por ${titulo} (${siguiente})`}
      aria-label={`Ordenar por ${titulo} (${siguiente})`}
      aria-sort={orden.dir === "asc" ? "ascending" : orden.dir === "desc" ? "descending" : undefined}
    >
      {label}
      <Flecha
        className={`absolute left-1/2 top-full h-3 w-3 -translate-x-1/2 ${
          orden.dir ? "text-vialto-fire" : "text-vialto-steel/60 opacity-0 group-hover:opacity-100"
        }`}
        aria-hidden
      />
    </button>
  );
}
