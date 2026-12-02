import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { AuditoriaModule } from '../audit/audit.module';
import { SubidasNucleoModule } from '../uploads/uploads-core.module';
import { PublicacionesInicioController } from './announcements.controller';
import { PublicacionesInicioService } from './announcements.service';

@Module({
  imports: [PrismaModule, AuditoriaModule, SubidasNucleoModule],
  controllers: [PublicacionesInicioController],
  providers: [PublicacionesInicioService],
})
export class PublicacionesInicioModule {}
