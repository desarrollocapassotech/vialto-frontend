import {
  AuthenticateWithRedirectCallback,
  useAuth,
  useOrganization,
  useUser,
} from "@clerk/clerk-react";
import { Link, Navigate, Outlet, Route, Routes } from "react-router-dom";
import { AppShell } from "@/components/AppShell";
import { CargandoVialto } from "@/components/shared/CargandoVialto";
import { MaestroDataProvider, useMaestroData } from "@/hooks/useMaestroData";
import { MODULOS_FACTURACION } from "@/lib/tenantModules";
import {
  isPlatformSuperadmin,
  isOrgMember,
  isStockViewer,
  isStockOperator,
} from "@/lib/roleLabels";
import { HomePage } from "@/pages/HomePage";
import { ViajesPage } from "@/pages/ViajesPage";
import { BaseDeDatosPage } from "@/pages/BaseDeDatosPage";
import { SuperadminTenantCreatePage } from "@/pages/SuperadminTenantCreatePage";
import {
  RedirectConfiguracionEmpresa,
  RedirectEditarEmpresa,
  SuperadminEmpresaPage,
} from "@/pages/SuperadminEmpresaPage";
import { ClienteCreatePage } from "@/pages/ClienteCreatePage";
import { ClienteEditPage } from "@/pages/ClienteEditPage";
import { TransportistaCreatePage } from "@/pages/TransportistaCreatePage";
import { TransportistaEditPage } from "@/pages/TransportistaEditPage";
import { ChoferCreatePage } from "@/pages/ChoferCreatePage";
import { ChoferEditPage } from "@/pages/ChoferEditPage";
import { DestinatarioCreatePage } from "@/pages/DestinatarioCreatePage";
import { DestinatarioEditPage } from "@/pages/DestinatarioEditPage";
import { VehiculoCreatePage } from "@/pages/VehiculoCreatePage";
import { VehiculoEditPage } from "@/pages/VehiculoEditPage";
import { DireccionEntregaCreatePage } from "@/pages/DireccionEntregaCreatePage";
import { DireccionEntregaEditPage } from "@/pages/DireccionEntregaEditPage";
import { ViajeCreatePage } from "@/pages/ViajeCreatePage";
import { IngresosStockPage } from "@/pages/IngresosStockPage";
import { IngresosStockHistorialPage } from "@/pages/IngresosStockHistorialPage";
import { EgresosStockPage } from "@/pages/EgresosStockPage";
import { EgresosStockHistorialPage } from "@/pages/EgresosStockHistorialPage";
import { DivisionesStockPage } from "@/pages/DivisionesStockPage";
import { DivisionesStockHistorialPage } from "@/pages/DivisionesStockHistorialPage";
import { MovimientoStockDetallePage } from "@/pages/MovimientoStockDetallePage";
import { StockMovimientosPage } from "@/pages/StockMovimientosPage";
import { StockPanelPage } from "@/pages/StockPanelPage";
import { FacturacionPage } from "@/pages/FacturacionPage";
import { SuperadminEmpresasPage } from "@/pages/SuperadminEmpresasPage";
import { SuperadminImportarPage } from "@/pages/SuperadminImportarPage";
import { SuperadminImportTemplatesPage } from "@/pages/SuperadminImportTemplatesPage";
import { ImportarDatosTenantPage } from "@/pages/ImportarDatosTenantPage";
import { SuperadminUsersPage } from "@/pages/SuperadminUsersPage";
import { SuperadminUserCreatePage } from "@/pages/SuperadminUserCreatePage";
import { SuperadminUserEditPage } from "@/pages/SuperadminUserEditPage";
import { LiquidacionesTenantPage } from "@/pages/LiquidacionesTenantPage";
import { CuentaCorrientePage } from "@/pages/CuentaCorrientePage";
import { CombustiblePage } from "@/pages/CombustiblePage";
import { MantenimientoTenantPage } from "@/pages/MantenimientoTenantPage";
import { PasswordSignInPage } from "@/pages/PasswordSignInPage";
import { PasswordSignUpPage } from "@/pages/PasswordSignUpPage";
import { TaskSetupMFAPage } from "@/pages/TaskSetupMFAPage";
import { TaskChooseOrganizationPage } from "@/pages/TaskChooseOrganizationPage";
import { CombustibleSuperadminPage } from "@/pages/CombustibleSuperadimPage";
import {
  ConfiguracionPage,
  RedirigirConfiguracion,
  RedirigirConfiguracionSuperadmin,
  SuperadminConfiguracionPage,
} from "@/pages/ConfiguracionPage";
import { NotificacionesPage } from "@/pages/NotificacionesPage";
import { PruebaPage } from "@/pages/PruebaPage";
import { PruebaEmpresaPage } from "@/pages/PruebaEmpresaPage";
import { SuscripcionPage } from "@/pages/SuscripcionPage";

