'use client';

import { cn } from '@sige/ui/cn';
import { BarChart3, Table2 } from 'lucide-react';
import { type ReactNode, type RefObject, useEffect, useRef, useState } from 'react';

export interface SerieGrafico {
  clave: string;
  nombre: string;
  color: string;
}

export interface PuntoGrafico {
  etiqueta: string;
  titulo: string;
  valores: Record<string, number>;
}

interface PropiedadesGraficoColumnas {
  series: readonly SerieGrafico[];
  puntos: readonly PuntoGrafico[];
  formatear?: (valor: number) => string;
  formatearEje?: (valor: number) => string;
  alto?: number;
  etiquetaEje?: string;
  descripcion: string;
  llenar?: boolean;
}

const MARGEN = { arriba: 14, derecha: 8, abajo: 30, izquierda: 48 };
const ANCHO_MAXIMO_BARRA = 24;
const SEPARACION = 2;

function maximoLimpio(valor: number): number {
  if (valor <= 0) {
    return 4;
  }

  const magnitud = 10 ** Math.floor(Math.log10(valor));
  const normal = valor / magnitud;
  const paso = normal <= 1 ? 1 : normal <= 2 ? 2 : normal <= 2.5 ? 2.5 : normal <= 5 ? 5 : 10;
  const maximo = paso * magnitud;

  return maximo < 4 && Number.isInteger(valor) ? 4 : maximo;
}

export function useAncho(): [RefObject<HTMLDivElement | null>, number] {
  const contenedor = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(0);

  useEffect(() => {
    const nodo = contenedor.current;

    if (nodo === null) {
      return;
    }

    const observador = new ResizeObserver(([entrada]) => {
      setAncho(Math.floor(entrada?.contentRect.width ?? 0));
    });
    observador.observe(nodo);
    return () => {
      observador.disconnect();
    };
  }, []);

  return [contenedor, ancho];
}

function useAltoDisponible(contenedor: RefObject<HTMLDivElement | null>, activo: boolean): number {
  const [alto, setAlto] = useState(0);

  useEffect(() => {
    const nodo = contenedor.current;

    if (nodo === null || !activo) {
      return;
    }

    const observador = new ResizeObserver(([entrada]) => {
      setAlto(Math.floor(entrada?.contentRect.height ?? 0));
    });
    observador.observe(nodo);
    return () => {
      observador.disconnect();
    };
  }, [contenedor, activo]);

  return alto;
}

function rutaColumna(x: number, y: number, ancho: number, alto: number): string {
  const radio = Math.min(4, ancho / 2, alto);

  if (alto <= 0) {
    return '';
  }

  return `M${String(x)},${String(y + alto)} V${String(y + radio)} Q${String(x)},${String(y)} ${String(x + radio)},${String(y)} H${String(x + ancho - radio)} Q${String(x + ancho)},${String(y)} ${String(x + ancho)},${String(y + radio)} V${String(y + alto)} Z`;
}

export function Leyenda({ series, forma = 'barra' }: { series: readonly SerieGrafico[]; forma?: 'barra' | 'punto' }): ReactNode {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-apagado">
      {series.map((serie) => (
        <li key={serie.clave} className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className={cn('inline-block', forma === 'barra' ? 'h-2.5 w-3 rounded-[3px]' : 'size-2.5 rounded-full')}
            style={{ backgroundColor: serie.color }}
          />
          {serie.nombre}
        </li>
      ))}
    </ul>
  );
}

export function BotonVista({ tabla, onCambiar }: { tabla: boolean; onCambiar: () => void }): ReactNode {
  return (
    <button
      type="button"
      onClick={onCambiar}
      aria-pressed={tabla}
      className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-borde bg-superficie px-2.5 text-xs font-semibold text-marino transition-colors hover:border-marino-claro"
    >
      {tabla ? <BarChart3 aria-hidden="true" className="size-3.5" /> : <Table2 aria-hidden="true" className="size-3.5" />}
      {tabla ? 'Ver gráfico' : 'Ver cuadro'}
    </button>
  );
}

