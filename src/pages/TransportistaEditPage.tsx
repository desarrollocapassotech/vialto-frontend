import { CargandoVialto } from "@/components/shared/CargandoVialto";
import { useAuth } from "@clerk/clerk-react";
import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useToast } from "@/lib/toast";
import { CrudDangerZone } from "@/components/crud/CrudDangerZone";
import { CrudFieldError } from "@/components/crud/CrudFieldError";
import {
  CrudFieldLabel,
  CrudInput,
  CrudSelect,
} from "@/components/crud/CrudFields";
import { CrudPageLayout } from "@/components/crud/CrudPageLayout";
import { CrudFormErrorAlert } from "@/components/crud/CrudFormErrorAlert";
import { CrudSubmitButton } from "@/components/crud/CrudSubmitButton";
import { PaisUbicacionSelect } from "@/components/forms/PaisUbicacionSelect";
import { apiJson } from "@/lib/api";
import { friendlyError } from "@/lib/friendlyError";
import { useMaestroData } from "@/hooks/useMaestroData";
import { useTenantPaisFijo } from "@/hooks/useTenantPaisFijo";
import {
  paisCodigoDesdeTexto,
  idFiscalPorPais,
  formatIdFiscal,
  validarIdFiscal,
  condicionTributariaPorPais,
} from "@/lib/ciudades";
import type { PaisCodigo } from "@/lib/ciudades";
import type { ProveedorTipo, Transportista } from "@/types/api";
import { ProveedorTipoSelect } from "@/components/transportistas/ProveedorTipoSelect";
import { AvisoSinDatosFiscales } from "@/components/transportistas/AvisoSinDatosFiscales";
import type { TipoProveedorElegido } from "@/lib/proveedorTipo";
import { canAccessEmisionLiquidoProductoArca } from "@/lib/tenantModules";
import { VencimientoPermisoInput } from "@/components/forms/VencimientoPermisoInput";
import { TelefonoInput } from "@/components/forms/TelefonoInput";
import { isValidPhoneNumber } from "libphonenumber-js";
import { useFieldConfig } from "@/hooks/useFieldConfig";
import { useArcaPadron } from "@/hooks/useArcaPadron";
import { ArcaPadronStatus } from "@/components/shared/ArcaPadronStatus";

