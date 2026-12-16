/**
 * Switch con su texto al lado, para la línea del título de un listado (ej. "Solo con saldo"
 * en Cuenta corriente). Mismo dibujo que `ToggleSwitch` de la configuración: charcoal =
 * prendido, gris = apagado, esquinas rectas. Todo el renglón (switch + texto) se puede tocar,
 * así en celular no hace falta apuntarle al switch.
 */
export function SwitchFiltro({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (valor: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap px-1 text-sm font-medium text-vialto-steel transition-colors hover:text-vialto-charcoal"
    >
      <span
        aria-hidden
        className={[
          'inline-flex h-6 w-11 shrink-0 items-center rounded-none transition-colors',
          checked ? 'bg-vialto-charcoal' : 'bg-black/15',
        ].join(' ')}
      >
        <span
          className={[
            'h-5 w-5 rounded-none bg-white shadow transition-transform',
            checked ? 'translate-x-5' : 'translate-x-0.5',
          ].join(' ')}
        />
      </span>
      <span className={checked ? 'text-vialto-charcoal' : ''}>{label}</span>
    </button>
  );
}
