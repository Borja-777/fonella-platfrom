import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { SmsAdapter } from './adapters/sms.adapter';
import { WhatsAppAdapter } from './adapters/whatsapp.adapter';
import { NotificacionesController } from './notificaciones.controller';
import { NotificacionesService } from './notificaciones.service';

@Module({
  imports: [AuthModule],
  controllers: [NotificacionesController],
  providers: [NotificacionesService, WhatsAppAdapter, SmsAdapter],
  exports: [NotificacionesService],
})
export class NotificacionesModule {}
