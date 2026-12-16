import { useAuth } from "@clerk/clerk-react";
import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { apiJson } from "@/lib/api";
import { friendlyError } from "@/lib/friendlyError";
import { useToast } from "@/lib/toast";
import {
  FORMA_PAGO_LABELS,
  SERVICE_STATIONS,
  computePrecioPorLitro,
  fmtTipoVehiculo,
} from "@/lib/combustibleLabels";
import { useCombustibleValidation } from "@/lib/combustibleValidation";
import type { CargaCombustible } from "@/types/api";
import { ErrorPieModal } from "@/components/shared/ErrorPieModal";
import { useConfirmarDescarte } from "@/hooks/useConfirmarDescarte";
import { marcarModalModificado } from "@/lib/descarteModal";
import { AyudaIcono } from "@/components/ui/AyudaIcono";
import { FaltaCampo } from "@/components/shared/FaltaCampo";
import { conBordeError } from "@/lib/bordeError";
import { hoyArgentinaIso } from "@/lib/facturaFechaEmision";
import { X } from "lucide-react";
import { AyudaTarjeta } from "@/components/ayuda/AyudaTarjeta";

function fmtVehiculoLabel(v: {
  patente: string;
  tipo: string;
  marca: string | null;
  modelo: string | null;
}): string {
  const tipo = fmtTipoVehiculo(v.tipo);
  const marcaModelo = [v.marca, v.modelo].filter(Boolean).join(" ");
  const detalle = [tipo, marcaModelo].filter(Boolean).join(" · ");
  return detalle ? `${v.patente} — ${detalle}` : v.patente;
}

// Utilidad para normalizar texto (quita tildes y pasa a minúsculas)
const normalizeText = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

interface Option {
  value: string;
  label: string;
}

interface SearchableSelectProps {
  options: Option[];
  value: string;
  onChange: (name: string, value: string) => void;
  name: string;
  placeholder: string;
  falta?: boolean;
}

