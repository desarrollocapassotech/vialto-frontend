import { CrudFieldError } from '@/components/crud/CrudFieldError';
import { ClienteSearchSelect } from '@/components/forms/MaestroSearchSelects';
import { STOCK_FORM_INPUT as INPUT, STOCK_FORM_LABEL as LABEL } from '@/lib/stockFormLayout';
import type { Cliente, Deposito } from '@/types/api';
import { ordenarAlfabetico } from '@/lib/ordenAlfabetico';
import { AyudaIcono } from '@/components/ui/AyudaIcono';
import { conBordeError } from '@/lib/bordeError';

export function EgresoWizardStep1({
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
}) {
  const sinDepositosConStock = !clientesLoading && clienteId && depositos.length === 0;

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg border border-black/10 p-6 space-y-6">
        <div className="space-y-1">
          <label className={`${LABEL} flex items-center gap-1`}>
            Cliente <span className="text-red-500">*</span>
            <AyudaIcono texto="Solo aparecen los clientes que tienen mercadería en el depósito." />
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
            disabled={clientesLoading || !clienteId}
            className={`${INPUT} disabled:opacity-50 ${fieldErrors.depositoId ? 'border-red-400' : ''}`}
          >
            <option value="">
              {!clienteId ? 'Primero elegí un cliente…' : 'Elegí un depósito…'}
            </option>
            {ordenarAlfabetico(depositos, (d) => d.nombre).map((d) => (
              <option key={d.id} value={d.id}>
                {d.nombre}
              </option>
            ))}
          </select>
          {sinDepositosConStock && (
            <p className="text-xs text-amber-600">
              Este cliente no tiene stock disponible en ningún depósito.
            </p>
          )}
          <CrudFieldError message={fieldErrors.depositoId} />
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onContinuar}
          disabled={clientesLoading}
          className="inline-flex items-center gap-2 px-6 py-2.5 bg-vialto-charcoal text-white text-sm font-semibold rounded hover:bg-vialto-charcoal/90 transition-colors disabled:opacity-50"
        >
          Continuar →
        </button>
      </div>
    </div>
  );
}
