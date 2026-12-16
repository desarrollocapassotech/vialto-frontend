import { useState } from "react";
import { useAuth } from "@clerk/clerk-react";
import { Check } from "lucide-react";
import { usePruebaEstado } from "@/hooks/usePruebaEstado";
import { apiJson } from "@/lib/api";
import { PRECIO_COMBUSTIBLE } from "@/lib/pruebaGratis";
import { AyudaTarjeta } from "@/components/ayuda/AyudaTarjeta";

const INCLUYE = [
  "Cargas ilimitadas, desde la web o la app del chofer",
  "Consumo y costo por camión y por chofer",
  "Aviso de cargas sospechosas",
  "Exportar a Excel cuando quieras",
];

/**
 * Suscripción a Combustible. Fase 1: el botón avisa a CapassoTech por mail y lo contactan
 * (el cobro con Mercado Pago llega en la fase 2). Sin costo de implementación.
 */
export function SuscripcionPage() {
  const { getToken } = useAuth();
  const { estado } = usePruebaEstado();
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function quieroSuscribirme() {
    setEnviando(true);
    setError(null);
    try {
      await apiJson("/api/autoservicio/quiero-suscribirme", () => getToken(), { method: "POST" });
      setEnviado(true);
    } catch {
      setError("No pudimos enviar el pedido. Probá de nuevo en un momento.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <h1 className="font-[family-name:var(--font-display)] text-3xl tracking-wide text-vialto-charcoal">
        Suscripción
        <AyudaTarjeta id="suscripcion" className="ml-1.5" />
      </h1>
      {estado?.soloLectura ? (
        <p className="mt-1 text-sm text-vialto-steel">
          Tu prueba terminó. Tus datos siguen acá: suscribite para seguir cargando.
        </p>
      ) : estado?.diasRestantes != null ? (
        <p className="mt-1 text-sm text-vialto-steel">
          Te {estado.diasRestantes === 1 ? "queda 1 día" : `quedan ${estado.diasRestantes} días`} de prueba.
        </p>
      ) : null}

      <div className="mt-6 border-t-4 border-vialto-fire bg-white p-6 shadow-sm">
        <p className="font-[family-name:var(--font-ui)] text-xs uppercase tracking-[0.2em] text-vialto-steel">
          Control de combustible
        </p>
        <p className="mt-2 text-4xl font-semibold text-vialto-charcoal">
          {PRECIO_COMBUSTIBLE}
          <span className="text-base font-normal text-vialto-steel"> /mes</span>
        </p>
        <p className="mt-1 text-sm text-vialto-steel">Sin costo de implementación. Solo el abono mensual.</p>

        <ul className="mt-5 grid gap-2">
          {INCLUYE.map((t) => (
            <li key={t} className="flex items-start gap-2 text-sm text-vialto-charcoal">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-vialto-fire" aria-hidden />
              {t}
            </li>
          ))}
        </ul>

        {enviado ? (
          <p className="mt-6 border-l-4 border-emerald-600 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-900">
            Listo. Te vamos a escribir por WhatsApp para dejar todo andando.
          </p>
        ) : (
          <button
            type="button"
            onClick={() => void quieroSuscribirme()}
            disabled={enviando}
            className="mt-6 inline-flex h-12 w-full items-center justify-center bg-vialto-fire text-sm font-semibold uppercase tracking-[0.18em] text-white hover:bg-vialto-bright disabled:opacity-70"
          >
            {enviando ? "Enviando…" : "Quiero suscribirme"}
          </button>
        )}
        {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
      </div>
    </div>
  );
}