function SearchableSelect({
  options,
  value,
  onChange,
  name,
  placeholder,
  falta = false,
}: SearchableSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const wrapperRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find((opt) => opt.value === value);

  // Cerrar al hacer click afuera
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
        setSearchTerm(""); // Reseteamos la búsqueda al cerrar
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Filtrado reactivo de opciones
  const filteredOptions = useMemo(() => {
    if (!searchTerm) return options;
    const normalizedSearch = normalizeText(searchTerm);
    return options.filter((opt) =>
      normalizeText(opt.label).includes(normalizedSearch),
    );
  }, [options, searchTerm]);

  return (
    <div className="relative" ref={wrapperRef}>
      <div
        className={`h-9 w-full border ${falta ? "border-red-400" : "border-black/15"} bg-white px-2 flex items-center justify-between cursor-pointer text-sm focus-within:border-vialto-fire`}
        onClick={() => setIsOpen(!isOpen)}
      >
        <span
          className={
            selectedOption && selectedOption.value !== ""
              ? "text-vialto-charcoal"
              : "text-gray-500"
          }
        >
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <span className="text-gray-400 text-xs">▼</span>
      </div>

      {isOpen && (
        <div className="absolute z-10 mt-1 w-full border border-black/15 bg-white shadow-xl">
          <div className="p-1 border-b border-black/10">
            <input
              type="text"
              className="w-full bg-gray-50 border border-black/10 px-2 py-1.5 text-sm focus:outline-none focus:border-vialto-fire focus:bg-white"
              placeholder="Buscar..."
              data-descarte-ignorar
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              autoFocus
            />
          </div>
          <ul className="max-h-48 overflow-y-auto py-1">
            {filteredOptions.length > 0 ? (
              filteredOptions.map((opt) => (
                <li
                  key={opt.value}
                  className={`px-3 py-1.5 text-sm cursor-pointer hover:bg-vialto-fire hover:text-white ${
                    value === opt.value
                      ? "bg-vialto-mist text-vialto-charcoal font-medium"
                      : "text-vialto-charcoal"
                  }`}
                  onClick={() => {
                    if (opt.value !== value) marcarModalModificado();
                    onChange(name, opt.value);
                    setIsOpen(false);
                    setSearchTerm("");
                  }}
                >
                  {opt.label}
                </li>
              ))
            ) : (
              <li className="px-3 py-2 text-sm text-gray-500 italic">
                No se encontraron resultados
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

type VehiculoOpt = {
  id: string;
  patente: string;
  tipo: string;
  marca: string | null;
  modelo: string | null;
};
type ChoferOpt = { id: string; nombre: string };

interface Props {
  vehiculos: VehiculoOpt[];
  choferes: ChoferOpt[];
  tenantId?: string;

  onClose: () => void;
  onSuccess: (nuevaCarga: CargaCombustible) => void;
}

export function CargaCombustibleCreateModal({
  tenantId,
  vehiculos,
  choferes,
  onClose,
  onSuccess,
}: Props) {
  const { getToken } = useAuth();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(false);
  const descarte = useConfirmarDescarte(onClose);
  const [error, setErrorEstado] = useState<string | null>(null);
  // Vacía y vuelve a poner el error en el próximo frame, así el aviso zumba en cada intento.
  const setError = useCallback((msg: string | null) => {
    setErrorEstado(null);
    if (msg) requestAnimationFrame(() => setErrorEstado(msg));
  }, []);
  const [marcarFaltantes, setMarcarFaltantes] = useState(false);

  const [formData, setFormData] = useState({
    fecha: hoyArgentinaIso(),
    vehiculoId: "",
    choferId: "",
    estacion: "",
    litros: "",
    precioPorLitro: "",
    importe: "",
    km: "",
    formaPago: "",
  });

  // Por defecto el precio por litro se calcula solo; se destraba con el checkbox.
  const [precioManual, setPrecioManual] = useState(false);

  // Se deriva en el mismo render que litros/importe (no vía efecto) para que
  // nunca quede un frame con un precio desactualizado frente a la validación.
  const precioMostrado = precioManual
    ? formData.precioPorLitro
    : computePrecioPorLitro(formData.litros, formData.importe);

  // Coherencia importe ≈ litros × precioPorLitro (1% de tolerancia).
  const importeError = useMemo(() => {
    const litros = Number(formData.litros);
    const precio = Number(precioMostrado);
    const importe = Number(formData.importe);
    if (!litros || !precio || !importe) return null;
    const esperado = litros * precio;
    const diff = Math.abs(importe - esperado);
    if (diff > esperado * 0.01) {
      return `El monto no coincide con litros × precio (esperado ≈ $${esperado.toLocaleString(
        "es-AR",
        { minimumFractionDigits: 2, maximumFractionDigits: 2 },
      )}).`;
    }
    return null;
  }, [formData.litros, precioMostrado, formData.importe]);

  const { formErrors } = useCombustibleValidation(
    getToken,
    formData.vehiculoId,
    formData.fecha,
    formData.litros,
    precioMostrado,
    formData.importe,
    formData.km,
  );
  
  const kmError = formErrors.km;

  // Obligatorios vacíos: se marcan en rojo recién después del primer intento de guardar.
  const faltan = {
    fecha: !formData.fecha,
    estacion: !formData.estacion,
    vehiculoId: !formData.vehiculoId,
    litros: !(Number(formData.litros) > 0),
    importe: !(Number(formData.importe) > 0),
    precioPorLitro: !(Number(precioMostrado) > 0),
    km: !formData.km.trim(),
    formaPago: !formData.formaPago,
  };
  const hayFaltantes = Object.values(faltan).some(Boolean);
  const falta = (campo: keyof typeof faltan) => marcarFaltantes && faltan[campo];
  useEffect(() => {
    if (marcarFaltantes && !hayFaltantes) {
      setMarcarFaltantes(false);
      setErrorEstado(null);
    }
  }, [marcarFaltantes, hayFaltantes]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handlePrecioManualToggle = (checked: boolean) => {
    if (checked) {
      // Al pasar a manual, arranca desde el último valor calculado.
      setFormData((prev) => ({
        ...prev,
        precioPorLitro: computePrecioPorLitro(prev.litros, prev.importe),
      }));
    }
    setPrecioManual(checked);
  };

  const handleSelectChange = (name: string, value: string) => {
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (hayFaltantes) {
      setMarcarFaltantes(true);
      setError("Completá los campos marcados en rojo.");
      return;
    }

    // Red de seguridad: no enviar si hay errores de validación en pantalla.
    if (importeError || kmError) {
      showToast("Revisá los datos antes de guardar", "error");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const kmSanitizado = parseInt(formData.km.replace(/\./g, ""), 10);

      if (isNaN(kmSanitizado)) {
        throw new Error("El kilometraje ingresado no es válido.");
      }

      const payload = {
        ...formData,
        choferId: formData.choferId || null,
        litros: Number(formData.litros),
        precioPorLitro: Number(precioMostrado),
        importe: Number(formData.importe),
        km: kmSanitizado,
      };

      const apiBase = tenantId ? "/api/platform" : "/api";
      let endpoint = `${apiBase}/combustible`;

      if (tenantId) {
        endpoint += `?tenantId=${encodeURIComponent(tenantId || "")}`;
      }

      const nuevaCarga = await apiJson<CargaCombustible>(
        endpoint,
        () => getToken(),
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
      );

      showToast("Carga registrada exitosamente", "success");
      onSuccess(nuevaCarga);
    } catch (err) {
      setError(friendlyError(err, "combustible"));
      showToast("No se pudo registrar la carga", "error");
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    "h-9 w-full border border-black/15 bg-white px-2 text-sm text-vialto-charcoal focus:outline-none focus:border-vialto-fire";
  const labelClass =
    "block text-xs font-semibold uppercase tracking-wider text-vialto-steel mb-1";

  // Preparamos las opciones para los SearchableSelects basados en los props
  const vehiculosOptions = useMemo(() => {
    return vehiculos.map((v) => ({
      value: v.id,
      label: fmtVehiculoLabel(v),
    }));
  }, [vehiculos]);

  const choferesOptions = useMemo(() => {
    return [
      { value: "", label: "Sin chofer" },
      ...choferes.map((ch) => ({
        value: ch.id,
        label: ch.nombre,
      })),
    ];
  }, [choferes]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 py-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="nueva-carga-sa-titulo"
    >
      <div className="relative w-full max-w-2xl border border-black/15 bg-white p-6 shadow-xl my-auto">
        <div className="mb-6 flex items-center justify-between gap-3 border-b border-black/10 pb-3">
          <h2
            id="nueva-carga-sa-titulo"
            className="font-[family-name:var(--font-display)] text-xl tracking-wide uppercase text-vialto-charcoal"
          >
            Nueva carga
            <AyudaTarjeta id="combustible-carga-nueva" className="ml-1.5" />
          </h2>
          <button
            type="button"
            onClick={descarte.solicitarCierre}
            aria-label="Cerrar"
            className="inline-flex h-9 w-9 items-center justify-center border border-black/15 text-vialto-steel hover:bg-vialto-mist hover:text-vialto-charcoal"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden />
          </button>
        </div>

        <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label className={labelClass}>
                Fecha <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                name="fecha"
                value={formData.fecha}
                onChange={handleChange}
                className={conBordeError(inputClass, falta("fecha"))}
              />
              <FaltaCampo show={falta("fecha")} />
            </div>

            <div>
              <label className={labelClass}>
                Estación <span className="text-red-500">*</span>
              </label>
              <select
                name="estacion"
                value={formData.estacion}
                onChange={handleChange}
                className={conBordeError(inputClass, falta("estacion"))}
              >
                <option value="" disabled>
                  Elegí la estación…
                </option>
                {SERVICE_STATIONS.map((station) => (
                  <option key={station} value={station}>
                    {station}
                  </option>
                ))}
              </select>
              <FaltaCampo show={falta("estacion")} />
            </div>

            <div>
              <label className={labelClass}>
                Vehículo <span className="text-red-500">*</span>
              </label>
              <SearchableSelect
                name="vehiculoId"
                options={vehiculosOptions}
                value={formData.vehiculoId}
                onChange={handleSelectChange}
                placeholder="Elegí un vehículo…"
                falta={falta("vehiculoId")}
              />
              <FaltaCampo show={falta("vehiculoId")} />
            </div>

            <div>
              <label className={labelClass}>Chofer</label>
              <SearchableSelect
                name="choferId"
                options={choferesOptions}
                value={formData.choferId}
                onChange={handleSelectChange}
                placeholder="Sin chofer"
              />
            </div>

            <div>
              <label className={labelClass}>
                Litros <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="0.1"
                name="litros"
                value={formData.litros}
                onChange={handleChange}
                className={conBordeError(inputClass, falta("litros"))}
                placeholder="0.00"
              />
              <FaltaCampo show={falta("litros")} />
            </div>

            <div>
              <label className={labelClass}>
                Monto total <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                name="importe"
                value={formData.importe}
                onChange={handleChange}
                className={conBordeError(inputClass, falta("importe"))}
                placeholder="0.00"
              />
              <FaltaCampo show={falta("importe")} />
              {importeError && (
                <p className="mt-1 text-xs font-semibold text-red-600">
                  ⚠️ {importeError}
                </p>
              )}
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-vialto-steel">
                  Precio por litro <span className="text-red-500">*</span>
                  <AyudaIcono texto="Se calcula solo con los litros y el monto. Tildá Editar para cargarlo a mano." />
                </label>
                <label className="flex items-center gap-1.5 text-xs font-normal normal-case tracking-normal text-vialto-steel cursor-pointer">
                  <input
                    type="checkbox"
                    checked={precioManual}
                    onChange={(e) => handlePrecioManualToggle(e.target.checked)}
                    className="accent-vialto-charcoal"
                  />
                  Editar
                </label>
              </div>
              <input
                type="number"
                step="0.01"
                min="0"
                name="precioPorLitro"
                disabled={!precioManual}
                value={precioMostrado}
                onChange={handleChange}
                className={`${conBordeError(inputClass, precioManual && falta("precioPorLitro"))} disabled:cursor-not-allowed disabled:bg-black/5 disabled:text-vialto-steel`}
                placeholder="0.00"
              />
              <FaltaCampo show={precioManual && falta("precioPorLitro")} />
            </div>

            <div>
              <label className={labelClass}>
                Kilómetros <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                inputMode="numeric"
                name="km"
                value={formData.km}
                onChange={handleChange}
                className={conBordeError(inputClass, falta("km"))}
                placeholder="Ej: 450.000"
              />
              <FaltaCampo show={falta("km")} />
              {kmError && (
                <p className="mt-1 text-xs font-semibold text-red-600">
                  ⚠️ {kmError}
                </p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label className={labelClass}>
                Forma de pago <span className="text-red-500">*</span>
              </label>
              <select
                name="formaPago"
                value={formData.formaPago}
                onChange={handleChange}
                className={conBordeError(inputClass, falta("formaPago"))}
              >
                <option value="" disabled>
                  Elegí la forma de pago…
                </option>
                <option value="cuenta_corriente">
                  {FORMA_PAGO_LABELS.cuenta_corriente}
                </option>
                <option value="efectivo">{FORMA_PAGO_LABELS.efectivo}</option>
                <option value="tarjeta">{FORMA_PAGO_LABELS.tarjeta}</option>
              </select>
              <FaltaCampo show={falta("formaPago")} />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-black/10">
            <ErrorPieModal error={error} />
            <button
              type="button"
              onClick={descarte.solicitarCierre}
              disabled={loading}
              className="inline-flex h-10 items-center px-4 border border-black/15 bg-white text-sm uppercase tracking-wider text-vialto-steel hover:bg-vialto-mist/80 hover:text-vialto-charcoal transition-colors disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading || Boolean(importeError) || Boolean(kmError)}
              className="inline-flex h-10 items-center px-6 bg-vialto-charcoal text-sm font-medium uppercase tracking-wider text-white hover:bg-vialto-charcoal/90 transition-colors disabled:opacity-50"
            >
              {loading ? "Guardando…" : "Guardar"}
            </button>
          </div>
        </form>
      </div>
      {descarte.dialogo}
    </div>
  );
}
