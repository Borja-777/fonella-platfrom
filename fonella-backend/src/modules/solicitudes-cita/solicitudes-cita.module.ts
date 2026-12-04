import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CitasModule } from '../citas/citas.module';
import { SolicitudesCitaController } from './solicitudes-cita.controller';
import { SolicitudesCitaService } from './solicitudes-cita.service';

@Module({
  imports: [AuthModule, CitasModule],
  controllers: [SolicitudesCitaController],
  providers: [SolicitudesCitaService],
  exports: [SolicitudesCitaService],
})
export class SolicitudesCitaModule {}
