import { useAuth } from "@clerk/clerk-react";
import useSWR from "swr";
import { apiJson } from "@/lib/api";
import { useMaestroData } from "@/hooks/useMaestroData";
import type { PruebaEstado } from "@/types/api";

/**
 * Estado de la prueba gratis (días, solo lectura, pasos del arranque).
 * Solo consulta para empresas en prueba o dadas de alta solas; el resto no hace ningún request.
 */
export function usePruebaEstado() {
  const { getToken, isSignedIn } = useAuth();
  const { tenant } = useMaestroData();
  const aplica =
    !!isSignedIn &&
    !!tenant &&
    (tenant.estadoSuscripcion === "TRIAL" || tenant.origenAlta === "autoservicio");

  const { data, mutate } = useSWR<PruebaEstado>(
    aplica ? `/api/autoservicio/estado?t=${tenant!.clerkOrgId}` : null,
    () => apiJson<PruebaEstado>("/api/autoservicio/estado", () => getToken()),
    { revalidateOnFocus: true, dedupingInterval: 15_000 },
  );

  return { estado: aplica ? (data ?? null) : null, recargar: () => void mutate() };
}
