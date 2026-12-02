import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { EdicionPublicacion, PublicacionEntrada, PublicacionesGestion, PublicacionInicio } from '@sige/types';
import type { ContextoCliente, UsuarioAutenticado } from '../../common/auth/authenticated-request';
import { PrismaService } from '../../prisma/prisma.service';
import { actorDesde, AuditoriaService, type ClienteBaseDatos } from '../audit/audit.service';
import { SubidasService } from '../uploads/uploads.service';

function errorCampo(campo: string, mensaje: string): BadRequestException {
  return new BadRequestException({ mensaje: 'Revise los datos ingresados.', errores: [{ campo, mensaje }] });
}

@Injectable()
export class PublicacionesInicioService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
    private readonly subidas: SubidasService,
  ) {}

  async paraUsuario(usuario: UsuarioAutenticado): Promise<PublicacionInicio[]> {
    const roles = await this.prisma.usuarioRol.findMany({
      where: { usuarioId: usuario.usuarioId, retiradoEn: null },
      select: { rolId: true },
    });
    const publicaciones = await this.prisma.publicacionInicio.findMany({
      where: {
        retiradaEn: null,
        OR: [
          { paraTodos: true },
          { rolIds: { hasSome: roles.map(({ rolId }) => rolId) } },
          { usuarioId: usuario.usuarioId },
        ],
      },
      orderBy: { creadaEn: 'desc' },
      take: 20,
      select: { id: true, archivoId: true, titulo: true, texto: true, enlace: true },
    });

    return publicaciones;
  }

  async listar(usuarioId: string | undefined): Promise<PublicacionesGestion> {
    const [publicaciones, roles] = await Promise.all([
      this.prisma.publicacionInicio.findMany({
        ...(usuarioId === undefined ? {} : { where: { usuarioId } }),
        orderBy: [{ retiradaEn: { sort: 'desc', nulls: 'first' } }, { creadaEn: 'desc' }],
        include: {
          archivo: { select: { nombreOriginal: true } },
          creadaPor: { select: { nombre: true } },
          retiradaPor: { select: { nombre: true } },
        },
      }),
      this.prisma.rol.findMany({ where: { activo: true }, orderBy: { nombre: 'asc' }, select: { id: true, nombre: true } }),
    ]);
    const nombres = new Map(roles.map(({ id, nombre }) => [id, nombre]));

    return {
      roles,
      publicaciones: publicaciones.map((publicacion) => ({
        id: publicacion.id,
        archivoId: publicacion.archivoId,
        nombreArchivo: publicacion.archivo.nombreOriginal,
        titulo: publicacion.titulo,
        texto: publicacion.texto,
        enlace: publicacion.enlace,
        paraTodos: publicacion.paraTodos,
        roles: publicacion.rolIds.map((id) => ({ id, nombre: nombres.get(id) ?? 'Rol inactivo' })),
        usuarioId: publicacion.usuarioId,
        activa: publicacion.retiradaEn === null,
        creadaPor: publicacion.creadaPor.nombre,
        creadaEn: publicacion.creadaEn.toISOString(),
        actualizadaEn: publicacion.actualizadaEn.toISOString(),
        retiradaPor: publicacion.retiradaPor?.nombre ?? null,
        retiradaEn: publicacion.retiradaEn?.toISOString() ?? null,
      })),
    };
  }

  private async validarRoles(rolIds: readonly string[], paraTodos: boolean): Promise<string[]> {
    if (paraTodos) {
      return [];
    }

    const unicos = [...new Set(rolIds)];
    const existentes = await this.prisma.rol.count({ where: { id: { in: unicos }, activo: true } });

    if (existentes !== unicos.length) {
      throw errorCampo('rolIds', 'Uno de los roles elegidos no existe o está inactivo.');
    }

    return unicos;
  }

  private async validarUsuario(usuarioId: string | null): Promise<void> {
    if (usuarioId !== null && (await this.prisma.usuario.count({ where: { id: usuarioId } })) === 0) {
      throw errorCampo('usuarioId', 'El trabajador no existe.');
    }
  }

  private async consumirImagen(tx: ClienteBaseDatos, subidaId: string, usuario: UsuarioAutenticado): Promise<string> {
    const [archivo] = await this.subidas.consumir(tx, [subidaId], usuario.usuarioId, null);

    if (archivo === undefined) {
      throw errorCampo('subidaId', 'Vuelva a subir la imagen.');
    }

    const { mime } = await tx.archivo.findUniqueOrThrow({ where: { id: archivo.id }, select: { mime: true } });

    if (!mime.startsWith('image/')) {
      throw errorCampo('subidaId', 'Debe ser una imagen: PNG, JPG o WEBP.');
    }

    return archivo.id;
  }

  async crear(entrada: PublicacionEntrada, usuario: UsuarioAutenticado, contexto: ContextoCliente): Promise<string> {
    const rolIds = await this.validarRoles(entrada.rolIds, entrada.paraTodos);
    await this.validarUsuario(entrada.usuarioId);

    return this.prisma.$transaction(async (tx) => {
      const archivoId = await this.consumirImagen(tx, entrada.subidaId, usuario);
      const publicacion = await tx.publicacionInicio.create({
        data: {
          archivoId,
          titulo: entrada.titulo,
          texto: entrada.texto,
          enlace: entrada.enlace,
          paraTodos: entrada.paraTodos,
          rolIds,
          usuarioId: entrada.usuarioId,
          creadaPorId: usuario.usuarioId,
        },
      });

      await this.auditoria.registrar(
        {
          actor: actorDesde(usuario, contexto),
          accion: 'CREAR',
          entidad: 'publicacion_inicio',
          entidadId: publicacion.id,
          despues: {
            archivoId,
            titulo: entrada.titulo,
            texto: entrada.texto,
            enlace: entrada.enlace,
            paraTodos: entrada.paraTodos,
            rolIds,
            usuarioId: entrada.usuarioId,
          },
        },
        tx,
      );

      return publicacion.id;
    });
  }

  async editar(id: string, entrada: EdicionPublicacion, usuario: UsuarioAutenticado, contexto: ContextoCliente): Promise<void> {
    const anterior = await this.prisma.publicacionInicio.findUnique({ where: { id } });

    if (anterior === null) {
      throw new NotFoundException({ mensaje: 'La publicación no existe.', errores: [] });
    }

    const rolIds = await this.validarRoles(entrada.rolIds, entrada.paraTodos);
    await this.validarUsuario(entrada.usuarioId);

    await this.prisma.$transaction(async (tx) => {
      const archivoId = entrada.subidaId === null ? anterior.archivoId : await this.consumirImagen(tx, entrada.subidaId, usuario);

      await tx.publicacionInicio.update({
        where: { id },
        data: {
          archivoId,
          titulo: entrada.titulo,
          texto: entrada.texto,
          enlace: entrada.enlace,
          paraTodos: entrada.paraTodos,
          rolIds,
          usuarioId: entrada.usuarioId,
        },
      });
      await this.auditoria.registrar(
        {
          actor: actorDesde(usuario, contexto),
          accion: 'MODIFICAR',
          entidad: 'publicacion_inicio',
          entidadId: id,
          antes: {
            archivoId: anterior.archivoId,
            titulo: anterior.titulo,
            texto: anterior.texto,
            enlace: anterior.enlace,
            paraTodos: anterior.paraTodos,
            rolIds: anterior.rolIds,
            usuarioId: anterior.usuarioId,
          },
          despues: {
            archivoId,
            titulo: entrada.titulo,
            texto: entrada.texto,
            enlace: entrada.enlace,
            paraTodos: entrada.paraTodos,
            rolIds,
            usuarioId: entrada.usuarioId,
          },
        },
        tx,
      );
    });
  }

  async cambiarEstado(id: string, activa: boolean, usuario: UsuarioAutenticado, contexto: ContextoCliente): Promise<void> {
    const anterior = await this.prisma.publicacionInicio.findUnique({ where: { id }, select: { retiradaEn: true } });

    if (anterior === null) {
      throw new NotFoundException({ mensaje: 'La publicación no existe.', errores: [] });
    }

    if ((anterior.retiradaEn === null) === activa) {
      throw new ConflictException({
        mensaje: activa ? 'La publicación ya está publicada.' : 'La publicación ya estaba retirada.',
        errores: [],
      });
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.publicacionInicio.update({
        where: { id },
        data: activa ? { retiradaEn: null, retiradaPorId: null } : { retiradaEn: new Date(), retiradaPorId: usuario.usuarioId },
      });
      await this.auditoria.registrar(
        {
          actor: actorDesde(usuario, contexto),
          accion: activa ? 'ACTIVAR' : 'DESACTIVAR',
          entidad: 'publicacion_inicio',
          entidadId: id,
        },
        tx,
      );
    });
  }
}
