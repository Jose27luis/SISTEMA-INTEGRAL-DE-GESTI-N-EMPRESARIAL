import { BadRequestException, ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  type AccionTarea,
  type AsignacionMasiva,
  type CambioPlazoEntrada,
  type EdicionTarea,
  type EstadoTarea,
  ESTADOS_CERRADOS,
  estadoTrasAccion,
  ETIQUETAS_PRIORIDAD,
  type ResultadoAsignacionMasiva,
  type TareaEntrada,
} from '@sige/types';
import type { ContextoCliente, UsuarioAutenticado } from '../../common/auth/authenticated-request';
import { aFechaDb, aFechaIso, fechaHoyEnLima, formatearPlazoPeruano } from '../../common/dates';
import { PrismaService } from '../../prisma/prisma.service';
import { PermisosEfectivosService } from '../access-control/effective-permissions.service';
import { actorDesde, AuditoriaService, type ClienteBaseDatos } from '../audit/audit.service';
import { NotificacionesService } from '../notifications/notifications.service';
import { AccesoTareasService } from './task-access.service';
import { SubidasService } from '../uploads/uploads.service';
import { generarCodigoTarea } from './task-code';

type DatosTarea = Omit<TareaEntrada, 'subidaIds' | 'confirmaciones'>;

function datosTarea(entrada: DatosTarea): {
  titulo: string;
  instrucciones: string | null;
  clienteId: string | null;
  responsableId: string;
  revisorId: string | null;
  prioridad: TareaEntrada['prioridad'];
  fechaInicio: Date | null;
  horaInicio: string | null;
  fechaLimite: Date;
  horaLimite: string | null;
  requiereAprobacion: boolean;
  requiereEvidencia: boolean;
  evidenciaRequerida: string | null;
  etapaId: string | null;
} {
  return {
    etapaId: entrada.etapaId,
    titulo: entrada.titulo,
    instrucciones: entrada.instrucciones,
    clienteId: entrada.clienteId,
    responsableId: entrada.responsableId,
    revisorId: entrada.revisorId,
    prioridad: entrada.prioridad,
    fechaInicio: entrada.fechaInicio === null ? null : aFechaDb(entrada.fechaInicio),
    horaInicio: entrada.fechaInicio === null ? null : entrada.horaInicio,
    fechaLimite: aFechaDb(entrada.fechaLimite),
    horaLimite: entrada.horaLimite,
    requiereAprobacion: entrada.requiereAprobacion,
    requiereEvidencia: entrada.requiereEvidencia,
    evidenciaRequerida: entrada.requiereEvidencia ? entrada.evidenciaRequerida : null,
  };
}

