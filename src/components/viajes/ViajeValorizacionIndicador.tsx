import { BadgeDollarSign } from "lucide-react";
import { EstadoIcono } from "./EstadoIcono";
import type {
  EstadoValorizacionViaje,
  NivelValorizacionViaje,
} from "@/lib/viajesValorizacion";

const CLASE_POR_ESTADO: Record<NivelValorizacionViaje, string> = {
  valorizado: "bg-emerald-100 text-emerald-800 border-emerald-500/80",
  parcial: "bg-amber-100 text-amber-800 border-amber-500/80",
  no_valorizado: "bg-gray-50 text-gray-400 border-gray-300/80",
};

/** Tooltip: estado + por qué (qué montos/documentos están cubiertos o cuáles faltan). */
function tooltipValorizacion(v: EstadoValorizacionViaje): string {
  if (v.estado === "valorizado") {
    return v.tieneTransportistaExterno
      ? "Valorizado\nTiene cubiertos el lado del cliente y el del transportista."
      : "Valorizado\nTiene cubierto el lado del cliente (sin transportista externo, no requiere monto de transporte).";
  }
  const lineas: string[] = [];
  if (v.faltaCliente) lineas.push("Falta el monto o factura del cliente.");
  if (v.faltaTransportista)
    lineas.push("Falta el monto o liquidación del transportista.");
  const encabezado =
    v.estado === "parcial" ? "Valorizado parcial" : "No valorizado";
  return [encabezado, ...lineas].join("\n");
}

/**
 * Indicador "Seguimiento de valorización" (icono $ en un sello, sin texto).
 * Verde si está valorizado, ámbar si está valorizado parcialmente, gris si no está valorizado.
 */
export function ViajeValorizacionIndicador({
  valorizacion,
}: {
  valorizacion: EstadoValorizacionViaje;
}) {
  const title = tooltipValorizacion(valorizacion);
  return (
    <EstadoIcono
      icon={BadgeDollarSign}
      colorClass={CLASE_POR_ESTADO[valorizacion.estado]}
      title={title}
    />
  );
}
