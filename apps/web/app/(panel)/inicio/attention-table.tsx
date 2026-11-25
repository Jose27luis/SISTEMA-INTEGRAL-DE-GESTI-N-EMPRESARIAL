'use client';

import type { TareaResumen } from '@sige/types';
import { cn } from '@sige/ui/cn';
import Link from 'next/link';
import { type ReactNode, useState } from 'react';
import { EstadoTareaInsignia, PrioridadInsignia } from '@/components/task-badges';
import { formatearPlazo } from '@/lib/format';

interface Pestana {
  clave: string;
  titulo: string;
  tareas: TareaResumen[];
  total: number;
  vacio: string;
  enlace: string;
}

export function CuadroAtencion({ pestanas }: { pestanas: Pestana[] }): ReactNode {
  const [elegida, setElegida] = useState(pestanas.find(({ tareas }) => tareas.length > 0)?.clave ?? pestanas[0]?.clave ?? '');
  const actual = pestanas.find(({ clave }) => clave === elegida) ?? pestanas[0];

  if (actual === undefined) {
    return null;
  }

  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" aria-label="Qué atender" className="flex flex-wrap gap-1.5">
        {pestanas.map((pestana) => (
          <button
            key={pestana.clave}
            type="button"
            role="tab"
            aria-selected={pestana.clave === actual.clave}
            onClick={() => {
              setElegida(pestana.clave);
            }}
            className={cn(
              'inline-flex min-h-9 items-center gap-2 rounded-full border px-3.5 text-sm font-semibold transition-all',
              pestana.clave === actual.clave
                ? 'border-marino bg-marino text-superficie shadow-sm'
                : 'border-borde bg-superficie text-apagado hover:border-marino-claro hover:text-marino',
            )}
          >
            {pestana.titulo}
            <span
              className={cn(
                'rounded-full px-1.5 text-[0.6875rem] tabular-nums',
                pestana.clave === actual.clave ? 'bg-superficie/20' : pestana.total > 0 ? 'bg-rojo-suave text-rojo' : 'bg-fondo',
              )}
            >
              {pestana.total}
            </span>
          </button>
        ))}
      </div>

      {actual.tareas.length === 0 ? (
        <p className="rounded-lg border border-dashed border-borde px-4 py-6 text-center text-sm text-apagado">{actual.vacio}</p>
      ) : (
        <div key={actual.clave} className="overflow-x-auto rounded-lg border border-borde motion-safe:animate-entrar">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className="bg-fondo text-xs tracking-wide text-apagado uppercase">
              <tr>
                <th scope="col" className="px-3 py-2.5 font-semibold">
                  Tarea
                </th>
                <th scope="col" className="px-3 py-2.5 font-semibold">
                  Responsable
                </th>
                <th scope="col" className="px-3 py-2.5 font-semibold">
                  Vence
                </th>
                <th scope="col" className="px-3 py-2.5 font-semibold">
                  Prioridad
                </th>
                <th scope="col" className="px-3 py-2.5 font-semibold">
                  Estado
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borde">
              {actual.tareas.map((tarea) => (
                <tr key={tarea.id} className="transition-colors hover:bg-fondo/70">
                  <td className="max-w-[18rem] px-3 py-2.5">
                    <Link href={`/tareas/${tarea.id}`} className="block truncate font-semibold text-marino hover:underline">
                      {tarea.titulo}
                    </Link>
                    <span className="block truncate text-xs text-apagado">
                      {tarea.codigo} · {tarea.cliente?.nombre ?? 'Interna'}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">{tarea.responsable.nombre}</td>
                  <td className={cn('px-3 py-2.5 whitespace-nowrap', tarea.atrasada ? 'font-semibold text-rojo' : 'text-tinta')}>
                    {formatearPlazo(tarea.fechaLimite, tarea.horaLimite)}
                  </td>
                  <td className="px-3 py-2.5">
                    <PrioridadInsignia prioridad={tarea.prioridad} />
                  </td>
                  <td className="px-3 py-2.5">
                    <EstadoTareaInsignia estado={tarea.estado} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {actual.total > actual.tareas.length ? (
        <Link href={actual.enlace} className="self-start text-sm font-semibold text-marino-claro hover:underline">
          Ver las {actual.total} en Tareas →
        </Link>
      ) : null}
    </div>
  );
}
