import type { RemitoFisicoEstado, Viaje } from "@/types/api";

export type ViajeDatosRemitoDraft = {
  numeroContenedor: string;
  despacho: string;
  numeroRemito: string;
  remitoFisico: "" | RemitoFisicoEstado;
  escaneado: "" | "si" | "no";
};

export type DatosRemitoVisibles = Record<keyof ViajeDatosRemitoDraft, boolean>;

export const EMPTY_DATOS_REMITO_DRAFT: ViajeDatosRemitoDraft = {
  numeroContenedor: "",
  despacho: "",
  numeroRemito: "",
  remitoFisico: "",
  escaneado: "",
};

export const REMITO_FISICO_LABELS: Record<RemitoFisicoEstado, string> = {
  si: "Sí",
  no: "No",
  foto: "Foto",
};

export function etiquetaRemitoFisico(
  val: RemitoFisicoEstado | string | null | undefined,
): string | null {
  if (!val) return null;
  return REMITO_FISICO_LABELS[val as RemitoFisicoEstado] ?? val;
}

export function etiquetaEscaneado(val: boolean | null | undefined): string | null {
  if (val === true) return "Sí";
  if (val === false) return "No";
  return null;
}

export function datosRemitoVisiblesDesdeConfig(
  isVisible: (formulario: string, campo: string) => boolean,
  formulario: "alta_viaje" | "edicion_viaje" | "detalle_viaje",
): DatosRemitoVisibles {
  return {
    numeroContenedor: isVisible(formulario, "numeroContenedor"),
    despacho: isVisible(formulario, "despacho"),
    numeroRemito: isVisible(formulario, "numeroRemito"),
    remitoFisico: isVisible(formulario, "remitoFisico"),
    escaneado: isVisible(formulario, "escaneado"),
  };
}

export type DatosRemitoViajeFields = Pick<
  Viaje,
  "numeroContenedor" | "despacho" | "numeroRemito" | "remitoFisico" | "escaneado"
>;

export function datosRemitoDraftDesdeViaje(
  v: DatosRemitoViajeFields,
): ViajeDatosRemitoDraft {
  const rf = v.remitoFisico;
  return {
    numeroContenedor: v.numeroContenedor ?? "",
    despacho: v.despacho ?? "",
    numeroRemito: v.numeroRemito ?? "",
    remitoFisico: rf === "si" || rf === "no" || rf === "foto" ? rf : "",
    escaneado:
      v.escaneado === true ? "si" : v.escaneado === false ? "no" : "",
  };
}

/** Arma solo los campos visibles del remito para POST/PATCH (vacío → null para permitir limpiar). */
export function datosRemitoPayloadParaApi(
  draft: ViajeDatosRemitoDraft,
  visibles: DatosRemitoVisibles,
): {
  numeroContenedor?: string | null;
  despacho?: string | null;
  numeroRemito?: string | null;
  remitoFisico?: RemitoFisicoEstado | null;
  escaneado?: boolean | null;
} {
  return {
    ...(visibles.numeroContenedor
      ? { numeroContenedor: draft.numeroContenedor.trim() || null }
      : {}),
    ...(visibles.despacho ? { despacho: draft.despacho.trim() || null } : {}),
    ...(visibles.numeroRemito
      ? { numeroRemito: draft.numeroRemito.trim() || null }
      : {}),
    ...(visibles.remitoFisico
      ? { remitoFisico: draft.remitoFisico || null }
      : {}),
    ...(visibles.escaneado
      ? {
          escaneado:
            draft.escaneado === "si"
              ? true
              : draft.escaneado === "no"
                ? false
                : null,
        }
      : {}),
  };
}

