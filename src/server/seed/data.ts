// Static demo data. All names are fictional.
import type { Role } from "../db/schema";

export const DEMO_USERS: { id: string; name: string; email: string; role: Role }[] = [
	{ id: "00000000-0000-4000-8000-000000000001", name: "Dewi Lestari", email: "admin@demo.inventory", role: "admin" },
	{ id: "00000000-0000-4000-8000-000000000002", name: "Budi Santoso", email: "manager@demo.inventory", role: "manager" },
	{ id: "00000000-0000-4000-8000-000000000003", name: "Andi Pratama", email: "staff@demo.inventory", role: "staff" },
];

export const WAREHOUSES = [
	{ code: "SBY", name: "Gudang Utama Surabaya", address: "Jl. Rungkut Industri III No. 12, Surabaya" },
	{ code: "KDR", name: "Gudang Kediri", address: "Jl. Hayam Wuruk No. 45, Kediri" },
	{ code: "MLG", name: "Gudang Malang", address: "Jl. Soekarno-Hatta No. 88, Malang" },
];

export const SUPPLIERS = [
	{ name: "PT Sumber Makmur Abadi", contactName: "Hendra Wijaya", phone: "031-555-0101", email: "sales@sumbermakmur.example" },
	{ name: "CV Cahaya Elektrik", contactName: "Siti Rahma", phone: "031-555-0102", email: "order@cahayaelektrik.example" },
	{ name: "PT Nusantara Kemas", contactName: "Agus Salim", phone: "021-555-0103", email: "cs@nusantarakemas.example" },
	{ name: "CV Bersih Sentosa", contactName: "Lina Marlina", phone: "0341-555-0104", email: "info@bersihsentosa.example" },
	{ name: "PT Pangan Jaya", contactName: "Rudi Hartono", phone: "031-555-0105", email: "sales@panganjaya.example" },
	{ name: "UD Teknik Mandiri", contactName: "Yusuf Hidayat", phone: "0354-555-0106", email: "teknikmandiri@mail.example" },
	{ name: "PT Kantor Prima", contactName: "Maya Sari", phone: "021-555-0107", email: "order@kantorprima.example" },
	{ name: "CV Dapur Sejahtera", contactName: "Fajar Nugroho", phone: "0341-555-0108", email: "dapursejahtera@mail.example" },
];

type ProductSeed = { name: string; unit: string; cost: number; min: number };

