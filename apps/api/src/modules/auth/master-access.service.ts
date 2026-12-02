import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { SesionIniciada } from '@sige/types';
import type { ContextoCliente, UsuarioAutenticado } from '../../common/auth/authenticated-request';
import { aIso } from '../../common/dates';
import { PrismaService } from '../../prisma/prisma.service';
import { CODIGO_ROL_GERENCIA, PermisosEfectivosService } from '../access-control/effective-permissions.service';
import { actorDesde, AuditoriaService } from '../audit/audit.service';
import { SesionesService } from './sessions.service';

@Injectable()
export class AccesoMaestroService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sesiones: SesionesService,
    private readonly permisosEfectivos: PermisosEfectivosService,
    private readonly auditoria: AuditoriaService,
  ) {}

  async puedeUsar(usuario: UsuarioAutenticado): Promise<boolean> {
    if (usuario.suplantadoPorId !== null) {
      return false;
    }

    const efectivos = await this.permisosEfectivos.resolver(usuario.usuarioId);

    return efectivos.roles.some(({ codigo }) => codigo === CODIGO_ROL_GERENCIA);
  }

  async entrar(objetivoId: string, usuario: UsuarioAutenticado, cliente: ContextoCliente): Promise<SesionIniciada> {
    if (usuario.suplantadoPorId !== null) {
      throw new BadRequestException({
        mensaje: 'Vuelva a su cuenta antes de entrar a la de otra persona.',
        errores: [],
      });
    }

    if (!(await this.puedeUsar(usuario))) {
      throw new ForbiddenException({ mensaje: 'Solo Gerencia puede usar el acceso maestro.', errores: [] });
    }

    if (objetivoId === usuario.usuarioId) {
      throw new BadRequestException({ mensaje: 'Ya está en su propia cuenta.', errores: [] });
    }

    const objetivo = await this.prisma.usuario.findUnique({
      where: { id: objetivoId },
      select: { id: true, nombre: true, activo: true },
    });

    if (objetivo === null) {
      throw new NotFoundException({ mensaje: 'La cuenta no existe.', errores: [] });
    }

    if (!objetivo.activo) {
      throw new BadRequestException({ mensaje: 'La cuenta está desactivada.', errores: [] });
    }

    const creada = await this.prisma.$transaction(async (tx) => {
      const sesion = await this.sesiones.crearAccesoMaestro(
        objetivo.id,
        { sesionId: usuario.sesionId, usuarioId: usuario.usuarioId },
        cliente,
        tx,
      );

      await this.auditoria.registrar(
        {
          actor: actorDesde(usuario, cliente),
          accion: 'INGRESAR',
          entidad: 'sesion',
          entidadId: sesion.sesionId,
          despues: { accesoMaestro: true, usuarioId: objetivo.id, nombre: objetivo.nombre },
          motivo: 'Acceso maestro',
        },
        tx,
      );

      return sesion;
    });

    return { estado: 'SESION_INICIADA', token: creada.token, expiraEn: aIso(creada.expiraEn) };
  }

  async salir(usuario: UsuarioAutenticado, cliente: ContextoCliente): Promise<void> {
    const suplantadoPorId = usuario.suplantadoPorId;

    if (suplantadoPorId === null) {
      throw new BadRequestException({ mensaje: 'No está usando un acceso maestro.', errores: [] });
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.sesion.updateMany({
        where: { id: usuario.sesionId, revocadaEn: null },
        data: { revocadaEn: new Date(), revocadaPorId: suplantadoPorId, motivoRevocacion: 'Fin del acceso maestro' },
      });
      await this.auditoria.registrar(
        {
          actor: actorDesde(usuario, cliente),
          accion: 'SALIR',
          entidad: 'sesion',
          entidadId: usuario.sesionId,
          motivo: 'Fin del acceso maestro',
        },
        tx,
      );
    });
  }

  rechazarSiEsAccesoMaestro(usuario: UsuarioAutenticado): void {
    if (usuario.suplantadoPorId !== null) {
      throw new ForbiddenException({
        mensaje: 'Con el acceso maestro no se cambia la contraseña ni la verificación en dos pasos de otra persona.',
        errores: [],
      });
    }
  }
}
