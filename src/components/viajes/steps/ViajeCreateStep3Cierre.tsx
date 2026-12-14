import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorPieModal } from "@/components/shared/ErrorPieModal";
import { FaltaCampo } from "@/components/shared/FaltaCampo";
import { conBordeError } from "@/lib/bordeError";
import { CrudSubmitButton } from "@/components/crud/CrudSubmitButton";
import { ViajeFechaHoraFields } from "@/components/viajes/ViajeFechaHoraFields";
import {
  OtrosGastosFieldset,
  emptyOtroGasto,
  otrosGastosIncompletos,
  type OtroGastoDraft,
  type OtroGastoAutor,
} from "@/components/viajes/OtrosGastosFieldset";
import {
  ViajeDatosRemitoFieldset,
  type DatosRemitoVisibles,
  type ViajeDatosRemitoDraft,
} from "@/components/viajes/ViajeDatosRemitoFieldset";
const fieldLabelClass =
  "text-sm font-[family-name:var(--font-ui)] uppercase tracking-[0.08em] text-vialto-steel";
const inputClass = "h-9 w-full border border-black/15 bg-white px-2 text-sm";
const textareaLongClass =
  "min-h-20 w-full border border-black/15 bg-white px-2 py-2 text-sm";

interface Props {
  mostrarIdPropio1: boolean;
  /** true = el tenant tiene deshabilitado "ID Sistema" — este campo pasa a ser obligatorio. */
  idPropio1Requerido: boolean;
  labelIdentificacion: string;
  numeroIdentificacionPersonalizado: string;
  onNumeroIdentificacionChange: (v: string) => void;

  mostrarIdPropio2: boolean;
  labelIdPropio2: string;
  idPropio2: string;
  onIdPropio2Change: (v: string) => void;

  fechaCarga: string;
  horaCarga: string;
  fechaDescarga: string;
  horaDescarga: string;
  onFechasPatch: (p: {
    fechaCarga?: string;
    horaCarga?: string;
    fechaDescarga?: string;
    horaDescarga?: string;
  }) => void;
  fechaCargaError: string | null;
  fechaDescargaError: string | null;

  mostrarKmLitros: boolean;
  mostrarKm: boolean;
  mostrarLitros: boolean;
  kmRecorridos: string;
  onKmRecorridosChange: (v: string) => void;
  litrosConsumidos: string;
  onLitrosConsumidosChange: (v: string) => void;

  mostrarDetalleCarga: boolean;
  detalleCarga: string;
  onDetalleCargaChange: (v: string) => void;
  mostrarObservaciones: boolean;
  observaciones: string;
  onObservacionesChange: (v: string) => void;

  datosRemito: ViajeDatosRemitoDraft;
  onDatosRemitoChange: (next: ViajeDatosRemitoDraft) => void;
  datosRemitoVisibles: DatosRemitoVisibles;

  mostrarOtrosGastos: boolean;
  otrosGastos: OtroGastoDraft[];
  onOtrosGastosChange: (rows: OtroGastoDraft[]) => void;
  gastoAutor?: OtroGastoAutor;
  tenantId?: string;

  /** ID propio 1 obligatorio y vacío (después de un intento fallido). */
  faltaIdPropio1?: boolean;
  /** Hay gastos con obligatorios vacíos (después de un intento fallido de crear). */
  faltaGastos?: boolean;

  error: string | null;
  loading: boolean;

  onVolver: () => void;
}

