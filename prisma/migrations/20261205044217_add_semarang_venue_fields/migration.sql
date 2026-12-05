-- DropIndex
DROP INDEX "venues_status_terverifikasi_idx";

-- AlterTable
ALTER TABLE "courts" ALTER COLUMN "permukaan" DROP NOT NULL;

-- AlterTable
ALTER TABLE "venues" ADD COLUMN     "bisa_booking" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "catatan" TEXT,
ADD COLUMN     "google_place_id" TEXT,
ADD COLUMN     "kode_pos" TEXT,
ADD COLUMN     "prioritas_kemitraan" INTEGER,
ADD COLUMN     "ringkasan_lapangan" TEXT,
ALTER COLUMN "jam_buka" DROP NOT NULL,
ALTER COLUMN "jam_tutup" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "venues_status_terverifikasi_bisa_booking_idx" ON "venues"("status", "terverifikasi", "bisa_booking");
