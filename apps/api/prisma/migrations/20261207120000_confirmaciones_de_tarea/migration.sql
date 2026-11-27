-- CreateEnum
CREATE TYPE "TipoConfirmacion" AS ENUM ('ARCHIVO', 'FOTO', 'NOTA', 'DATO', 'ENLACE');

-- CreateTable
CREATE TABLE "confirmaciones_tarea" (
    "id" UUID NOT NULL,
    "tarea_id" UUID NOT NULL,
    "tipo" "TipoConfirmacion" NOT NULL,
    "etiqueta" TEXT,
    "orden" INTEGER NOT NULL,
    "valor" TEXT,
    "archivo_id" UUID,
    "cumplida_en" TIMESTAMPTZ(3),
    "cumplida_por_id" UUID,

    CONSTRAINT "confirmaciones_tarea_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "confirmaciones_tarea_archivo_id_idx" ON "confirmaciones_tarea"("archivo_id");

-- CreateIndex
CREATE UNIQUE INDEX "confirmaciones_tarea_tarea_id_orden_key" ON "confirmaciones_tarea"("tarea_id", "orden");

-- AddForeignKey
ALTER TABLE "confirmaciones_tarea" ADD CONSTRAINT "confirmaciones_tarea_tarea_id_fkey" FOREIGN KEY ("tarea_id") REFERENCES "tareas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "confirmaciones_tarea" ADD CONSTRAINT "confirmaciones_tarea_archivo_id_fkey" FOREIGN KEY ("archivo_id") REFERENCES "archivos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "confirmaciones_tarea" ADD CONSTRAINT "confirmaciones_tarea_cumplida_por_id_fkey" FOREIGN KEY ("cumplida_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "confirmaciones_tarea" ADD CONSTRAINT "confirmaciones_tarea_orden_valido" CHECK ("orden" >= 0);

ALTER TABLE "confirmaciones_tarea" ADD CONSTRAINT "confirmaciones_tarea_dato_con_nombre" CHECK (
    "tipo" <> 'DATO' OR length(trim(coalesce("etiqueta", ''))) >= 2
);

ALTER TABLE "confirmaciones_tarea" ADD CONSTRAINT "confirmaciones_tarea_texto_cumplido" CHECK (
    "cumplida_en" IS NULL OR "tipo" IN ('ARCHIVO', 'FOTO') OR length(trim(coalesce("valor", ''))) >= 1
);

