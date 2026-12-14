import { useId, useRef, useState, type ReactNode } from 'react';
import { Upload } from 'lucide-react';
import { AdjuntoPreviewModal } from '@/components/shared/AdjuntoPreviewModal';
import { isComprobanteFile } from '@/lib/comprobanteUpload';
import { marcarModalModificado } from '@/lib/descarteModal';
import { AyudaIcono } from '@/components/ui/AyudaIcono';

const LABEL =
  'text-sm font-[family-name:var(--font-ui)] uppercase tracking-[0.08em] text-vialto-steel';
const BTN =
  'inline-flex items-center gap-1.5 h-9 px-3 text-xs uppercase tracking-wider border border-black/20 bg-white hover:bg-vialto-mist disabled:opacity-50';
const BTN_ACCION =
  'h-8 px-3 text-xs uppercase tracking-wider border border-black/20 bg-white text-vialto-charcoal hover:bg-vialto-mist disabled:opacity-50';

const MAX_BYTES = 10 * 1024 * 1024;
const ACCEPT =
  '.pdf,application/pdf,image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif';

export function ComprobanteAdjuntoField({
  file,
  existingUrl,
  onFileChange,
  onClearExisting,
  disabled = false,
  label = 'Comprobante',
  labelClassName = `${LABEL} mb-1`,
  error,
}: {
  /**
   * Clase del label, para que coincida con los campos de al lado cuando va en una fila
   * (ej. a la izquierda del número de comprobante). Incluye su margen inferior.
   */
  labelClassName?: string;
  file: File | null;
  /** URL ya guardada (edición). */
  existingUrl?: string | null;
  onFileChange: (file: File | null) => void;
  onClearExisting?: () => void;
  disabled?: boolean;
  label?: ReactNode;
  error?: string | null;
}) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const hasExisting = Boolean(existingUrl?.trim()) && !file;
  const hasSelection = Boolean(file) || hasExisting;

  function clearInput() {
    if (inputRef.current) inputRef.current.value = '';
  }

  function handleSelect(next: File | null) {
    marcarModalModificado();
    setLocalError(null);
    if (!next) {
      onFileChange(null);
      setPreviewOpen(false);
      clearInput();
      return;
    }
    if (!isComprobanteFile(next)) {
      setLocalError('Solo se permiten PDF o imágenes (JPG, PNG, WEBP).');
      clearInput();
      return;
    }
    if (next.size > MAX_BYTES) {
      setLocalError('El archivo no puede superar 10 MB.');
      clearInput();
      return;
    }
    onFileChange(next);
  }

  function handleQuitar() {
    marcarModalModificado();
    setLocalError(null);
    setPreviewOpen(false);
    if (file) {
      onFileChange(null);
      clearInput();
      return;
    }
    onClearExisting?.();
  }

  const displayName = file?.name ?? (hasExisting ? 'Comprobante adjunto' : null);
  const errMsg = error ?? localError;

  return (
    <>
      <div className="flex min-w-0 flex-col">
        <span className={`${labelClassName} flex items-center gap-1`}>
          {label}
          {!hasSelection && <AyudaIcono texto="PDF o imagen, máximo 10 MB." />}
        </span>

        {!hasSelection ? (
          <div className="flex flex-wrap items-start gap-2">
            <button
              type="button"
              disabled={disabled}
              onClick={() => inputRef.current?.click()}
              className={BTN}
            >
              <Upload className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />
              Adjuntar archivo
            </button>
            <input
              ref={inputRef}
              id={inputId}
              type="file"
              accept={ACCEPT}
              disabled={disabled}
              className="sr-only"
              onChange={(e) => {
                const selected = e.target.files?.[0] ?? null;
                if (selected) handleSelect(selected);
              }}
            />
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2 rounded border border-black/10 bg-vialto-mist/30 px-3 py-2">
            <span
              className="text-sm text-vialto-charcoal truncate max-w-full"
              title={displayName ?? undefined}
            >
              {displayName}
            </span>
            <button
              type="button"
              disabled={disabled}
              onClick={() => setPreviewOpen(true)}
              className={BTN_ACCION}
            >
              Ver
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={handleQuitar}
              className="text-xs uppercase tracking-wider text-vialto-fire hover:underline disabled:opacity-50"
            >
              Quitar
            </button>
            <input
              ref={inputRef}
              type="file"
              accept={ACCEPT}
              disabled={disabled}
              className="sr-only"
              onChange={(e) => {
                const selected = e.target.files?.[0] ?? null;
                if (selected) handleSelect(selected);
              }}
            />
          </div>
        )}

        {errMsg && (
          <p className="mt-1 text-xs font-medium text-red-600">{errMsg}</p>
        )}
      </div>

      {previewOpen && file && (
        <AdjuntoPreviewModal
          file={file}
          title="Comprobante"
          onClose={() => setPreviewOpen(false)}
        />
      )}
      {previewOpen && !file && existingUrl && (
        <AdjuntoPreviewModal
          url={existingUrl}
          title="Comprobante"
          onClose={() => setPreviewOpen(false)}
        />
      )}
    </>
  );
}
