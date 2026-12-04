import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { AuditoriaModule } from '../audit/audit.module';
import { NotificacionesNucleoModule } from '../notifications/notifications-core.module';
import { TareasModule } from '../tasks/tasks.module';
import { SubidasNucleoModule } from '../uploads/uploads-core.module';
import { AccesoWorkspaceService } from './workspace-access.service';
import { GestionWorkspaceService } from './workspace-command.service';
import { WorkspaceController } from './workspace.controller';
import { ConsultaWorkspaceService } from './workspace-query.service';

@Module({
  imports: [PrismaModule, AuditoriaModule, NotificacionesNucleoModule, SubidasNucleoModule, TareasModule],
  controllers: [WorkspaceController],
  providers: [AccesoWorkspaceService, ConsultaWorkspaceService, GestionWorkspaceService],
})
export class WorkspaceModule {}
