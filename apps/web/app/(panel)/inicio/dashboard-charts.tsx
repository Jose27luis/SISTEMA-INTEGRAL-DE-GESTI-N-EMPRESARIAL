'use client';

import type { IndicadoresFinancieros, Tablero } from '@sige/types';
import { Insignia } from '@sige/ui/components';
import type { ReactNode } from 'react';
import { GraficoColumnas, type SerieGrafico } from '@/components/charts/column-chart';
import { BarrasApiladas } from '@/components/charts/stacked-bars';
import { formatearMinutos, formatearMoneda } from '@/lib/format';

const AZUL = '#1f5bb0';
const DORADO = '#d9a400';
const VERDE = '#008945';
const ROJO = '#b3261e';

const DIA_CORTO = new Intl.DateTimeFormat('es-PE', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const MES_CORTO = new Intl.DateTimeFormat('es-PE', { month: 'short', timeZone: 'UTC' });
const MES_LARGO = new Intl.DateTimeFormat('es-PE', { month: 'long', year: 'numeric', timeZone: 'UTC' });

function fecha(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

function diaMes(iso: string): string {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
}

export function GraficoActividad({
  actividad,
  granularidad,
  llenar = false,
}: {
  actividad: Tablero['actividad'];
  granularidad: Tablero['granularidad'];
  llenar?: boolean;
}): ReactNode {
  const series: SerieGrafico[] = [
    { clave: 'asignadas', nombre: 'Asignadas', color: AZUL },
    { clave: 'terminadas', nombre: 'Terminadas', color: DORADO },
  ];

  return (
    <GraficoColumnas
      descripcion="Tareas asignadas y terminadas en el periodo"
      series={series}
      llenar={llenar}
      puntos={actividad.map((punto) => ({
        etiqueta:
          granularidad === 'DIA' ? punto.desde.slice(8, 10) : granularidad === 'SEMANA' ? diaMes(punto.desde) : MES_CORTO.format(fecha(punto.desde)),
        titulo:
          granularidad === 'DIA'
            ? DIA_CORTO.format(fecha(punto.desde))
            : granularidad === 'SEMANA'
              ? `Semana del ${diaMes(punto.desde)} al ${diaMes(punto.hasta)}`
              : MES_LARGO.format(fecha(punto.desde)),
        valores: { asignadas: punto.asignadas, terminadas: punto.terminadas },
      }))}
    />
  );
}

export function GraficoFinanzas({ meses }: { meses: IndicadoresFinancieros['meses'] }): ReactNode {
  return (
    <GraficoColumnas
      descripcion="Facturado y cobrado en los últimos seis meses"
      series={[
        { clave: 'facturado', nombre: 'Facturado', color: AZUL },
        { clave: 'cobrado', nombre: 'Cobrado', color: DORADO },
      ]}
      formatear={formatearMoneda}
      formatearEje={(valor) => `S/ ${new Intl.NumberFormat('es-PE', { notation: 'compact', maximumFractionDigits: 1 }).format(valor)}`}
      puntos={meses.map((mes) => ({
        etiqueta: MES_CORTO.format(fecha(`${mes.periodo}-01`)),
        titulo: MES_LARGO.format(fecha(`${mes.periodo}-01`)),
        valores: { facturado: mes.facturado, cobrado: mes.cobrado },
      }))}
    />
  );
}

export function GraficoCarga({
  carga,
  desde,
  hasta,
}: {
  carga: NonNullable<Tablero['carga']>;
  desde: string;
  hasta: string;
}): ReactNode {
  const consulta = new URLSearchParams({ desde, hasta }).toString();
  const cumplimiento = (valor: number | null): ReactNode =>
    valor === null ? (
      <span className="text-xs font-normal text-apagado">—</span>
    ) : (
      <Insignia tono={valor >= 90 ? 'exito' : valor >= 70 ? 'aviso' : 'peligro'}>{valor} %</Insignia>
    );
  const porId = new Map(carga.map((persona) => [persona.usuario.id, persona]));

  return (
    <BarrasApiladas
      descripcion="Tareas abiertas por trabajador, separadas en al día y atrasadas"
      vacio="Sin trabajadores para los filtros elegidos."
      series={[
        { clave: 'alDia', nombre: 'Al día', color: VERDE },
        { clave: 'atrasadas', nombre: 'Atrasadas', color: ROJO },
      ]}
      filas={carga.map((persona) => ({
        id: persona.usuario.id,
        etiqueta: persona.usuario.nombre,
        detalle: persona.area ?? 'Sin área',
        enlace: `/historial/${persona.usuario.id}?${consulta}`,
        valores: { alDia: persona.abiertas - persona.atrasadas, atrasadas: persona.atrasadas },
        complemento: cumplimiento(persona.cumplimiento),
      }))}
      columnasCuadro={[
        { titulo: 'Terminadas', valor: (fila) => porId.get(fila.id)?.terminadas ?? 0 },
        { titulo: 'Observadas', valor: (fila) => porId.get(fila.id)?.observadas ?? 0 },
        { titulo: 'Tiempo', valor: (fila) => formatearMinutos(porId.get(fila.id)?.minutos ?? 0) },
        { titulo: 'Cumplimiento', valor: (fila) => cumplimiento(porId.get(fila.id)?.cumplimiento ?? null) },
      ]}
    />
  );
}
