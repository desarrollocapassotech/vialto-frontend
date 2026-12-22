import { useEffect, useRef, useState } from "react";
import { useClerk, useOrganizationList } from "@clerk/clerk-react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Building2, Phone } from "lucide-react";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { AuthAviso, AuthBotonPrincipal, AuthCampo } from "@/components/auth/AuthCampos";
import { CargandoVialto } from "@/components/shared/CargandoVialto";
import { ApiError, apiJson } from "@/lib/api";
import {
  cargarTracking,
  cookiesMeta,
  nuevoEventId,
  terminarFlujoPrueba,
  trackStartTrial,
  utmParaAlta,
} from "@/lib/pruebaGratis";
import { asociarEmpresa, identificarUsuario, medir } from "@/lib/posthog";

type RespuestaAlta = { orgId: string; trialEndsAt: string; eventId: string };

/**
 * Segundo y último paso del alta de la prueba: nombre de la empresa y celular.
 * El backend crea la empresa (solo Combustible, 14 días) con datos de ejemplo,
 * así que al entrar ya ve el reporte de consumo.
 *
 * Va fuera de `RequireAuth`: sin empresa, la sesión de Clerk queda "pendiente"
 * (tarea elegir organización) y para `useAuth` cuenta como no iniciada.
 */
export function PruebaEmpresaPage() {
  const clerk = useClerk();
  const navigate = useNavigate();
  const { isLoaded: listaLista, userMemberships, userInvitations } = useOrganizationList({
    userMemberships: true,
    userInvitations: true,
  });
  const [empresa, setEmpresa] = useState("");
  const [celular, setCelular] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [yaTieneEmpresa, setYaTieneEmpresa] = useState(false);

  useEffect(() => {
    cargarTracking();
  }, []);

  // Cuenta lista (por mail o Google): se une la visita anónima de la landing con el usuario.
  // El evento espera a saber si la cuenta ya tiene empresa: "paso_empresa_visto" es solo para
  // quien va a crearla; una cuenta que ya está en Vialto se mide aparte, así no infla el embudo.
  const userId = clerk.user?.id;
  const empresasCargadas = listaLista && !userMemberships?.isLoading && !userInvitations?.isLoading;
  const tieneCuenta =
    (userMemberships?.data?.length ?? 0) > 0 || (userInvitations?.data?.length ?? 0) > 0;
  const medido = useRef<string | null>(null);
  useEffect(() => {
    if (!userId || !clerk.user || !empresasCargadas || medido.current === userId) return;
    medido.current = userId;
    identificarUsuario(userId, {
      email: clerk.user.primaryEmailAddress?.emailAddress,
      nombre: clerk.user.fullName,
    });
    medir(tieneCuenta ? "cuenta_ya_registrada" : "paso_empresa_visto");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- una vez por usuario, con las empresas ya cargadas
  }, [userId, empresasCargadas]);

  if (!clerk.loaded || !listaLista) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-vialto-mist">
        <CargandoVialto mensaje="Preparando tu prueba…" />
      </div>
    );
  }

  if (!clerk.user) return <Navigate to="/prueba" replace />;

  const membresias = userMemberships?.data ?? [];
  const invitaciones = userInvitations?.data ?? [];
  if ((membresias.length > 0 || invitaciones.length > 0) && !loading) {
    // El mail ya está en Vialto (por ejemplo, entró con Google a una cuenta que existe).
    // No se crea otra empresa y tampoco se listan empresas en el alta de la prueba.
    return <CuentaYaRegistrada onOtroMail={() => void clerk.signOut({ redirectUrl: "/#/prueba" })} />;
  }

  async function onSubmit() {
    if (empresa.trim().length < 2) {
      setError("Ingresá el nombre de tu empresa.");
      return;
    }
    if (celular.replace(/\D/g, "").length < 8) {
      setError("Ingresá tu celular con código de área.");
      return;
    }
    setLoading(true);
    setError(null);
    setYaTieneEmpresa(false);
    const eventId = nuevoEventId("starttrial");
    try {
      const r = await apiJson<RespuestaAlta>(
        "/api/autoservicio/prueba",
        async () => (await clerk.session?.getToken()) ?? null,
        {
          method: "POST",
          body: JSON.stringify({
            empresa: empresa.trim(),
            celular: celular.trim(),
            utm: utmParaAlta(),
            eventId,
            ...cookiesMeta(),
            url: window.location.href,
          }),
        },
      );
      trackStartTrial(r.eventId || eventId);
      // "prueba_creada" lo manda el backend; acá solo se asocia la sesión a la empresa.
      asociarEmpresa(r.orgId, empresa.trim());
      await clerk.setActive({ organization: r.orgId });
      terminarFlujoPrueba();
      navigate("/", { replace: true });
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) setYaTieneEmpresa(true);
      setError(
        e instanceof Error && e.message
          ? e.message
          : "No pudimos crear tu empresa. Probá de nuevo en un momento.",
      );
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-vialto-mist">
        <CargandoVialto mensaje="Creando tu empresa y cargando un ejemplo…" />
      </div>
    );
  }

  return (
    <AuthLayout
      titulo="Último paso"
      subtitulo="Con esto creamos tu cuenta y arrancan tus 14 días."
    >
      {error && (
        <AuthAviso tipo="error">
          {error}
          {yaTieneEmpresa && (
            <>
              {" "}
              <Link to="/" className="font-semibold underline">
                Entrar a Vialto
              </Link>
            </>
          )}
        </AuthAviso>
      )}
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void onSubmit();
        }}
      >
        <AuthCampo
          label="Empresa"
          icon={Building2}
          type="text"
          value={empresa}
          onChange={(e) => setEmpresa(e.target.value)}
          placeholder="Transportes García"
          autoComplete="organization"
          maxLength={150}
          autoFocus
        />
        <AuthCampo
          label="Celular"
          icon={Phone}
          type="tel"
          inputMode="tel"
          value={celular}
          onChange={(e) => setCelular(e.target.value)}
          placeholder="11 2345 6789"
          autoComplete="tel"
          maxLength={30}
        />
        <AuthBotonPrincipal cargando={loading}>Empezar prueba</AuthBotonPrincipal>
      </form>
    </AuthLayout>
  );
}

function CuentaYaRegistrada({ onOtroMail }: { onOtroMail: () => void }) {
  return (
    <AuthLayout
      titulo="Ya tenés cuenta en Vialto"
      subtitulo="Este mail ya está registrado. Para la prueba gratis usá otro mail, o entrá a tu cuenta."
    >
      <div className="grid gap-3">
        <button
          type="button"
          onClick={onOtroMail}
          className="mt-2 inline-flex h-12 w-full items-center justify-center bg-vialto-fire font-[family-name:var(--font-ui)] text-base font-semibold uppercase tracking-[0.18em] text-white transition-colors hover:bg-vialto-bright"
        >
          Usar otro mail
        </button>
        <Link
          to="/tasks/choose-organization"
          className="text-center text-sm font-semibold text-vialto-fire underline"
        >
          Entrar a mi cuenta
        </Link>
      </div>
    </AuthLayout>
  );
}