export function ViajeCreateStep3Cierre({
  mostrarIdPropio1,
  idPropio1Requerido,
  labelIdentificacion,
  numeroIdentificacionPersonalizado,
  onNumeroIdentificacionChange,
  mostrarIdPropio2,
  labelIdPropio2,
  idPropio2,
  onIdPropio2Change,
  fechaCarga,
  horaCarga,
  fechaDescarga,
  horaDescarga,
  onFechasPatch,
  fechaCargaError,
  fechaDescargaError,
  mostrarKmLitros,
  mostrarKm,
  mostrarLitros,
  kmRecorridos,
  onKmRecorridosChange,
  litrosConsumidos,
  onLitrosConsumidosChange,
  mostrarDetalleCarga,
  detalleCarga,
  onDetalleCargaChange,
  mostrarObservaciones,
  observaciones,
  onObservacionesChange,
  datosRemito,
  onDatosRemitoChange,
  datosRemitoVisibles,
  mostrarOtrosGastos,
  otrosGastos,
  onOtrosGastosChange,
  gastoAutor,
  tenantId,
  faltaIdPropio1 = false,
  faltaGastos = false,
  error,
  loading,
  onVolver,
}: Props) {
  // "+ Agregar gasto" con uno a medias: marca los incompletos hasta que se completen.
  const [marcarGastos, setMarcarGastos] = useState(false);
  const gastosIncompletos = otrosGastosIncompletos(otrosGastos);
  useEffect(() => {
    if (marcarGastos && !gastosIncompletos) setMarcarGastos(false);
  }, [marcarGastos, gastosIncompletos]);
  return (
    <div className="flex flex-col gap-4">
      {/* Dos columnas solo si se muestran los dos campos; uno solo ocupa todo el ancho. */}
      {(mostrarIdPropio1 || mostrarIdPropio2) && (
      <div
        className={`grid grid-cols-1 items-start gap-4 ${mostrarIdPropio1 && mostrarIdPropio2 ? "lg:grid-cols-2 lg:gap-x-5" : ""}`}
      >
      {mostrarIdPropio1 && (
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-sm font-[family-name:var(--font-ui)] uppercase tracking-[0.08em] text-vialto-steel/70">
            {labelIdentificacion}{" "}
            {idPropio1Requerido && <span className="text-red-500">*</span>}
          </span>
          <input
            type="text"
            value={numeroIdentificacionPersonalizado}
            onChange={(e) => onNumeroIdentificacionChange(e.target.value)}
            placeholder="Ej: CTG-01452301"
            className={conBordeError(inputClass, faltaIdPropio1)}
          />
          <FaltaCampo show={faltaIdPropio1} />
        </div>
      )}

      {mostrarIdPropio2 && (
        <div className="flex min-w-0 flex-col gap-1">
          <span className={fieldLabelClass}>{labelIdPropio2}</span>
          <input
            type="text"
            value={idPropio2}
            onChange={(e) => onIdPropio2Change(e.target.value)}
            placeholder="Opcional"
            className={inputClass}
          />
        </div>
      )}
      </div>
      )}

      <ViajeFechaHoraFields
        fechaCarga={fechaCarga}
        horaCarga={horaCarga}
        fechaDescarga={fechaDescarga}
        horaDescarga={horaDescarga}
        onPatch={onFechasPatch}
        labelClassName={fieldLabelClass}
        inputClassName={inputClass}
        errorFechaCarga={fechaCargaError}
        errorFechaDescarga={fechaDescargaError}
      />

      {mostrarKmLitros && (mostrarKm || mostrarLitros) && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {mostrarKm && (
            <div className="flex flex-col gap-1">
              <span className={fieldLabelClass}>Km recorridos</span>
              <input
                type="number"
                value={kmRecorridos}
                onChange={(e) => onKmRecorridosChange(e.target.value)}
                placeholder="0"
                className={inputClass}
              />
            </div>
          )}
          {mostrarLitros && (
            <div className="flex flex-col gap-1">
              <span className={fieldLabelClass}>Litros consumidos</span>
              <input
                type="number"
                value={litrosConsumidos}
                onChange={(e) => onLitrosConsumidosChange(e.target.value)}
                placeholder="0"
                className={inputClass}
              />
            </div>
          )}
        </div>
      )}

      <ViajeDatosRemitoFieldset
        value={datosRemito}
        onChange={onDatosRemitoChange}
        visibles={datosRemitoVisibles}
        labelClassName={fieldLabelClass}
        inputClassName={inputClass}
        disabled={loading}
      />

      {(mostrarDetalleCarga || mostrarObservaciones) && (
      <div
        className={`grid grid-cols-1 items-start gap-4 ${mostrarDetalleCarga && mostrarObservaciones ? "lg:grid-cols-2 lg:gap-x-5" : ""}`}
      >
      {mostrarDetalleCarga && (
        <div className="flex min-w-0 flex-col gap-1">
          <span className={fieldLabelClass}>Detalle de la mercadería</span>
          <textarea
            value={detalleCarga}
            onChange={(e) => onDetalleCargaChange(e.target.value)}
            placeholder="Ej.: 20 pallets, refrigerado, precinto 1234"
            className={textareaLongClass}
          />
        </div>
      )}

      {mostrarObservaciones && (
        <div className="flex min-w-0 flex-col gap-1">
          <span className={fieldLabelClass}>Observaciones</span>
          <textarea
            value={observaciones}
            onChange={(e) => onObservacionesChange(e.target.value)}
            placeholder="Cualquier otra nota del viaje"
            className={textareaLongClass}
          />
        </div>
      )}
      </div>
      )}

      {mostrarOtrosGastos && (
        <div>
          <OtrosGastosFieldset
            rows={otrosGastos}
            onChange={onOtrosGastosChange}
            tenantId={tenantId}
            stacked
            mostrarCargadoPor={false}
            marcarIncompletos={faltaGastos || marcarGastos}
          />
          <button
            type="button"
            onClick={() => {
              // No se suma otro gasto mientras haya uno con obligatorios vacíos.
              if (otrosGastosIncompletos(otrosGastos)) {
                setMarcarGastos(true);
                return;
              }
              onOtrosGastosChange([...otrosGastos, emptyOtroGasto(gastoAutor)]);
            }}
            className="mt-2 text-xs uppercase tracking-wider px-3 py-1 border border-black/20 hover:bg-vialto-mist"
          >
            + Agregar gasto
          </button>
        </div>
      )}

      {/* Mismo aviso que el pie de los modales: rojo, a la izquierda de los botones, zumba. */}
      <div className="pt-2 flex flex-wrap justify-end items-center gap-3">
        <ErrorPieModal error={error} />
        <Button type="button" variant="secondary" className="h-12" onClick={onVolver}>
          Volver
        </Button>
        <CrudSubmitButton loading={loading} label="Crear viaje" disableWhileLoading={false} className="h-12" />
      </div>
    </div>
  );
}