function RequireAuth() {
  const { isLoaded, isSignedIn } = useAuth();

  if (!isLoaded) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-vialto-mist">
        <CargandoVialto mensaje="Iniciando Vialto…" />
      </div>
    );
  }

  if (!isSignedIn) {
    return <Navigate to="/sign-in" replace />;
  }

  return <Outlet />;
}

function RestrictedAccess({
  message,
  linkTo,
  linkLabel,
}: {
  message: string;
  linkTo: string;
  linkLabel: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[40vh] gap-3 text-center">
      <p className="text-lg font-semibold text-vialto-charcoal">
        Acceso restringido
      </p>
      <p className="text-sm text-vialto-steel max-w-xs">{message}</p>
      <Link
        to={linkTo}
        className="text-sm text-vialto-fire underline underline-offset-2"
      >
        {linkLabel}
      </Link>
    </div>
  );
}

function useRoleContext() {
  const { orgRole, isLoaded } = useAuth();
  const { user, isLoaded: userLoaded } = useUser();
  return {
    isLoaded: isLoaded && userLoaded,
    ctx: { orgRole, publicMetadata: user?.publicMetadata },
  };
}

function RequireOrgAdmin() {
  const { isLoaded, ctx } = useRoleContext();

  if (!isLoaded) return null;

  if (isOrgMember(ctx)) {
    return (
      <RestrictedAccess
        message="No tenés permisos para acceder a esta sección. Contactá al administrador de tu empresa si necesitás acceso."
        linkTo="/"
        linkLabel="Ir al inicio"
      />
    );
  }

  if (isStockViewer(ctx)) {
    return (
      <RestrictedAccess
        message="Tu rol solo permite consultar inventario e historial de movimientos."
        linkTo="/stock/inventario"
        linkLabel="Ir a Inventario"
      />
    );
  }

  if (isStockOperator(ctx)) {
    return (
      <RestrictedAccess
        message="Tu rol solo permite gestionar ingresos y egresos de stock."
        linkTo="/stock/ingresos"
        linkLabel="Ir a Ingresos"
      />
    );
  }

  return <Outlet />;
}

/** Inventario e historial: admin, superadmin y consulta de stock (no operadores). */
function RequireStockReadAccess() {
  const { isLoaded, ctx } = useRoleContext();

  if (!isLoaded) return null;

  if (isOrgMember(ctx)) {
    return (
      <RestrictedAccess
        message="No tenés permisos para acceder a esta sección. Contactá al administrador de tu empresa si necesitás acceso."
        linkTo="/stock/ingresos"
        linkLabel="Ir a Ingresos"
      />
    );
  }

  if (isStockOperator(ctx)) {
    return (
      <RestrictedAccess
        message="Tu rol solo permite gestionar ingresos y egresos de stock."
        linkTo="/stock/ingresos"
        linkLabel="Ir a Ingresos"
      />
    );
  }

  return <Outlet />;
}

/** Ingresos y egresos: operadores (de stock o generales) y admins (no consulta de stock). */
function RequireStockOperator() {
  const { isLoaded, ctx } = useRoleContext();

  if (!isLoaded) return null;

  if (isStockViewer(ctx)) {
    return (
      <RestrictedAccess
        message="Tu rol solo permite consultar inventario e historial de movimientos."
        linkTo="/stock/inventario"
        linkLabel="Ir a Inventario"
      />
    );
  }

  return <Outlet />;
}

/**
 * Bloquea el resto de la app (viajes, facturación, inicio, etc.) para roles
 * confinados a una sección puntual de stock: consulta (stock_viewer, solo
 * inventario/movimientos) y operador (stock_operator, solo ingresos/egresos).
 */
function RequireNotStockOnlyRole() {
  const { isLoaded, ctx } = useRoleContext();

  if (!isLoaded) return null;

  if (isStockViewer(ctx)) {
    return <Navigate to="/stock/inventario" replace />;
  }

  if (isStockOperator(ctx)) {
    return <Navigate to="/stock/ingresos" replace />;
  }

  return <Outlet />;
}

/**
 * Bloquea el acceso a rutas de un módulo no contratado por la empresa.
 * El superadmin de plataforma siempre tiene acceso. Mientras se resuelve la
 * suscripción del tenant se muestra un estado de carga para evitar parpadeos.
 */
