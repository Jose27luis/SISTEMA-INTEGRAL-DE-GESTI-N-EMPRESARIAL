import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { ContextoCliente, UsuarioAutenticado } from '../../common/auth/authenticated-request';
import { PrismaService } from '../../prisma/prisma.service';
import { actorDesde, AuditoriaService, type ClienteBaseDatos } from '../audit/audit.service';
import { AccesoTareasService } from '../tasks/task-access.service';
import { raizCompartida } from './workspace-sharing';

export type AlcanceWorkspace = 'PROPIO' | 'REVISION' | 'COMPARTIDO';

export const ESTADOS_TAREA_ABIERTA = ['PENDIENTE', 'EN_PROCESO', 'EN_REVISION', 'OBSERVADA', 'CORREGIDA'] as const;

export interface ArchivoWorkspaceBase {
  id: string;
  propietarioId: string;
  carpetaId: string | null;
  nombre: string;
  tareaId: string | null;
  versionActual: number;
  archivadoEn: Date | null;
}

const SELECCION_BASE = {
  id: true,
  propietarioId: true,
  carpetaId: true,
  nombre: true,
  tareaId: true,
  versionActual: true,
  archivadoEn: true,
} satisfies Prisma.ArchivoWorkspaceSelect;

export function errorCampo(campo: string, mensaje: string): BadRequestException {
  return new BadRequestException({ mensaje: 'Revise los datos ingresados.', errores: [{ campo, mensaje }] });
}

export function filtroTareasEnlazables(usuarioId: string): Prisma.TareaWhereInput {
  return {
    estado: { in: [...ESTADOS_TAREA_ABIERTA] },
    OR: [{ responsableId: usuarioId }, { colaboradores: { some: { usuarioId, retiradoEn: null } } }],
  };
}

@Injectable()
export class AccesoWorkspaceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
    private readonly tareas: AccesoTareasService,
  ) {}

  puedeRevisar(usuario: UsuarioAutenticado): boolean {
    return usuario.permisos.has('workspace:revisar');
  }

  async asegurarEspacioVisible(
    propietarioId: string,
    usuario: UsuarioAutenticado,
    contexto: ContextoCliente,
  ): Promise<{ propietario: { id: string; nombre: string }; alcance: AlcanceWorkspace }> {
    const propietario = await this.prisma.usuario.findUnique({ where: { id: propietarioId }, select: { id: true, nombre: true } });

    if (propietario === null) {
      throw new NotFoundException({ mensaje: 'La persona no existe.', errores: [] });
    }

    if (propietarioId === usuario.usuarioId) {
      return { propietario, alcance: 'PROPIO' };
    }

    if (this.puedeRevisar(usuario)) {
      return { propietario, alcance: 'REVISION' };
    }

    const compartidas = await this.prisma.comparticionCarpetaWorkspace.count({
      where: { usuarioId: usuario.usuarioId, retiradaEn: null, carpeta: { propietarioId, archivadoEn: null } },
    });

    if (compartidas === 0) {
      await this.denegar('usuario', propietarioId, 'Workspace de otra persona sin carpetas compartidas', usuario, contexto);
    }

    return { propietario, alcance: 'COMPARTIDO' };
  }

  async raizCompartidaVisible(carpetaId: string, usuario: UsuarioAutenticado, contexto: ContextoCliente): Promise<string> {
    const raiz = await raizCompartida(this.prisma, carpetaId, usuario.usuarioId);

    return raiz ?? this.denegar('carpeta_workspace', carpetaId, 'Carpeta del Workspace no compartida', usuario, contexto);
  }

  async archivoVisible(id: string, usuario: UsuarioAutenticado, contexto: ContextoCliente): Promise<ArchivoWorkspaceBase> {
    const archivo = await this.prisma.archivoWorkspace.findUnique({ where: { id }, select: SELECCION_BASE });

    if (archivo === null) {
      throw new NotFoundException({ mensaje: 'El archivo no existe.', errores: [] });
    }

    if (archivo.propietarioId === usuario.usuarioId || this.puedeRevisar(usuario)) {
      return archivo;
    }

    if (archivo.tareaId !== null) {
      const visible = await this.prisma.tarea.count({ where: { AND: [{ id: archivo.tareaId }, this.tareas.filtroVisible(usuario)] } });

      if (visible > 0) {
        return archivo;
      }
    }

    if (archivo.carpetaId !== null && (await raizCompartida(this.prisma, archivo.carpetaId, usuario.usuarioId)) !== null) {
      return archivo;
    }

    return this.denegar('archivo_workspace', id, 'Archivo del Workspace de otra persona', usuario, contexto);
  }

  async archivoPropio(id: string, usuario: UsuarioAutenticado, contexto: ContextoCliente): Promise<ArchivoWorkspaceBase> {
    const archivo = await this.archivoVisible(id, usuario, contexto);

    if (archivo.propietarioId !== usuario.usuarioId) {
      throw new ForbiddenException({ mensaje: 'Solo la persona dueña de este Workspace puede cambiar el archivo.', errores: [] });
    }

    if (archivo.archivadoEn !== null) {
      throw new ConflictException({ mensaje: 'El archivo está archivado y no admite cambios.', errores: [] });
    }

    return archivo;
  }

  async carpetaPropia(
    id: string,
    usuario: UsuarioAutenticado,
    campo: string,
    db: ClienteBaseDatos = this.prisma,
  ): Promise<{ id: string; nombre: string; padreId: string | null }> {
    const carpeta = await db.carpetaWorkspace.findFirst({
      where: { id, propietarioId: usuario.usuarioId, archivadoEn: null },
      select: { id: true, nombre: true, padreId: true },
    });

    if (carpeta === null) {
      throw errorCampo(campo, 'La carpeta no existe en su Workspace o está archivada.');
    }

    return carpeta;
  }

  async tareaEnlazable(
    tareaId: string,
    usuario: UsuarioAutenticado,
    db: ClienteBaseDatos = this.prisma,
  ): Promise<{ id: string; codigo: string; titulo: string; clienteId: string | null; asignadoPorId: string; revisorId: string | null }> {
    const tarea = await db.tarea.findFirst({
      where: { AND: [{ id: tareaId }, filtroTareasEnlazables(usuario.usuarioId)] },
      select: { id: true, codigo: true, titulo: true, clienteId: true, asignadoPorId: true, revisorId: true },
    });

    if (tarea === null) {
      throw errorCampo('tareaId', 'Elija una tarea abierta en la que usted participe.');
    }

    return tarea;
  }

  private async denegar(
    entidad: string,
    entidadId: string,
    motivo: string,
    usuario: UsuarioAutenticado,
    contexto: ContextoCliente,
  ): Promise<never> {
    await this.auditoria.registrar({
      actor: actorDesde(usuario, contexto),
      accion: 'PERMISO_DENEGADO',
      entidad,
      entidadId,
      motivo,
    });

    throw new ForbiddenException({ mensaje: 'No tiene acceso a este Workspace.', errores: [] });
  }
}
