import { ETIQUETAS_ESTADO_TAREA, type TareaDetalle } from '@sige/types';
import { formatearMinutos, formatearPlazo } from '@/lib/format';

export const TIPOS_EVENTO = ['avance', 'comentario', 'revision', 'estado', 'plazo'] as const;
export type TipoEvento = (typeof TIPOS_EVENTO)[number];

export interface EventoLinea {
  id: string;
  tipo: TipoEvento;
  fecha: string;
  autor: string;
  titulo: string;
  texto: string | null;
  tono: 'marino' | 'verde' | 'rojo' | 'dorado' | 'gris';
  etiquetas: string[];
  detalles: { etiqueta: string; valor: string }[];
  evidencias: { id: string; nombre: string; tamanoBytes: number }[];
}

export function armarLineaDeTiempo(tarea: TareaDetalle): EventoLinea[] {
  const pasos = new Map(tarea.items.map(({ id, texto }) => [id, texto]));
  const eventos: EventoLinea[] = [];

  for (const avance of tarea.avances) {
    const paso = avance.itemId === null ? null : (pasos.get(avance.itemId) ?? null);

    eventos.push({
      id: `avance-${avance.id}`,
      tipo: 'avance',
      fecha: avance.registradoEn,
      autor: avance.autor.nombre,
      titulo: avance.actividad,
      texto: avance.descripcion === '' ? null : avance.descripcion,
      tono: avance.porcentaje === 100 ? 'verde' : 'marino',
      etiquetas: [
        `${String(avance.porcentaje)} %`,
        ...(avance.minutosDedicados > 0 ? [formatearMinutos(avance.minutosDedicados)] : []),
        ...(paso === null ? [] : ['Paso de la lista']),
        ...(avance.corrigeAId === null ? [] : ['Corrige un avance']),
      ],
      detalles: [
        ...(avance.dificultades === null ? [] : [{ etiqueta: 'Dificultades', valor: avance.dificultades }]),
        ...(avance.observaciones === null ? [] : [{ etiqueta: 'Observaciones', valor: avance.observaciones }]),
        ...(avance.proximoPaso === null ? [] : [{ etiqueta: 'Próximo paso', valor: avance.proximoPaso }]),
      ],
      evidencias: avance.evidencias.map(({ id, nombre, tamanoBytes }) => ({ id, nombre, tamanoBytes })),
    });
  }

  for (const comentario of tarea.comentarios) {
    eventos.push({
      id: `comentario-${comentario.id}`,
      tipo: 'comentario',
      fecha: comentario.creadoEn,
      autor: comentario.autor.nombre,
      titulo: 'Comentario',
      texto: comentario.contenido,
      tono: 'gris',
      etiquetas: comentario.mencionados.length === 0 ? [] : [`Para ${comentario.mencionados.map(({ nombre }) => nombre).join(', ')}`],
      detalles: [],
      evidencias: [],
    });
  }

  for (const ronda of tarea.rondas) {
    const observados = ronda.itemsObservados.map((id) => pasos.get(id)).filter((texto): texto is string => texto !== undefined);

    eventos.push({
      id: `ronda-${ronda.id}`,
      tipo: 'revision',
      fecha: ronda.fecha,
      autor: ronda.revisor.nombre,
      titulo: ronda.decision === 'APROBADA' ? `Ronda ${String(ronda.numero)}: aprobada` : `Ronda ${String(ronda.numero)}: observada`,
      texto: ronda.comentario,
      tono: ronda.decision === 'APROBADA' ? 'verde' : 'rojo',
      etiquetas: observados.length === 0 ? [] : [`${String(observados.length)} ${observados.length === 1 ? 'paso reabierto' : 'pasos reabiertos'}`],
      detalles: observados.map((texto) => ({ etiqueta: 'Paso observado', valor: texto })),
      evidencias: [],
    });
  }

  for (const transicion of tarea.transiciones) {
    if (transicion.hacia === 'APROBADA' || transicion.hacia === 'OBSERVADA') {
      continue;
    }

    eventos.push({
      id: `estado-${transicion.id}`,
      tipo: 'estado',
      fecha: transicion.fecha,
      autor: transicion.usuario,
      titulo:
        transicion.desde === null
          ? ETIQUETAS_ESTADO_TAREA[transicion.hacia]
          : `${ETIQUETAS_ESTADO_TAREA[transicion.desde]} → ${ETIQUETAS_ESTADO_TAREA[transicion.hacia]}`,
      texto: transicion.comentario,
      tono: transicion.hacia === 'FINALIZADA' ? 'verde' : transicion.hacia === 'CANCELADA' ? 'rojo' : 'gris',
      etiquetas: [],
      detalles: [],
      evidencias: [],
    });
  }

  if (tarea.seguimiento.recibidaEn !== null) {
    eventos.push({
      id: 'acuse',
      tipo: 'estado',
      fecha: tarea.seguimiento.recibidaEn,
      autor: tarea.responsable.nombre,
      titulo: 'Recepción confirmada',
      texto: null,
      tono: 'gris',
      etiquetas: [],
      detalles: [],
      evidencias: [],
    });
  }

  for (const cambio of tarea.seguimiento.cambiosPlazo) {
    eventos.push({
      id: `cambio-plazo-${cambio.id}`,
      tipo: 'plazo',
      fecha: cambio.cambiadoEn,
      autor: cambio.cambiadoPor,
      titulo: `Plazo cambiado: ${formatearPlazo(cambio.fechaAnterior, cambio.horaAnterior)} → ${formatearPlazo(cambio.fechaNueva, cambio.horaNueva)}`,
      texto: cambio.motivo,
      tono: 'dorado',
      etiquetas: [],
      detalles: [],
      evidencias: [],
    });
  }

  for (const prorroga of tarea.seguimiento.prorrogas) {
    eventos.push({
      id: `prorroga-${prorroga.id}`,
      tipo: 'plazo',
      fecha: prorroga.solicitadaEn,
      autor: prorroga.solicitadaPor,
      titulo: `Prórroga pedida: ${formatearPlazo(prorroga.fechaAnterior, prorroga.horaAnterior)} → ${formatearPlazo(prorroga.fechaPropuesta, prorroga.horaPropuesta)}`,
      texto: prorroga.motivo,
      tono: 'dorado',
      etiquetas: [prorroga.estado === 'PENDIENTE' ? 'Por decidir' : prorroga.estado === 'APROBADA' ? 'Aprobada' : 'Rechazada'],
      detalles: [],
      evidencias: [],
    });

    if (prorroga.resueltaEn !== null && prorroga.resueltaPor !== null) {
      eventos.push({
        id: `prorroga-resuelta-${prorroga.id}`,
        tipo: 'plazo',
        fecha: prorroga.resueltaEn,
        autor: prorroga.resueltaPor,
        titulo: prorroga.estado === 'APROBADA' ? 'Prórroga aprobada' : 'Prórroga rechazada',
        texto: prorroga.respuesta,
        tono: prorroga.estado === 'APROBADA' ? 'verde' : 'rojo',
        etiquetas: [],
        detalles: [],
        evidencias: [],
      });
    }
  }

  return eventos.sort((a, b) => b.fecha.localeCompare(a.fecha));
}
