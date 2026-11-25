import { type EstadoTarea, ETIQUETAS_ESTADO_TAREA, type TareaResumen } from '@sige/types';
import { cn } from '@sige/ui/cn';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { BarraAvance, EstadoTareaInsignia, PrioridadInsignia } from '@/components/task-badges';
import { TarjetaTarea } from '@/components/task-card';
import { describirPlazo, fechaHoyEnLima, formatearFecha, formatearPlazo } from '@/lib/format';

const COLUMNAS_TABLERO: EstadoTarea[] = ['PENDIENTE', 'EN_PROCESO', 'EN_REVISION', 'OBSERVADA', 'CORREGIDA'];
const DIAS_SEMANA = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

function iniciales(nombre: string): string {
  return nombre
    .split(/\s+/u)
    .filter((parte) => parte !== '')
    .slice(0, 2)
    .map((parte) => parte.charAt(0).toUpperCase())
    .join('');
}

const PUNTO_SEMAFORO: Record<TareaResumen['semaforo'], string> = {
  A_TIEMPO: 'bg-verde',
  POR_VENCER: 'bg-dorado',
  VENCIDA: 'bg-rojo',
  CERRADA: 'bg-borde',
};

function FilaTarea({ tarea, hoy, indice }: { tarea: TareaResumen; hoy: string; indice: number }): ReactNode {
  return (
    <li className="motion-safe:animate-entrar" style={{ animationDelay: `${String(Math.min(indice, 12) * 30)}ms` }}>
      <Link
        href={`/tareas/${tarea.id}`}
        className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-3 py-3 transition-colors hover:bg-fondo sm:px-4 md:grid-cols-[auto_minmax(0,2.4fr)_minmax(0,1.1fr)_minmax(0,1.2fr)_7rem_auto_auto]"
      >
        <span
          aria-hidden="true"
          className={cn('size-2.5 rounded-full', PUNTO_SEMAFORO[tarea.semaforo], tarea.semaforo === 'VENCIDA' && 'motion-safe:animate-pulse')}
        />
        <span className="min-w-0">
          <span className="block truncate font-semibold text-marino group-hover:text-marino-claro">{tarea.titulo}</span>
          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-apagado">
            <span>{tarea.codigo}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{tarea.cliente?.nombre ?? 'Interna'}</span>
            {tarea.esperandoAcuse ? (
              <span className={cn('rounded-full px-1.5 font-semibold', tarea.sinAcuse ? 'bg-rojo-suave text-rojo' : 'bg-dorado-suave text-dorado-oscuro')}>
                {tarea.sinAcuse ? 'Sin acuse +24 h' : 'Por confirmar'}
              </span>
            ) : null}
            {tarea.sinReporte ? <span className="rounded-full bg-rojo-suave px-1.5 font-semibold text-rojo">Sin reporte</span> : null}
            <span className="md:hidden">· {tarea.responsable.nombre}</span>
          </span>
        </span>
        <span className="hidden min-w-0 items-center gap-2 md:flex">
          <span
            aria-hidden="true"
            className="grid size-7 shrink-0 place-items-center rounded-full bg-marino/8 text-[0.6875rem] font-bold text-marino"
          >
            {iniciales(tarea.responsable.nombre)}
          </span>
          <span className="truncate text-sm text-tinta">{tarea.responsable.nombre}</span>
        </span>
        <span className="col-start-2 row-start-2 min-w-0 text-xs md:col-start-auto md:row-start-auto md:text-sm">
          <span className={cn('block truncate font-medium', tarea.atrasada ? 'text-rojo' : tarea.semaforo === 'POR_VENCER' ? 'text-dorado-oscuro' : 'text-tinta')}>
            {tarea.estado === 'FINALIZADA' || tarea.estado === 'CANCELADA'
              ? `Límite ${formatearPlazo(tarea.fechaLimite, tarea.horaLimite)}`
              : describirPlazo(tarea.fechaLimite, tarea.horaLimite, hoy, tarea.atrasada)}
          </span>
          <span className="hidden text-xs text-apagado md:block">{formatearFecha(tarea.fechaLimite)}</span>
        </span>
        <span className="hidden md:block">
          <BarraAvance porcentaje={tarea.porcentajeAvance} />
        </span>
        <span className="row-span-2 flex flex-col items-end gap-1 md:row-span-1 md:flex-row md:items-center md:gap-2">
          <PrioridadInsignia prioridad={tarea.prioridad} />
          <EstadoTareaInsignia estado={tarea.estado} />
        </span>
        <ChevronRight
          aria-hidden="true"
          className="hidden size-4 text-borde transition-all group-hover:translate-x-0.5 group-hover:text-marino-claro md:block"
        />
      </Link>
    </li>
  );
}

function agruparPorPlazo(tareas: readonly TareaResumen[], hoy: string): { titulo: string; tono: string; tareas: TareaResumen[] }[] {
  const semana = new Date(`${hoy}T00:00:00Z`);
  semana.setUTCDate(semana.getUTCDate() + 7);
  const limiteSemana = semana.toISOString().slice(0, 10);
  const cerrada = (tarea: TareaResumen): boolean => tarea.estado === 'FINALIZADA' || tarea.estado === 'CANCELADA';
  const grupos = [
    { titulo: 'Atrasadas', tono: 'text-rojo', tareas: tareas.filter((tarea) => !cerrada(tarea) && tarea.atrasada) },
    { titulo: 'Hoy', tono: 'text-dorado-oscuro', tareas: tareas.filter((tarea) => !cerrada(tarea) && !tarea.atrasada && tarea.fechaLimite === hoy) },
    {
      titulo: 'Próximos 7 días',
      tono: 'text-marino',
      tareas: tareas.filter((tarea) => !cerrada(tarea) && tarea.fechaLimite > hoy && tarea.fechaLimite <= limiteSemana),
    },
    { titulo: 'Más adelante', tono: 'text-marino', tareas: tareas.filter((tarea) => !cerrada(tarea) && tarea.fechaLimite > limiteSemana) },
    { titulo: 'Cerradas', tono: 'text-apagado', tareas: tareas.filter(cerrada) },
  ];

  return grupos.filter((grupo) => grupo.tareas.length > 0);
}

