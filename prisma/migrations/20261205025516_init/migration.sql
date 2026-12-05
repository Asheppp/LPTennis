-- CreateEnum
CREATE TYPE "VenueStatus" AS ENUM ('mitra', 'info_saja', 'instansi');

-- CreateEnum
CREATE TYPE "VenueFeeModel" AS ENUM ('komisi', 'langganan', 'gratis_awal');

-- CreateEnum
CREATE TYPE "PhotoCategory" AS ENUM ('lapangan', 'parkir', 'ruang_ganti', 'lainnya');

-- CreateEnum
CREATE TYPE "CourtSurface" AS ENUM ('hard_court', 'clay', 'rumput_sintetis');

-- CreateEnum
CREATE TYPE "DayType" AS ENUM ('weekday', 'weekend');

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('pemain', 'mitra', 'admin');

-- CreateEnum
CREATE TYPE "BookingStatus" AS ENUM ('dikunci', 'menunggu_bayar', 'lunas', 'batal', 'selesai');

-- CreateEnum
CREATE TYPE "BookingSource" AS ENUM ('online', 'walk_in');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('qris', 'ewallet', 'va', 'tunai');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('pending', 'lunas', 'gagal', 'kedaluwarsa', 'refund');

-- CreateEnum
CREATE TYPE "PayoutStatus" AS ENUM ('menunggu', 'diproses', 'dicairkan');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "no_wa" TEXT,
    "email" TEXT,
    "password_hash" TEXT,
    "peran" "UserRole" NOT NULL DEFAULT 'pemain',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "venues" (
    "id" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "kecamatan" TEXT NOT NULL,
    "alamat" TEXT NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "jam_buka" INTEGER NOT NULL,
    "jam_tutup" INTEGER NOT NULL,
    "jam_lampu" TEXT,
    "parkir_mobil" INTEGER NOT NULL DEFAULT 0,
    "parkir_motor" INTEGER NOT NULL DEFAULT 0,
    "parkir_catatan" TEXT,
    "aturan" TEXT,
    "kontak_resmi" TEXT,
    "status" "VenueStatus" NOT NULL DEFAULT 'mitra',
    "terverifikasi" BOOLEAN NOT NULL DEFAULT false,
    "unggulan" BOOLEAN NOT NULL DEFAULT false,
    "urutan_unggulan" INTEGER,
    "batas_reschedule_jam" INTEGER NOT NULL DEFAULT 24,
    "kebijakan_refund" TEXT,
    "skema_biaya" "VenueFeeModel" NOT NULL DEFAULT 'komisi',
    "komisi_persen" INTEGER NOT NULL DEFAULT 10,
    "biaya_langganan_bulanan" INTEGER NOT NULL DEFAULT 0,
    "owner_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "venues_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "venue_photos" (
    "id" TEXT NOT NULL,
    "venue_id" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "alt" TEXT NOT NULL,
    "kategori" "PhotoCategory" NOT NULL DEFAULT 'lapangan',
    "urutan" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "venue_photos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "facilities" (
    "id" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "slug" TEXT NOT NULL,

    CONSTRAINT "facilities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "venue_facilities" (
    "venue_id" TEXT NOT NULL,
    "facility_id" TEXT NOT NULL,

    CONSTRAINT "venue_facilities_pkey" PRIMARY KEY ("venue_id","facility_id")
);

-- CreateTable
CREATE TABLE "courts" (
    "id" TEXT NOT NULL,
    "venue_id" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "permukaan" "CourtSurface" NOT NULL,
    "indoor" BOOLEAN NOT NULL DEFAULT false,
    "lampu" BOOLEAN NOT NULL DEFAULT true,
    "aktif" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "courts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "price_rules" (
    "id" TEXT NOT NULL,
    "court_id" TEXT NOT NULL,
    "hari" "DayType" NOT NULL,
    "jam_mulai" INTEGER NOT NULL,
    "jam_selesai" INTEGER NOT NULL,
    "harga_per_jam" INTEGER NOT NULL,
    "is_prime_time" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "price_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "addons" (
    "id" TEXT NOT NULL,
    "venue_id" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "harga" INTEGER NOT NULL,
    "satuan" TEXT,
    "aktif" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "addons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bookings" (
    "id" TEXT NOT NULL,
    "kode" TEXT NOT NULL,
    "user_id" TEXT,
    "pemesan_nama" TEXT NOT NULL,
    "pemesan_no_wa" TEXT NOT NULL,
    "pemesan_email" TEXT,
    "venue_id" TEXT NOT NULL,
    "court_id" TEXT NOT NULL,
    "tanggal" DATE NOT NULL,
    "status" "BookingStatus" NOT NULL DEFAULT 'dikunci',
    "total" INTEGER NOT NULL,
    "dikunci_sampai" TIMESTAMP(3),
    "sumber" "BookingSource" NOT NULL DEFAULT 'online',
    "rutin_id" TEXT,
    "checked_in_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bookings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "booking_slots" (
    "id" TEXT NOT NULL,
    "booking_id" TEXT NOT NULL,
    "court_id" TEXT NOT NULL,
    "tanggal" DATE NOT NULL,
    "jam" INTEGER NOT NULL,
    "harga" INTEGER NOT NULL,
    "is_prime_time" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "booking_slots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "booking_addons" (
    "booking_id" TEXT NOT NULL,
    "addon_id" TEXT NOT NULL,
    "qty" INTEGER NOT NULL,
    "harga_satuan" INTEGER NOT NULL,

    CONSTRAINT "booking_addons_pkey" PRIMARY KEY ("booking_id","addon_id")
);

-- CreateTable
CREATE TABLE "slot_blocks" (
    "id" TEXT NOT NULL,
    "court_id" TEXT NOT NULL,
    "tanggal" DATE NOT NULL,
    "jam_mulai" INTEGER NOT NULL,
    "jam_selesai" INTEGER NOT NULL,
    "alasan" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "slot_blocks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" TEXT NOT NULL,
    "booking_id" TEXT NOT NULL,
    "metode" "PaymentMethod" NOT NULL,
    "status" "PaymentStatus" NOT NULL DEFAULT 'pending',
    "jumlah" INTEGER NOT NULL,
    "gateway_ref" TEXT,
    "dibayar_pada" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payouts" (
    "id" TEXT NOT NULL,
    "venue_id" TEXT NOT NULL,
    "periode" TEXT NOT NULL,
    "jumlah" INTEGER NOT NULL,
    "status" "PayoutStatus" NOT NULL DEFAULT 'menunggu',
    "dicairkan_pada" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payouts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reviews" (
    "id" TEXT NOT NULL,
    "booking_id" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "komentar" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reviews_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "venues_slug_key" ON "venues"("slug");

-- CreateIndex
CREATE INDEX "venues_kecamatan_idx" ON "venues"("kecamatan");

-- CreateIndex
CREATE INDEX "venues_status_terverifikasi_idx" ON "venues"("status", "terverifikasi");

-- CreateIndex
CREATE INDEX "venues_unggulan_urutan_unggulan_idx" ON "venues"("unggulan", "urutan_unggulan");

-- CreateIndex
CREATE INDEX "venue_photos_venue_id_kategori_urutan_idx" ON "venue_photos"("venue_id", "kategori", "urutan");

-- CreateIndex
CREATE UNIQUE INDEX "facilities_nama_key" ON "facilities"("nama");

-- CreateIndex
CREATE UNIQUE INDEX "facilities_slug_key" ON "facilities"("slug");

-- CreateIndex
CREATE INDEX "courts_venue_id_idx" ON "courts"("venue_id");

-- CreateIndex
CREATE INDEX "price_rules_court_id_hari_idx" ON "price_rules"("court_id", "hari");

-- CreateIndex
CREATE INDEX "addons_venue_id_idx" ON "addons"("venue_id");

-- CreateIndex
CREATE UNIQUE INDEX "bookings_kode_key" ON "bookings"("kode");

-- CreateIndex
CREATE INDEX "bookings_venue_id_tanggal_idx" ON "bookings"("venue_id", "tanggal");

-- CreateIndex
CREATE INDEX "bookings_status_dikunci_sampai_idx" ON "bookings"("status", "dikunci_sampai");

-- CreateIndex
CREATE INDEX "booking_slots_booking_id_idx" ON "booking_slots"("booking_id");

-- CreateIndex
CREATE UNIQUE INDEX "booking_slots_court_id_tanggal_jam_key" ON "booking_slots"("court_id", "tanggal", "jam");

-- CreateIndex
CREATE INDEX "slot_blocks_court_id_tanggal_idx" ON "slot_blocks"("court_id", "tanggal");

-- CreateIndex
CREATE UNIQUE INDEX "payments_booking_id_key" ON "payments"("booking_id");

-- CreateIndex
CREATE INDEX "payouts_venue_id_status_idx" ON "payouts"("venue_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "reviews_booking_id_key" ON "reviews"("booking_id");

-- AddForeignKey
ALTER TABLE "venues" ADD CONSTRAINT "venues_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "venue_photos" ADD CONSTRAINT "venue_photos_venue_id_fkey" FOREIGN KEY ("venue_id") REFERENCES "venues"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "venue_facilities" ADD CONSTRAINT "venue_facilities_venue_id_fkey" FOREIGN KEY ("venue_id") REFERENCES "venues"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "venue_facilities" ADD CONSTRAINT "venue_facilities_facility_id_fkey" FOREIGN KEY ("facility_id") REFERENCES "facilities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "courts" ADD CONSTRAINT "courts_venue_id_fkey" FOREIGN KEY ("venue_id") REFERENCES "venues"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_rules" ADD CONSTRAINT "price_rules_court_id_fkey" FOREIGN KEY ("court_id") REFERENCES "courts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "addons" ADD CONSTRAINT "addons_venue_id_fkey" FOREIGN KEY ("venue_id") REFERENCES "venues"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_venue_id_fkey" FOREIGN KEY ("venue_id") REFERENCES "venues"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_court_id_fkey" FOREIGN KEY ("court_id") REFERENCES "courts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_slots" ADD CONSTRAINT "booking_slots_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_slots" ADD CONSTRAINT "booking_slots_court_id_fkey" FOREIGN KEY ("court_id") REFERENCES "courts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_addons" ADD CONSTRAINT "booking_addons_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_addons" ADD CONSTRAINT "booking_addons_addon_id_fkey" FOREIGN KEY ("addon_id") REFERENCES "addons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "slot_blocks" ADD CONSTRAINT "slot_blocks_court_id_fkey" FOREIGN KEY ("court_id") REFERENCES "courts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payouts" ADD CONSTRAINT "payouts_venue_id_fkey" FOREIGN KEY ("venue_id") REFERENCES "venues"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
