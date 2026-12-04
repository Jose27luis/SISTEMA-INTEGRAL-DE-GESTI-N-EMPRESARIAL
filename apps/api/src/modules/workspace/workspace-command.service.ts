import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  type CarpetaWorkspaceEntrada,
  type EdicionArchivoWorkspace,
  extensionDeNombre,
  PROFUNDIDAD_MAXIMA_WORKSPACE,
  type ResultadoSubidaWorkspace,
  type SubidaWorkspace,
} from '@sige/types';
import type { ContextoCliente, UsuarioAutenticado } from '../../common/auth/authenticated-request';
import { esViolacionDeUnicidad } from '../../common/prisma-errors';
import { PrismaService } from '../../prisma/prisma.service';
import { actorDesde, AuditoriaService, type ClienteBaseDatos } from '../audit/audit.service';
import { NotificacionesService } from '../notifications/notifications.service';
import { nombreSeguro } from '../storage/file-signature';
import { SubidasService } from '../uploads/uploads.service';
import { AccesoWorkspaceService, errorCampo } from './workspace-access.service';

const CARPETA_REPETIDA = new ConflictException({
  mensaje: 'Ya existe una carpeta con ese nombre en el mismo lugar.',
  errores: [{ campo: 'nombre', mensaje: 'Use otro nombre.' }],
});

const ARCHIVO_REPETIDO = new ConflictException({
  mensaje: 'Ya existe un archivo con ese nombre en esa carpeta.',
  errores: [{ campo: 'nombre', mensaje: 'Use otro nombre o elija otra carpeta.' }],
});

const ARCHIVO_EN_USO = new ConflictException({
  mensaje: 'Otra subida cambió el mismo archivo mientras tanto. Vuelva a intentarlo.',
  errores: [],
});

function recortar(texto: string, largo: number): string {
  return texto.length <= largo ? texto : `${texto.slice(0, largo - 1)}…`;
}

