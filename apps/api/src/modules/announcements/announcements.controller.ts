import { Body, Controller, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import {
  type EdicionPublicacion,
  esquemaEdicionPublicacion,
  esquemaPublicacionEntrada,
  type PublicacionEntrada,
  type PublicacionesGestion,
  type PublicacionInicio,
} from '@sige/types';
import { z } from 'zod';
import type { ContextoCliente, UsuarioAutenticado } from '../../common/auth/authenticated-request';
import { Cliente, RequierePermiso, UsuarioActual } from '../../common/auth/decorators';
import { ValidacionZod } from '../../common/validation/zod-validation.pipe';
import { PublicacionesInicioService } from './announcements.service';

const validarId = new ValidacionZod(z.uuid());
const validarUsuarioOpcional = new ValidacionZod(z.uuid().optional());

@Controller('publicaciones-inicio')
export class PublicacionesInicioController {
  constructor(private readonly publicaciones: PublicacionesInicioService) {}

  @Get('mias')
  @RequierePermiso('tarea:ver')
  mias(@UsuarioActual() usuario: UsuarioAutenticado): Promise<PublicacionInicio[]> {
    return this.publicaciones.paraUsuario(usuario);
  }

  @Get()
  @RequierePermiso('personal:gestionar')
  listar(@Query('usuarioId', validarUsuarioOpcional) usuarioId: string | undefined): Promise<PublicacionesGestion> {
    return this.publicaciones.listar(usuarioId);
  }

  @Post()
  @RequierePermiso('personal:gestionar')
  async crear(
    @Body(new ValidacionZod(esquemaPublicacionEntrada)) datos: PublicacionEntrada,
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Cliente() cliente: ContextoCliente,
  ): Promise<{ id: string }> {
    return { id: await this.publicaciones.crear(datos, usuario, cliente) };
  }

  @Put(':id')
  @HttpCode(204)
  @RequierePermiso('personal:gestionar')
  editar(
    @Param('id', validarId) id: string,
    @Body(new ValidacionZod(esquemaEdicionPublicacion)) datos: EdicionPublicacion,
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Cliente() cliente: ContextoCliente,
  ): Promise<void> {
    return this.publicaciones.editar(id, datos, usuario, cliente);
  }

  @Post(':id/retiro')
  @HttpCode(204)
  @RequierePermiso('personal:gestionar')
  retirar(
    @Param('id', validarId) id: string,
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Cliente() cliente: ContextoCliente,
  ): Promise<void> {
    return this.publicaciones.cambiarEstado(id, false, usuario, cliente);
  }

  @Post(':id/publicacion')
  @HttpCode(204)
  @RequierePermiso('personal:gestionar')
  volverAPublicar(
    @Param('id', validarId) id: string,
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Cliente() cliente: ContextoCliente,
  ): Promise<void> {
    return this.publicaciones.cambiarEstado(id, true, usuario, cliente);
  }
}