export function VistaLista({ tareas, agrupar = false }: { tareas: TareaResumen[]; agrupar?: boolean }): ReactNode {
  const hoy = fechaHoyEnLima();
  const grupos = agrupar ? agruparPorPlazo(tareas, hoy) : [{ titulo: '', tono: '', tareas }];

  return (
    <div className="flex flex-col gap-5">
      {grupos.map((grupo) => (
        <section key={grupo.titulo} aria-label={grupo.titulo === '' ? 'Tareas' : grupo.titulo} className="flex flex-col gap-2">
          {grupo.titulo === '' ? null : (
            <h2 className={cn('flex items-center gap-2 px-1 text-xs font-bold tracking-wide uppercase', grupo.tono)}>
              {grupo.titulo}
              <span className="rounded-full bg-fondo px-2 py-0.5 text-[0.6875rem] text-apagado tabular-nums">{grupo.tareas.length}</span>
            </h2>
          )}
          <ul className="divide-y divide-borde overflow-hidden rounded-xl border border-borde bg-superficie">
            {grupo.tareas.map((tarea, indice) => (
              <FilaTarea key={tarea.id} tarea={tarea} hoy={hoy} indice={indice} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export function VistaTablero({ tareas }: { tareas: TareaResumen[] }): ReactNode {
  return (
    <div className="-mx-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
      <div className="grid min-w-[70rem] grid-cols-5 gap-4">
        {COLUMNAS_TABLERO.map((estado) => {
          const columna = tareas.filter((tarea) => tarea.estado === estado);

          return (
            <section key={estado} aria-label={ETIQUETAS_ESTADO_TAREA[estado]} className="flex flex-col gap-3">
              <header className="flex items-center justify-between rounded-md bg-marino/5 px-3 py-2">
                <h2 className="text-sm font-semibold text-marino">{ETIQUETAS_ESTADO_TAREA[estado]}</h2>
                <span className="text-xs font-semibold text-apagado">{columna.length}</span>
              </header>
              {columna.length === 0 ? (
                <p className="rounded-md border border-dashed border-borde px-3 py-6 text-center text-xs text-apagado">
                  Sin tareas
                </p>
              ) : (
                columna.map((tarea) => <TarjetaTarea key={tarea.id} tarea={tarea} mostrarEstado={false} />)
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

function diasDelMes(mes: string): string[] {
  const [anio, numeroMes] = mes.split('-').map(Number);
  const primero = new Date(Date.UTC(anio ?? 2000, (numeroMes ?? 1) - 1, 1));
  const desfase = (primero.getUTCDay() + 6) % 7;
  const inicio = new Date(primero);
  inicio.setUTCDate(inicio.getUTCDate() - desfase);
  const ultimo = new Date(Date.UTC(anio ?? 2000, numeroMes ?? 1, 0));
  const total = Math.ceil((desfase + ultimo.getUTCDate()) / 7) * 7;

  return Array.from({ length: total }, (_, indice) => {
    const dia = new Date(inicio);
    dia.setUTCDate(inicio.getUTCDate() + indice);
    return dia.toISOString().slice(0, 10);
  });
}

interface PropiedadesCalendario {
  tareas: TareaResumen[];
  mes: string;
  hoy: string;
}

export function VistaCalendario({ tareas, mes, hoy }: PropiedadesCalendario): ReactNode {
  const dias = diasDelMes(mes);

  return (
    <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <div className="grid min-w-[52rem] grid-cols-7 overflow-hidden rounded-lg border border-borde">
        {DIAS_SEMANA.map((dia) => (
          <div key={dia} className="border-b border-borde bg-marino/5 px-2 py-2 text-center text-xs font-semibold text-marino">
            {dia}
          </div>
        ))}
        {dias.map((dia) => {
          const delDia = tareas.filter((tarea) => tarea.fechaLimite === dia);
          const fueraDeMes = !dia.startsWith(mes);

          return (
            <div
              key={dia}
              className={cn(
                'flex min-h-28 flex-col gap-1 border-r border-b border-borde p-1.5 [&:nth-child(7n)]:border-r-0',
                fueraDeMes && 'bg-fondo/60',
              )}
            >
              <span
                className={cn(
                  'self-end rounded-full px-1.5 text-xs font-semibold',
                  dia === hoy ? 'bg-dorado text-marino' : fueraDeMes ? 'text-apagado/60' : 'text-apagado',
                )}
              >
                {Number(dia.slice(8))}
              </span>
              {delDia.map((tarea) => (
                <Link
                  key={tarea.id}
                  href={`/tareas/${tarea.id}`}
                  title={`${tarea.codigo} · ${tarea.titulo}`}
                  className={cn(
                    'truncate rounded px-1.5 py-1 text-xs font-medium',
                    tarea.atrasada
                      ? 'bg-rojo/10 text-rojo'
                      : tarea.estado === 'FINALIZADA' || tarea.estado === 'APROBADA'
                        ? 'bg-verde/10 text-verde line-through'
                        : 'bg-marino/10 text-marino',
                  )}
                >
                  {tarea.titulo}
                </Link>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
