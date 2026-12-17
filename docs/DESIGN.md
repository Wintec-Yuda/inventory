# Inventory App — Rancangan (dikunci 17 Des 2026)

Project portfolio #1 dari 3 app live. Tujuannya: recruiter bisa membuka, login satu klik, dan langsung mencoba alur nyata dalam 1–2 menit.

## Keputusan

| Hal | Keputusan |
|---|---|
| Framework | Next.js 15 (App Router) + TypeScript, full-stack (Server Actions / Route Handlers) |
| Deploy | Vercel. Tanpa worker atau proses yang jalan terus. |
| Database | Supabase (PostgreSQL), region Singapore, project `inventory-demo` |
| Akses DB | Drizzle ORM + koneksi pooler Supabase; logika stok kritis di Postgres function |
| File | Foto produk di Supabase Storage |
| Auth | **Demo saja**: tombol "Masuk sebagai Admin / Manager / Staff", tanpa password. Sesi = cookie berisi id user demo. |
| UI | Tailwind CSS + shadcn/ui, Recharts (grafik), TanStack Table (tabel) |
| Reset demo | Vercel Cron setiap hari 00:00 WIB → kosongkan tabel & isi ulang data contoh. Sekaligus menjaga project Supabase gratis tidak di-pause. |
| Bahasa | UI dalam bahasa Inggris (bisa ditambah EN/ID nanti) |

## Role & hak akses

| Aksi | Staff | Manager | Admin |
|---|:-:|:-:|:-:|
| Lihat dashboard, produk, stok, kartu stok | ✅ | ✅ | ✅ |
| Buat transaksi (masuk, keluar, transfer, opname) | ✅ | ✅ | ✅ |
| Approve / tolak transaksi | – | ✅ | ✅ |
| Kelola master data (produk, kategori, supplier, gudang) | – | – | ✅ |
| Lihat audit log | – | ✅ | ✅ |

- Header punya **pengganti role tanpa logout** ("Sedang sebagai: Staff ▾").
- Dashboard punya **banner panduan demo**: ① buat barang keluar sebagai Staff → ② approve sebagai Manager → ③ lihat notifikasi sebagai Staff.

## Fitur MVP

1. **Dashboard**: total SKU, nilai stok (Rp), jumlah stok menipis, barang masuk/keluar minggu ini, grafik pergerakan 30 hari, barang paling sering keluar.
2. **Master data**: produk (SKU, nama, kategori, satuan, harga pokok default, stok minimum, foto, barcode), kategori, supplier, gudang.
3. **Transaksi**: barang masuk, barang keluar, transfer antar gudang, stock opname.
4. **Kartu stok**: riwayat pergerakan per produk dengan saldo berjalan, bisa difilter per gudang.
5. **Alert stok menipis**: stok total < `min_stock`.
6. **Approval**: alur draft → pending → posted / rejected.
7. **Notifikasi** (ikon lonceng): permintaan approval, hasil approval, stok menipis.
8. **Tabel**: search, filter, sort, pagination, export CSV.
9. **Audit log**: siapa, aksi apa, data apa, kapan.

Nilai plus jika sempat: scan barcode dengan kamera HP, cetak label/laporan PDF.

## Aturan bisnis

- **Stok tidak disimpan sebagai angka yang diedit langsung.** Stok = jumlah `stock_movements` (ledger, append-only).
- **Stok tidak boleh minus.** Posting dilakukan lewat Postgres function `post_transaction(transaction_id, actor_id)` dalam satu database transaction, dengan mengunci baris yang terkait (`SELECT … FOR UPDATE`). Kalau stok tidak cukup, posting gagal dan tidak ada perubahan.
- **Butuh approval:**
  - Barang keluar dengan total kuantitas > 50 unit
  - Semua stock opname (penyesuaian)
  - Barang masuk & transfer: tidak perlu approval (langsung posted)
- **Transfer** = dua movement dalam satu transaksi: −qty di gudang asal, +qty di gudang tujuan.
- **Stock opname**: user memasukkan `counted_qty`; sistem mencatat `system_qty` saat itu, lalu membuat movement sebesar selisihnya.
- **Nilai stok**: barang masuk mencatat `unit_cost`. Barang keluar/transfer memakai **harga rata-rata (moving average)** produk di gudang tersebut saat posting.
- Produk yang sudah punya riwayat tidak dihapus, hanya diarsipkan (`archived_at`).

## Skema database

```
users
  id uuid pk · name · email unique · role enum(admin, manager, staff) · avatar_url · created_at

categories
  id uuid pk · name unique · description

suppliers
  id uuid pk · name · contact_name · phone · email · address

warehouses
  id uuid pk · code unique · name · address

products
  id uuid pk · sku unique · barcode · name · category_id fk · unit (pcs/box/kg/…)
  default_cost numeric · min_stock int · image_url · archived_at · created_at · updated_at

transactions
  id uuid pk · number unique (IN-2026-0001, OUT-…, TRF-…, OPN-…)
  type enum(in, out, transfer, opname)
  status enum(draft, pending, posted, rejected)
  warehouse_id fk · to_warehouse_id fk (transfer) · supplier_id fk (in)
  note · rejection_reason
  created_by fk users · approved_by fk users · approved_at · posted_at · created_at

transaction_items
  id uuid pk · transaction_id fk · product_id fk
  quantity int (> 0) · unit_cost numeric (in)
  system_qty int · counted_qty int (opname)

stock_movements            -- ledger, append-only
  id uuid pk · product_id fk · warehouse_id fk
  quantity int (+ masuk / − keluar) · unit_cost numeric
  transaction_id fk · transaction_item_id fk · created_at

notifications
  id uuid pk · user_id fk · type · title · body · link · read_at · created_at

audit_logs
  id uuid pk · actor_id fk · action · entity · entity_id · changes jsonb · created_at

view stock_levels
  product_id · warehouse_id · quantity · avg_cost · stock_value
```

## Halaman

| Route | Isi |
|---|---|
| `/login` | 3 tombol masuk sebagai role |
| `/dashboard` | KPI, grafik, stok menipis, banner panduan demo |
| `/products`, `/products/[id]` | daftar produk; detail + kartu stok |
| `/transactions`, `/transactions/new?type=…`, `/transactions/[id]` | daftar, form, detail + tombol approve/tolak |
| `/approvals` | antrean pending (Manager/Admin) |
| `/master/categories`, `/master/suppliers`, `/master/warehouses` | master data (Admin) |
| `/audit` | audit log (Manager/Admin) |

## Data contoh (seed)

- 3 user demo: Admin, Manager, Staff
- 3 gudang, 8 supplier, ±8 kategori, ±60 produk dengan nama realistis
- Riwayat transaksi 90 hari ke belakang supaya grafik langsung terisi
- Beberapa produk sengaja di bawah stok minimum, dan 1–2 transaksi pending

## Di luar cakupan (masuk "rencana pengembangan" di README)

Batch/lot & tanggal kedaluwarsa, stok minimum per gudang, purchase order, multi-currency, konversi satuan, aturan approval yang bisa dikonfigurasi, auth sungguhan.

## Yang masih terbuka

- Koneksi Supabase: lewat connector Claude (perlu dicek di session baru) atau `npx supabase login` di terminal.
- Nama repo GitHub dan subdomain Vercel.
