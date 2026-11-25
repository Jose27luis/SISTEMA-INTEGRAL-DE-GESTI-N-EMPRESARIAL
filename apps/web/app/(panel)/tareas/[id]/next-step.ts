import type { TareaDetalle } from '@sige/types';

export type ClavePaso =
  | 'acusar'
  | 'iniciar'
  | 'avanzar'
  | 'completar-lista'
  | 'enviar'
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

  if (tarea.estado === 'OBSERVADA' && acciones.registrarAvance) {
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

  if (acciones.enviar) {
    const faltan = seguimiento.requisitosEnvio.filter(({ cumplido }) => !cumplido);

    if (faltan.length === 0) {
      return {
        clave: 'enviar',
        titulo: tarea.estado === 'CORREGIDA' ? 'Corrección lista para reenviar' : 'Todo listo para entregar',
        detalle: tarea.requiereAprobacion ? 'Envíela a revisión para que la apruebe el revisor.' : 'Márquela como terminada.',
        boton: tarea.requiereAprobacion ? 'Enviar a revisión' : 'Terminar tarea',
        destino: 'enviar',
        tono: 'accion',
      };
    }

    if (pendientes.length > 0) {
      return {
        clave: 'completar-lista',
        titulo: `${pendientes.length === 1 ? 'Falta' : 'Faltan'} ${plural(pendientes.length, 'paso', 'pasos')} de la lista`,
        detalle: `Siguiente: «${pendientes[0]?.texto ?? ''}». Márquelo o complételo con evidencia.`,
        boton: 'Ir a la lista',
        destino: 'lista',
        tono: 'accion',
      };
    }

    return {
      clave: 'avanzar',
      titulo: 'Registre el avance hasta el 100 %',
      detalle: faltan.map(({ texto }) => texto).join(' · '),
      boton: 'Registrar avance',
      destino: 'avance',
      tono: 'accion',
    };
  }

  if (acciones.registrarAvance) {
    return {
      clave: pendientes.length > 0 ? 'completar-lista' : 'avanzar',
      titulo:
        pendientes.length > 0 ? `Siguiente paso: ${pendientes[0]?.texto ?? ''}` : `Avance actual: ${String(tarea.porcentajeAvance)} %`,
      detalle: seguimiento.sinReporte
        ? 'Está atrasado en reportar; registre un avance hoy.'
        : seguimiento.limiteReporte === null
          ? 'Registre lo que vaya haciendo.'
          : 'Registre avances para mantener el seguimiento al día.',
      boton: pendientes.length > 0 ? 'Ir a la lista' : 'Registrar avance',
      destino: pendientes.length > 0 ? 'lista' : 'avance',
      tono: seguimiento.sinReporte ? 'alerta' : 'accion',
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
