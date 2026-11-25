'use client';

import { cn } from '@sige/ui/cn';
import { CalendarClock, ClipboardCheck, MessageSquare, ShieldCheck, Workflow } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { ArchivoAdjunto } from '@/components/file-viewer';
import { formatearFechaHora } from '@/lib/format';
import type { EventoLinea, TipoEvento } from './timeline-events';

const FILTROS: { clave: TipoEvento | 'todo'; etiqueta: string }[] = [
  { clave: 'todo', etiqueta: 'Todo' },
  { clave: 'avance', etiqueta: 'Avances' },
  { clave: 'comentario', etiqueta: 'Comentarios' },
  { clave: 'revision', etiqueta: 'Revisiones' },
  { clave: 'estado', etiqueta: 'Estados' },
  { clave: 'plazo', etiqueta: 'Plazo' },
];

const ICONOS: Record<TipoEvento, typeof ClipboardCheck> = {
  avance: ClipboardCheck,
  comentario: MessageSquare,
  revision: ShieldCheck,
  estado: Workflow,
  plazo: CalendarClock,
};

const TONOS: Record<EventoLinea['tono'], string> = {
  marino: 'bg-marino-claro text-superficie',
  verde: 'bg-verde text-superficie',
  rojo: 'bg-rojo text-superficie',
  dorado: 'bg-dorado text-marino',
  gris: 'bg-fondo text-marino border border-borde',
};

export function LineaDeTiempo({ eventos, pie }: { eventos: readonly EventoLinea[]; pie?: ReactNode }): ReactNode {
  const [filtro, setFiltro] = useState<TipoEvento | 'todo'>('todo');
  const visibles = filtro === 'todo' ? eventos : eventos.filter(({ tipo }) => tipo === filtro);
  const cantidad = (clave: TipoEvento | 'todo'): number =>
    clave === 'todo' ? eventos.length : eventos.filter(({ tipo }) => tipo === clave).length;

  return (
    <div className="flex flex-col gap-5">
      <div role="tablist" aria-label="Filtrar historial" className="flex flex-wrap gap-1.5">
        {FILTROS.filter(({ clave }) => clave === 'todo' || cantidad(clave) > 0).map(({ clave, etiqueta }) => (
          <button
            key={clave}
            type="button"
            role="tab"
            aria-selected={filtro === clave}
            onClick={() => {
              setFiltro(clave);
            }}
            className={cn(
              'inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-all',
              filtro === clave
                ? 'border-marino bg-marino text-superficie shadow-sm'
                : 'border-borde bg-superficie text-apagado hover:border-marino-claro hover:text-marino',
            )}
          >
            {etiqueta}
            <span
              className={cn(
                'rounded-full px-1.5 text-[0.6875rem] font-bold tabular-nums',
                filtro === clave ? 'bg-superficie/20' : 'bg-fondo',
              )}
            >
              {cantidad(clave)}
            </span>
          </button>
        ))}
      </div>

      {pie}

      {visibles.length === 0 ? (
        <p className="text-sm text-apagado">No hay movimientos de este tipo.</p>
      ) : (
        <ol key={filtro} className="relative flex flex-col gap-5 before:absolute before:top-2 before:bottom-2 before:left-[1.0625rem] before:w-0.5 before:bg-borde">
          {visibles.map((evento, indice) => {
            const Icono = ICONOS[evento.tipo];

            return (
              <li
                key={evento.id}
                className="relative flex gap-3 motion-safe:animate-entrar"
                style={{ animationDelay: `${String(Math.min(indice, 12) * 45)}ms` }}
              >
                <span className={cn('relative z-10 grid size-9 shrink-0 place-items-center rounded-full shadow-sm', TONOS[evento.tono])}>
                  <Icono aria-hidden="true" className="size-4" />
                </span>
                <div className="min-w-0 flex-1 rounded-lg border border-borde bg-superficie px-4 py-3 transition-shadow hover:shadow-[0_6px_18px_rgb(1_41_93/0.07)]">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <p className="font-semibold break-words text-marino">{evento.titulo}</p>
                    <time dateTime={evento.fecha} className="text-xs text-apagado">
                      {formatearFechaHora(evento.fecha)}
                    </time>
                  </div>
                  <p className="text-xs text-apagado">{evento.autor}</p>
                  {evento.etiquetas.length === 0 ? null : (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {evento.etiquetas.map((etiqueta) => (
                        <span key={etiqueta} className="rounded-full bg-fondo px-2 py-0.5 text-[0.6875rem] font-semibold text-marino">
                          {etiqueta}
                        </span>
                      ))}
                    </div>
                  )}
                  {evento.texto === null ? null : (
                    <p className="mt-2 text-sm whitespace-pre-line text-tinta">{evento.texto}</p>
                  )}
                  {evento.detalles.length === 0 ? null : (
                    <dl className="mt-2 flex flex-col gap-1 text-sm">
                      {evento.detalles.map(({ etiqueta, valor }, posicion) => (
                        <div key={`${etiqueta}-${String(posicion)}`}>
                          <dt className="inline font-semibold text-tinta">{etiqueta}: </dt>
                          <dd className="inline text-apagado">{valor}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  {evento.evidencias.length === 0 ? null : (
                    <ul className="mt-3 grid gap-2 @container sm:grid-cols-2">
                      {evento.evidencias.map((evidencia) => (
                        <li key={evidencia.id} className="min-w-0">
                          <ArchivoAdjunto id={evidencia.id} nombre={evidencia.nombre} tamanoBytes={evidencia.tamanoBytes} />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
