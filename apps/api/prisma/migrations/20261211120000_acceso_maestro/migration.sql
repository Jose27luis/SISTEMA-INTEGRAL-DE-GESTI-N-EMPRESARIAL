-- AlterTable
ALTER TABLE "auditoria" ADD COLUMN     "suplantado_por_id" UUID;

-- AlterTable
ALTER TABLE "sesiones" ADD COLUMN     "sesion_origen_id" UUID,
ADD COLUMN     "suplantada_por_id" UUID;

-- AddForeignKey
ALTER TABLE "sesiones" ADD CONSTRAINT "sesiones_suplantada_por_id_fkey" FOREIGN KEY ("suplantada_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sesiones" ADD CONSTRAINT "sesiones_sesion_origen_id_fkey" FOREIGN KEY ("sesion_origen_id") REFERENCES "sesiones"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auditoria" ADD CONSTRAINT "auditoria_suplantado_por_id_fkey" FOREIGN KEY ("suplantado_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "sesiones" ADD CONSTRAINT "sesiones_acceso_maestro_completo" CHECK (
    ("suplantada_por_id" IS NULL) = ("sesion_origen_id" IS NULL)
);

ALTER TABLE "sesiones" ADD CONSTRAINT "sesiones_acceso_maestro_ajeno" CHECK (
    "suplantada_por_id" IS NULL OR "suplantada_por_id" <> "usuario_id"
);

CREATE INDEX "sesiones_sesion_origen_id_idx" ON "sesiones"("sesion_origen_id");