@Injectable()
export class GestionTareasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly acceso: AccesoTareasService,
    private readonly auditoria: AuditoriaService,
    private readonly notificaciones: NotificacionesService,
    private readonly permisos: PermisosEfectivosService,
    private readonly subidas: SubidasService,
  ) {}

  // private rechazarAutoasignacion(
  //   campo: 'responsableId' | 'responsableIds',
  //   responsables: readonly string[],
  //   colaboradores: readonly string[],
  //   usuario: UsuarioAutenticado,
  // ): void {
  //   if (responsables.includes(usuario.usuarioId)) {
  //     throw new BadRequestException({
  //       mensaje: 'Revise los datos ingresados.',
  //       errores: [{ campo, mensaje: 'Quien asigna la tarea no puede ser su responsable: elija a quien la hará.' }],
  //     });
  //   }
  //
  //   if (colaboradores.includes(usuario.usuarioId)) {
  //     throw new BadRequestException({
  //       mensaje: 'Revise los datos ingresados.',
  //       errores: [{ campo: 'colaboradorIds', mensaje: 'Quien asigna la tarea no puede ser colaborador; puede ser el revisor.' }],
  //     });
  //   }
  // }

  async crear(entrada: TareaEntrada, usuario: UsuarioAutenticado, contexto: ContextoCliente): Promise<string> {
    // this.rechazarAutoasignacion('responsableId', [entrada.responsableId], entrada.colaboradorIds, usuario);
    await this.validar(entrada, usuario, this.prisma);

    const creada = await this.prisma.$transaction(async (tx) => {
      const archivos = await this.subidas.consumir(tx, entrada.subidaIds, usuario.usuarioId, entrada.clienteId);
      return this.crearEn(tx, entrada, usuario, contexto, archivos.map(({ id }) => id));
    });

    await this.notificaciones.publicar(creada.notificados);
    return creada.id;
  }

  async crearLote(
    entrada: AsignacionMasiva,
    usuario: UsuarioAutenticado,
    contexto: ContextoCliente,
  ): Promise<ResultadoAsignacionMasiva> {
    const { responsableIds, ...base } = entrada;
    // this.rechazarAutoasignacion('responsableIds', responsableIds, base.colaboradorIds, usuario);
    const entradas: TareaEntrada[] = responsableIds.map((responsableId) => ({
      ...base,
      responsableId,
      colaboradorIds: base.colaboradorIds.filter((id) => !responsableIds.includes(id)),
    }));

    for (const individual of entradas) {
      await this.validar(individual, usuario, this.prisma);
    }

    const creadas = await this.prisma.$transaction(
      async (tx) => {
        const resultado: { id: string; codigo: string; notificados: string[] }[] = [];
        const archivos = await this.subidas.consumir(tx, base.subidaIds, usuario.usuarioId, base.clienteId);
        const archivoIds = archivos.map(({ id }) => id);

        for (const individual of entradas) {
          resultado.push(await this.crearEn(tx, individual, usuario, contexto, archivoIds));
        }

        return resultado;
      },
      { timeout: 60_000 },
    );

    await this.notificaciones.publicar(creadas.flatMap(({ notificados }) => notificados));

    const nombres = new Map(
      (
        await this.prisma.usuario.findMany({ where: { id: { in: responsableIds } }, select: { id: true, nombre: true } })
      ).map(({ id, nombre }) => [id, nombre]),
    );

    return {
      tareas: creadas.map(({ id, codigo }, indice) => ({
        id,
        codigo,
        responsable: nombres.get(responsableIds[indice] ?? '') ?? '',
      })),
    };
  }

  private async crearEn(
    tx: Prisma.TransactionClient,
    entrada: TareaEntrada,
    usuario: UsuarioAutenticado,
    contexto: ContextoCliente,
    archivoIds: readonly string[],
  ): Promise<{ id: string; codigo: string; notificados: string[] }> {
    const colaboradorIds = [...new Set(entrada.colaboradorIds)].filter((id) => id !== entrada.responsableId);
    const notificados: string[] = [];
    const codigo = await generarCodigoTarea(tx);
    const tarea = await tx.tarea.create({
      data: {
        ...datosTarea(entrada),
        codigo,
        asignadoPorId: usuario.usuarioId,
        plantillaId: entrada.plantillaId,
        seguimientoEstricto: true,
      },
    });

    if (entrada.items.length > 0) {
      await tx.itemVerificacion.createMany({
        data: entrada.items.map((texto, orden) => ({ tareaId: tarea.id, texto, orden })),
      });
    }

    if (colaboradorIds.length > 0) {
      await tx.tareaColaborador.createMany({
        data: colaboradorIds.map((usuarioId) => ({ tareaId: tarea.id, usuarioId })),
      });
    }

    if (archivoIds.length > 0) {
      await tx.adjuntoTarea.createMany({
        data: archivoIds.map((archivoId) => ({ tareaId: tarea.id, archivoId, agregadoPorId: usuario.usuarioId })),
      });
    }

    if (entrada.confirmaciones.length > 0) {
      await tx.confirmacionTarea.createMany({
        data: entrada.confirmaciones.map(({ tipo, etiqueta }, orden) => ({ tareaId: tarea.id, tipo, etiqueta, orden })),
      });
    }

    await tx.transicionTarea.create({
      data: { tareaId: tarea.id, hacia: 'PENDIENTE', usuarioId: usuario.usuarioId, comentario: 'Tarea asignada' },
    });

    await this.auditoria.registrar(
      {
        actor: actorDesde(usuario, contexto),
        accion: 'CREAR',
        entidad: 'tarea',
        entidadId: tarea.id,
        despues: { codigo, ...entrada, colaboradorIds, archivoIds },
      },
      tx,
    );

    const enlace = `/tareas/${tarea.id}`;
    const mensaje = `${codigo} · Prioridad ${ETIQUETAS_PRIORIDAD[entrada.prioridad].toLowerCase()} · Vence el ${formatearPlazoPeruano(entrada.fechaLimite, entrada.horaLimite)}`;

    notificados.push(
      ...(await this.notificaciones.crear(
        {
          destinatarios: [entrada.responsableId, ...colaboradorIds],
          tipo: 'TAREA_ASIGNADA',
          titulo: `Nueva tarea: ${entrada.titulo}`,
          mensaje,
          enlace,
          entidad: 'tarea',
          entidadId: tarea.id,
        },
        usuario.usuarioId,
        tx,
      )),
    );

    if (entrada.revisorId !== null) {
      notificados.push(
        ...(await this.notificaciones.crear(
          {
            destinatarios: [entrada.revisorId],
            tipo: 'TAREA_ASIGNADA',
            titulo: `Revisará la tarea: ${entrada.titulo}`,
            mensaje,
            enlace,
            entidad: 'tarea',
            entidadId: tarea.id,
          },
          usuario.usuarioId,
          tx,
        )),
      );
    }

    return { id: tarea.id, codigo, notificados };
  }

  private validarNuevoPlazo(fechaLimite: string): void {
    if (fechaLimite < fechaHoyEnLima()) {
      throw new BadRequestException({
        mensaje: 'Revise los datos ingresados.',
        errores: [{ campo: 'fechaLimite', mensaje: 'La nueva fecha límite no puede ser anterior a hoy.' }],
      });
    }
  }

  private async registrarCambioPlazo(
    tx: Prisma.TransactionClient,
    tarea: { id: string; codigo: string; titulo: string; fechaLimite: Date; horaLimite: string | null },
    nuevo: { fechaLimite: string; horaLimite: string | null; motivo: string | null },
    destinatarios: readonly string[],
    usuario: UsuarioAutenticado,
  ): Promise<string[]> {
    const anterior = aFechaIso(tarea.fechaLimite);

    await tx.cambioPlazoTarea.create({
      data: {
        tareaId: tarea.id,
        fechaAnterior: tarea.fechaLimite,
        horaAnterior: tarea.horaLimite,
        fechaNueva: aFechaDb(nuevo.fechaLimite),
        horaNueva: nuevo.horaLimite,
        motivo: nuevo.motivo,
        cambiadoPorId: usuario.usuarioId,
      },
    });

    return this.notificaciones.crear(
      {
        destinatarios,
        tipo: 'TAREA_MODIFICADA',
        titulo: `Nuevo plazo: ${tarea.titulo}`,
        mensaje: `${tarea.codigo} · Ahora vence el ${formatearPlazoPeruano(nuevo.fechaLimite, nuevo.horaLimite)} (antes ${formatearPlazoPeruano(anterior, tarea.horaLimite)})${nuevo.motivo === null ? '' : ` · ${nuevo.motivo}`}`,
        enlace: `/tareas/${tarea.id}`,
        entidad: 'tarea',
        entidadId: tarea.id,
      },
      usuario.usuarioId,
      tx,
    );
  }

  async cambiarPlazo(
    id: string,
    entrada: CambioPlazoEntrada,
    usuario: UsuarioAutenticado,
    contexto: ContextoCliente,
  ): Promise<void> {
    const tarea = await this.prisma.tarea.findUniqueOrThrow({
      where: { id },
      select: {
        codigo: true,
        titulo: true,
        estado: true,
        asignadoPorId: true,
        responsableId: true,
        fechaInicio: true,
        horaInicio: true,
        fechaLimite: true,
        horaLimite: true,
        colaboradores: { where: { retiradoEn: null }, select: { usuarioId: true } },
      },
    });

    if (ESTADOS_CERRADOS.includes(tarea.estado) || !(tarea.asignadoPorId === usuario.usuarioId || usuario.alcanceGlobal)) {
      throw new ForbiddenException({
        mensaje: 'Solo quien asignó la tarea o Gerencia puede cambiar el plazo mientras esté abierta.',
        errores: [],
      });
    }

    if (aFechaIso(tarea.fechaLimite) === entrada.fechaLimite && tarea.horaLimite === entrada.horaLimite) {
      throw new BadRequestException({
        mensaje: 'Revise los datos ingresados.',
        errores: [{ campo: 'fechaLimite', mensaje: 'Es la misma fecha y hora que ya tiene la tarea.' }],
      });
    }

    this.validarNuevoPlazo(entrada.fechaLimite);
    const inicio = tarea.fechaInicio === null ? null : aFechaIso(tarea.fechaInicio);

    if (
      inicio !== null &&
      (entrada.fechaLimite < inicio ||
        (entrada.fechaLimite === inicio && tarea.horaInicio !== null && entrada.horaLimite !== null && entrada.horaLimite <= tarea.horaInicio))
    ) {
      throw new BadRequestException({
        mensaje: 'Revise los datos ingresados.',
        errores: [{ campo: 'fechaLimite', mensaje: 'La fecha límite no puede ser anterior al inicio de la tarea.' }],
      });
    }

    const notificados = await this.prisma.$transaction(async (tx) => {
      await tx.tarea.update({
        where: { id },
        data: { fechaLimite: aFechaDb(entrada.fechaLimite), horaLimite: entrada.horaLimite, version: { increment: 1 } },
      });
      await this.auditoria.registrar(
        {
          actor: actorDesde(usuario, contexto),
          accion: 'MODIFICAR',
          entidad: 'tarea',
          entidadId: id,
          antes: { fechaLimite: aFechaIso(tarea.fechaLimite), horaLimite: tarea.horaLimite },
          despues: { fechaLimite: entrada.fechaLimite, horaLimite: entrada.horaLimite },
          ...(entrada.motivo === null ? {} : { motivo: entrada.motivo }),
        },
        tx,
      );

      return this.registrarCambioPlazo(
        tx,
        { id, codigo: tarea.codigo, titulo: tarea.titulo, fechaLimite: tarea.fechaLimite, horaLimite: tarea.horaLimite },
        entrada,
        [tarea.responsableId, ...tarea.colaboradores.map(({ usuarioId }) => usuarioId)],
        usuario,
      );
    });

    await this.notificaciones.publicar(notificados);
  }

  async editar(
    id: string,
    entrada: EdicionTarea,
    usuario: UsuarioAutenticado,
    contexto: ContextoCliente,
  ): Promise<void> {
    const anterior = await this.prisma.tarea.findUniqueOrThrow({
      where: { id },
      include: { colaboradores: { where: { retiradoEn: null }, select: { usuarioId: true } } },
    });

    if (
      ESTADOS_CERRADOS.includes(anterior.estado) ||
      !(anterior.asignadoPorId === usuario.usuarioId || usuario.alcanceGlobal)
    ) {
      throw new ForbiddenException({
        mensaje: 'Solo quien asignó la tarea o Gerencia puede modificarla mientras esté abierta.',
        errores: [],
      });
    }

    const cambiaPlazo = aFechaIso(anterior.fechaLimite) !== entrada.fechaLimite || anterior.horaLimite !== entrada.horaLimite;

    if (cambiaPlazo) {
      this.validarNuevoPlazo(entrada.fechaLimite);
    }

    // this.rechazarAutoasignacion('responsableId', [entrada.responsableId], entrada.colaboradorIds, usuario);
    //
    // if (entrada.responsableId === anterior.asignadoPorId) {
    //   throw new BadRequestException({
    //     mensaje: 'Revise los datos ingresados.',
    //     errores: [{ campo: 'responsableId', mensaje: 'Quien asignó la tarea no puede ser su responsable: elija a quien la hará.' }],
    //   });
    // }
    //
    // if (entrada.colaboradorIds.includes(anterior.asignadoPorId)) {
    //   throw new BadRequestException({
    //     mensaje: 'Revise los datos ingresados.',
    //     errores: [{ campo: 'colaboradorIds', mensaje: 'Quien asignó la tarea no puede ser colaborador; puede ser el revisor.' }],
    //   });
    // }

    await this.validar(entrada, usuario, this.prisma);

    const colaboradorIds = [...new Set(entrada.colaboradorIds)].filter((colaboradorId) => colaboradorId !== entrada.responsableId);
    const anteriores = anterior.colaboradores.map(({ usuarioId }) => usuarioId);
    const notificados: string[] = [];

    await this.prisma.$transaction(async (tx) => {
      const actualizacion = await tx.tarea.updateMany({
        where: { id, version: entrada.version },
        data: { ...datosTarea(entrada), version: { increment: 1 } },
      });

      if (actualizacion.count === 0) {
        throw new ConflictException({
          mensaje: 'Otra persona modificó la tarea mientras la editaba. Recargue la página y vuelva a intentarlo.',
          errores: [],
        });
      }

      const retirar = anteriores.filter((colaboradorId) => !colaboradorIds.includes(colaboradorId));
      const agregar = colaboradorIds.filter((colaboradorId) => !anteriores.includes(colaboradorId));

      if (retirar.length > 0) {
        await tx.tareaColaborador.updateMany({
          where: { tareaId: id, usuarioId: { in: retirar }, retiradoEn: null },
          data: { retiradoEn: new Date() },
        });
      }

      if (agregar.length > 0) {
        await tx.tareaColaborador.createMany({ data: agregar.map((usuarioId) => ({ tareaId: id, usuarioId })) });
      }

      if (cambiaPlazo) {
        notificados.push(
          ...(await this.registrarCambioPlazo(
            tx,
            { id, codigo: anterior.codigo, titulo: entrada.titulo, fechaLimite: anterior.fechaLimite, horaLimite: anterior.horaLimite },
            { fechaLimite: entrada.fechaLimite, horaLimite: entrada.horaLimite, motivo: entrada.motivoPlazo },
            [entrada.responsableId, ...colaboradorIds],
            usuario,
          )),
        );
      }

      await this.auditoria.registrar(
        {
          actor: actorDesde(usuario, contexto),
          accion: 'MODIFICAR',
          entidad: 'tarea',
          entidadId: id,
          antes: {
            titulo: anterior.titulo,
            responsableId: anterior.responsableId,
            revisorId: anterior.revisorId,
            prioridad: anterior.prioridad,
            fechaLimite: anterior.fechaLimite.toISOString().slice(0, 10),
            horaLimite: anterior.horaLimite,
            colaboradorIds: anteriores,
          },
          despues: { ...entrada, colaboradorIds },
        },
        tx,
      );

      const enlace = `/tareas/${id}`;

      notificados.push(
        ...(await this.notificaciones.crear(
          {
            destinatarios: [entrada.responsableId, ...colaboradorIds].filter(
              (destinatario) => destinatario !== entrada.responsableId || anterior.responsableId === entrada.responsableId,
            ),
            tipo: 'TAREA_MODIFICADA',
            titulo: `Tarea modificada: ${entrada.titulo}`,
            mensaje: `${anterior.codigo} · Revise las instrucciones, fechas y prioridad.`,
            enlace,
            entidad: 'tarea',
            entidadId: id,
          },
          usuario.usuarioId,
          tx,
        )),
      );

      if (anterior.responsableId !== entrada.responsableId) {
        notificados.push(
          ...(await this.notificaciones.crear(
            {
              destinatarios: [entrada.responsableId],
              tipo: 'TAREA_REASIGNADA',
              titulo: `Ahora es responsable de: ${entrada.titulo}`,
              mensaje: `${anterior.codigo} · Vence el ${formatearPlazoPeruano(entrada.fechaLimite, entrada.horaLimite)}`,
              enlace,
              entidad: 'tarea',
              entidadId: id,
            },
            usuario.usuarioId,
            tx,
          )),
        );
      }
    });

    await this.notificaciones.publicar(notificados);
  }

  async iniciar(id: string, usuario: UsuarioAutenticado, contexto: ContextoCliente): Promise<void> {
    const participacion = await this.acceso.obtenerVisible(usuario, id, contexto);

    if (
      participacion.responsableId !== usuario.usuarioId &&
      !participacion.colaboradorIds.includes(usuario.usuarioId)
    ) {
      throw new ForbiddenException({ mensaje: 'Solo el responsable o un colaborador puede iniciar la tarea.', errores: [] });
    }

    await this.asegurarRecibida(id);

    await this.prisma.$transaction(async (tx) => {
      await this.cambiarEstado(id, 'INICIAR', usuario, contexto, 'Tarea iniciada', tx);
    });
  }

  async asegurarRecibida(id: string): Promise<void> {
    const tarea = await this.prisma.tarea.findUniqueOrThrow({
      where: { id },
      select: { seguimientoEstricto: true, recibidaEn: true },
    });

    if (tarea.seguimientoEstricto && tarea.recibidaEn === null) {
      throw new ConflictException({
        mensaje: 'Primero el responsable debe confirmar que recibió la tarea.',
        errores: [],
      });
    }
  }

  async cambiarEstado(
    id: string,
    accion: AccionTarea,
    usuario: UsuarioAutenticado,
    contexto: ContextoCliente,
    comentario: string | null,
    db: ClienteBaseDatos,
    adicionales: { motivoCancelacion?: string } = {},
  ): Promise<EstadoTarea> {
    const tarea = await db.tarea.findUniqueOrThrow({
      where: { id },
      select: { estado: true, requiereAprobacion: true, completadaEn: true },
    });
    const destino = estadoTrasAccion(tarea.estado, accion, tarea.requiereAprobacion);

    if (destino === null) {
      throw new ConflictException({
        mensaje: 'La tarea ya no está en un estado que permita esta acción. Recargue la página.',
        errores: [],
      });
    }

    const completa = (destino === 'APROBADA' || destino === 'FINALIZADA') && tarea.completadaEn === null;
    const actualizacion = await db.tarea.updateMany({
      where: { id, estado: tarea.estado },
      data: {
        estado: destino,
        version: { increment: 1 },
        ...(completa ? { completadaEn: new Date() } : {}),
        ...(adicionales.motivoCancelacion === undefined ? {} : { motivoCancelacion: adicionales.motivoCancelacion }),
      },
    });

    if (actualizacion.count === 0) {
      throw new ConflictException({ mensaje: 'Otra persona cambió el estado de la tarea. Recargue la página.', errores: [] });
    }

    await db.transicionTarea.create({
      data: { tareaId: id, desde: tarea.estado, hacia: destino, usuarioId: usuario.usuarioId, comentario },
    });

    await this.auditoria.registrar(
      {
        actor: actorDesde(usuario, contexto),
        accion: 'CAMBIAR_ESTADO',
        entidad: 'tarea',
        entidadId: id,
        antes: { estado: tarea.estado },
        despues: { estado: destino },
        ...(comentario === null ? {} : { motivo: comentario }),
      },
      db,
    );

    return destino;
  }

  private async validarEtapa(entrada: DatosTarea, usuario: UsuarioAutenticado, db: ClienteBaseDatos): Promise<void> {
    const etapa = await db.etapaProyecto.findUnique({
      where: { id: entrada.etapaId ?? '' },
      select: {
        proyecto: {
          select: {
            estado: true,
            clienteId: true,
            responsableId: true,
            miembros: { where: { retiradoEn: null }, select: { usuarioId: true } },
          },
        },
      },
    });
    const error = (campo: string, mensaje: string): BadRequestException =>
      new BadRequestException({ mensaje: 'Revise los datos ingresados.', errores: [{ campo, mensaje }] });

    if (etapa === null) {
      throw error('etapaId', 'La etapa no existe.');
    }

    const { proyecto } = etapa;
    const equipo = new Set([proyecto.responsableId, ...proyecto.miembros.map(({ usuarioId }) => usuarioId)]);

    if (proyecto.estado === 'FINALIZADO' || proyecto.estado === 'CANCELADO') {
      throw error('etapaId', 'El proyecto está cerrado y no admite tareas.');
    }

    if (!usuario.alcanceGlobal && !equipo.has(usuario.usuarioId)) {
      throw new ForbiddenException({ mensaje: 'Solo el equipo del proyecto puede crear o editar sus tareas.', errores: [] });
    }

    if (entrada.clienteId !== proyecto.clienteId) {
      throw error('clienteId', 'La tarea debe ser del mismo cliente que el proyecto.');
    }

    if (!equipo.has(entrada.responsableId)) {
      throw error('responsableId', 'El responsable debe pertenecer al equipo del proyecto.');
    }
  }

  private async validar(entrada: DatosTarea, usuario: UsuarioAutenticado, db: ClienteBaseDatos): Promise<void> {
    if (entrada.plantillaId !== null) {
      const plantilla = await db.plantillaTarea.findUnique({ where: { id: entrada.plantillaId }, select: { activo: true } });

      if (plantilla?.activo !== true) {
        throw new BadRequestException({
          mensaje: 'Revise los datos ingresados.',
          errores: [{ campo: 'plantillaId', mensaje: 'La plantilla no existe o está desactivada.' }],
        });
      }
    }

    if (entrada.etapaId !== null) {
      await this.validarEtapa(entrada, usuario, db);
    }

    if (entrada.clienteId !== null) {
      const cliente = await db.cliente.findUnique({
        where: { id: entrada.clienteId },
        select: {
          estado: true,
          asignaciones: { where: { usuarioId: usuario.usuarioId, retiradoEn: null }, select: { id: true } },
        },
      });

      if (cliente === null || cliente.estado === 'INACTIVO') {
        throw new BadRequestException({
          mensaje: 'Revise los datos ingresados.',
          errores: [{ campo: 'clienteId', mensaje: 'El cliente no existe o está inactivo.' }],
        });
      }

      if (!usuario.alcanceGlobal && cliente.asignaciones.length === 0) {
        throw new ForbiddenException({ mensaje: 'No tiene asignado este cliente.', errores: [] });
      }
    }

    await this.acceso.asegurarParticipante(entrada.responsableId, entrada.clienteId, 'responsableId', db);

    for (const colaboradorId of entrada.colaboradorIds) {
      await this.acceso.asegurarParticipante(colaboradorId, entrada.clienteId, 'colaboradorIds', db);
    }

    if (entrada.revisorId !== null) {
      const nombre = await this.acceso.asegurarParticipante(entrada.revisorId, entrada.clienteId, 'revisorId', db);

      if (!(await this.permisos.resolver(entrada.revisorId)).permisos.has('tarea:revisar')) {
        throw new BadRequestException({
          mensaje: 'Revise los datos ingresados.',
          errores: [{ campo: 'revisorId', mensaje: `${nombre} no tiene permiso para aprobar u observar tareas.` }],
        });
      }
    }
  }
}
