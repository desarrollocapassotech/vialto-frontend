import { useAuth } from "@clerk/clerk-react";
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useToast } from "@/lib/toast";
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
  idFiscalPorPais,
  validarIdFiscal,
  condicionTributariaPorPais,
} from "@/lib/ciudades";
import type { PaisCodigo } from "@/lib/ciudades";
import { VencimientoPermisoInput } from "@/components/forms/VencimientoPermisoInput";
import { TelefonoInput } from "@/components/forms/TelefonoInput";
import { isValidPhoneNumber } from "libphonenumber-js";
import { useFieldConfig } from "@/hooks/useFieldConfig";
import { useArcaPadron } from "@/hooks/useArcaPadron";
import { ArcaPadronStatus } from "@/components/shared/ArcaPadronStatus";
import { ProveedorTipoSelect } from "@/components/transportistas/ProveedorTipoSelect";
import { AvisoSinDatosFiscales } from "@/components/transportistas/AvisoSinDatosFiscales";
import type { TipoProveedorElegido } from "@/lib/proveedorTipo";
import { canAccessEmisionLiquidoProductoArca } from "@/lib/tenantModules";

export function TransportistaCreatePage() {
  const { getToken } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tenantId = searchParams.get("tenantId")?.trim() ?? "";
  const maestro = useMaestroData();
  const { showToast } = useToast();
  const tipoInicial = searchParams.get("tipo");
  const [tipoElegido, setTipoElegido] = useState<TipoProveedorElegido>({
    tipo:
      tipoInicial === "intermediario" || tipoInicial === "taller" || tipoInicial === "otro"
        ? tipoInicial
        : "transportista",
    categoria: "",
  });
  const tipo = tipoElegido.tipo;
  const esTransportista = tipo === "transportista";
  const [nombre, setNombre] = useState("");
  const [pais, setPais] = useState<PaisCodigo | "">("");
  const [idFiscal, setIdFiscal] = useState("");
  const [email, setEmail] = useState("");
  const [telefono, setTelefono] = useState("");
  const [domicilio, setDomicilio] = useState("");
  const [condicionIva, setCondicionIva] = useState<number | null>(null);
  const [condicionTributaria, setCondicionTributaria] = useState("");
  const [paut, setPaut] = useState("");
  const [permisoInternacional, setPermisoInternacional] = useState("");
  const [fechaVencimientoPermiso, setFechaVencimientoPermiso] = useState("");
  const [confirmarSinDatosFiscales, setConfirmarSinDatosFiscales] =
    useState(false);  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const { isVisible } = useFieldConfig("transportistas");
  const { paisFijo, loading: paisFijoLoading, tenant: tenantEfectivo } = useTenantPaisFijo(tenantId || undefined);
  const tieneLiquidoArca = canAccessEmisionLiquidoProductoArca(tenantEfectivo?.modules ?? []);
  const paisVisible = isVisible("alta_transportista", "pais") && !paisFijo;
  const idFiscalVisible = isVisible("alta_transportista", "idFiscal");
  const condicionVisible = isVisible("alta_transportista", "condicionIvaTributaria");
  const domicilioVisible = isVisible("alta_transportista", "domicilio");
  const emailVisible = isVisible("alta_transportista", "email");
  const telefonoVisible = isVisible("alta_transportista", "telefono");
  // Datos para Nómina: solo de un transportista.
  const pautVisible = esTransportista && isVisible("alta_transportista", "paut");
  const permisoInternacionalVisible =
    esTransportista && isVisible("alta_transportista", "permisoInternacional");
  const fechaVencimientoPermisoVisible =
    esTransportista && isVisible("alta_transportista", "fechaVencimientoPermiso");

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
  });

  function handlePaisChange(newPais: PaisCodigo | "") {
    setPais(newPais);
    setCondicionIva(null);
    setCondicionTributaria("");
    setTelefono("");
  }

  // País oculto por config de superadmin: se completa solo con el país fijo del
  // tenant, sin mostrar el selector (ver useTenantPaisFijo).
  useEffect(() => {
    if (paisFijo && pais !== paisFijo) setPais(paisFijo);
  }, [paisFijo, pais]);

  async function onSubmit() {
    const errs: Record<string, string> = {};
    if (!nombre.trim()) errs.nombre = "Ingresá el nombre del proveedor.";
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
    // No aplica cuando se crea para otro tenant desde superadmin: maestro.transportistas
    // refleja la organización activa de Clerk, no el tenant elegido por query param.
    if (!tenantId && idFiscal.trim()) {
      const yaExiste = maestro.transportistas.some(
        (t) => (t.idFiscal ?? "").trim() === idFiscal.trim(),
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
        ? `/api/platform/transportistas?tenantId=${encodeURIComponent(tenantId)}`
        : "/api/transportistas";
      await apiJson(path, () => getToken(), {
        method: "POST",
        body: JSON.stringify({
          tipo,
          categoria: tipo === "otro" ? tipoElegido.categoria.trim() : undefined,
          nombre: nombre.trim(),
          pais: pais || undefined,
          idFiscal: idFiscal.trim() || undefined,
          email: email.trim() || undefined,
          telefono: telefono || undefined,
          domicilio: domicilio.trim() || undefined,
          condicionIva: pais === "AR" ? (condicionIva ?? undefined) : undefined,
          condicionTributaria:
            pais !== "AR" ? condicionTributaria.trim() || undefined : undefined,
          paut: (esTransportista && paut.trim()) || undefined,
          permisoInternacional: (esTransportista && permisoInternacional.trim()) || undefined,
          fechaVencimientoPermiso: (esTransportista && fechaVencimientoPermiso) || undefined,
          confirmarSinDatosFiscales: faltanDatosFiscales
            ? confirmarSinDatosFiscales
            : undefined,
        }),
      });
      if (!tenantId && esTransportista) void maestro.refreshTransportistas();
      showToast("Proveedor creado exitosamente", "success");
      navigate(
        `/base-de-datos?tab=transportistas${tenantId ? `&tenantId=${encodeURIComponent(tenantId)}` : ""}`,
        { replace: true },
      );
    } catch (e) {
      setError(friendlyError(e, "transportistas"));
      showToast("No se pudo crear el proveedor", "error");
    } finally {
      setLoading(false);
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

  if (paisFijoLoading) {
    return (
      <CrudPageLayout title="Crear proveedor">
        <div className="mt-6 h-64 animate-pulse rounded bg-vialto-mist/60" />
      </CrudPageLayout>
    );
  }

  return (
    <CrudPageLayout
      title="Crear proveedor"
      ayuda="proveedor-crear"
    >
      <form
        className="mt-6 grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
      >
        <label className="grid gap-1.5">
          <CrudFieldLabel required>Tipo</CrudFieldLabel>
          <ProveedorTipoSelect
            value={tipoElegido}
            onChange={setTipoElegido}
            tenantId={tenantId || undefined}
            incluirIntermediario={!tieneLiquidoArca}
            error={!!fieldErrors.categoria}
          />
          <CrudFieldError message={fieldErrors.categoria} />
        </label>
        <label className="grid gap-1.5">
          <CrudFieldLabel required>Nombre</CrudFieldLabel>
          <CrudInput
            placeholder="Ej: Transportes del Norte SA"
            value={nombre}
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
              placeholder="Ej: Av. Libertador 1234, Buenos Aires"
              value={domicilio}
              onChange={(e) => setDomicilio(e.target.value)}
            />
          </label>
        )}
        {emailVisible && (
          <label className="grid gap-1.5">
            <span className={labelClass}>Email</span>
            <CrudInput
              placeholder="Ej: contacto@empresa.com"
              value={email}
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
          label="Crear proveedor"
          // Faltando país o CUIT, hasta tildar "Entiendo, guardar igual".
          disabled={!!errorFiscal || (faltanDatosFiscales && !confirmarSinDatosFiscales)}
        />
      </form>
    </CrudPageLayout>
  );
}
