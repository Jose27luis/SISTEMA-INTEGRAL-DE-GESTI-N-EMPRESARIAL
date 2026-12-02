-- AlterTable
ALTER TABLE "publicaciones_inicio" ADD COLUMN     "usuario_id" UUID;

-- CreateIndex
CREATE INDEX "publicaciones_inicio_usuario_id_retirada_en_idx" ON "publicaciones_inicio"("usuario_id", "retirada_en");

-- AddForeignKey
ALTER TABLE "publicaciones_inicio" ADD CONSTRAINT "publicaciones_inicio_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "publicaciones_inicio" DROP CONSTRAINT "publicaciones_inicio_con_destinatarios";

ALTER TABLE "publicaciones_inicio" ADD CONSTRAINT "publicaciones_inicio_con_destinatarios" CHECK (
    "para_todos" OR coalesce(cardinality("rol_ids"), 0) > 0 OR "usuario_id" IS NOT NULL
);