export function TransportistaEditPage() {
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tenantId = searchParams.get("tenantId")?.trim() ?? "";
  const maestro = useMaestroData();
  const { showToast } = useToast();
  const [tipoElegido, setTipoElegido] = useState<TipoProveedorElegido>({
    tipo: "transportista",
    categoria: "",
  });
  const tipo = tipoElegido.tipo;
  const [tipoGuardado, setTipoGuardado] = useState<ProveedorTipo>("transportista");
  const esTransportista = tipo === "transportista";
  const [nombre, setNombre] = useState("");
  const [pais, setPais] = useState<PaisCodigo | "">("");
  const [idFiscal, setIdFiscal] = useState("");
  const [idFiscalGuardado, setIdFiscalGuardado] = useState("");
  const [email, setEmail] = useState("");
  const [telefono, setTelefono] = useState("");
  const [domicilio, setDomicilio] = useState("");
  const [condicionIva, setCondicionIva] = useState<number | null>(null);
  const [condicionTributaria, setCondicionTributaria] = useState("");
  const [paut, setPaut] = useState("");
  const [permisoInternacional, setPermisoInternacional] = useState("");
  const [fechaVencimientoPermiso, setFechaVencimientoPermiso] = useState("");
  const [confirmDelete, setConfirmDelete] = useState("");
  const [confirmarSinDatosFiscales, setConfirmarSinDatosFiscales] =
    useState(false);  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const { isVisible } = useFieldConfig("transportistas");
  const { paisFijo, loading: paisFijoLoading, tenant: tenantEfectivo } = useTenantPaisFijo(tenantId || undefined);
  const tieneLiquidoArca = canAccessEmisionLiquidoProductoArca(tenantEfectivo?.modules ?? []);
  const paisVisible = isVisible("edicion_transportista", "pais") && !paisFijo;
  const idFiscalVisible = isVisible("edicion_transportista", "idFiscal");
  const condicionVisible = isVisible("edicion_transportista", "condicionIvaTributaria");
  const domicilioVisible = isVisible("edicion_transportista", "domicilio");
  const emailVisible = isVisible("edicion_transportista", "email");
  const telefonoVisible = isVisible("edicion_transportista", "telefono");
  // Datos para Nómina: solo de un transportista.
  const pautVisible = esTransportista && isVisible("edicion_transportista", "paut");
  const permisoInternacionalVisible =
    esTransportista && isVisible("edicion_transportista", "permisoInternacional");
  const fechaVencimientoPermisoVisible =
    esTransportista && isVisible("edicion_transportista", "fechaVencimientoPermiso");

  const faltanPais = paisVisible && !pais;
  const faltanIdFiscal = idFiscalVisible && !idFiscal.trim();
  const faltanDatosFiscales = faltanPais || faltanIdFiscal;

  const arca = useArcaPadron({
    getToken,
    habilitado: tenantEfectivo?.validacionCuitArcaHabilitada === true,
    pais,
    idFiscal: idFiscalVisible ? idFiscal : "",
    nombre: { value: nombre, set: setNombre },
    domicilio: domicilioVisible ? { value: domicilio, set: setDomicilio } : undefined,
    condicionIva: condicionVisible ? { value: condicionIva, set: setCondicionIva } : undefined,
    cuitInicial: idFiscalGuardado,
  });

  useEffect(() => {
    if (!id) return;
    if (!isLoaded || !isSignedIn) return;

    let cancelled = false;
    setInitialLoading(true);
    (async () => {
      try {
        const token = await getToken();
        if (!token) {
          if (!cancelled) {
            setError(
              "No hay sesión con el servidor. Recargá la página o volvé a iniciar sesión.",
            );
            setInitialLoading(false);
          }
          return;
        }
        const withToken = async () => token;
        const detailPath = tenantId
          ? `/api/platform/transportistas/${encodeURIComponent(id)}?tenantId=${encodeURIComponent(tenantId)}`
          : `/api/transportistas/${encodeURIComponent(id)}`;
        const row = await apiJson<Transportista>(detailPath, withToken);
        if (!cancelled) {
          setTipoElegido({ tipo: row.tipo ?? "transportista", categoria: row.categoria ?? "" });
          setTipoGuardado(row.tipo ?? "transportista");
          setNombre(row.nombre);
          setPais(paisCodigoDesdeTexto(row.pais ?? ""));
          setIdFiscal(formatIdFiscal(row.idFiscal, row.pais));
          setIdFiscalGuardado(formatIdFiscal(row.idFiscal, row.pais));
          setEmail(row.email ?? "");
          setTelefono(row.telefono ?? "");
          setDomicilio(row.domicilio ?? "");
          setCondicionIva(row.condicionIva ?? null);
          setCondicionTributaria(row.condicionTributaria ?? "");
          setPaut(row.paut ?? "");
          setPermisoInternacional(row.permisoInternacional ?? "");
          setFechaVencimientoPermiso(
            row.fechaVencimientoPermiso
              ? row.fechaVencimientoPermiso.slice(0, 10)
              : "",
          );
        }
      } catch (e) {
        if (!cancelled) setError(friendlyError(e, "transportistas"));
      } finally {
        if (!cancelled) setInitialLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [getToken, id, tenantId, isLoaded, isSignedIn]);

  function handlePaisChange(newPais: PaisCodigo | "") {
    setPais(newPais);
    setCondicionIva(null);
    setCondicionTributaria("");
  }

  // País oculto por config de superadmin: pisa lo que traiga el registro (aunque
  // sea distinto) con el país fijo del tenant, sin mostrar el selector.
  useEffect(() => {
    if (paisFijo && pais !== paisFijo) setPais(paisFijo);
  }, [paisFijo, pais]);

  async function onSave() {
    if (!id) return;
    const errs: Record<string, string> = {};
    if (!nombre.trim()) errs.nombre = "Ingresá el nombre del proveedor.";
    // Todo proveedor "otro" lleva el nombre de su tipo (no hay "otro sin especificar").
    if (tipo === "otro" && !tipoElegido.categoria.trim()) {
      errs.categoria = "Escribí qué tipo de proveedor es.";
    }
    if (telefono.trim() && !isValidPhoneNumber(telefono)) {
      errs.telefono = "Ingresá un teléfono válido para el país seleccionado.";
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }
    const errorFiscal = idFiscalVisible && idFiscal.trim()
      ? validarIdFiscal(pais, idFiscal.trim())
      : null;
    if (errorFiscal) {
      setFieldErrors({ idFiscal: errorFiscal });
      return;
    }
    // Falta país/CUIT: hay que confirmar en el aviso de abajo antes de guardar.
    if (faltanDatosFiscales && !confirmarSinDatosFiscales) return;
    // No aplica cuando se edita para otro tenant desde superadmin: maestro.transportistas
    // refleja la organización activa de Clerk, no el tenant elegido por query param.
    if (!tenantId && idFiscal.trim()) {
      const yaExiste = maestro.transportistas.some(
        (t) => t.id !== id && (t.idFiscal ?? "").trim() === idFiscal.trim(),
      );
      if (yaExiste) {
        setFieldErrors({
          idFiscal: `Ya existe un proveedor con ese ${idFiscalPorPais(pais).label}.`,
        });
        return;
      }
    }
    setFieldErrors({});
    setLoading(true);
    setError(null);
    try {
      const path = tenantId
        ? `/api/platform/transportistas/${encodeURIComponent(id)}?tenantId=${encodeURIComponent(tenantId)}`
        : `/api/transportistas/${encodeURIComponent(id)}`;
      await apiJson(path, () => getToken(), {
        method: "PATCH",
        body: JSON.stringify({
          tipo,
          categoria: tipo === "otro" ? tipoElegido.categoria.trim() : undefined,
          nombre: nombre.trim(),
          pais: pais || "",
          idFiscal: idFiscal.trim(),
          email: email.trim() || null,
          telefono: telefono,
          domicilio: domicilio.trim(),
          condicionIva: pais === "AR" ? condicionIva : null,
          condicionTributaria:
            pais !== "AR" ? condicionTributaria.trim() : null,
          paut: paut.trim(),
          permisoInternacional: permisoInternacional.trim(),
          fechaVencimientoPermiso: fechaVencimientoPermiso || null,
          confirmarSinDatosFiscales: faltanDatosFiscales
            ? confirmarSinDatosFiscales
            : undefined,
        }),
      });
      if (!tenantId) void maestro.refreshTransportistas();
      showToast("Proveedor guardado exitosamente", "success");
      navigate(
        `/base-de-datos?tab=transportistas${tenantId ? `&tenantId=${encodeURIComponent(tenantId)}` : ""}`,
        { replace: true },
      );
    } catch (e) {
      setError(friendlyError(e, "transportistas"));
      showToast("No se pudo guardar el proveedor", "error");
    } finally {
      setLoading(false);
    }
  }

  async function onDelete() {
    if (!id || confirmDelete.trim() !== nombre.trim()) return;
    setDeleting(true);
    setError(null);
    try {
      const path = tenantId
        ? `/api/platform/transportistas/${encodeURIComponent(id)}?tenantId=${encodeURIComponent(tenantId)}`
        : `/api/transportistas/${encodeURIComponent(id)}`;
      await apiJson(path, () => getToken(), { method: "DELETE" });
      if (!tenantId) void maestro.refreshTransportistas();
      showToast("Proveedor eliminado correctamente", "success");
      navigate(
        `/base-de-datos?tab=transportistas${tenantId ? `&tenantId=${encodeURIComponent(tenantId)}` : ""}`,
        { replace: true },
      );
    } catch (e) {
      setError(friendlyError(e, "transportistas"));
      showToast("Ocurrió un error al intentar eliminar", "error");
    } finally {
      setDeleting(false);
    }
  }

  const labelClass =
    "font-[family-name:var(--font-ui)] text-sm uppercase tracking-[0.08em] text-vialto-steel";
  const sectionClass = "mt-2 border-t border-black/10 pt-4";
  const condInfo = condicionTributariaPorPais(pais);
  const errorFiscal = idFiscalVisible && idFiscal.trim()
    ? validarIdFiscal(pais, idFiscal.trim())
    : null;
  const idFiscalError = fieldErrors.idFiscal ?? errorFiscal;

  const warningParts = [];
  if (faltanPais) warningParts.push("país");
  if (faltanIdFiscal) warningParts.push(idFiscalPorPais(pais).label.toLowerCase());
  const warningText = warningParts.join(" y/o ");

  return (
    <CrudPageLayout title="Editar proveedor" ayuda="proveedor-editar">
      {initialLoading || paisFijoLoading ? (
        <CargandoVialto mensaje="Cargando el proveedor…" />
      ) : (
        <>
          <form
            className="mt-6 grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              onSave();
            }}
          >
            <label className="grid gap-1.5">
              <CrudFieldLabel required>Tipo</CrudFieldLabel>
              <ProveedorTipoSelect
                value={tipoElegido}
                onChange={setTipoElegido}
                tenantId={tenantId || undefined}
                incluirIntermediario={!tieneLiquidoArca || tipoGuardado === "intermediario"}
                error={!!fieldErrors.categoria}
              />
              <CrudFieldError message={fieldErrors.categoria} />
              {tipo !== tipoGuardado && (
                <p className="text-xs text-amber-800/90">
                  Si ya tiene viajes, liquidaciones u órdenes de trabajo cargadas con el tipo
                  anterior, no se va a poder cambiar.
                  {tipo !== "transportista" && tipoGuardado === "transportista" &&
                    " Se borran los datos para Nómina (PAUT y permiso internacional)."}
                </p>
              )}
            </label>
            <label className="grid gap-1.5">
              <CrudFieldLabel required>Nombre</CrudFieldLabel>
              <CrudInput
                value={nombre}
                placeholder="Ej: Transportes del Norte SA"
                error={fieldErrors.nombre}
                onChange={(e) => setNombre(e.target.value)}
              />
              <CrudFieldError message={fieldErrors.nombre} />
            </label>
            {paisVisible && (
              <label className="grid gap-1.5">
                <CrudFieldLabel>País (recomendado)</CrudFieldLabel>
                <PaisUbicacionSelect
                  value={pais}
                  onChange={handlePaisChange}
                  placeholder="Seleccioná un país"
                />
                <CrudFieldError message={fieldErrors.pais} />
              </label>
            )}
            {(idFiscalVisible || condicionVisible) && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {idFiscalVisible && (
                  <label className="grid gap-1.5">
                    <CrudFieldLabel>
                      {idFiscalPorPais(pais).label} (recomendado)
                    </CrudFieldLabel>
                    <CrudInput
                      placeholder={idFiscalPorPais(pais).placeholder}
                      value={idFiscal}
                      error={idFiscalError || undefined}
                      onChange={(e) => setIdFiscal(e.target.value)}
                      onBlur={arca.onIdFiscalBlur}
                    />
                    <CrudFieldError message={idFiscalError} />
                  </label>
                )}
                {condicionVisible && (
                  <label className="grid gap-1.5">
                    <span className={labelClass}>{condInfo.label}</span>
                    {condInfo.type === "select" ? (
                      <CrudSelect
                        value={condicionIva ?? ""}
                        onChange={(e) =>
                          setCondicionIva(
                            e.target.value ? Number(e.target.value) : null,
                          )
                        }
                      >
                        <option value="">Seleccioná una opción</option>
                        {condInfo.options.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </CrudSelect>
                    ) : (
                      <CrudInput
                        placeholder={condInfo.placeholder}
                        value={condicionTributaria}
                        onChange={(e) => setCondicionTributaria(e.target.value)}
                      />
                    )}
                  </label>
                )}
              </div>
            )}
            <ArcaPadronStatus {...arca} />
            {domicilioVisible && (
              <label className="grid gap-1.5">
                <span className={labelClass}>Domicilio</span>
                <CrudInput
                  value={domicilio}
                  placeholder="Ej: Av. Libertador 1234, Buenos Aires"
                  onChange={(e) => setDomicilio(e.target.value)}
                />
              </label>
            )}
            {emailVisible && (
              <label className="grid gap-1.5">
                <span className={labelClass}>Email</span>
                <CrudInput
                  value={email}
                  placeholder="Ej: contacto@empresa.com"
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
            )}
            {telefonoVisible && (
              <label className="grid gap-1.5">
                <span className={labelClass}>Teléfono</span>
                <TelefonoInput
                  pais={pais}
                  value={telefono}
                  onChange={setTelefono}
                  error={fieldErrors.telefono}
                />
                <CrudFieldError message={fieldErrors.telefono} />
              </label>
            )}

            {(pautVisible || permisoInternacionalVisible || fechaVencimientoPermisoVisible) && (
              <div className={sectionClass}>
                <p className={`${labelClass} mb-3`}>Datos para Nómina</p>
                <div className="grid gap-4">
                  {pautVisible && (
                    <label className="grid gap-1.5">
                      <span className={labelClass}>N° PAUT</span>
                      <CrudInput
                        placeholder="Ej: 17597"
                        value={paut}
                        onChange={(e) => setPaut(e.target.value)}
                      />
                    </label>
                  )}
                  {permisoInternacionalVisible && (
                    <label className="grid gap-1.5">
                      <span className={labelClass}>Permiso Internacional</span>
                      <CrudInput
                        placeholder="Ej: 20113C19113"
                        value={permisoInternacional}
                        onChange={(e) => setPermisoInternacional(e.target.value)}
                      />
                    </label>
                  )}
                  {fechaVencimientoPermisoVisible && (
                    <label className="grid gap-1.5">
                      <span className={labelClass}>
                        Vencimiento Permiso Internacional
                      </span>
                      <VencimientoPermisoInput
                        value={fechaVencimientoPermiso}
                        onChange={setFechaVencimientoPermiso}
                      />
                    </label>
                  )}
                </div>
              </div>
            )}

            {/* Al final del formulario, mientras falten país o CUIT. */}
            {faltanDatosFiscales && (
              <AvisoSinDatosFiscales
                faltante={warningText}
                confirmado={confirmarSinDatosFiscales}
                onConfirmadoChange={setConfirmarSinDatosFiscales}
              />
            )}
            <CrudFormErrorAlert message={error} />
            <CrudSubmitButton
              loading={loading}
              label="Guardar cambios"
              // Faltando país o CUIT, hasta tildar "Entiendo, guardar igual".
              disabled={!!errorFiscal || (faltanDatosFiscales && !confirmarSinDatosFiscales)}
            />
          </form>

          <CrudDangerZone
            message="Para eliminar este proveedor, escribí su nombre exacto. Si ya tiene viajes, órdenes de trabajo o cuenta corriente, no se puede eliminar: desactivalo desde el listado."
            confirmValue={confirmDelete}
            onConfirmValueChange={setConfirmDelete}
            canDelete={confirmDelete.trim() === nombre.trim()}
            deleting={deleting}
            onDelete={onDelete}
            deleteLabel="Eliminar proveedor"
          />
        </>
      )}
    </CrudPageLayout>
  );
}
