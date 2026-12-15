import { useEffect } from "react";
import { useClerk } from "@clerk/clerk-react";
import { Navigate, useSearchParams } from "react-router-dom";
import { CargandoVialto } from "@/components/shared/CargandoVialto";
import { PasswordSignUpPage } from "@/pages/PasswordSignUpPage";
import { capturarUtm, cargarTracking } from "@/lib/pruebaGratis";

/**
 * Entrada de la prueba gratis desde la landing (`vialto.uno/combustible` → `/#/prueba?utm_...`).
 * Guarda los UTMs, carga la medición y muestra el registro corto (Google primero).
 * Si ya tiene sesión, sigue directo a crear la empresa.
 */
export function PruebaPage() {
  const clerk = useClerk();
  const [params] = useSearchParams();

  useEffect(() => {
    capturarUtm(params);
    cargarTracking();
  }, [params]);

  if (!clerk.loaded) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-vialto-mist">
        <CargandoVialto mensaje="Preparando tu prueba…" />
      </div>
    );
  }

  if (clerk.user) return <Navigate to="/prueba/empresa" replace />;

  return <PasswordSignUpPage modo="prueba" />;
}