@Injectable()
export class GestionWorkspaceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
    private readonly notificaciones: NotificacionesService,
    private readonly subidas: SubidasService,
    private readonly acceso: AccesoWorkspaceService,
  ) {}

  async crearCarpeta(entrada: CarpetaWorkspaceEntrada, usuario: UsuarioAutenticado, contexto: ContextoCliente): Promise<string> {
    if (entrada.padreId !== null) {
      await this.acceso.carpetaPropia(entrada.padreId, usuario, 'padreId');
      const profundidad = await this.profundidad(entrada.padreId);

      if (profundidad >= PROFUNDIDAD_MAXIMA_WORKSPACE) {
        throw errorCampo('padreId', `Se permiten como máximo ${String(PROFUNDIDAD_MAXIMA_WORKSPACE)} niveles de carpetas.`);
      }
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const carpeta = await tx.carpetaWorkspace.create({
          data: { propietarioId: usuario.usuarioId, padreId: entrada.padreId, nombre: entrada.nombre },
        });

        await this.auditoria.registrar(
          {
            actor: actorDesde(usuario, contexto),
            accion: 'CREAR',
            entidad: 'carpeta_workspace',
            entidadId: carpeta.id,
            despues: { ...entrada },
          },
          tx,
        );

        return carpeta.id;
      });
    } catch (error) {
      if (esViolacionDeUnicidad(error)) {
        throw CARPETA_REPETIDA;
      }

      throw error;
    }
  }

  async renombrarCarpeta(id: string, nombre: string, usuario: UsuarioAutenticado, contexto: ContextoCliente): Promise<void> {
    const carpeta = await this.carpetaExistente(id, usuario);

    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.carpetaWorkspace.update({ where: { id }, data: { nombre } });
        await this.auditoria.registrar(
          {
            actor: actorDesde(usuario, contexto),
            accion: 'MODIFICAR',
            entidad: 'carpeta_workspace',
            entidadId: id,
            antes: { nombre: carpeta.nombre },
            despues: { nombre },
          },
          tx,
        );
      });
    } catch (error) {
      if (esViolacionDeUnicidad(error)) {
        throw CARPETA_REPETIDA;
      }

      throw error;
    }
  }

  async archivarCarpeta(id: string, motivo: string, usuario: UsuarioAutenticado, contexto: ContextoCliente): Promise<void> {
    await this.carpetaExistente(id, usuario);

    await this.prisma.$transaction(async (tx) => {
      const ids = await this.descendientes(tx, usuario.usuarioId, id);
      const ahora = new Date();
      const datos = { archivadoEn: ahora, archivadoPorId: usuario.usuarioId, motivoArchivo: motivo };
      const carpetas = await tx.carpetaWorkspace.updateMany({ where: { id: { in: ids }, archivadoEn: null }, data: datos });
      const archivos = await tx.archivoWorkspace.updateMany({ where: { carpetaId: { in: ids }, archivadoEn: null }, data: datos });

      await this.auditoria.registrar(
        {
          actor: actorDesde(usuario, contexto),
          accion: 'ARCHIVAR',
          entidad: 'carpeta_workspace',
          entidadId: id,
          antes: { archivada: false },
          despues: { archivada: true, carpetas: carpetas.count, archivos: archivos.count },
          motivo,
        },
        tx,
      );
    });
  }

  async subir(entrada: SubidaWorkspace, usuario: UsuarioAutenticado, contexto: ContextoCliente): Promise<ResultadoSubidaWorkspace> {
    if (entrada.carpetaId !== null) {
      await this.acceso.carpetaPropia(entrada.carpetaId, usuario, 'carpetaId');
    }

    const tarea = entrada.tareaId === null ? null : await this.acceso.tareaEnlazable(entrada.tareaId, usuario);
    let resultado: { nuevos: number; versiones: number; notificados: string[] };

    try {
      resultado = await this.prisma.$transaction(async (tx) => {
        const subidos = await this.subidas.consumir(tx, entrada.subidaIds, usuario.usuarioId, tarea?.clienteId ?? null);
        let nuevos = 0;
        let versiones = 0;

        for (const subido of subidos) {
          const existente = await tx.archivoWorkspace.findFirst({
            where: { propietarioId: usuario.usuarioId, carpetaId: entrada.carpetaId, nombre: subido.nombre, archivadoEn: null },
            select: { id: true, versionActual: true, tareaId: true },
          });

          if (existente === null) {
            const creado = await tx.archivoWorkspace.create({
              data: {
                propietarioId: usuario.usuarioId,
                carpetaId: entrada.carpetaId,
                nombre: subido.nombre,
                tareaId: entrada.tareaId,
                versiones: { create: { numero: 1, archivoId: subido.id, cargadoPorId: usuario.usuarioId } },
              },
            });

            await this.auditoria.registrar(
              {
                actor: actorDesde(usuario, contexto),
                accion: 'CREAR',
                entidad: 'archivo_workspace',
                entidadId: creado.id,
                despues: { nombre: subido.nombre, carpetaId: entrada.carpetaId, tareaId: entrada.tareaId, archivoId: subido.id },
              },
              tx,
            );
            nuevos += 1;
            continue;
          }

          const numero = existente.versionActual + 1;
          const tareaId = entrada.tareaId ?? existente.tareaId;
          const { count } = await tx.archivoWorkspace.updateMany({
            where: { id: existente.id, versionActual: existente.versionActual, archivadoEn: null },
            data: { versionActual: numero, tareaId },
          });

          if (count === 0) {
            throw ARCHIVO_EN_USO;
          }

          await tx.versionArchivoWorkspace.create({
            data: { archivoWorkspaceId: existente.id, numero, archivoId: subido.id, cargadoPorId: usuario.usuarioId },
          });
          await this.auditoria.registrar(
            {
              actor: actorDesde(usuario, contexto),
              accion: 'MODIFICAR',
              entidad: 'archivo_workspace',
              entidadId: existente.id,
              antes: { versionActual: existente.versionActual, tareaId: existente.tareaId },
              despues: { versionActual: numero, tareaId, archivoId: subido.id },
              motivo: 'Nueva versión',
            },
            tx,
          );
          versiones += 1;
        }

        const notificados =
          tarea === null
            ? []
            : await this.notificaciones.crear(
                {
                  destinatarios: [tarea.asignadoPorId, ...(tarea.revisorId === null ? [] : [tarea.revisorId])],
                  tipo: 'WORKSPACE_ARCHIVO',
                  titulo: `Archivos en el Workspace para ${tarea.codigo}`,
                  mensaje: `${String(subidos.length)} ${subidos.length === 1 ? 'archivo' : 'archivos'} · ${tarea.titulo}`,
                  enlace: `/tareas/${tarea.id}`,
                  entidad: 'tarea',
                  entidadId: tarea.id,
                },
                usuario.usuarioId,
                tx,
              );

        return { nuevos, versiones, notificados };
      });
    } catch (error) {
      if (esViolacionDeUnicidad(error)) {
        throw ARCHIVO_EN_USO;
      }

      throw error;
    }

    await this.notificaciones.publicar(resultado.notificados);
    return { nuevos: resultado.nuevos, versiones: resultado.versiones };
  }

  async editarArchivo(id: string, entrada: EdicionArchivoWorkspace, usuario: UsuarioAutenticado, contexto: ContextoCliente): Promise<void> {
    const archivo = await this.acceso.archivoPropio(id, usuario, contexto);
    const nombre = nombreSeguro(entrada.nombre);
    const extension = extensionDeNombre(archivo.nombre);

    if (extensionDeNombre(nombre) !== extension) {
      throw errorCampo('nombre', extension === '' ? 'El nombre no debe llevar extensión.' : `Mantenga la extensión .${extension}.`);
    }

    if (entrada.carpetaId !== null) {
      await this.acceso.carpetaPropia(entrada.carpetaId, usuario, 'carpetaId');
    }

    if (entrada.tareaId !== null && entrada.tareaId !== archivo.tareaId) {
      await this.acceso.tareaEnlazable(entrada.tareaId, usuario);
    }

    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.archivoWorkspace.update({
          where: { id },
          data: { nombre, carpetaId: entrada.carpetaId, tareaId: entrada.tareaId },
        });
        await this.auditoria.registrar(
          {
            actor: actorDesde(usuario, contexto),
            accion: 'MODIFICAR',
            entidad: 'archivo_workspace',
            entidadId: id,
            antes: { nombre: archivo.nombre, carpetaId: archivo.carpetaId, tareaId: archivo.tareaId },
            despues: { nombre, carpetaId: entrada.carpetaId, tareaId: entrada.tareaId },
          },
          tx,
        );
      });
    } catch (error) {
      if (esViolacionDeUnicidad(error)) {
        throw ARCHIVO_REPETIDO;
      }

      throw error;
    }
  }

  async archivarArchivo(id: string, motivo: string, usuario: UsuarioAutenticado, contexto: ContextoCliente): Promise<void> {
    await this.acceso.archivoPropio(id, usuario, contexto);

    await this.prisma.$transaction(async (tx) => {
      await tx.archivoWorkspace.update({
        where: { id },
        data: { archivadoEn: new Date(), archivadoPorId: usuario.usuarioId, motivoArchivo: motivo },
      });
      await this.auditoria.registrar(
        {
          actor: actorDesde(usuario, contexto),
          accion: 'ARCHIVAR',
          entidad: 'archivo_workspace',
          entidadId: id,
          antes: { archivado: false },
          despues: { archivado: true },
          motivo,
        },
        tx,
      );
    });
  }

  async comentar(id: string, texto: string, usuario: UsuarioAutenticado, contexto: ContextoCliente): Promise<void> {
    const archivo = await this.acceso.archivoVisible(id, usuario, contexto);

    if (archivo.archivadoEn !== null) {
      throw new ConflictException({ mensaje: 'El archivo está archivado y no admite comentarios.', errores: [] });
    }

    const autor = await this.prisma.usuario.findUniqueOrThrow({ where: { id: usuario.usuarioId }, select: { nombre: true } });

    const notificados = await this.prisma.$transaction(async (tx) => {
      const comentario = await tx.comentarioWorkspace.create({
        data: { archivoWorkspaceId: id, autorId: usuario.usuarioId, texto },
      });
      const anteriores =
        archivo.propietarioId === usuario.usuarioId
          ? await tx.comentarioWorkspace.findMany({
              where: { archivoWorkspaceId: id, autorId: { not: usuario.usuarioId } },
              distinct: ['autorId'],
              select: { autorId: true },
            })
          : [];

      await this.auditoria.registrar(
        {
          actor: actorDesde(usuario, contexto),
          accion: 'CREAR',
          entidad: 'comentario_workspace',
          entidadId: comentario.id,
          despues: { archivoWorkspaceId: id },
        },
        tx,
      );

      return this.notificaciones.crear(
        {
          destinatarios:
            archivo.propietarioId === usuario.usuarioId ? anteriores.map(({ autorId }) => autorId) : [archivo.propietarioId],
          tipo: 'WORKSPACE_COMENTARIO',
          titulo: `Comentario en ${recortar(archivo.nombre, 80)}`,
          mensaje: `${autor.nombre}: ${recortar(texto, 160)}`,
          enlace: `/workspace/archivos/${id}`,
          entidad: 'archivo_workspace',
          entidadId: id,
        },
        usuario.usuarioId,
        tx,
      );
    });

    await this.notificaciones.publicar(notificados);
  }

  async compartir(carpetaId: string, usuarioIds: readonly string[], usuario: UsuarioAutenticado, contexto: ContextoCliente): Promise<number> {
    const carpeta = await this.carpetaExistente(carpetaId, usuario);

    if (usuarioIds.includes(usuario.usuarioId)) {
      throw errorCampo('usuarioIds', 'La carpeta ya es suya: no se comparte consigo mismo.');
    }

    const [personas, vigentes, autor] = await Promise.all([
      this.prisma.usuario.findMany({ where: { id: { in: [...usuarioIds] }, activo: true }, select: { id: true } }),
      this.prisma.comparticionCarpetaWorkspace.findMany({
        where: { carpetaId, usuarioId: { in: [...usuarioIds] }, retiradaEn: null },
        select: { usuarioId: true },
      }),
      this.prisma.usuario.findUniqueOrThrow({ where: { id: usuario.usuarioId }, select: { nombre: true } }),
    ]);

    if (personas.length !== usuarioIds.length) {
      throw errorCampo('usuarioIds', 'Una de las personas elegidas ya no está activa. Recargue la página.');
    }

    const yaCompartidas = new Set(vigentes.map(({ usuarioId }) => usuarioId));
    const nuevas = usuarioIds.filter((id) => !yaCompartidas.has(id));

    if (nuevas.length === 0) {
      throw new ConflictException({
        mensaje: 'La carpeta ya está compartida con las personas elegidas.',
        errores: [{ campo: 'usuarioIds', mensaje: 'Marque a otras personas.' }],
      });
    }

    let notificados: string[];

    try {
      notificados = await this.prisma.$transaction(async (tx) => {
        for (const usuarioId of nuevas) {
          const comparticion = await tx.comparticionCarpetaWorkspace.create({
            data: { carpetaId, usuarioId, compartidaPorId: usuario.usuarioId },
          });

          await this.auditoria.registrar(
            {
              actor: actorDesde(usuario, contexto),
              accion: 'CREAR',
              entidad: 'comparticion_workspace',
              entidadId: comparticion.id,
              despues: { carpetaId, usuarioId },
            },
            tx,
          );
        }

        return this.notificaciones.crear(
          {
            destinatarios: nuevas,
            tipo: 'WORKSPACE_COMPARTIDO',
            titulo: `Carpeta compartida: ${recortar(carpeta.nombre, 80)}`,
            mensaje: `${autor.nombre} le compartió la carpeta «${recortar(carpeta.nombre, 80)}» de su Workspace.`,
            enlace: `/workspace?usuario=${usuario.usuarioId}&carpeta=${carpetaId}`,
            entidad: 'carpeta_workspace',
            entidadId: carpetaId,
          },
          usuario.usuarioId,
          tx,
        );
      });
    } catch (error) {
      if (esViolacionDeUnicidad(error)) {
        throw new ConflictException({
          mensaje: 'Otra persona cambió las comparticiones mientras tanto. Recargue la página y vuelva a intentarlo.',
          errores: [],
        });
      }

      throw error;
    }

    await this.notificaciones.publicar(notificados);
    return nuevas.length;
  }

  async dejarDeCompartir(
    carpetaId: string,
    comparticionId: string,
    usuario: UsuarioAutenticado,
    contexto: ContextoCliente,
  ): Promise<void> {
    await this.carpetaExistente(carpetaId, usuario);

    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.comparticionCarpetaWorkspace.updateMany({
        where: { id: comparticionId, carpetaId, retiradaEn: null },
        data: { retiradaEn: new Date(), retiradaPorId: usuario.usuarioId },
      });

      if (count === 0) {
        throw new NotFoundException({ mensaje: 'Esa persona ya no tiene la carpeta compartida.', errores: [] });
      }

      await this.auditoria.registrar(
        {
          actor: actorDesde(usuario, contexto),
          accion: 'ANULAR',
          entidad: 'comparticion_workspace',
          entidadId: comparticionId,
          antes: { vigente: true },
          despues: { vigente: false, carpetaId },
        },
        tx,
      );
    });
  }

  private async carpetaExistente(id: string, usuario: UsuarioAutenticado): Promise<{ id: string; nombre: string }> {
    const carpeta = await this.prisma.carpetaWorkspace.findFirst({
      where: { id, propietarioId: usuario.usuarioId, archivadoEn: null },
      select: { id: true, nombre: true },
    });

    if (carpeta === null) {
      throw new NotFoundException({ mensaje: 'La carpeta no existe en su Workspace o ya está archivada.', errores: [] });
    }

    return carpeta;
  }

  private async profundidad(carpetaId: string): Promise<number> {
    let profundidad = 1;
    let actual = await this.prisma.carpetaWorkspace.findUnique({ where: { id: carpetaId }, select: { padreId: true } });

    while (actual !== null && actual.padreId !== null && profundidad <= PROFUNDIDAD_MAXIMA_WORKSPACE) {
      profundidad += 1;
      actual = await this.prisma.carpetaWorkspace.findUnique({ where: { id: actual.padreId }, select: { padreId: true } });
    }

    return profundidad;
  }

  private async descendientes(tx: ClienteBaseDatos, propietarioId: string, raizId: string): Promise<string[]> {
    const carpetas = await tx.carpetaWorkspace.findMany({
      where: { propietarioId, archivadoEn: null },
      select: { id: true, padreId: true },
    });
    const ids = [raizId];

    for (let indice = 0; indice < ids.length; indice += 1) {
      const actual = ids[indice];
      ids.push(...carpetas.filter(({ padreId }) => padreId === actual).map(({ id }) => id));
    }

    return ids;
  }
}
