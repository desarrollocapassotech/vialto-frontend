import { useEffect, useState } from "react";
import { useAuth } from "@clerk/clerk-react";
import { Link, useLocation } from "react-router-dom";
import { Check } from "lucide-react";
import { usePruebaEstado } from "@/hooks/usePruebaEstado";
import { apiJson } from "@/lib/api";
import { useToast } from "@/lib/toast";

const LS_REPORTE_VISTO = "vialto_prueba_reporte_visto";

function plural(n: number, uno: string, varios: string) {
  return `${n} ${n === 1 ? uno : varios}`;
}

/**
 * Arriba de todas las pantallas, solo para empresas en prueba gratis:
 * días que quedan (o el aviso de solo lectura) y los 3 pasos para arrancar.
 * Corto a propósito: el que prueba es gente ocupada.
 */
export function PruebaAviso() {
  const { estado, recargar } = usePruebaEstado();
  const { orgRole, getToken } = useAuth();
  const location = useLocation();
  const { showToast } = useToast();
  const [reporteVisto, setReporteVisto] = useState(() => {
    try {
      return localStorage.getItem(LS_REPORTE_VISTO) === "1";
    } catch {
      return false;
    }
  });
  const [borrando, setBorrando] = useState(false);

  const cargasReales = estado?.onboarding.cargasReales ?? 0;

  useEffect(() => {
    // El paso 3 se cumple al entrar al inicio (reporte de consumo) con al menos una carga propia.
    if (location.pathname === "/" && cargasReales > 0 && !reporteVisto) {
      setReporteVisto(true);
      try {
        localStorage.setItem(LS_REPORTE_VISTO, "1");
      } catch {
        /* nada */
      }
    }
  }, [location.pathname, cargasReales, reporteVisto]);

  useEffect(() => {
    // Al volver de cargar algo, refrescar los pasos.
    recargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, location.search]);

  if (!estado) return null;
  const enPrueba = estado.estadoSuscripcion === "TRIAL";
  if (!enPrueba && !estado.soloLectura) return null;
  if (location.pathname === "/suscripcion") return null;

  const { onboarding } = estado;
  const pasos = [
    {
      hecho: onboarding.camionesReales > 0,
      texto: "Cargá un camión",
      to: "/vehiculos/nuevo?volver=combustible",
    },
    {
      hecho: onboarding.cargasReales > 0,
      texto: "Cargá una carga de combustible",
      to: "/combustible?nuevaCarga=1",
    },
    {
      hecho: onboarding.cargasReales > 0 && reporteVisto,
      texto: "Mirá el consumo por camión",
      to: "/",
    },
  ];
  const mostrarPasos = enPrueba && !estado.soloLectura && pasos.some((p) => !p.hecho);
  const esAdmin = orgRole === "org:admin";

  async function borrarEjemplos() {
    if (!window.confirm("¿Borrar los camiones y cargas de ejemplo? Tus datos no se tocan.")) return;
    setBorrando(true);
    try {
      await apiJson("/api/autoservicio/datos-ejemplo/borrar", () => getToken(), { method: "POST" });
      showToast("Listo, borramos los datos de ejemplo.", "success");
      window.location.reload();
    } catch {
      showToast("No se pudieron borrar los datos de ejemplo.", "error");
      setBorrando(false);
    }
  }

  return (
    // data-ayuda-fuera: la ayuda del "?" no busca partes de la pantalla dentro de este aviso.
    <div data-ayuda-fuera className="mb-4 border-l-4 border-vialto-fire bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
        <p className="text-sm text-vialto-charcoal">
          {estado.soloLectura ? (
            <>
              <span className="font-semibold">Tu prueba gratis terminó.</span> Podés ver y exportar tus datos.
            </>
          ) : (
            <>
              <span className="font-semibold">Prueba gratis:</span>{" "}
              {estado.diasRestantes && estado.diasRestantes > 0
                ? `te ${estado.diasRestantes === 1 ? "queda" : "quedan"} ${plural(estado.diasRestantes, "día", "días")}.`
                : "termina hoy."}
            </>
          )}
        </p>
        <Link
          to="/suscripcion"
          className="inline-flex h-9 items-center bg-vialto-fire px-4 text-xs font-semibold uppercase tracking-wider text-white hover:bg-vialto-bright"
        >
          Suscribirme
        </Link>
      </div>

      {mostrarPasos && (
        <ol className="grid gap-px border-t border-black/10 bg-black/10 sm:grid-cols-3">
          {pasos.map((p, i) => (
            <li key={p.texto} className="bg-white">
              {p.hecho ? (
                <span className="flex items-center gap-3 px-4 py-3 text-sm text-vialto-steel line-through decoration-vialto-steel/40">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                    <Check className="h-3.5 w-3.5" aria-hidden />
                  </span>
                  {p.texto}
                </span>
              ) : (
                <Link
                  to={p.to}
                  className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-vialto-charcoal hover:bg-vialto-mist"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-vialto-fire text-xs font-semibold text-vialto-fire">
                    {i + 1}
                  </span>
                  {p.texto}
                </Link>
              )}
            </li>
          ))}
        </ol>
      )}

      {onboarding.tieneDatosEjemplo && esAdmin && !estado.soloLectura && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/10 px-4 py-2 text-xs text-vialto-steel">
          <span>Los camiones “EJEMPLO” son para que veas cómo funciona y no cuentan.</span>
          <button
            type="button"
            onClick={() => void borrarEjemplos()}
            disabled={borrando}
            className="font-semibold text-vialto-fire underline-offset-2 hover:underline disabled:opacity-60"
          >
            {borrando ? "Borrando…" : "Borrar ejemplos"}
          </button>
        </div>
      )}
    </div>
  );
}
