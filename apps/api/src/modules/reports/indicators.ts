import {
  type ConteoTareas,
  DIAS_POR_VENCER,
  type DistribucionAbiertas,
  ESTADOS_CERRADOS,
  ESTADOS_TAREA,
  type EstadoTarea,
  type GRANULARIDADES_ACTIVIDAD,
  type PuntoActividad,
} from '@sige/types';

export interface TareaIndicador {
  responsableId: string;
  estado: EstadoTarea;
  fechaLimite: string;
  creadaEl: string;
  completadaEl: string | null;
}

export interface RondaIndicador {
  responsableId: string;
  decision: 'APROBADA' | 'OBSERVADA';
  fecha: string;
}

export interface MinutosIndicador {
  autorId: string;
  minutos: number;
}

export interface Periodo {
  desde: string;
  hasta: string;
}

function enPeriodo(fecha: string, periodo: Periodo): boolean {
  return fecha >= periodo.desde && fecha <= periodo.hasta;
}

export function calcularConteo(
  tareas: readonly TareaIndicador[],
  rondas: readonly RondaIndicador[],
  minutos: readonly MinutosIndicador[],
  periodo: Periodo,
  hoy: string,
): ConteoTareas {
  let asignadas = 0;
  let terminadas = 0;
  let abiertas = 0;
  let atrasadas = 0;
  let evaluables = 0;
  let cumplidas = 0;

  for (const tarea of tareas) {
    const abierta = !ESTADOS_CERRADOS.includes(tarea.estado);

    if (enPeriodo(tarea.creadaEl, periodo)) {
      asignadas += 1;
    }

    if (tarea.completadaEl !== null && enPeriodo(tarea.completadaEl, periodo)) {
      terminadas += 1;
    }

    if (abierta) {
      abiertas += 1;

      if (tarea.fechaLimite < hoy) {
        atrasadas += 1;
      }
    }

    if (tarea.estado !== 'CANCELADA' && enPeriodo(tarea.fechaLimite, periodo)) {
      const aTiempo = tarea.completadaEl !== null && tarea.completadaEl <= tarea.fechaLimite;

      if (tarea.completadaEl !== null || tarea.fechaLimite < hoy) {
        evaluables += 1;
        cumplidas += aTiempo ? 1 : 0;
      }
    }
  }

  return {
    asignadas,
    terminadas,
    aprobadas: rondas.filter((ronda) => ronda.decision === 'APROBADA').length,
    observadas: rondas.filter((ronda) => ronda.decision === 'OBSERVADA').length,
    abiertas,
    atrasadas,
    minutos: minutos.reduce((suma, registro) => suma + registro.minutos, 0),
    cumplimiento: evaluables === 0 ? null : Math.round((cumplidas * 100) / evaluables),
  };
}

export function sumarConteos(conteos: readonly ConteoTareas[], cumplimiento: number | null): ConteoTareas {
  const total = conteos.reduce<ConteoTareas>(
    (suma, conteo) => ({
      asignadas: suma.asignadas + conteo.asignadas,
      terminadas: suma.terminadas + conteo.terminadas,
      aprobadas: suma.aprobadas + conteo.aprobadas,
      observadas: suma.observadas + conteo.observadas,
      abiertas: suma.abiertas + conteo.abiertas,
      atrasadas: suma.atrasadas + conteo.atrasadas,
      minutos: suma.minutos + conteo.minutos,
      cumplimiento: null,
    }),
    { asignadas: 0, terminadas: 0, aprobadas: 0, observadas: 0, abiertas: 0, atrasadas: 0, minutos: 0, cumplimiento: null },
  );

  return { ...total, cumplimiento };
}

const MS_DIA = 86_400_000;

function aDia(fecha: string): number {
  return Math.floor(Date.parse(`${fecha}T00:00:00Z`) / MS_DIA);
}

function aFecha(dia: number): string {
  return new Date(dia * MS_DIA).toISOString().slice(0, 10);
}

export function granularidadActividad(periodo: Periodo): (typeof GRANULARIDADES_ACTIVIDAD)[number] {
  const dias = aDia(periodo.hasta) - aDia(periodo.desde) + 1;
  return dias <= 31 ? 'DIA' : dias <= 182 ? 'SEMANA' : 'MES';
}

export function serieActividad(tareas: readonly TareaIndicador[], periodo: Periodo): PuntoActividad[] {
  const granularidad = granularidadActividad(periodo);
  const tramos: PuntoActividad[] = [];
  let inicio = aDia(periodo.desde);
  const final = aDia(periodo.hasta);

  while (inicio <= final) {
    let fin: number;

    if (granularidad === 'DIA') {
      fin = inicio;
    } else if (granularidad === 'SEMANA') {
      const diaSemana = (new Date(inicio * MS_DIA).getUTCDay() + 6) % 7;
      fin = inicio + (6 - diaSemana);
    } else {
      const fecha = new Date(inicio * MS_DIA);
      fin = Math.floor(Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth() + 1, 0) / MS_DIA);
    }

    tramos.push({ desde: aFecha(inicio), hasta: aFecha(Math.min(fin, final)), asignadas: 0, terminadas: 0 });
    inicio = Math.min(fin, final) + 1;
  }

  const ubicar = (fecha: string): PuntoActividad | undefined =>
    fecha < periodo.desde || fecha > periodo.hasta ? undefined : tramos.find(({ desde, hasta }) => fecha >= desde && fecha <= hasta);

  for (const tarea of tareas) {
    const creada = ubicar(tarea.creadaEl);

    if (creada !== undefined) {
      creada.asignadas += 1;
    }

    if (tarea.completadaEl !== null) {
      const completada = ubicar(tarea.completadaEl);

      if (completada !== undefined) {
        completada.terminadas += 1;
      }
    }
  }

  return tramos;
}

export function distribucionAbiertas(tareas: readonly TareaIndicador[], hoy: string): DistribucionAbiertas {
  const porEstado = new Map<EstadoTarea, number>();
  let aTiempo = 0;
  let porVencer = 0;
  let vencidas = 0;

  for (const tarea of tareas) {
    if (ESTADOS_CERRADOS.includes(tarea.estado)) {
      continue;
    }

    porEstado.set(tarea.estado, (porEstado.get(tarea.estado) ?? 0) + 1);

    if (tarea.fechaLimite < hoy) {
      vencidas += 1;
    } else if (aDia(tarea.fechaLimite) - aDia(hoy) <= DIAS_POR_VENCER) {
      porVencer += 1;
    } else {
      aTiempo += 1;
    }
  }

  return {
    aTiempo,
    porVencer,
    vencidas,
    porEstado: ESTADOS_TAREA.filter((estado) => porEstado.has(estado)).map((estado) => ({
      estado,
      cantidad: porEstado.get(estado) ?? 0,
    })),
  };
}
