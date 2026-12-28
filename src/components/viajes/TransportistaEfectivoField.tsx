import type { Transportista } from "@/types/api";
import { TransportistaSearchSelect } from "@/components/forms/MaestroSearchSelects";
import { FaltaCampo } from "@/components/shared/FaltaCampo";

interface TransportistaEfectivoFieldProps {
  transportistaId: string;
  transportistas: Transportista[];
  realizaFlete: boolean;
  transportistaEfectivoId: string;
  error?: string | null;
  showErrorMessage?: boolean;
  onRealizaFleteChange: (v: boolean) => void;
  onTransportistaEfectivoIdChange: (id: string) => void;
  disabled?: boolean;
  selectDisabled?: boolean;
  labelSingular: string;
  transpFrase: string;
  radioGroupName: string;
  labelClassName: string;
  inputClassName: string;
  onNuevoTransportista?: () => void;
}

/**
 * Campo para registrar el transportista que realiza el flete cuando difiere del
 * proveedor contratante. Si el proveedor elegido es intermediario se muestra
 * directamente como selector opcional sin preguntar si realiza el flete.
 */
export function TransportistaEfectivoField({
  transportistaId,
  transportistas,
  realizaFlete,
  transportistaEfectivoId,
  error,
  showErrorMessage = true,
  onRealizaFleteChange,
  onTransportistaEfectivoIdChange,
  disabled = false,
  selectDisabled,
  labelSingular,
  transpFrase,
  radioGroupName,
  labelClassName,
  inputClassName,
  onNuevoTransportista,
}: TransportistaEfectivoFieldProps) {
  if (!transportistaId) return null;

  const proveedorSeleccionado = transportistas.find((t) => t.id === transportistaId);
  const esIntermediario = proveedorSeleccionado?.tipo === "intermediario";
  const transportistasEfectivos = transportistas.filter(
    (t) =>
      (t.tipo ?? "transportista") === "transportista" &&
      t.id !== transportistaId,
  );
  const selectBloqueado = selectDisabled ?? disabled;

  if (esIntermediario) {
    return (
      <div className="flex flex-col gap-1 rounded border border-black/10 bg-vialto-mist/40 px-3 py-3">
        <span className={labelClassName}>
          {labelSingular} que realiza el flete{" "}
          <span className="font-normal text-vialto-steel">(opcional)</span>
        </span>
        <TransportistaSearchSelect
          transportistas={transportistasEfectivos}
          value={transportistaEfectivoId}
          onChange={(id) => {
            if (!id.trim()) {
              onRealizaFleteChange(true);
              return;
            }
            onRealizaFleteChange(false);
            onTransportistaEfectivoIdChange(id);
          }}
          disabled={selectBloqueado}
          inputClassName={inputClassName}
          placeholderCerrado="Sin especificar"
          emptyListChoiceLabel="Sin especificar"
          aria-label={`${labelSingular} que realiza el flete`}
          onNuevo={onNuevoTransportista}
        />
        {showErrorMessage && (
          <FaltaCampo show={!!error} texto={error ?? undefined} />
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2 rounded border border-black/10 bg-vialto-mist/40 px-3 py-3">
      <span className={labelClassName}>
        ¿El {transpFrase} seleccionado realiza el flete?
      </span>
      <div className="flex gap-5">
        <label
          className={`flex items-center gap-2 text-sm ${disabled ? "cursor-not-allowed text-vialto-steel/70" : "cursor-pointer"}`}
        >
          <input
            type="radio"
            disabled={disabled}
            name={radioGroupName}
            checked={realizaFlete}
            onChange={() => onRealizaFleteChange(true)}
            className="accent-vialto-charcoal disabled:opacity-60"
          />
          Sí
        </label>
        <label
          className={`flex items-center gap-2 text-sm ${disabled ? "cursor-not-allowed text-vialto-steel/70" : "cursor-pointer"}`}
        >
          <input
            type="radio"
            disabled={disabled}
            name={radioGroupName}
            checked={!realizaFlete}
            onChange={() => onRealizaFleteChange(false)}
            className="accent-vialto-charcoal disabled:opacity-60"
          />
          No
        </label>
      </div>
      {!realizaFlete && (
        <div className="mt-1 flex min-w-0 flex-col gap-1">
          <span className={labelClassName}>
            {labelSingular} que realiza el flete{" "}
            <span className="text-red-500">*</span>
          </span>
          <TransportistaSearchSelect
            transportistas={transportistasEfectivos}
            value={transportistaEfectivoId}
            onChange={onTransportistaEfectivoIdChange}
            disabled={selectBloqueado}
            inputClassName={inputClassName}
            aria-label={`${labelSingular} que realiza el flete`}
            onNuevo={onNuevoTransportista}
          />
          {showErrorMessage && (
            <FaltaCampo show={!!error} texto={error ?? undefined} />
          )}
        </div>
      )}
    </div>
  );
}
