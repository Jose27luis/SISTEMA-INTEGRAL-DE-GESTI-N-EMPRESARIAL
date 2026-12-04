import { Body, Controller, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import {
  type ArchivoWorkspaceDeTarea,
  type CarpetaWorkspaceEntrada,
  type ComentarioWorkspaceEntrada,
  type ComparticionEntrada,
  type ContenidoWorkspace,
  type DetalleArchivoWorkspace,
  type EdicionArchivoWorkspace,
  esquemaCarpetaWorkspaceEntrada,
  esquemaComentarioWorkspaceEntrada,
  esquemaComparticionEntrada,
  esquemaEdicionArchivoWorkspace,
  esquemaFiltroWorkspace,
  esquemaMotivo,
  esquemaNombreCarpetaWorkspace,
  esquemaSubidaWorkspace,
  type FiltroWorkspace,
  type Motivo,
  type NombreCarpetaWorkspace,
  type OpcionesWorkspace,
  type ResultadoSubidaWorkspace,
  type SubidaWorkspace,
} from '@sige/types';
import { z } from 'zod';
import type { ContextoCliente, UsuarioAutenticado } from '../../common/auth/authenticated-request';
import { Cliente, RequierePermiso, UsuarioActual } from '../../common/auth/decorators';
import { ValidacionZod } from '../../common/validation/zod-validation.pipe';
import { GestionWorkspaceService } from './workspace-command.service';
import { ConsultaWorkspaceService } from './workspace-query.service';

const validarId = new ValidacionZod(z.uuid());

@Controller('workspace')
export class WorkspaceController {
  constructor(
    private readonly consulta: ConsultaWorkspaceService,
    private readonly gestion: GestionWorkspaceService,
  ) {}

  @Get()
  @RequierePermiso('workspace:usar')
  contenido(
    @Query(new ValidacionZod(esquemaFiltroWorkspace)) filtro: FiltroWorkspace,
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Cliente() cliente: ContextoCliente,
  ): Promise<ContenidoWorkspace> {
    return this.consulta.contenido(filtro, usuario, cliente);
  }

  @Get('opciones')
  @RequierePermiso('workspace:usar')
  opciones(@UsuarioActual() usuario: UsuarioAutenticado): Promise<OpcionesWorkspace> {
    return this.consulta.opciones(usuario);
  }

  @Get('tareas/:tareaId')
  @RequierePermiso('tarea:ver')
  deTarea(
    @Param('tareaId', validarId) tareaId: string,
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Cliente() cliente: ContextoCliente,
  ): Promise<ArchivoWorkspaceDeTarea[]> {
    return this.consulta.deTarea(tareaId, usuario, cliente);
  }

  @Post('carpetas')
  @RequierePermiso('workspace:usar')
  async crearCarpeta(
    @Body(new ValidacionZod(esquemaCarpetaWorkspaceEntrada)) datos: CarpetaWorkspaceEntrada,
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Cliente() cliente: ContextoCliente,
  ): Promise<{ id: string }> {
    return { id: await this.gestion.crearCarpeta(datos, usuario, cliente) };
  }

  @Put('carpetas/:id')
  @HttpCode(204)
  @RequierePermiso('workspace:usar')
  renombrarCarpeta(
    @Param('id', validarId) id: string,
    @Body(new ValidacionZod(esquemaNombreCarpetaWorkspace)) datos: NombreCarpetaWorkspace,
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Cliente() cliente: ContextoCliente,
  ): Promise<void> {
    return this.gestion.renombrarCarpeta(id, datos.nombre, usuario, cliente);
  }

  @Post('carpetas/:id/archivo')
  @HttpCode(204)
  @RequierePermiso('workspace:usar')
  archivarCarpeta(
    @Param('id', validarId) id: string,
    @Body(new ValidacionZod(esquemaMotivo)) datos: Motivo,
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Cliente() cliente: ContextoCliente,
  ): Promise<void> {
    return this.gestion.archivarCarpeta(id, datos.motivo, usuario, cliente);
  }

  @Post('carpetas/:id/comparticiones')
  @HttpCode(200)
  @RequierePermiso('workspace:usar')
  async compartir(
    @Param('id', validarId) id: string,
    @Body(new ValidacionZod(esquemaComparticionEntrada)) datos: ComparticionEntrada,
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Cliente() cliente: ContextoCliente,
  ): Promise<{ compartidas: number }> {
    return { compartidas: await this.gestion.compartir(id, datos.usuarioIds, usuario, cliente) };
  }

  @Post('carpetas/:id/comparticiones/:comparticionId/retiro')
  @HttpCode(204)
  @RequierePermiso('workspace:usar')
  dejarDeCompartir(
    @Param('id', validarId) id: string,
    @Param('comparticionId', validarId) comparticionId: string,
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Cliente() cliente: ContextoCliente,
  ): Promise<void> {
    return this.gestion.dejarDeCompartir(id, comparticionId, usuario, cliente);
  }

  @Post('archivos')
  @RequierePermiso('workspace:usar')
  subir(
    @Body(new ValidacionZod(esquemaSubidaWorkspace)) datos: SubidaWorkspace,
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Cliente() cliente: ContextoCliente,
  ): Promise<ResultadoSubidaWorkspace> {
    return this.gestion.subir(datos, usuario, cliente);
  }

  @Get('archivos/:id')
  @RequierePermiso('workspace:usar')
  detalle(
    @Param('id', validarId) id: string,
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Cliente() cliente: ContextoCliente,
  ): Promise<DetalleArchivoWorkspace> {
    return this.consulta.detalle(id, usuario, cliente);
  }

  @Put('archivos/:id')
  @HttpCode(204)
  @RequierePermiso('workspace:usar')
  editarArchivo(
    @Param('id', validarId) id: string,
    @Body(new ValidacionZod(esquemaEdicionArchivoWorkspace)) datos: EdicionArchivoWorkspace,
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Cliente() cliente: ContextoCliente,
  ): Promise<void> {
    return this.gestion.editarArchivo(id, datos, usuario, cliente);
  }

  @Post('archivos/:id/archivo')
  @HttpCode(204)
  @RequierePermiso('workspace:usar')
  archivarArchivo(
    @Param('id', validarId) id: string,
    @Body(new ValidacionZod(esquemaMotivo)) datos: Motivo,
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Cliente() cliente: ContextoCliente,
  ): Promise<void> {
    return this.gestion.archivarArchivo(id, datos.motivo, usuario, cliente);
  }

  @Post('archivos/:id/comentarios')
  @HttpCode(204)
  @RequierePermiso('workspace:usar')
  comentar(
    @Param('id', validarId) id: string,
    @Body(new ValidacionZod(esquemaComentarioWorkspaceEntrada)) datos: ComentarioWorkspaceEntrada,
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Cliente() cliente: ContextoCliente,
  ): Promise<void> {
    return this.gestion.comentar(id, datos.texto, usuario, cliente);
  }
}
