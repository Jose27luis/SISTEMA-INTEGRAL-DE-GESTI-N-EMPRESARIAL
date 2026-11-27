import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import {
  accionDeEnvio,
  CONFIRMACIONES_CON_ARCHIVO,
  type CumplirConfirmacion,
  errorDeValorConfirmacion,
  ESTADOS_CON_AVANCE,
  tituloDeConfirmacion,
} from '@sige/types';
import type { ContextoCliente, UsuarioAutenticado } from '../../common/auth/authenticated-request';
import { PrismaService } from '../../prisma/prisma.service';
import { actorDesde, AuditoriaService } from '../audit/audit.service';
import { SubidasService } from '../uploads/uploads.service';
import { AccesoTareasService } from './task-access.service';
import { AvancesTareaService } from './task-progress.service';
import { RevisionTareasService } from './task-review.service';

@Injectable()
export class ConfirmacionesTareaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly acceso: AccesoTareasService,
    private readonly auditoria: AuditoriaService,
    private readonly subidas: SubidasService,
    private readonly avances: AvancesTareaService,
    private readonly revision: RevisionTareasService,
  ) {}

  private async prepararEjecucion(tareaId: string, usuario: UsuarioAutenticado, contexto: ContextoCliente) {
    const participacion = await this.acceso.obtenerVisible(usuario, tareaId, contexto);

    if (participacion.responsableId !== usuario.usuarioId && !participacion.colaboradorIds.includes(usuario.usuarioId)) {
      throw new ForbiddenException({ mensaje: 'Solo el responsable o un colaborador confirma la tarea.', errores: [] });
    }

    const tarea = await this.prisma.tarea.findUniqueOrThrow({
      where: { id: tareaId },
      select: {
        estado: true,
        porcentajeAvance: true,
        seguimientoEstricto: true,
        recibidaEn: true,
        requiereEvidencia: true,
        evidenciaRequerida: true,
        items: { where: { completadoEn: null }, select: { texto: true } },
        confirmaciones: { orderBy: { orden: 'asc' }, select: { id: true, tipo: true, etiqueta: true, cumplidaEn: true } },
      },
    });

    if (!ESTADOS_CON_AVANCE.includes(tarea.estado)) {
      throw new ConflictException({ mensaje: 'La tarea no admite cambios en su estado actual.', errores: [] });
    }

    if (tarea.seguimientoEstricto && tarea.recibidaEn === null) {
      throw new ConflictException({ mensaje: 'Primero el responsable debe confirmar que recibió la tarea.', errores: [] });
    }

    return { participacion, tarea };
  }

  async cumplir(
    tareaId: string,
    confirmacionId: string,
    entrada: CumplirConfirmacion,
    usuario: UsuarioAutenticado,
    contexto: ContextoCliente,
  ): Promise<void> {
    const { participacion, tarea } = await this.prepararEjecucion(tareaId, usuario, contexto);
    const confirmacion = tarea.confirmaciones.find(({ id }) => id === confirmacionId);

    if (confirmacion === undefined) {
      throw new NotFoundException({ mensaje: 'La confirmación no pertenece a esta tarea.', errores: [] });
    }

    const conArchivo = CONFIRMACIONES_CON_ARCHIVO.includes(confirmacion.tipo);

    if (conArchivo && entrada.subidaId === null) {
      throw new BadRequestException({
        mensaje: 'Revise la confirmación.',
        errores: [{ campo: 'subidaIds', mensaje: confirmacion.tipo === 'FOTO' ? 'Suba la foto o captura.' : 'Adjunte el archivo.' }],
      });
    }

    const errorValor = errorDeValorConfirmacion(confirmacion.tipo, entrada.valor);

    if (errorValor !== null) {
      throw new BadRequestException({ mensaje: 'Revise la confirmación.', errores: [{ campo: 'valor', mensaje: errorValor }] });
    }

    await this.prisma.$transaction(async (tx) => {
      let archivoId: string | null = null;

      if (conArchivo && entrada.subidaId !== null) {
        const [archivo] = await this.subidas.consumir(tx, [entrada.subidaId], usuario.usuarioId, participacion.clienteId);
        archivoId = archivo?.id ?? null;

        if (archivoId === null) {
          throw new BadRequestException({ mensaje: 'Revise la confirmación.', errores: [{ campo: 'subidaIds', mensaje: 'Vuelva a adjuntar el archivo.' }] });
        }

        if (confirmacion.tipo === 'FOTO') {
          const { mime } = await tx.archivo.findUniqueOrThrow({ where: { id: archivoId }, select: { mime: true } });

          if (!mime.startsWith('image/')) {
            throw new BadRequestException({
              mensaje: 'Revise la confirmación.',
              errores: [{ campo: 'subidaIds', mensaje: 'Debe ser una imagen: PNG, JPG o WEBP.' }],
            });
          }
        }
      }

      await tx.confirmacionTarea.update({
        where: { id: confirmacionId },
        data: {
          valor: conArchivo ? null : entrada.valor,
          archivoId,
          cumplidaEn: new Date(),
          cumplidaPorId: usuario.usuarioId,
        },
      });
      await tx.tarea.update({ where: { id: tareaId }, data: { ultimoReporteEn: new Date(), version: { increment: 1 } } });
      await this.auditoria.registrar(
        {
          actor: actorDesde(usuario, contexto),
          accion: 'MODIFICAR',
          entidad: 'tarea',
          entidadId: tareaId,
          despues: { confirmacion: tituloDeConfirmacion(confirmacion), valor: conArchivo ? null : entrada.valor, archivoId },
          motivo: 'Confirmación registrada',
        },
        tx,
      );
    });
  }

  async marcarHecha(tareaId: string, usuario: UsuarioAutenticado, contexto: ContextoCliente): Promise<void> {
    const { tarea } = await this.prepararEjecucion(tareaId, usuario, contexto);
    const pendientes: { campo: string; mensaje: string }[] = [
      ...tarea.confirmaciones
        .filter(({ cumplidaEn }) => cumplidaEn === null)
        .map((confirmacion) => ({ campo: 'confirmaciones', mensaje: `Falta: ${tituloDeConfirmacion(confirmacion)}.` })),
      ...(tarea.items.length === 0
        ? []
        : [
            {
              campo: 'items',
              mensaje:
                tarea.items.length === 1
                  ? 'Falta 1 paso de la lista de verificación.'
                  : `Faltan ${String(tarea.items.length)} pasos de la lista de verificación.`,
            },
          ]),
    ];

    if (tarea.requiereEvidencia && (await this.prisma.evidencia.count({ where: { avance: { tareaId } } })) === 0) {
      pendientes.push({
        campo: 'evidencias',
        mensaje: `Falta la evidencia requerida: ${tarea.evidenciaRequerida ?? 'archivos de respaldo'}.`,
      });
    }

    if (pendientes.length > 0) {
      throw new BadRequestException({ mensaje: 'Todavía no se puede marcar como hecha.', errores: pendientes });
    }

    if (tarea.estado === 'PENDIENTE' || tarea.estado === 'OBSERVADA' || tarea.porcentajeAvance < 100) {
      await this.avances.registrar(
        tareaId,
        {
          actividad: tarea.estado === 'OBSERVADA' ? 'Corrección confirmada como hecha' : 'Tarea confirmada como hecha',
          descripcion: '',
          porcentaje: 100,
          minutosDedicados: 0,
          dificultades: null,
          observaciones: null,
          proximoPaso: null,
          corrigeAId: null,
          itemId: null,
          subidaIds: [],
        },
        [],
        usuario,
        contexto,
      );
    }

    await this.revision.enviar(tareaId, { comentario: null }, usuario, contexto);
  }

  async entregarSiCompleta(tareaId: string, usuario: UsuarioAutenticado, contexto: ContextoCliente): Promise<boolean> {
    const tarea = await this.prisma.tarea.findUniqueOrThrow({
      where: { id: tareaId },
      select: {
        estado: true,
        porcentajeAvance: true,
        requiereAprobacion: true,
        revisorId: true,
        requiereEvidencia: true,
        _count: {
          select: {
            items: { where: { completadoEn: null } },
            confirmaciones: { where: { cumplidaEn: null } },
          },
        },
      },
    });

    if (
      accionDeEnvio(tarea.estado) === null ||
      tarea.porcentajeAvance < 100 ||
      tarea._count.items > 0 ||
      tarea._count.confirmaciones > 0 ||
      (tarea.requiereAprobacion && tarea.revisorId === null)
    ) {
      return false;
    }

    if (tarea.requiereEvidencia && (await this.prisma.evidencia.count({ where: { avance: { tareaId } } })) === 0) {
      return false;
    }

    await this.revision.enviar(tareaId, { comentario: null }, usuario, contexto);
    return true;
  }
}