/** Category → products. SKU = category prefix + running number. */
export const CATALOG: { name: string; prefix: string; description: string; supplier: number; products: ProductSeed[] }[] = [
	{
		name: "Elektronik",
		prefix: "ELK",
		description: "Perangkat elektronik & aksesori",
		supplier: 1,
		products: [
			{ name: "Mouse Wireless", unit: "pcs", cost: 65000, min: 20 },
			{ name: "Keyboard USB", unit: "pcs", cost: 85000, min: 15 },
			{ name: "Kabel HDMI 2m", unit: "pcs", cost: 35000, min: 25 },
			{ name: "Flashdisk 32GB", unit: "pcs", cost: 55000, min: 30 },
			{ name: "Stop Kontak 4 Lubang", unit: "pcs", cost: 45000, min: 20 },
			{ name: "Lampu LED 12W", unit: "pcs", cost: 28000, min: 40 },
			{ name: "Baterai AA (isi 4)", unit: "pack", cost: 22000, min: 50 },
			{ name: "Headset USB", unit: "pcs", cost: 120000, min: 10 },
		],
	},
	{
		name: "Alat Tulis Kantor",
		prefix: "ATK",
		description: "Kebutuhan alat tulis & kantor",
		supplier: 6,
		products: [
			{ name: "Kertas A4 80gsm", unit: "rim", cost: 52000, min: 60 },
			{ name: "Pulpen Hitam (isi 12)", unit: "box", cost: 30000, min: 30 },
			{ name: "Map Plastik", unit: "pack", cost: 18000, min: 25 },
			{ name: "Stapler Besar", unit: "pcs", cost: 42000, min: 10 },
			{ name: "Isi Staples No.10", unit: "box", cost: 4000, min: 80 },
			{ name: "Spidol Whiteboard", unit: "box", cost: 48000, min: 15 },
			{ name: "Amplop Coklat F4", unit: "pack", cost: 25000, min: 20 },
			{ name: "Binder Clip 32mm", unit: "box", cost: 15000, min: 25 },
		],
	},
	{
		name: "Kebersihan",
		prefix: "KBR",
		description: "Perlengkapan kebersihan & sanitasi",
		supplier: 3,
		products: [
			{ name: "Sabun Cuci Tangan 500ml", unit: "botol", cost: 18000, min: 40 },
			{ name: "Tisu Gulung (isi 10)", unit: "pack", cost: 38000, min: 30 },
			{ name: "Cairan Pembersih Lantai 1L", unit: "botol", cost: 21000, min: 30 },
			{ name: "Kantong Sampah Besar", unit: "pack", cost: 16000, min: 40 },
			{ name: "Sapu Lantai", unit: "pcs", cost: 27000, min: 10 },
			{ name: "Hand Sanitizer 1L", unit: "botol", cost: 45000, min: 20 },
			{ name: "Lap Microfiber", unit: "pcs", cost: 12000, min: 30 },
		],
	},
	{
		name: "Makanan & Minuman",
		prefix: "MNM",
		description: "Konsumsi kantor & pantry",
		supplier: 4,
		products: [
			{ name: "Air Mineral 600ml (dus 24)", unit: "dus", cost: 42000, min: 50 },
			{ name: "Kopi Sachet (isi 30)", unit: "pack", cost: 45000, min: 25 },
			{ name: "Teh Celup (isi 50)", unit: "box", cost: 28000, min: 20 },
			{ name: "Gula Pasir 1kg", unit: "kg", cost: 17500, min: 30 },
			{ name: "Biskuit Kaleng", unit: "kaleng", cost: 65000, min: 15 },
			{ name: "Mie Instan (dus 40)", unit: "dus", cost: 115000, min: 10 },
			{ name: "Susu Kental Manis", unit: "kaleng", cost: 12500, min: 40 },
		],
	},
	{
		name: "Perkakas",
		prefix: "PRK",
		description: "Alat & perkakas teknik",
		supplier: 5,
		products: [
			{ name: "Obeng Set 6 pcs", unit: "set", cost: 75000, min: 8 },
			{ name: "Tang Kombinasi", unit: "pcs", cost: 48000, min: 10 },
			{ name: "Meteran 5m", unit: "pcs", cost: 32000, min: 12 },
			{ name: "Lakban Hitam", unit: "roll", cost: 9000, min: 60 },
			{ name: "Kunci Inggris 10\"", unit: "pcs", cost: 68000, min: 8 },
			{ name: "Bor Listrik", unit: "unit", cost: 450000, min: 3 },
			{ name: "Sarung Tangan Kerja", unit: "pasang", cost: 15000, min: 40 },
		],
	},
	{
		name: "Kemasan",
		prefix: "KMS",
		description: "Bahan kemasan & pengiriman",
		supplier: 2,
		products: [
			{ name: "Kardus 40x30x30", unit: "pcs", cost: 6500, min: 150 },
			{ name: "Bubble Wrap 50m", unit: "roll", cost: 95000, min: 10 },
			{ name: "Lakban Bening 2\"", unit: "roll", cost: 11000, min: 80 },
			{ name: "Stretch Film 50cm", unit: "roll", cost: 85000, min: 12 },
			{ name: "Label Pengiriman A6", unit: "pack", cost: 35000, min: 20 },
			{ name: "Plastik Polymailer", unit: "pack", cost: 42000, min: 25 },
			{ name: "Tali Rafia", unit: "roll", cost: 14000, min: 30 },
		],
	},
	{
		name: "Peralatan Dapur",
		prefix: "DPR",
		description: "Perlengkapan pantry",
		supplier: 7,
		products: [
			{ name: "Gelas Kertas (isi 50)", unit: "pack", cost: 23000, min: 30 },
			{ name: "Sendok Plastik (isi 100)", unit: "pack", cost: 17000, min: 20 },
			{ name: "Piring Kertas (isi 50)", unit: "pack", cost: 26000, min: 20 },
			{ name: "Dispenser Galon", unit: "unit", cost: 350000, min: 2 },
			{ name: "Termos Air 2L", unit: "pcs", cost: 85000, min: 5 },
			{ name: "Spons Cuci Piring", unit: "pack", cost: 9500, min: 30 },
			{ name: "Sabun Cuci Piring 800ml", unit: "botol", cost: 16000, min: 25 },
		],
	},
	{
		name: "Suku Cadang",
		prefix: "SKC",
		description: "Suku cadang mesin & kendaraan operasional",
		supplier: 5,
		products: [
			{ name: "Oli Mesin 1L", unit: "botol", cost: 62000, min: 20 },
			{ name: "Filter Oli", unit: "pcs", cost: 38000, min: 15 },
			{ name: "Busi", unit: "pcs", cost: 22000, min: 25 },
			{ name: "V-Belt A-42", unit: "pcs", cost: 55000, min: 10 },
			{ name: "Bearing 6203", unit: "pcs", cost: 29000, min: 20 },
			{ name: "Sekring 10A (isi 10)", unit: "pack", cost: 18000, min: 15 },
			{ name: "Ban Troli 8\"", unit: "pcs", cost: 75000, min: 8 },
			{ name: "Grease 500g", unit: "kaleng", cost: 48000, min: 10 },
			{ name: "Rantai Hoist 5m", unit: "unit", cost: 520000, min: 2 },
		],
	},
];