export function GraficoColumnas({
  series,
  puntos,
  formatear = (valor) => valor.toLocaleString('es-PE'),
  formatearEje = (valor) => new Intl.NumberFormat('es-PE', { notation: 'compact', maximumFractionDigits: 1 }).format(valor),
  alto: altoMinimo = 260,
  etiquetaEje,
  descripcion,
  llenar = false,
}: PropiedadesGraficoColumnas): ReactNode {
  const [contenedor, ancho] = useAncho();
  const [activo, setActivo] = useState<number | null>(null);
  const [tabla, setTabla] = useState(false);
  const altoDisponible = useAltoDisponible(contenedor, llenar && !tabla);
  const alto = llenar ? Math.max(altoMinimo, altoDisponible) : altoMinimo;
  const maximo = maximoLimpio(Math.max(0, ...puntos.flatMap(({ valores }) => series.map(({ clave }) => valores[clave] ?? 0))));
  const marcas = [0, 0.25, 0.5, 0.75, 1].map((fraccion) => maximo * fraccion);
  const anchoUtil = Math.max(0, ancho - MARGEN.izquierda - MARGEN.derecha);
  const altoUtil = alto - MARGEN.arriba - MARGEN.abajo;
  const banda = puntos.length === 0 ? 0 : anchoUtil / puntos.length;
  const anchoBarra = Math.max(3, Math.min(ANCHO_MAXIMO_BARRA, (banda * 0.72 - SEPARACION * (series.length - 1)) / series.length));
  const anchoGrupo = anchoBarra * series.length + SEPARACION * (series.length - 1);
  const salto = Math.max(1, Math.ceil(puntos.length / Math.max(1, Math.floor(anchoUtil / 58))));
  const escalaY = (valor: number): number => MARGEN.arriba + altoUtil - (valor / maximo) * altoUtil;
  const puntoActivo = activo === null ? null : (puntos[activo] ?? null);
  const totales = series.map(({ clave }) => puntos.reduce((suma, { valores }) => suma + (valores[clave] ?? 0), 0));

  return (
    <div className={cn('flex flex-col gap-3', llenar && 'flex-1')}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {series.length > 1 ? <Leyenda series={series} /> : <span />}
        <BotonVista
          tabla={tabla}
          onCambiar={() => {
            setTabla((actual) => !actual);
          }}
        />
      </div>

      {tabla ? (
        <div className="max-h-[22rem] overflow-auto rounded-lg border border-borde motion-safe:animate-entrar">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">{descripcion}</caption>
            <thead className="sticky top-0 bg-fondo text-xs tracking-wide text-apagado uppercase">
              <tr>
                <th scope="col" className="px-3 py-2 font-semibold">
                  Periodo
                </th>
                {series.map((serie) => (
                  <th key={serie.clave} scope="col" className="px-3 py-2 text-right font-semibold">
                    {serie.nombre}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-borde">
              {puntos.map((punto) => (
                <tr key={punto.titulo} className="hover:bg-fondo/60">
                  <th scope="row" className="px-3 py-2 font-medium text-tinta">
                    {punto.titulo}
                  </th>
                  {series.map((serie) => (
                    <td key={serie.clave} className="px-3 py-2 text-right tabular-nums">
                      {formatear(punto.valores[serie.clave] ?? 0)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t-2 border-borde font-semibold">
              <tr>
                <th scope="row" className="px-3 py-2">
                  Total
                </th>
                {totales.map((total, indice) => (
                  <td key={series[indice]?.clave} className="px-3 py-2 text-right tabular-nums">
                    {formatear(total)}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      ) : (
        <div
          ref={contenedor}
          className={cn('relative', llenar && 'flex-1')}
          style={llenar ? { minHeight: altoMinimo } : { height: alto }}
        >
          {ancho === 0 ? null : (
            <svg
              role="group"
              aria-label={descripcion}
              width={ancho}
              height={alto}
              className={cn('overflow-visible', llenar && 'absolute inset-0')}
            >
              {marcas.map((marca) => (
                <g key={marca}>
                  <line
                    x1={MARGEN.izquierda}
                    x2={ancho - MARGEN.derecha}
                    y1={escalaY(marca)}
                    y2={escalaY(marca)}
                    className={marca === 0 ? 'stroke-apagado/40' : 'stroke-borde'}
                    strokeWidth={1}
                  />
                  <text
                    x={MARGEN.izquierda - 8}
                    y={escalaY(marca)}
                    dy="0.32em"
                    textAnchor="end"
                    className="fill-apagado text-[11px] tabular-nums"
                  >
                    {formatearEje(marca)}
                  </text>
                </g>
              ))}
              {etiquetaEje === undefined ? null : (
                <text x={MARGEN.izquierda} y={6} className="fill-apagado text-[11px]">
                  {etiquetaEje}
                </text>
              )}
              {puntos.map((punto, indice) => {
                const inicioBanda = MARGEN.izquierda + banda * indice;
                const inicioGrupo = inicioBanda + (banda - anchoGrupo) / 2;
                const resaltado = activo === indice;

                return (
                  <g
                    key={punto.titulo}
                    tabIndex={0}
                    role="img"
                    aria-label={`${punto.titulo}: ${series.map((serie) => `${serie.nombre} ${formatear(punto.valores[serie.clave] ?? 0)}`).join(', ')}`}
                    onPointerEnter={() => {
                      setActivo(indice);
                    }}
                    onPointerLeave={() => {
                      setActivo(null);
                    }}
                    onFocus={() => {
                      setActivo(indice);
                    }}
                    onBlur={() => {
                      setActivo(null);
                    }}
                    className="cursor-pointer outline-none"
                  >
                    <rect
                      x={inicioBanda + 1}
                      y={MARGEN.arriba}
                      width={Math.max(0, banda - 2)}
                      height={altoUtil}
                      rx={6}
                      className={cn('transition-colors', resaltado ? 'fill-marino/[0.06]' : 'fill-transparent')}
                    />
                    {series.map((serie, posicion) => {
                      const valor = punto.valores[serie.clave] ?? 0;
                      const y = escalaY(valor);

                      return (
                        <path
                          key={serie.clave}
                          d={rutaColumna(inicioGrupo + posicion * (anchoBarra + SEPARACION), y, anchoBarra, escalaY(0) - y)}
                          fill={serie.color}
                          className={cn('transition-opacity motion-safe:animate-crecer', activo !== null && !resaltado && 'opacity-45')}
                          style={{
                            transformBox: 'fill-box',
                            transformOrigin: 'bottom',
                            animationDelay: `${String(Math.min(indice, 20) * 25)}ms`,
                          }}
                        />
                      );
                    })}
                    {indice % salto === 0 ? (
                      <text
                        x={inicioBanda + banda / 2}
                        y={alto - 10}
                        textAnchor="middle"
                        className={cn('text-[11px]', resaltado ? 'fill-marino font-semibold' : 'fill-apagado')}
                      >
                        {punto.etiqueta}
                      </text>
                    ) : null}
                  </g>
                );
              })}
            </svg>
          )}
          {puntoActivo === null || activo === null ? null : (
            <div
              role="status"
              className="pointer-events-none absolute top-0 z-10 min-w-40 -translate-x-1/2 rounded-lg border border-borde bg-superficie px-3 py-2 shadow-[0_10px_30px_rgb(1_41_93/0.16)] motion-safe:animate-entrar"
              style={{
                left: Math.min(
                  Math.max(MARGEN.izquierda + banda * activo + banda / 2, 90),
                  Math.max(90, ancho - 90),
                ),
              }}
            >
              <p className="mb-1.5 text-xs font-semibold text-apagado">{puntoActivo.titulo}</p>
              <ul className="flex flex-col gap-1">
                {series.map((serie) => (
                  <li key={serie.clave} className="flex items-center justify-between gap-4 text-sm">
                    <span className="inline-flex items-center gap-1.5 text-apagado">
                      <span aria-hidden="true" className="h-0.5 w-3 rounded-full" style={{ backgroundColor: serie.color }} />
                      {serie.nombre}
                    </span>
                    <span className="font-semibold text-tinta tabular-nums">{formatear(puntoActivo.valores[serie.clave] ?? 0)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
