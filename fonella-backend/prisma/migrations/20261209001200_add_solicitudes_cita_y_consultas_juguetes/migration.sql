DO $$ BEGIN
  CREATE TYPE "EstadoSolicitudCita" AS ENUM ('PENDIENTE', 'APROBADA', 'DESCARTADA');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "EstadoConsultaJuguete" AS ENUM ('PENDIENTE', 'LISTA_ESPERA', 'ATENDIDA', 'CONVERTIDA_VENTA');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "solicitudes_cita" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "es_menor_edad" BOOLEAN NOT NULL DEFAULT true,
  "tipo_documento" "TipoDocumento" NOT NULL,
  "numero_documento" VARCHAR(25) NOT NULL,
  "nombres" VARCHAR(100) NOT NULL,
  "apellidos" VARCHAR(100) NOT NULL,
  "fecha_nacimiento" DATE NOT NULL,
  "genero" VARCHAR(30),
  "telefono_contacto" VARCHAR(20),
  "email" VARCHAR(150),
  "ciudad" VARCHAR(100) NOT NULL DEFAULT 'Palmira',
  "direccion" VARCHAR(200),
  "tipo_remision" "TipoRemision" NOT NULL DEFAULT 'PARTICULAR',
  "institucion_remitente" VARCHAR(150),
  "acudiente_tipo_documento" "TipoDocumento",
  "acudiente_numero_documento" VARCHAR(25),
  "acudiente_nombres" VARCHAR(100),
  "acudiente_apellidos" VARCHAR(100),
  "acudiente_parentesco" VARCHAR(50),
  "acudiente_telefono" VARCHAR(20),
  "acudiente_email" VARCHAR(150),
  "servicio_interes" VARCHAR(180) NOT NULL,
  "jornada_preferida" VARCHAR(80) NOT NULL,
  "hora_sugerida" VARCHAR(30) NOT NULL,
  "fecha_acordada" DATE,
  "hora_acordada" VARCHAR(10),
  "motivo_consulta" TEXT NOT NULL,
  "estado" "EstadoSolicitudCita" NOT NULL DEFAULT 'PENDIENTE',
  "paciente_creado_id" UUID,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "solicitudes_cita_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "solicitudes_cita_estado_created_at_idx"
  ON "solicitudes_cita"("estado", "created_at");

CREATE TABLE IF NOT EXISTS "consultas_juguetes" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "juguete_id" UUID NOT NULL,
  "nombre_interesado" VARCHAR(120) NOT NULL,
  "telefono" VARCHAR(30) NOT NULL,
  "cantidad_solicitada" INTEGER NOT NULL DEFAULT 1,
  "nota" TEXT,
  "estado" "EstadoConsultaJuguete" NOT NULL DEFAULT 'PENDIENTE',
  "venta_id" UUID,
  "atendido_por_id" UUID,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "consultas_juguetes_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "consultas_juguetes_juguete_id_fkey"
    FOREIGN KEY ("juguete_id") REFERENCES "juguetes_didacticos"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "consultas_juguetes_venta_id_fkey"
    FOREIGN KEY ("venta_id") REFERENCES "ventas_juguetes"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "consultas_juguetes_atendido_por_id_fkey"
    FOREIGN KEY ("atendido_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "consultas_juguetes_estado_created_at_idx"
  ON "consultas_juguetes"("estado", "created_at");
