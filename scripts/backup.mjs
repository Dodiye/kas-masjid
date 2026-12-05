// Ekspor seluruh data kas ke satu berkas JSON (format sama dengan menu Pulihkan di aplikasi).
// Login memakai akun bendahara (dari Secret), jadi aturan keamanan database tetap berlaku.
// Tanpa pustaka tambahan, cukup Node 18+.
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';

const { SUPABASE_URL, SUPABASE_KEY, BACKUP_EMAIL, BACKUP_PASSWORD, OUT_DIR = 'backup-out' } = process.env;
const gagal = (m) => { console.error('GAGAL: ' + m); process.exit(1); };
for (const [k, v] of Object.entries({ SUPABASE_URL, SUPABASE_KEY, BACKUP_EMAIL, BACKUP_PASSWORD }))
  if (!v || !v.trim()) gagal(`Secret ${k} belum diisi atau namanya salah (harus persis ${k}).`);

let base;
try { base = new URL(SUPABASE_URL.trim()).origin; } catch { gagal('SUPABASE_URL bukan alamat yang valid.'); }
const key = SUPABASE_KEY.trim();

async function http(url, opt, tries = 3) {
  let last;
  for (let i = 1; i <= tries; i++) {
    try {
      const r = await fetch(url, opt);
      if (r.ok) return r;
      last = `HTTP ${r.status}: ${(await r.text()).slice(0, 300)}`;
      if (r.status < 500 && r.status !== 429) break;
    } catch (e) { last = e.message; }
    await new Promise((s) => setTimeout(s, 5000 * i));
  }
  throw new Error(last);
}

// 1) Login sebagai bendahara
let token;
try {
  const r = await http(`${base}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: BACKUP_EMAIL.trim(), password: BACKUP_PASSWORD }),
  }, 1);
  token = (await r.json()).access_token;
  if (!token) throw new Error('tidak ada token');
} catch (e) { gagal('Login akun backup ditolak (' + e.message + '). Periksa BACKUP_EMAIL dan BACKUP_PASSWORD.'); }

const H = { apikey: key, Authorization: 'Bearer ' + token };

// 2) Ambil tabel per 1000 baris
async function semua(tbl, order) {
  let all = [];
  for (let i = 0; ; i += 1000) {
    const r = await http(`${base}/rest/v1/${tbl}?select=*&order=${order}&limit=1000&offset=${i}`, { headers: H });
    const d = await r.json();
    all = all.concat(d);
    if (d.length < 1000) break;
  }
  return all;
}

let tx, riw, peng;
try {
  tx = await semua('transaksi', 'tanggal.desc,id.asc');
  riw = await semua('riwayat', 'waktu.desc,id.asc').catch((e) => { console.warn('Peringatan: riwayat tidak terbaca (' + e.message + ')'); return []; });
  const p = await http(`${base}/rest/v1/pengaturan?select=*&id=eq.1`, { headers: H });
  peng = (await p.json())[0] || null;
} catch (e) { gagal('Gagal mengambil data: ' + e.message); }

// 3) Susun data
if (!Array.isArray(tx)) gagal('Data transaksi tidak terbaca.');
const tampil = (x) => ({
  id: x.id, t: x.tipe, d: x.tanggal, a: Number(x.nominal), rt: x.rt == null ? '' : x.rt,
  c: x.kategori, n: x.nama, k: x.keterangan || '', an: !!x.anonim, b: x.bukti_path || '',
  o: x.dicatat_oleh || '', ts: x.dibuat_pada || '', u: x.diubah_pada || '', uo: x.diubah_oleh || '',
  dh: x.dihapus_pada || '', dho: x.dihapus_oleh || '',
});
const aktif = tx.filter((x) => !x.dihapus_pada).map(tampil);
const sampah = tx.filter((x) => x.dihapus_pada).map(tampil);

// 4) Jangan menimpa dengan data kosong/menyusut tajam bila sebelumnya ada isinya
const terakhir = `${OUT_DIR}/latest.json`;
if (existsSync(terakhir)) {
  try {
    const prev = JSON.parse(readFileSync(terakhir, 'utf8'));
    const n = (prev.transaksi || []).length + (prev.sampah || []).length;
    if (n > 0 && tx.length === 0) gagal(`Data kosong padahal backup sebelumnya berisi ${n} transaksi. Backup dibatalkan agar tidak menimpa. Periksa akun backup dan database.`);
  } catch { /* berkas lama rusak: abaikan */ }
}

const wita = new Date(Date.now() + 8 * 3600e3).toISOString();
const hasil = {
  aplikasi: 'kas-masjid-nurul-iman', versi: 2, dibuat: new Date().toISOString(), sumber: 'backup-otomatis',
  target: peng ? Number(peng.target) : null,
  transaksi: aktif,   // dipakai menu Pulihkan di aplikasi
  sampah,             // transaksi di tempat sampah (disimpan agar lengkap)
  riwayat: riw,       // jejak perubahan
  mentah: tx,         // salinan baris database apa adanya (untuk pemulihan total)
};
mkdirSync(`${OUT_DIR}/data`, { recursive: true });
const json = JSON.stringify(hasil, null, 1);
const nama = `Backup-Kas-Masjid-${wita.slice(0, 10)}.json`;
writeFileSync(`${OUT_DIR}/data/${nama}`, json);
writeFileSync(terakhir, json);
console.log(`Backup selesai: ${nama} | transaksi aktif ${aktif.length}, sampah ${sampah.length}, riwayat ${riw.length}`);
