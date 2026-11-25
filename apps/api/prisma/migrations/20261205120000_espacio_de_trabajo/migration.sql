-- AlterTable
ALTER TABLE "avances" ADD COLUMN     "item_id" UUID;

-- AlterTable
ALTER TABLE "rondas_revision" ADD COLUMN     "items_observados" UUID[] DEFAULT ARRAY[]::UUID[];

-- AddForeignKey
ALTER TABLE "avances" ADD CONSTRAINT "avances_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "items_verificacion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