function RequireModule({ module }: { module: string | readonly string[] }) {
  const { user, isLoaded } = useUser();
  const { organization, isLoaded: orgLoaded } = useOrganization();
  const { tenant, tenantLoading } = useMaestroData();

  const superadmin = isLoaded && isPlatformSuperadmin(user?.publicMetadata);

  // Usuarios de tenant: esperar organización activa (se auto-selecciona al entrar).
  if (
    !isLoaded ||
    !orgLoaded ||
    (!superadmin && !organization) ||
    tenantLoading
  ) {
    return (
      <div className="min-h-[40vh] flex items-center justify-center">
        <CargandoVialto mensaje="Preparando tu empresa…" />
      </div>
    );
  }

  const permitidos = (Array.isArray(module) ? module : [module]).map((m) =>
    m.toLowerCase(),
  );
  const moduleActivo = (tenant?.modules ?? []).some((m) =>
    permitidos.includes(m.toLowerCase()),
  );

  if (!superadmin && !moduleActivo) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[40vh] gap-3 text-center">
        <p className="text-3xl font-semibold text-vialto-charcoal">403</p>
        <p className="text-lg font-semibold text-vialto-charcoal">
          Módulo no contratado
        </p>
        <p className="text-sm text-vialto-steel max-w-xs">
          Tu empresa no tiene acceso a esta sección. Contactá al administrador
          si necesitás habilitarla.
        </p>
        <Link
          to="/"
          className="text-sm text-vialto-fire underline underline-offset-2"
        >
          Volver al inicio
        </Link>
      </div>
    );
  }

  return <Outlet />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/sign-in" element={<PasswordSignInPage />} />
      <Route
        path="/sign-in/clerk/*"
        element={<Navigate to="/sign-in" replace />}
      />
      <Route
        path="/sso-callback"
        element={
          <div className="min-h-screen flex items-center justify-center bg-vialto-charcoal px-4">
            <AuthenticateWithRedirectCallback signInFallbackRedirectUrl="/#/" />
          </div>
        }
      />
      <Route path="/sign-up/*" element={<PasswordSignUpPage />} />
      {/* Prueba gratis de Combustible (landing vialto.uno/combustible). Fuera de RequireAuth:
          sin empresa la sesión de Clerk queda pendiente y cuenta como no iniciada. */}
      <Route path="/prueba" element={<PruebaPage />} />
      <Route path="/prueba/empresa" element={<PruebaEmpresaPage />} />
      <Route path="/tasks/setup-mfa" element={<TaskSetupMFAPage />} />
      <Route
        path="/tasks/choose-organization"
        element={<TaskChooseOrganizationPage />}
      />

      <Route element={<RequireAuth />}>
        <Route
          path="/"
          element={
            <MaestroDataProvider>
              <AppShell />
            </MaestroDataProvider>
          }
        >
          <Route path="suscripcion" element={<SuscripcionPage />} />
          <Route element={<RequireNotStockOnlyRole />}>
            <Route index element={<HomePage />} />
            <Route path="viajes" element={<ViajesPage />} />
            <Route path="viajes/nuevo" element={<ViajeCreatePage />} />
            <Route
              path="viajes/:id/editar"
              element={<Navigate to="/viajes" replace />}
            />
            <Route element={<RequireModule module={MODULOS_FACTURACION} />}>
              <Route path="facturacion" element={<FacturacionPage />} />
            </Route>
            <Route path="liquidaciones" element={<LiquidacionesTenantPage />} />
            <Route
              path="cuenta-corriente"
              element={<CuentaCorrientePage />}
            />
          </Route>
          {/* rutas legacy → redirigen al tab correspondiente en /base-de-datos */}
          <Route
            path="stock/productos"
            element={<Navigate to="/base-de-datos?tab=productos" replace />}
          />
          <Route
            path="stock/depositos"
            element={<Navigate to="/base-de-datos?tab=depositos" replace />}
          />
          <Route
            path="stock/panel"
            element={<Navigate to="/stock/inventario" replace />}
          />
          <Route
            path="clientes"
            element={<Navigate to="/base-de-datos?tab=clientes" replace />}
          />
          <Route
            path="transportistas"
            element={
              <Navigate to="/base-de-datos?tab=transportistas" replace />
            }
          />
          <Route
            path="choferes"
            element={<Navigate to="/base-de-datos?tab=choferes" replace />}
          />
          <Route
            path="destinatarios"
            element={<Navigate to="/base-de-datos?tab=destinatarios" replace />}
          />
          <Route
            path="vehiculos"
            element={<Navigate to="/base-de-datos?tab=vehiculos" replace />}
          />
          <Route
            path="direcciones-entrega"
            element={
              <Navigate to="/base-de-datos?tab=direcciones-entrega" replace />
            }
          />

          {/* rutas accesibles solo para org:admin y superadmin */}
          <Route element={<RequireOrgAdmin />}>
            {/* Configuración: una sola sección con subsecciones; las rutas viejas redirigen. */}
            <Route path="configuracion" element={<ConfiguracionPage />} />
            <Route
              path="configuracion/arca"
              element={<RedirigirConfiguracion seccion="arca" />}
            />
            <Route
              path="configuracion/conceptos"
              element={<RedirigirConfiguracion seccion="conceptos" />}
            />
            <Route
              path="configuracion/notificaciones"
              element={<RedirigirConfiguracion seccion="notificaciones" />}
            />
            <Route path="notificaciones" element={<NotificacionesPage />} />
            <Route path="base-de-datos" element={<BaseDeDatosPage />} />
            <Route path="importar" element={<ImportarDatosTenantPage />} />
            <Route path="clientes/nuevo" element={<ClienteCreatePage />} />
            <Route path="clientes/:id/editar" element={<ClienteEditPage />} />
            <Route
              path="transportistas/nuevo"
              element={<TransportistaCreatePage />}
            />
            <Route
              path="transportistas/:id/editar"
              element={<TransportistaEditPage />}
            />
            <Route path="choferes/nuevo" element={<ChoferCreatePage />} />
            <Route path="choferes/:id/editar" element={<ChoferEditPage />} />
            <Route
              path="destinatarios/nuevo"
              element={<DestinatarioCreatePage />}
            />
            <Route
              path="destinatarios/:id/editar"
              element={<DestinatarioEditPage />}
            />
            <Route path="vehiculos/nuevo" element={<VehiculoCreatePage />} />
            <Route path="vehiculos/:id/editar" element={<VehiculoEditPage />} />
            <Route
              path="direcciones-entrega/nuevo"
              element={<DireccionEntregaCreatePage />}
            />
            <Route
              path="direcciones-entrega/:id/editar"
              element={<DireccionEntregaEditPage />}
            />
          </Route>

          {/* rutas de combustible — requieren módulo "combustible" contratado y rol admin */}
          <Route element={<RequireModule module="combustible" />}>
            <Route element={<RequireNotStockOnlyRole />}>
              <Route path="combustible" element={<CombustiblePage />} />
            </Route>
          </Route>

          {/* rutas de mantenimiento — requieren módulo "mantenimiento" contratado */}
          <Route element={<RequireModule module="mantenimiento" />}>
            <Route element={<RequireNotStockOnlyRole />}>
              <Route
                path="mantenimiento"
                element={<MantenimientoTenantPage />}
              />
            </Route>
          </Route>

          {/* rutas de stock — requieren módulo "stock" contratado */}
          <Route element={<RequireModule module="stock" />}>
            <Route element={<RequireStockReadAccess />}>
              <Route path="stock/inventario" element={<StockPanelPage />} />
              <Route
                path="stock/movimientos"
                element={<StockMovimientosPage />}
              />
              <Route
                path="stock/movimientos/:id"
                element={<MovimientoStockDetallePage />}
              />
            </Route>

            <Route element={<RequireOrgAdmin />}>
              <Route
                path="stock/divisiones"
                element={<DivisionesStockPage />}
              />
              <Route
                path="stock/divisiones/historial"
                element={<DivisionesStockHistorialPage />}
              />
            </Route>

            <Route element={<RequireStockOperator />}>
              <Route path="stock/ingresos" element={<IngresosStockPage />} />
              <Route
                path="stock/ingresos/historial"
                element={<IngresosStockHistorialPage />}
              />
              <Route path="stock/egresos" element={<EgresosStockPage />} />
              <Route
                path="stock/egresos/historial"
                element={<EgresosStockHistorialPage />}
              />
            </Route>
          </Route>
          <Route
            path="superadmin/empresas"
            element={<SuperadminEmpresasPage />}
          />
          <Route path="superadmin/usuarios" element={<SuperadminUsersPage />} />
          <Route
            path="superadmin/configuracion"
            element={<SuperadminConfiguracionPage />}
          />
          <Route
            path="superadmin/arca"
            element={<RedirigirConfiguracionSuperadmin seccion="arca" />}
          />
          <Route
            path="superadmin/campos-empresa"
            element={<RedirectConfiguracionEmpresa />}
          />
          <Route
            path="superadmin/notificaciones"
            element={<RedirigirConfiguracionSuperadmin seccion="notificaciones" />}
          />
          <Route
            path="superadmin/combustible"
            element={<CombustibleSuperadminPage />}
          />
          <Route
            path="superadmin/usuarios/nuevo"
            element={<SuperadminUserCreatePage />}
          />
          <Route
            path="superadmin/usuarios/:userId/editar"
            element={<SuperadminUserEditPage />}
          />
          <Route
            path="superadmin/empresas/nueva"
            element={<SuperadminTenantCreatePage />}
          />
          <Route
            path="superadmin/empresas/:orgId/editar"
            element={<RedirectEditarEmpresa />}
          />
          <Route
            path="superadmin/empresas/:orgId"
            element={<SuperadminEmpresaPage />}
          />
          <Route
            path="superadmin/empresas/:orgId/importar"
            element={<SuperadminImportarPage />}
          />
          <Route
            path="superadmin/empresas/:orgId/importar/templates"
            element={<SuperadminImportTemplatesPage />}
          />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
