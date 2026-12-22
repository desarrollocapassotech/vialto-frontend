import { useEffect } from "react";
import { useUser } from "@clerk/clerk-react";
import { useMaestroData } from "@/hooks/useMaestroData";
import { asociarEmpresa, identificarUsuario, iniciarPosthog } from "@/lib/posthog";

/**
 * Medición de PostHog dentro de la app, SOLO para empresas que se dieron de alta solas desde la
 * prueba gratis (`origenAlta = 'autoservicio'`): así se ve qué hacen en la prueba hasta que se
 * activan o pagan. Para los clientes implementados no se carga nada. No dibuja nada.
 */
export function MedicionPrueba() {
  const { tenant } = useMaestroData();
  const { user } = useUser();
  const aplica = tenant?.origenAlta === "autoservicio";
  const userId = user?.id;
  const orgId = tenant?.clerkOrgId;

  useEffect(() => {
    if (!aplica || !userId || !orgId) return;
    void iniciarPosthog();
    identificarUsuario(userId, { email: user?.primaryEmailAddress?.emailAddress, nombre: user?.fullName });
    asociarEmpresa(orgId, tenant?.name);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- una vez por usuario y empresa
  }, [aplica, userId, orgId]);

  return null;
}
