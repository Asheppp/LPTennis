export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      addons: {
        Row: {
          aktif: boolean
          harga: number
          id: string
          nama: string
          satuan: string | null
          venue_id: string
        }
        ComputedFields: never
        Insert: {
          aktif?: boolean
          harga: number
          id?: string
          nama: string
          satuan?: string | null
          venue_id: string
        }
        Update: {
          aktif?: boolean
          harga?: number
          id?: string
          nama?: string
          satuan?: string | null
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "addons_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_audit_log: {
        Row: {
          aksi: string
          data_sebelum: Json | null
          data_sesudah: Json | null
          id: number
          objek: string
          objek_id: string | null
          terjadi_pada: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          aksi: string
          data_sebelum?: Json | null
          data_sesudah?: Json | null
          id?: never
          objek: string
          objek_id?: string | null
          terjadi_pada?: string
          user_id?: string | null
        }
        Update: {
          aksi?: string
          data_sebelum?: Json | null
          data_sesudah?: Json | null
          id?: never
          objek?: string
          objek_id?: string | null
          terjadi_pada?: string
          user_id?: string | null
        }
        Relationships: []
      }
      analytics_events: {
        Row: {
          browser: string | null
          customer_id: string | null
          id: number
          kota: string | null
          nama_event: string
          path: string | null
          perangkat: string | null
          properti: NonNullable<Json>
          referrer_domain: string | null
          session_id: string | null
          sumber: string | null
          terjadi_pada: string
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
          venue_id: string | null
          visitor_id: string | null
        }
        ComputedFields: never
        Insert: {
          browser?: string | null
          customer_id?: string | null
          id?: never
          kota?: string | null
          nama_event: string
          path?: string | null
          perangkat?: string | null
          properti?: NonNullable<Json>
          referrer_domain?: string | null
          session_id?: string | null
          sumber?: string | null
          terjadi_pada?: string
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          venue_id?: string | null
          visitor_id?: string | null
        }
        Update: {
          browser?: string | null
          customer_id?: string | null
          id?: never
          kota?: string | null
          nama_event?: string
          path?: string | null
          perangkat?: string | null
          properti?: NonNullable<Json>
          referrer_domain?: string | null
          session_id?: string | null
          sumber?: string | null
          terjadi_pada?: string
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          venue_id?: string | null
          visitor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "analytics_events_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer_stats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analytics_events_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analytics_events_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_addons: {
        Row: {
          addon_id: string
          booking_id: string
          harga_satuan: number
          qty: number
        }
        ComputedFields: never
        Insert: {
          addon_id: string
          booking_id: string
          harga_satuan: number
          qty: number
        }
        Update: {
          addon_id?: string
          booking_id?: string
          harga_satuan?: number
          qty?: number
        }
        Relationships: [
          {
            foreignKeyName: "booking_addons_addon_id_fkey"
            columns: ["addon_id"]
            isOneToOne: false
            referencedRelation: "addons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_addons_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_slots: {
        Row: {
          booking_id: string
          court_id: string
          harga: number
          jam: number
          prime_time: boolean
          tanggal: string
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          court_id: string
          harga?: number
          jam: number
          prime_time?: boolean
          tanggal: string
        }
        Update: {
          booking_id?: string
          court_id?: string
          harga?: number
          jam?: number
          prime_time?: boolean
          tanggal?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_slots_booking_id_court_id_tanggal_fkey"
            columns: ["booking_id", "court_id", "tanggal"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id", "court_id", "tanggal"]
          },
        ]
      }
      bookings: {
        Row: {
          akses_token: string
          alasan_batal: string | null
          bayar_di_tempat: boolean
          catatan_admin: string | null
          check_in_pada: string | null
          court_id: string
          customer_id: string | null
          dibuat_pada: string
          dikonfirmasi_oleh: string | null
          dikonfirmasi_pada: string | null
          dilunasi_oleh: string | null
          dilunasi_pada: string | null
          ditahan_sampai: string | null
          durasi_jam: number
          id: string
          jam_mulai: number
          kode: string
          rutin_id: string | null
          session_id: string | null
          status: string
          sumber: string
          tanggal: string
          total: number
          venue_id: string
          visitor_id: string | null
          wa_dibuka_pada: string | null
        }
        ComputedFields: never
        Insert: {
          akses_token?: string
          alasan_batal?: string | null
          bayar_di_tempat?: boolean
          catatan_admin?: string | null
          check_in_pada?: string | null
          court_id: string
          customer_id?: string | null
          dibuat_pada?: string
          dikonfirmasi_oleh?: string | null
          dikonfirmasi_pada?: string | null
          dilunasi_oleh?: string | null
          dilunasi_pada?: string | null
          ditahan_sampai?: string | null
          durasi_jam: number
          id?: string
          jam_mulai: number
          kode: string
          rutin_id?: string | null
          session_id?: string | null
          status?: string
          sumber?: string
          tanggal: string
          total: number
          venue_id: string
          visitor_id?: string | null
          wa_dibuka_pada?: string | null
        }
        Update: {
          akses_token?: string
          alasan_batal?: string | null
          bayar_di_tempat?: boolean
          catatan_admin?: string | null
          check_in_pada?: string | null
          court_id?: string
          customer_id?: string | null
          dibuat_pada?: string
          dikonfirmasi_oleh?: string | null
          dikonfirmasi_pada?: string | null
          dilunasi_oleh?: string | null
          dilunasi_pada?: string | null
          ditahan_sampai?: string | null
          durasi_jam?: number
          id?: string
          jam_mulai?: number
          kode?: string
          rutin_id?: string | null
          session_id?: string | null
          status?: string
          sumber?: string
          tanggal?: string
          total?: number
          venue_id?: string
          visitor_id?: string | null
          wa_dibuka_pada?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bookings_court_id_venue_id_fkey"
            columns: ["court_id", "venue_id"]
            isOneToOne: false
            referencedRelation: "courts"
            referencedColumns: ["id", "venue_id"]
          },
          {
            foreignKeyName: "bookings_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer_stats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      courts: {
        Row: {
          aktif: boolean
          id: string
          indoor: boolean
          lampu: boolean
          nama: string
          permukaan: string | null
          urutan: number
          venue_id: string
        }
        ComputedFields: never
        Insert: {
          aktif?: boolean
          id?: string
          indoor?: boolean
          lampu?: boolean
          nama: string
          permukaan?: string | null
          urutan: number
          venue_id: string
        }
        Update: {
          aktif?: boolean
          id?: string
          indoor?: boolean
          lampu?: boolean
          nama?: string
          permukaan?: string | null
          urutan?: number
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "courts_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          booking_pertama_pada: string | null
          dibuat_pada: string
          dihapus_pada: string | null
          email: string | null
          id: string
          nama: string | null
          no_wa: string | null
          persetujuan_pada: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          booking_pertama_pada?: string | null
          dibuat_pada?: string
          dihapus_pada?: string | null
          email?: string | null
          id?: string
          nama?: string | null
          no_wa?: string | null
          persetujuan_pada?: string | null
          user_id?: string | null
        }
        Update: {
          booking_pertama_pada?: string | null
          dibuat_pada?: string
          dihapus_pada?: string | null
          email?: string | null
          id?: string
          nama?: string | null
          no_wa?: string | null
          persetujuan_pada?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      daily_stats: {
        Row: {
          booking_dibuat: number
          booking_lunas: number
          diperbarui_pada: string
          id: number
          kunjungan: number
          pendapatan: number
          pengunjung_unik: number
          perangkat: string | null
          sumber: string | null
          tampilan_halaman: number
          tampilan_venue: number
          tanggal: string
          venue_id: string | null
        }
        ComputedFields: never
        Insert: {
          booking_dibuat?: number
          booking_lunas?: number
          diperbarui_pada?: string
          id?: never
          kunjungan?: number
          pendapatan?: number
          pengunjung_unik?: number
          perangkat?: string | null
          sumber?: string | null
          tampilan_halaman?: number
          tampilan_venue?: number
          tanggal: string
          venue_id?: string | null
        }
        Update: {
          booking_dibuat?: number
          booking_lunas?: number
          diperbarui_pada?: string
          id?: never
          kunjungan?: number
          pendapatan?: number
          pengunjung_unik?: number
          perangkat?: string | null
          sumber?: string | null
          tampilan_halaman?: number
          tampilan_venue?: number
          tanggal?: string
          venue_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "daily_stats_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      facilities: {
        Row: {
          nama: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          nama: string
          slug: string
        }
        Update: {
          nama?: string
          slug?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          booking_id: string
          dibayar_pada: string
          dibuat_pada: string
          dicatat_oleh: string | null
          id: string
          jumlah: number
          metode: string
          referensi: string | null
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          dibayar_pada?: string
          dibuat_pada?: string
          dicatat_oleh?: string | null
          id?: string
          jumlah: number
          metode: string
          referensi?: string | null
        }
        Update: {
          booking_id?: string
          dibayar_pada?: string
          dibuat_pada?: string
          dicatat_oleh?: string | null
          id?: string
          jumlah?: number
          metode?: string
          referensi?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      payouts: {
        Row: {
          dibuat_pada: string
          dicairkan_pada: string | null
          id: string
          jumlah: number
          periode_mulai: string
          periode_selesai: string
          status: string
          venue_id: string
        }
        ComputedFields: never
        Insert: {
          dibuat_pada?: string
          dicairkan_pada?: string | null
          id?: string
          jumlah: number
          periode_mulai: string
          periode_selesai: string
          status?: string
          venue_id: string
        }
        Update: {
          dibuat_pada?: string
          dicairkan_pada?: string | null
          id?: string
          jumlah?: number
          periode_mulai?: string
          periode_selesai?: string
          status?: string
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payouts_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      price_rules: {
        Row: {
          court_id: string
          harga_per_jam: number
          hari: string
          id: string
          jam_mulai: number
          jam_selesai: number
          prime_time: boolean
        }
        ComputedFields: never
        Insert: {
          court_id: string
          harga_per_jam: number
          hari: string
          id?: string
          jam_mulai: number
          jam_selesai: number
          prime_time?: boolean
        }
        Update: {
          court_id?: string
          harga_per_jam?: number
          hari?: string
          id?: string
          jam_mulai?: number
          jam_selesai?: number
          prime_time?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "price_rules_court_id_fkey"
            columns: ["court_id"]
            isOneToOne: false
            referencedRelation: "courts"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          aktif: boolean
          dibuat_pada: string
          id: string
          nama: string
          peran: string
        }
        ComputedFields: never
        Insert: {
          aktif?: boolean
          dibuat_pada?: string
          id: string
          nama?: string
          peran?: string
        }
        Update: {
          aktif?: boolean
          dibuat_pada?: string
          id?: string
          nama?: string
          peran?: string
        }
        Relationships: []
      }
      refunds: {
        Row: {
          alasan: string
          booking_id: string
          dibuat_pada: string
          diproses_oleh: string | null
          id: string
          jumlah: number
          selesai_pada: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          alasan: string
          booking_id: string
          dibuat_pada?: string
          diproses_oleh?: string | null
          id?: string
          jumlah: number
          selesai_pada?: string | null
          status?: string
        }
        Update: {
          alasan?: string
          booking_id?: string
          dibuat_pada?: string
          diproses_oleh?: string | null
          id?: string
          jumlah?: number
          selesai_pada?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "refunds_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      settings: {
        Row: {
          diubah_oleh: string | null
          diubah_pada: string
          kunci: string
          nilai: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          diubah_oleh?: string | null
          diubah_pada?: string
          kunci: string
          nilai: NonNullable<Json>
        }
        Update: {
          diubah_oleh?: string | null
          diubah_pada?: string
          kunci?: string
          nilai?: NonNullable<Json>
        }
        Relationships: []
      }
      slot_blocks: {
        Row: {
          alasan: string | null
          court_id: string
          dibuat_oleh: string | null
          dibuat_pada: string
          id: string
          jam_mulai: number
          jam_selesai: number
          tanggal: string
        }
        ComputedFields: never
        Insert: {
          alasan?: string | null
          court_id: string
          dibuat_oleh?: string | null
          dibuat_pada?: string
          id?: string
          jam_mulai: number
          jam_selesai: number
          tanggal: string
        }
        Update: {
          alasan?: string | null
          court_id?: string
          dibuat_oleh?: string | null
          dibuat_pada?: string
          id?: string
          jam_mulai?: number
          jam_selesai?: number
          tanggal?: string
        }
        Relationships: [
          {
            foreignKeyName: "slot_blocks_court_id_fkey"
            columns: ["court_id"]
            isOneToOne: false
            referencedRelation: "courts"
            referencedColumns: ["id"]
          },
        ]
      }
      venue_applications: {
        Row: {
          alamat: string
          catatan: string | null
          dibuat_pada: string
          ditinjau_oleh: string | null
          ditinjau_pada: string | null
          email: string
          id: string
          jumlah_lapangan: number | null
          kecamatan: string
          nama_pemilik: string
          nama_venue: string
          no_wa: string
          status: string
          venue_id: string | null
        }
        ComputedFields: never
        Insert: {
          alamat: string
          catatan?: string | null
          dibuat_pada?: string
          ditinjau_oleh?: string | null
          ditinjau_pada?: string | null
          email: string
          id?: string
          jumlah_lapangan?: number | null
          kecamatan: string
          nama_pemilik: string
          nama_venue: string
          no_wa: string
          status?: string
          venue_id?: string | null
        }
        Update: {
          alamat?: string
          catatan?: string | null
          dibuat_pada?: string
          ditinjau_oleh?: string | null
          ditinjau_pada?: string | null
          email?: string
          id?: string
          jumlah_lapangan?: number | null
          kecamatan?: string
          nama_pemilik?: string
          nama_venue?: string
          no_wa?: string
          status?: string
          venue_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "venue_applications_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      venue_contacts: {
        Row: {
          diverifikasi_oleh: string | null
          diverifikasi_pada: string | null
          kontak_resmi: string
          kontak_terverifikasi: boolean
          venue_id: string
          wa_booking: string | null
        }
        ComputedFields: never
        Insert: {
          diverifikasi_oleh?: string | null
          diverifikasi_pada?: string | null
          kontak_resmi: string
          kontak_terverifikasi?: boolean
          venue_id: string
          wa_booking?: string | null
        }
        Update: {
          diverifikasi_oleh?: string | null
          diverifikasi_pada?: string | null
          kontak_resmi?: string
          kontak_terverifikasi?: boolean
          venue_id?: string
          wa_booking?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "venue_contacts_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: true
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      venue_facilities: {
        Row: {
          facility_slug: string
          venue_id: string
        }
        ComputedFields: never
        Insert: {
          facility_slug: string
          venue_id: string
        }
        Update: {
          facility_slug?: string
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "venue_facilities_facility_slug_fkey"
            columns: ["facility_slug"]
            isOneToOne: false
            referencedRelation: "facilities"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "venue_facilities_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      venue_members: {
        Row: {
          dibuat_pada: string
          peran: string
          user_id: string
          venue_id: string
        }
        ComputedFields: never
        Insert: {
          dibuat_pada?: string
          peran?: string
          user_id: string
          venue_id: string
        }
        Update: {
          dibuat_pada?: string
          peran?: string
          user_id?: string
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "venue_members_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      venue_photos: {
        Row: {
          alt: string
          dibuat_pada: string
          id: string
          kategori: string
          kredit_nama: string | null
          kredit_url: string | null
          storage_path: string
          urutan: number
          venue_id: string
        }
        ComputedFields: never
        Insert: {
          alt: string
          dibuat_pada?: string
          id?: string
          kategori?: string
          kredit_nama?: string | null
          kredit_url?: string | null
          storage_path: string
          urutan?: number
          venue_id: string
        }
        Update: {
          alt?: string
          dibuat_pada?: string
          id?: string
          kategori?: string
          kredit_nama?: string | null
          kredit_url?: string | null
          storage_path?: string
          urutan?: number
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "venue_photos_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      venues: {
        Row: {
          alamat: string
          aturan: string[]
          batas_reschedule_jam: number
          biaya_langganan_bulanan: number
          bisa_booking: boolean
          catatan: string | null
          data_contoh: boolean
          dibuat_pada: string
          google_place_id: string | null
          id: string
          jam_buka: number | null
          jam_lampu: string | null
          jam_tutup: number | null
          kebijakan_refund: string | null
          kecamatan: string
          kode_pos: string | null
          komisi_persen: number
          lat: number
          lng: number
          nama: string
          parkir_catatan: string | null
          parkir_mobil: number
          parkir_motor: number
          prioritas_kemitraan: number | null
          skema_biaya: string
          slug: string
          status: string
          terverifikasi: boolean
          unggulan: boolean
          urutan_unggulan: number | null
        }
        ComputedFields: never
        Insert: {
          alamat: string
          aturan?: string[]
          batas_reschedule_jam?: number
          biaya_langganan_bulanan?: number
          bisa_booking?: boolean
          catatan?: string | null
          data_contoh?: boolean
          dibuat_pada?: string
          google_place_id?: string | null
          id?: string
          jam_buka?: number | null
          jam_lampu?: string | null
          jam_tutup?: number | null
          kebijakan_refund?: string | null
          kecamatan: string
          kode_pos?: string | null
          komisi_persen?: number
          lat: number
          lng: number
          nama: string
          parkir_catatan?: string | null
          parkir_mobil?: number
          parkir_motor?: number
          prioritas_kemitraan?: number | null
          skema_biaya?: string
          slug: string
          status?: string
          terverifikasi?: boolean
          unggulan?: boolean
          urutan_unggulan?: number | null
        }
        Update: {
          alamat?: string
          aturan?: string[]
          batas_reschedule_jam?: number
          biaya_langganan_bulanan?: number
          bisa_booking?: boolean
          catatan?: string | null
          data_contoh?: boolean
          dibuat_pada?: string
          google_place_id?: string | null
          id?: string
          jam_buka?: number | null
          jam_lampu?: string | null
          jam_tutup?: number | null
          kebijakan_refund?: string | null
          kecamatan?: string
          kode_pos?: string | null
          komisi_persen?: number
          lat?: number
          lng?: number
          nama?: string
          parkir_catatan?: string | null
          parkir_mobil?: number
          parkir_motor?: number
          prioritas_kemitraan?: number | null
          skema_biaya?: string
          slug?: string
          status?: string
          terverifikasi?: boolean
          unggulan?: boolean
          urutan_unggulan?: number | null
        }
        Relationships: []
      }
      wa_verifikasi: {
        Row: {
          dibuat_pada: string
          id: string
          kedaluwarsa_pada: string
          kode_hash: string
          no_wa: string
          percobaan: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          dibuat_pada?: string
          id?: string
          kedaluwarsa_pada: string
          kode_hash: string
          no_wa: string
          percobaan?: number
          user_id: string
        }
        Update: {
          dibuat_pada?: string
          id?: string
          kedaluwarsa_pada?: string
          kode_hash?: string
          no_wa?: string
          percobaan?: number
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      customer_stats: {
        Row: {
          booking_lunas: number | null
          booking_pertama: string | null
          booking_terakhir: string | null
          booking_total: number | null
          dibuat_pada: string | null
          dihapus_pada: string | null
          email: string | null
          id: string | null
          nama: string | null
          no_wa: string | null
          punya_akun: boolean | null
          total_belanja: number | null
          venue_ids: string[] | null
        }
        ComputedFields: never
        Relationships: []
      }
      slot_availability: {
        Row: {
          court_id: string | null
          jam: number | null
          status: string | null
          tanggal: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      admin_akun: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_antrian: {
        Args: { p_venue?: string }
        Returns: {
          bayar_di_tempat: boolean
          court_nama: string
          dibuat_pada: string
          ditahan_sampai: string
          durasi_jam: number
          jam_mulai: number
          kode: string
          no_wa: string
          pemesan_nama: string
          status: string
          tanggal: string
          total: number
          venue_id: string
          venue_nama: string
          venue_slug: string
          wa_dibuka_pada: string
        }[]
      }
      admin_atur_venue_akun: {
        Args: { p_tambah: boolean; p_user: string; p_venue: string }
        Returns: undefined
      }
      admin_booking_detail: { Args: { p_kode: string }; Returns: Json }
      admin_bookings: {
        Args: {
          p_batas?: number
          p_cari?: string
          p_dari?: string
          p_offset?: number
          p_sampai?: string
          p_status?: string[]
          p_tanggal_dibuat?: boolean
          p_venue?: string
        }
        Returns: Json
      }
      admin_buat_pencairan: {
        Args: { p_dari: string; p_sampai: string; p_venue: string }
        Returns: string
      }
      admin_buat_refund: {
        Args: { p_alasan: string; p_jumlah: number; p_kode: string }
        Returns: string
      }
      admin_cancel_booking: {
        Args: { p_alasan: string; p_kode: string }
        Returns: undefined
      }
      admin_catat_log: {
        Args: {
          p_aksi: string
          p_data: Json
          p_objek: string
          p_objek_id: string
        }
        Returns: undefined
      }
      admin_customer_detail: { Args: { p_id: string }; Returns: Json }
      admin_customer_summary: {
        Args: {
          p_dari: string
          p_filter?: Json
          p_sampai: string
          p_satuan?: string
        }
        Returns: Json
      }
      admin_customers: {
        Args: {
          p_batas?: number
          p_cari?: string
          p_offset?: number
          p_urut?: string
          p_venue?: string
        }
        Returns: Json
      }
      admin_funnel: {
        Args: { p_dari: string; p_filter?: Json; p_sampai: string }
        Returns: Json
      }
      admin_hapus_data_pemesan: {
        Args: { p_alasan: string; p_id: string }
        Returns: undefined
      }
      admin_heatmap: {
        Args: {
          p_dari: string
          p_filter?: Json
          p_jenis: string
          p_sampai: string
        }
        Returns: Json
      }
      admin_lihat_kontak: { Args: { p_id: string }; Returns: Json }
      admin_log: {
        Args: {
          p_aksi?: string
          p_batas?: number
          p_dari?: string
          p_objek?: string
          p_offset?: number
          p_sampai?: string
        }
        Returns: Json
      }
      admin_payments: {
        Args: {
          p_batas?: number
          p_dari: string
          p_offset?: number
          p_sampai: string
          p_venue?: string
        }
        Returns: Json
      }
      admin_pencairan: {
        Args: { p_dari: string; p_sampai: string }
        Returns: Json
      }
      admin_pengajuan: { Args: { p_status?: string }; Returns: Json }
      admin_perhatian: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_refunds: { Args: { p_status?: string[] }; Returns: Json }
      admin_set_unggulan: { Args: { p_ids: string[] }; Returns: undefined }
      admin_setujui_pengajuan: { Args: { p_id: string }; Returns: Json }
      admin_summary: {
        Args: { p_dari: string; p_filter?: Json; p_sampai: string }
        Returns: Json
      }
      admin_tolak_pengajuan: {
        Args: { p_alasan: string; p_id: string }
        Returns: undefined
      }
      admin_trend: {
        Args: {
          p_dari: string
          p_filter?: Json
          p_sampai: string
          p_satuan?: string
        }
        Returns: Json
      }
      admin_ubah_akun: {
        Args: { p_aktif: boolean; p_id: string; p_peran: string }
        Returns: undefined
      }
      admin_ubah_pencairan: {
        Args: { p_id: string; p_status: string }
        Returns: undefined
      }
      admin_ubah_refund: {
        Args: { p_id: string; p_status: string }
        Returns: undefined
      }
      admin_venue_performance: {
        Args: { p_dari: string; p_filter?: Json; p_sampai: string }
        Returns: Json
      }
      admin_venues: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_visitor_breakdown: {
        Args: {
          p_dari: string
          p_dimensi: string
          p_filter?: Json
          p_sampai: string
        }
        Returns: Json
      }
      analisis_tabel_kunjungan: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      cancel_booking: {
        Args: { p_kode: string; p_no_wa: string }
        Returns: undefined
      }
      cek_batas_permintaan: {
        Args: { p_batas: number; p_jendela_detik: number; p_kunci: string }
        Returns: boolean
      }
      confirm_booking: { Args: { p_kode: string }; Returns: string }
      confirm_booking_tunai: { Args: { p_kode: string }; Returns: string }
      create_booking: {
        Args: {
          p_addons?: Json
          p_court: string
          p_durasi: number
          p_email?: string
          p_jam_mulai: number
          p_nama: string
          p_no_wa: string
          p_session_id?: string
          p_tanggal: string
          p_venue: string
          p_visitor_id?: string
        }
        Returns: {
          akses_token: string
          ditahan_sampai: string
          kode: string
          total: number
        }[]
      }
      expire_bookings: { Args: Record<PropertyKey, never>; Returns: number }
      extend_hold: {
        Args: { p_kode: string; p_menit?: number }
        Returns: string
      }
      get_booking_public: {
        Args: { p_kode: string; p_token_or_wa: string }
        Returns: Json
      }
      mark_paid: {
        Args: {
          p_jumlah: number
          p_kode: string
          p_metode: string
          p_referensi?: string
        }
        Returns: {
          akses_token: string
          kode: string
        }[]
      }
      mark_wa_opened: {
        Args: { p_kode: string; p_token: string }
        Returns: undefined
      }
      mitra_antrian: {
        Args: { p_venue: string }
        Returns: {
          bayar_di_tempat: boolean
          court_nama: string
          dibuat_pada: string
          ditahan_sampai: string
          durasi_jam: number
          jam_mulai: number
          kode: string
          no_wa: string
          pemesan_nama: string
          status: string
          tanggal: string
          total: number
          wa_dibuka_pada: string
        }[]
      }
      mitra_booking_list: {
        Args: { p_dari: string; p_sampai: string; p_venue: string }
        Returns: {
          check_in_pada: string
          court_nama: string
          dibuat_pada: string
          durasi_jam: number
          jam_mulai: number
          kode: string
          no_wa_samaran: string
          pemesan_nama: string
          status: string
          sumber: string
          tanggal: string
          total: number
        }[]
      }
      mitra_check_in: { Args: { p_kode: string }; Returns: Json }
      mitra_jadwal: {
        Args: { p_tanggal: string; p_venue: string }
        Returns: {
          blok_alasan: string
          blok_id: string
          booking_kode: string
          court_id: string
          court_nama: string
          jam: number
          pemesan_nama: string
          status: string
          urutan: number
        }[]
      }
      mitra_pembayaran: {
        Args: { p_dari: string; p_sampai: string; p_venue: string }
        Returns: {
          court_nama: string
          dibayar_pada: string
          jam_mulai: number
          jumlah: number
          kode: string
          metode: string
          pemesan_nama: string
          referensi: string
          tanggal: string
        }[]
      }
      mitra_teks_wa: { Args: Record<PropertyKey, never>; Returns: Json }
      mitra_walk_in: {
        Args: {
          p_catatan?: string
          p_court: string
          p_durasi: number
          p_jam_mulai: number
          p_metode?: string
          p_nama: string
          p_no_wa: string
          p_referensi?: string
          p_tanggal: string
        }
        Returns: {
          akses_token: string
          kode: string
          total: number
        }[]
      }
      pemain_booking_saya: { Args: Record<PropertyKey, never>; Returns: Json }
      pemain_lepas_wa: { Args: Record<PropertyKey, never>; Returns: undefined }
      pemain_minta_kode_wa: {
        Args: { p_no_wa: string; p_user: string }
        Returns: {
          kode: string
          no_wa: string
        }[]
      }
      pemain_profil: { Args: Record<PropertyKey, never>; Returns: Json }
      pemain_tautkan_wa: { Args: { p_kode: string }; Returns: Json }
      refresh_daily_stats: { Args: { p_hari?: number }; Returns: number }
      reject_booking: {
        Args: { p_alasan: string; p_kode: string }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
