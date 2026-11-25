'use client';

import { cn } from '@sige/ui/cn';
import Link from 'next/link';
import { type ReactNode, useState } from 'react';
import { BotonVista, Leyenda, type SerieGrafico } from './column-chart';

export interface FilaApilada {
  id: string;
  etiqueta: string;
  detalle?: string;
  enlace?: string;
  valores: Record<string, number>;
  complemento?: ReactNode;
}

interface PropiedadesBarrasApiladas {
  series: readonly SerieGrafico[];
  filas: readonly FilaApilada[];
  descripcion: string;
  columnasCuadro?: { titulo: string; valor: (fila: FilaApilada) => ReactNode }[];
  vacio: string;
}

export function BarrasApiladas({ series, filas, descripcion, columnasCuadro = [], vacio }: PropiedadesBarrasApiladas): ReactNode {
  const [activa, setActiva] = useState<string | null>(null);
  const [tabla, setTabla] = useState(false);
  const total = (fila: FilaApilada): number => series.reduce((suma, { clave }) => suma + (fila.valores[clave] ?? 0), 0);
  const maximo = Math.max(1, ...filas.map(total));

  if (filas.length === 0) {
    return <p className="text-sm text-apagado">{vacio}</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Leyenda series={series} />
        <BotonVista
          tabla={tabla}
          onCambiar={() => {
            setTabla((actual) => !actual);
          }}
        />
      </div>
      {tabla ? (
        <div className="overflow-x-auto rounded-lg border border-borde motion-safe:animate-entrar">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <caption className="sr-only">{descripcion}</caption>
            <thead className="bg-fondo text-xs tracking-wide text-apagado uppercase">
              <tr>
                <th scope="col" className="px-3 py-2 font-semibold">
                  Nombre
                </th>
                {series.map((serie) => (
                  <th key={serie.clave} scope="col" className="px-3 py-2 text-right font-semibold">
                    {serie.nombre}
                  </th>
                ))}
                {columnasCuadro.map((columna) => (
                  <th key={columna.titulo} scope="col" className="px-3 py-2 text-right font-semibold">
                    {columna.titulo}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-borde">
              {filas.map((fila) => (
                <tr key={fila.id} className="hover:bg-fondo/60">
                  <th scope="row" className="px-3 py-2 font-medium">
                    {fila.enlace === undefined ? (
                      fila.etiqueta
                    ) : (
                      <Link href={fila.enlace} className="text-marino hover:underline">
                        {fila.etiqueta}
                      </Link>
                    )}
                    {fila.detalle === undefined ? null : <span className="block text-xs font-normal text-apagado">{fila.detalle}</span>}
                  </th>
                  {series.map((serie) => (
                    <td key={serie.clave} className="px-3 py-2 text-right tabular-nums">
                      {fila.valores[serie.clave] ?? 0}
                    </td>
                  ))}
                  {columnasCuadro.map((columna) => (
                    <td key={columna.titulo} className="px-3 py-2 text-right">
                      {columna.valor(fila)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <ul aria-label={descripcion} className="flex flex-col gap-1">
          {filas.map((fila, indice) => {
            const suma = total(fila);
            const resaltada = activa === fila.id;

            return (
              <li
                key={fila.id}
                tabIndex={0}
                aria-label={`${fila.etiqueta}: ${series.map((serie) => `${serie.nombre} ${String(fila.valores[serie.clave] ?? 0)}`).join(', ')}`}
                onPointerEnter={() => {
                  setActiva(fila.id);
                }}
                onPointerLeave={() => {
                  setActiva(null);
                }}
                onFocus={() => {
                  setActiva(fila.id);
                }}
                onBlur={() => {
                  setActiva(null);
                }}
                className={cn(
                  'relative grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)_auto] items-center gap-3 rounded-lg px-2 py-1.5 transition-colors outline-none sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_auto]',
                  resaltada ? 'bg-marino/[0.05]' : '',
                  activa !== null && !resaltada && 'opacity-60',
                )}
              >
                <span className="min-w-0">
                  {fila.enlace === undefined ? (
                    <span className="block truncate text-sm font-medium text-tinta">{fila.etiqueta}</span>
                  ) : (
                    <Link href={fila.enlace} className="block truncate text-sm font-medium text-marino hover:underline">
                      {fila.etiqueta}
                    </Link>
                  )}
                  {fila.detalle === undefined ? null : <span className="block truncate text-xs text-apagado">{fila.detalle}</span>}
                </span>
                <span className="flex h-3.5 items-stretch gap-[2px]" aria-hidden="true">
                  {series.map((serie) => {
                    const valor = fila.valores[serie.clave] ?? 0;

                    return valor === 0 ? null : (
                      <span
                        key={serie.clave}
                        className="origin-left rounded-[4px] motion-safe:animate-crecer-x"
                        style={{
                          width: `${String((valor / maximo) * 100)}%`,
                          backgroundColor: serie.color,
                          animationDelay: `${String(Math.min(indice, 15) * 40)}ms`,
                        }}
                      />
                    );
                  })}
                  {suma === 0 ? <span className="w-1 rounded-[4px] bg-borde" /> : null}
                </span>
                <span className="flex items-center gap-2 text-sm font-semibold text-tinta tabular-nums">
                  {suma}
                  {fila.complemento}
                </span>
                {resaltada ? (
                  <span
                    role="status"
                    className="pointer-events-none absolute top-full left-1/2 z-10 mt-1 min-w-44 -translate-x-1/2 rounded-lg border border-borde bg-superficie px-3 py-2 shadow-[0_10px_30px_rgb(1_41_93/0.16)] motion-safe:animate-entrar"
                  >
                    <span className="mb-1 block text-xs font-semibold text-apagado">{fila.etiqueta}</span>
                    {series.map((serie) => (
                      <span key={serie.clave} className="flex items-center justify-between gap-4 text-sm">
                        <span className="inline-flex items-center gap-1.5 text-apagado">
                          <span className="h-0.5 w-3 rounded-full" style={{ backgroundColor: serie.color }} />
                          {serie.nombre}
                        </span>
                        <span className="font-semibold text-tinta tabular-nums">{fila.valores[serie.clave] ?? 0}</span>
                      </span>
                    ))}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export interface SegmentoBarra {
  clave: string;
  nombre: string;
  color: string;
  valor: number;
  enlace?: string;
}

export function BarraSegmentada({ segmentos, descripcion }: { segmentos: readonly SegmentoBarra[]; descripcion: string }): ReactNode {
  const [activo, setActivo] = useState<string | null>(null);
  const total = segmentos.reduce((suma, { valor }) => suma + valor, 0);
  const porcentaje = (valor: number): number => (total === 0 ? 0 : Math.round((valor / total) * 100));

  return (
    <div className="flex flex-col gap-4">
      <div role="img" aria-label={`${descripcion}: ${segmentos.map(({ nombre, valor }) => `${nombre} ${String(valor)}`).join(', ')}`} className="flex h-10 gap-[2px] overflow-hidden rounded-lg bg-fondo">
        {total === 0 ? null : (
          segmentos.map((segmento, indice) =>
            segmento.valor === 0 ? null : (
              <span
                key={segmento.clave}
                onPointerEnter={() => {
                  setActivo(segmento.clave);
                }}
                onPointerLeave={() => {
                  setActivo(null);
                }}
                className={cn(
                  'flex origin-left items-center justify-center text-xs font-bold text-superficie transition-opacity motion-safe:animate-crecer-x',
                  activo !== null && activo !== segmento.clave && 'opacity-40',
                )}
                style={{ width: `${String((segmento.valor / total) * 100)}%`, backgroundColor: segmento.color, animationDelay: `${String(indice * 90)}ms` }}
              >
                {porcentaje(segmento.valor) >= 12 ? `${String(porcentaje(segmento.valor))} %` : ''}
              </span>
            ),
          )
        )}
      </div>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {segmentos.map((segmento) => {
          const contenido = (
            <>
              <span className="inline-flex items-center gap-1.5 text-xs text-apagado">
                <span aria-hidden="true" className="h-2.5 w-3 rounded-[3px]" style={{ backgroundColor: segmento.color }} />
                {segmento.nombre}
              </span>
              <span className="text-2xl font-semibold text-tinta tabular-nums">{segmento.valor}</span>
              <span className="text-xs text-apagado">{porcentaje(segmento.valor)} % del total</span>
            </>
          );

          return (
            <li
              key={segmento.clave}
              onPointerEnter={() => {
                setActivo(segmento.clave);
              }}
              onPointerLeave={() => {
                setActivo(null);
              }}
            >
              {segmento.enlace === undefined ? (
                <span className="flex flex-col gap-0.5 rounded-lg border border-borde px-3 py-2">{contenido}</span>
              ) : (
                <Link
                  href={segmento.enlace}
                  className={cn(
                    'flex flex-col gap-0.5 rounded-lg border px-3 py-2 transition-all hover:-translate-y-0.5 hover:shadow-[0_6px_18px_rgb(1_41_93/0.08)]',
                    activo === segmento.clave ? 'border-marino-claro' : 'border-borde',
                  )}
                >
                  {contenido}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
