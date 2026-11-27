import { type TareaDetalle, tituloDeConfirmacion } from '@sige/types';

export type ClavePaso =
  | 'acusar'
  | 'iniciar'
  | 'avanzar'
  | 'completar-lista'
  | 'confirmar'
  | 'hecho'
  | 'corregir'
  | 'revisar'
  | 'finalizar'
  | 'esperar'
  | 'cerrada';

export interface SiguientePaso {
  clave: ClavePaso;
  titulo: string;
  detalle: string;
  boton: string | null;
  destino: string | null;
  tono: 'accion' | 'alerta' | 'espera' | 'hecho';
}

function plural(cantidad: number, singular: string, varios: string): string {
  return `${String(cantidad)} ${cantidad === 1 ? singular : varios}`;
}

export function siguientePaso(tarea: TareaDetalle): SiguientePaso {
  const { acciones, seguimiento } = tarea;
  const pendientes = tarea.items.filter(({ completado }) => !completado);
  const observados = pendientes.filter(({ observadoEnRonda }) => observadoEnRonda !== null);

  if (tarea.estado === 'FINALIZADA' || tarea.estado === 'CANCELADA') {
    return {
      clave: 'cerrada',
      titulo: tarea.estado === 'FINALIZADA' ? 'Tarea finalizada' : 'Tarea cancelada',
      detalle: tarea.estado === 'FINALIZADA' ? 'El trabajo quedó cerrado y aprobado.' : (tarea.motivoCancelacion ?? 'Ya no debe hacerse.'),
      boton: null,
      destino: null,
      tono: 'hecho',
    };
  }

  if (seguimiento.acciones.acusar) {
    return {
      clave: 'acusar',
      titulo: 'Confirme que recibió la tarea',
      detalle: seguimiento.sinAcuse
        ? 'Pasaron más de 24 horas desde la asignación.'
        : 'Es el primer paso; luego podrá iniciarla.',
      boton: 'Confirmar recepción',
      destino: null,
      tono: seguimiento.sinAcuse ? 'alerta' : 'accion',
    };
  }

  if (acciones.iniciar) {
    return {
      clave: 'iniciar',
      titulo: 'Empiece el trabajo',
      detalle: 'Al iniciarla, la tarea pasa a «En proceso» y quien la asignó lo ve en el seguimiento.',
      boton: 'Iniciar tarea',
      destino: null,
      tono: 'accion',
    };
  }

  if (acciones.revisar) {
    return {
      clave: 'revisar',
      titulo: 'Revise el trabajo entregado',
      detalle: `Compare la lista y las evidencias, y apruebe u observe paso por paso.`,
      boton: 'Ir a la revisión',
      destino: 'revision',
      tono: 'accion',
    };
  }

  if (acciones.finalizar) {
    return {
      clave: 'finalizar',
      titulo: 'El trabajo fue aprobado',
      detalle: 'Ciérrelo para que cuente como terminado.',
      boton: 'Finalizar',
      destino: 'finalizar',
      tono: 'accion',
    };
  }

  if (tarea.estado === 'OBSERVADA' && acciones.registrarAvance && observados.length > 0) {
    const ronda = tarea.rondas[0];

    return {
      clave: 'corregir',
      titulo: observados.length > 0 ? `Corrija ${plural(observados.length, 'paso observado', 'pasos observados')}` : 'Corrija lo observado',
      detalle: ronda?.comentario ?? 'El revisor devolvió el trabajo.',
      boton: observados.length > 0 ? 'Ver pasos observados' : 'Registrar la corrección',
      destino: observados.length > 0 ? 'lista' : 'avance',
      tono: 'alerta',
    };
  }

  if (acciones.marcarHecha) {
    return {
      clave: 'hecho',
      titulo: tarea.estado === 'OBSERVADA' || tarea.estado === 'CORREGIDA' ? 'Corrección lista: márquela como hecha' : 'Todo listo: márquela como hecha',
      detalle: tarea.requiereAprobacion
        ? `Al pulsar «Hecho» pasa a revisión de ${tarea.revisor?.nombre ?? 'el revisor'}.`
        : 'Al pulsar «Hecho» la tarea queda terminada.',
      boton: 'Hecho',
      destino: null,
      tono: 'accion',
    };
  }

  if (acciones.registrarAvance) {
    const porConfirmar = tarea.confirmaciones.filter(({ cumplida }) => !cumplida);

    if (pendientes.length > 0) {
      return {
        clave: 'completar-lista',
        titulo: `${pendientes.length === 1 ? 'Falta' : 'Faltan'} ${plural(pendientes.length, 'paso', 'pasos')} de la lista`,
        detalle: `Siguiente: «${pendientes[0]?.texto ?? ''}». Márquelo o complételo con evidencia.`,
        boton: 'Ir a la lista',
        destino: 'lista',
        tono: seguimiento.sinReporte ? 'alerta' : 'accion',
      };
    }

    if (porConfirmar.length > 0) {
      const primera = porConfirmar[0];

      return {
        clave: 'confirmar',
        titulo: `Falta la confirmación: ${primera === undefined ? '' : tituloDeConfirmacion(primera)}`,
        detalle:
          porConfirmar.length === 1
            ? 'Con eso podrá marcar la tarea como hecha.'
            : `Y ${plural(porConfirmar.length - 1, 'confirmación más', 'confirmaciones más')}. Luego podrá marcarla como hecha.`,
        boton: 'Ir a la confirmación',
        destino: 'confirmacion',
        tono: seguimiento.sinReporte ? 'alerta' : 'accion',
      };
    }

    return {
      clave: 'avanzar',
      titulo: 'Falta adjuntar la evidencia',
      detalle: tarea.evidenciaRequerida ?? 'Registre un avance con los archivos de respaldo.',
      boton: 'Registrar avance',
      destino: 'avance',
      tono: 'accion',
    };
  }

  if (seguimiento.esperandoAcuse) {
    return {
      clave: 'esperar',
      titulo: `Esperando que ${tarea.responsable.nombre} confirme la recepción`,
      detalle: seguimiento.sinAcuse ? 'Ya pasaron más de 24 horas.' : 'Tiene 24 horas desde la asignación.',
      boton: null,
      destino: null,
      tono: seguimiento.sinAcuse ? 'alerta' : 'espera',
    };
  }

  if (tarea.estado === 'EN_REVISION') {
    return {
      clave: 'esperar',
      titulo: `En revisión de ${tarea.revisor?.nombre ?? 'el revisor'}`,
      detalle: 'El responsable entregó el trabajo; falta la decisión del revisor.',
      boton: null,
      destino: null,
      tono: 'espera',
    };
  }

  if (tarea.estado === 'APROBADA') {
    return {
      clave: 'esperar',
      titulo: 'Aprobada, falta finalizarla',
      detalle: `La cierra ${tarea.asignadoPor.nombre} o Gerencia.`,
      boton: null,
      destino: null,
      tono: 'espera',
    };
  }

  return {
    clave: 'esperar',
    titulo: `${tarea.responsable.nombre} está trabajando en esta tarea`,
    detalle:
      tarea.items.length > 0
        ? `${String(tarea.items.length - pendientes.length)} de ${String(tarea.items.length)} pasos completos.`
        : `Avance reportado: ${String(tarea.porcentajeAvance)} %.`,
    boton: null,
    destino: null,
    tono: seguimiento.sinReporte ? 'alerta' : 'espera',
  };
}