/** Columnas con valor de Datos del remito para mostrar en el detalle del viaje. */
export function datosRemitoColumnasDetalle(
  v: DatosRemitoViajeFields,
  isFieldVisible: (campo: keyof ViajeDatosRemitoDraft) => boolean,
): Array<{ key: keyof ViajeDatosRemitoDraft; label: string; value: string }> {
  const candidatos: Array<{
    key: keyof ViajeDatosRemitoDraft;
    label: string;
    value: string;
  }> = [
    {
      key: "numeroRemito",
      label: "N° de remito",
      value: v.numeroRemito?.trim() || "",
    },
    {
      key: "remitoFisico",
      label: "Remito físico",
      value: etiquetaRemitoFisico(v.remitoFisico) ?? "",
    },
    {
      key: "escaneado",
      label: "Escaneado",
      value: etiquetaEscaneado(v.escaneado) ?? "",
    },
    {
      key: "numeroContenedor",
      label: "N° de contenedor",
      value: v.numeroContenedor?.trim() || "",
    },
    {
      key: "despacho",
      label: "Despacho",
      value: v.despacho?.trim() || "",
    },
  ];
  return candidatos.filter((c) => c.value !== "" && isFieldVisible(c.key));
}

type Props = {
  value: ViajeDatosRemitoDraft;
  onChange: (next: ViajeDatosRemitoDraft) => void;
  visibles: DatosRemitoVisibles;
  labelClassName: string;
  inputClassName: string;
  className?: string;
  disabled?: boolean;
};

export function ViajeDatosRemitoFieldset({
  value,
  onChange,
  visibles,
  labelClassName,
  inputClassName,
  className,
  disabled = false,
}: Props) {
  const hayAlguno = Object.values(visibles).some(Boolean);
  if (!hayAlguno) return null;

  function patch(partial: Partial<ViajeDatosRemitoDraft>) {
    onChange({ ...value, ...partial });
  }

  return (
    <div className={`flex flex-col gap-1.5${className ? ` ${className}` : ""}`}>
      <span className={labelClassName}>Datos del remito</span>
      <div className="grid grid-cols-1 gap-3 border border-black/10 bg-white p-3 sm:grid-cols-2 sm:p-4 lg:grid-cols-3">
        {visibles.numeroRemito && (
          <div className="flex min-w-0 flex-col gap-1">
            <span className={labelClassName}>N° de remito</span>
            <input
              type="text"
              value={value.numeroRemito}
              onChange={(e) => patch({ numeroRemito: e.target.value })}
              placeholder="Ej: 0001-00001400 o No tiene remito"
              disabled={disabled}
              className={inputClassName}
            />
          </div>
        )}
        {visibles.remitoFisico && (
          <div className="flex min-w-0 flex-col gap-1">
            <span className={labelClassName}>Remito físico</span>
            <select
              value={value.remitoFisico}
              onChange={(e) =>
                patch({ remitoFisico: e.target.value as "" | RemitoFisicoEstado })
              }
              disabled={disabled}
              className={inputClassName}
            >
              <option value="">— Sin especificar —</option>
              <option value="si">Sí</option>
              <option value="no">No</option>
              <option value="foto">Foto</option>
            </select>
          </div>
        )}
        {visibles.escaneado && (
          <div className="flex min-w-0 flex-col gap-1">
            <span className={labelClassName}>Escaneado</span>
            <select
              value={value.escaneado}
              onChange={(e) =>
                patch({ escaneado: e.target.value as "" | "si" | "no" })
              }
              disabled={disabled}
              className={inputClassName}
            >
              <option value="">— Sin especificar —</option>
              <option value="si">Sí</option>
              <option value="no">No</option>
            </select>
          </div>
        )}
        {visibles.numeroContenedor && (
          <div className="flex min-w-0 flex-col gap-1">
            <span className={labelClassName}>N° de contenedor</span>
            <input
              type="text"
              value={value.numeroContenedor}
              onChange={(e) => patch({ numeroContenedor: e.target.value })}
              placeholder="Ej: OOCU 478298 0"
              disabled={disabled}
              className={inputClassName}
            />
          </div>
        )}
        {visibles.despacho && (
          <div className="flex min-w-0 flex-col gap-1">
            <span className={labelClassName}>Despacho</span>
            <input
              type="text"
              value={value.despacho}
              onChange={(e) => patch({ despacho: e.target.value })}
              placeholder="Ej: IC05 030782P"
              disabled={disabled}
              className={inputClassName}
            />
          </div>
        )}
      </div>
    </div>
  );
}
