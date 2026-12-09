import { CrudFieldError } from '@/components/crud/CrudFieldError';
import { ClienteSearchSelect } from '@/components/forms/MaestroSearchSelects';
import { STOCK_FORM_INPUT as INPUT, STOCK_FORM_LABEL as LABEL } from '@/lib/stockFormLayout';
import type { ReactNode } from 'react';
import { conBordeError } from '@/lib/bordeError';
import type { Cliente, Deposito } from '@/types/api';
import { ordenarAlfabetico } from '@/lib/ordenAlfabetico';

export function IngresoWizardStep1({
  clientes,
  clienteId,
  onClienteChange,
  clientesLoading,
  depositos,
  depositoId,
  onDepositoChange,
  fieldErrors,
  onNuevoCliente,
  onContinuar,
  extra,
}: {
  clientes: Cliente[];
  clienteId: string;
  onClienteChange: (id: string) => void;
  clientesLoading: boolean;
  depositos: Deposito[];
  depositoId: string;
  onDepositoChange: (id: string) => void;
  fieldErrors: Record<string, string>;
  onNuevoCliente?: () => void;
  onContinuar: () => void;
  /** Fecha, remito, fotos y observaciones: van en este mismo paso, debajo del depósito. */
  extra?: ReactNode;
}) {
  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg border border-black/10 p-6 space-y-6">
        <div className="space-y-1">
          <label className={LABEL}>
            Cliente <span className="text-red-500">*</span>
          </label>
          <ClienteSearchSelect
            clientes={clientes}
            value={clienteId}
            onChange={onClienteChange}
            loading={clientesLoading}
            inputClassName={conBordeError(INPUT, Boolean(fieldErrors.clienteId))}
            onNuevo={onNuevoCliente}
          />
          <CrudFieldError message={fieldErrors.clienteId} />
        </div>

        <div className="space-y-1">
          <label className={LABEL}>
            Depósito <span className="text-red-500">*</span>
          </label>
          <select
            value={depositoId}
            onChange={(e) => onDepositoChange(e.target.value)}
            className={`${INPUT} ${fieldErrors.depositoId ? 'border-red-400' : ''}`}
          >
            <option value="">Elegí un depósito…</option>
            {ordenarAlfabetico(depositos, (d) => d.nombre).map((d) => (
              <option key={d.id} value={d.id}>
                {d.nombre}
              </option>
            ))}
          </select>
          <CrudFieldError message={fieldErrors.depositoId} />
        </div>

        {extra}
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onContinuar}
          className="inline-flex items-center gap-2 px-6 py-2.5 bg-vialto-charcoal text-white text-sm font-semibold rounded hover:bg-vialto-charcoal/90 transition-colors"
        >
          Continuar →
        </button>
      </div>
    </div>
  );
}
