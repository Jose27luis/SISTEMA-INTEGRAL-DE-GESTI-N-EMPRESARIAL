'use client';

import { AYUDAS_CONFIRMACION, ETIQUETAS_CONFIRMACION, TIPOS_CONFIRMACION, type TipoConfirmacion } from '@sige/types';
import { cn } from '@sige/ui/cn';
import { Camera, Check, CircleCheckBig, FileUp, Hash, Link2, type LucideIcon, NotebookPen } from 'lucide-react';
import type { ReactNode } from 'react';

export interface ConfirmacionElegida {
  tipo: TipoConfirmacion;
  etiqueta: string;
}

const ICONOS: Record<TipoConfirmacion, LucideIcon> = {
  ARCHIVO: FileUp,
  FOTO: Camera,
  NOTA: NotebookPen,
  DATO: Hash,
  ENLACE: Link2,
};

const ETIQUETA_DETALLE: Record<TipoConfirmacion, { etiqueta: string; ayuda: string }> = {
  ARCHIVO: { etiqueta: 'Qué archivo se espera', ayuda: 'Opcional. Ejemplo: constancia de presentación en PDF.' },
  FOTO: { etiqueta: 'Qué debe mostrar la imagen', ayuda: 'Opcional. Ejemplo: captura del pago realizado.' },
  NOTA: { etiqueta: 'Qué debe explicar', ayuda: 'Opcional. Ejemplo: resultado de la gestión.' },
  DATO: { etiqueta: 'Nombre del dato', ayuda: 'Obligatorio. Ejemplo: N° de constancia.' },
  ENLACE: { etiqueta: 'A qué debe llevar el enlace', ayuda: 'Opcional. Ejemplo: carpeta con los documentos.' },
};

interface PropiedadesSelectorConfirmacion {
  elegidas: readonly ConfirmacionElegida[];
  onCambiar: (elegidas: ConfirmacionElegida[]) => void;
  error?: string | undefined;
}

export function SelectorConfirmacion({ elegidas, onCambiar, error }: PropiedadesSelectorConfirmacion): ReactNode {
  const alternar = (tipo: TipoConfirmacion): void => {
    onCambiar(
      elegidas.some((elegida) => elegida.tipo === tipo)
        ? elegidas.filter((elegida) => elegida.tipo !== tipo)
        : [...elegidas, { tipo, etiqueta: '' }],
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <div
        className={cn(
          'flex items-start gap-3 rounded-lg border px-4 py-3 transition-colors',
          elegidas.length === 0 ? 'border-verde/50 bg-verde-suave' : 'border-borde bg-fondo',
        )}
      >
        <CircleCheckBig aria-hidden="true" className={cn('mt-0.5 size-5 shrink-0', elegidas.length === 0 ? 'text-verde' : 'text-apagado')} />
        <p className="text-sm text-tinta">
          <span className="font-semibold">{elegidas.length === 0 ? 'Solo confirmar' : 'Con el botón «Hecho» al final'}</span>
          <span className="block text-apagado">
            {elegidas.length === 0
              ? 'El responsable termina la tarea con un toque en «Hecho». No se le pide nada más.'
              : 'El botón «Hecho» se habilita cuando el responsable cumpla todo lo que marque aquí.'}
          </span>
        </p>
      </div>

      <div role="group" aria-label="Qué debe presentar el responsable" className="grid grid-cols-1 gap-2 @container sm:grid-cols-2 xl:grid-cols-3">
        {TIPOS_CONFIRMACION.map((tipo) => {
          const Icono = ICONOS[tipo];
          const elegida = elegidas.some((actual) => actual.tipo === tipo);

          return (
            <button
              key={tipo}
              type="button"
              role="checkbox"
              aria-checked={elegida}
              onClick={() => {
                alternar(tipo);
              }}
              className={cn(
                'flex items-start gap-3 rounded-lg border p-3 text-left transition-all',
                elegida
                  ? 'border-marino bg-marino/5 shadow-sm ring-2 ring-marino/20'
                  : 'border-borde bg-superficie hover:border-marino-claro hover:shadow-sm',
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'grid size-9 shrink-0 place-items-center rounded-full transition-colors',
                  elegida ? 'bg-marino text-superficie' : 'bg-fondo text-marino',
                )}
              >
                {elegida ? <Check className="size-5 motion-safe:animate-pop" strokeWidth={3} /> : <Icono className="size-4" />}
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="text-sm font-semibold text-tinta">{ETIQUETAS_CONFIRMACION[tipo]}</span>
                <span className="text-xs text-apagado">{AYUDAS_CONFIRMACION[tipo]}</span>
              </span>
            </button>
          );
        })}
      </div>

      {elegidas.length === 0 ? null : (
        <div className="flex flex-col gap-3 rounded-lg border border-borde p-3 motion-safe:animate-entrar">
          {elegidas.map((elegida) => {
            const detalle = ETIQUETA_DETALLE[elegida.tipo];
            const falta = elegida.tipo === 'DATO' && elegida.etiqueta.trim().length < 2;

            return (
              <div key={elegida.tipo} className="flex flex-col gap-1.5">
                <label htmlFor={`confirmacion-${elegida.tipo}`} className="text-sm font-medium text-tinta">
                  {ETIQUETAS_CONFIRMACION[elegida.tipo]} · {detalle.etiqueta}
                </label>
                <input
                  id={`confirmacion-${elegida.tipo}`}
                  type="text"
                  maxLength={120}
                  value={elegida.etiqueta}
                  aria-invalid={falta}
                  onChange={(evento) => {
                    onCambiar(
                      elegidas.map((actual) => (actual.tipo === elegida.tipo ? { ...actual, etiqueta: evento.target.value } : actual)),
                    );
                  }}
                  className={cn(
                    'h-11 rounded-md border bg-superficie px-3 text-sm text-tinta focus:border-marino-claro focus:outline-none',
                    falta ? 'border-rojo' : 'border-borde',
                  )}
                />
                <span className={cn('text-xs', falta ? 'font-medium text-rojo' : 'text-apagado')}>{detalle.ayuda}</span>
              </div>
            );
          })}
        </div>
      )}
      {error === undefined ? null : <p className="text-sm font-medium text-rojo">{error}</p>}
    </div>
  );
}
