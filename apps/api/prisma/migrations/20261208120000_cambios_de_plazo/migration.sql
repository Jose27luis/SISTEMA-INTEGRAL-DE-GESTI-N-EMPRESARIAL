-- CreateTable
CREATE TABLE "cambios_plazo_tarea" (
    "id" UUID NOT NULL,
    "tarea_id" UUID NOT NULL,
    "fecha_anterior" DATE NOT NULL,
    "hora_anterior" VARCHAR(5),
    "fecha_nueva" DATE NOT NULL,
    "hora_nueva" VARCHAR(5),
    "motivo" TEXT,
    "cambiado_por_id" UUID NOT NULL,
    "cambiado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cambios_plazo_tarea_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "cambios_plazo_tarea_tarea_id_cambiado_en_idx" ON "cambios_plazo_tarea"("tarea_id", "cambiado_en");

-- AddForeignKey
ALTER TABLE "cambios_plazo_tarea" ADD CONSTRAINT "cambios_plazo_tarea_tarea_id_fkey" FOREIGN KEY ("tarea_id") REFERENCES "tareas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cambios_plazo_tarea" ADD CONSTRAINT "cambios_plazo_tarea_cambiado_por_id_fkey" FOREIGN KEY ("cambiado_por_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "cambios_plazo_tarea" ADD CONSTRAINT "cambios_plazo_tarea_horas_validas" CHECK (
    ("hora_anterior" IS NULL OR "hora_anterior" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$')
    AND ("hora_nueva" IS NULL OR "hora_nueva" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$')
);

ALTER TABLE "cambios_plazo_tarea" ADD CONSTRAINT "cambios_plazo_tarea_hay_cambio" CHECK (
    "fecha_nueva" <> "fecha_anterior" OR coalesce("hora_nueva", '') <> coalesce("hora_anterior", '')
);

