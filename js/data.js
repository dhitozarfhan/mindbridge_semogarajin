/* ==========================================================================
   MindBridge Education — Unified Interconnected Data (js/data.js)
   UXD 1 + UXD 2 + UXD 3 berbagi satu sumber data yang saling terhubung
   Tanggal Acuan: 20 Okt 2026
   ========================================================================== */

window.MB = window.MB || {};

window.MB.REF_DATE = '2026-10-20';
window.MB.PROGRESS_ORDER = [
  'New', 'Open', 'Contacting', 'Connected', 'Pitching', 'Proposal', 'Closed Lost', 'Closed Won'
];
window.MB.INTEREST_OPTIONS = ['Cold Lead', 'Warm Lead', 'Hot Lead'];
window.MB.MEETING_PURPOSES = ['Pitching', 'Proposal', 'Negotiating', 'Closing'];

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

const INITIAL_DB = {
  companies: [
    {
      id: 'comp-1',
      name: 'PT Nusantara Edukasi',
      industry: 'Universitas',
      address: 'Jl. Kaliurang Km 5, Sleman',
      phone: '0274-123456',
      email: 'info@nusantaraedu.id',
      leaderName: 'Dr. Rina Hartono'
    },
    {
      id: 'comp-2',
      name: 'Universitas Cakrawala',
      industry: 'Universitas',
      address: 'Jl. Setiabudi No. 12, Jakarta',
      phone: '021-5550192',
      email: 'kontak@cakrawala.ac.id',
      leaderName: 'Prof. Hendro Kusuma'
    },
    {
      id: 'comp-3',
      name: 'SMK Bina Karya',
      industry: 'Sekolah',
      address: 'Jl. Magelang Km 7, Yogyakarta',
      phone: '0274-889123',
      email: 'admin@smkbinakarya.sch.id',
      leaderName: 'Drs. Bambang Wijaya'
    },
    {
      id: 'comp-4',
      name: 'Yayasan Tunas Bangsa',
      industry: 'Yayasan',
      address: 'Jl. Sudirman No. 45, Semarang',
      phone: '024-771234',
      email: 'halo@tunasbangsa.org',
      leaderName: 'Ratna Sari, M.Pd'
    },
    {
      id: 'comp-5',
      name: 'PT Lentera Ilmu',
      industry: 'Lembaga Pelatihan',
      address: 'Jl. Asia Afrika No. 88, Bandung',
      phone: '022-4208899',
      email: 'kontak@lenterailmu.id',
      leaderName: 'Ir. Rudi Hartono'
    }
  ],

  salespersons: [
    {
      id: 'sp-pradipta',
      name: 'Pradipta',
      tenure: '2 tahun 3 bulan',
      activeLoad: 6,
      pastProspects: [
        { name: 'Sari Wulandari', result: 'Aktif' },
        { name: 'Agus Setiawan', result: 'Aktif' },
        { name: 'Nadia Rahma', result: 'Aktif' },
        { name: 'Fikri Ramadhan', result: 'Aktif' },
        { name: 'Intan Permata', result: 'Aktif' },
        { name: 'Rizky Saputra', result: 'Aktif' },
        { name: 'Hendra Wijaya', result: 'Closed Won' },
        { name: 'Maya Putri', result: 'Closed Won' },
        { name: 'Bayu Kurniawan', result: 'Closed Won' },
        { name: 'Yuni Anggraini', result: 'Closed Won' },
        { name: 'Fajar Nugroho', result: 'Closed Lost' }
      ],
      metrics: {
        month: { won: 4, lost: 1, revenue: 200000000 },
        week:  { won: 1, lost: 0, revenue: 50000000 },
        year:  { won: 14, lost: 3, revenue: 690000000 }
      }
    },
    {
      id: 'sp-aqil',
      name: 'Aqil',
      tenure: '1 tahun 8 bulan',
      activeLoad: 7,
      pastProspects: [
        { name: 'Maya Putri', result: 'Closed Won' },
        { name: 'Sari Wulandari', result: 'Aktif' },
        { name: 'Andi Pratama', result: 'Aktif' },
        { name: 'Lina Marlina', result: 'Closed Lost' }
      ],
      metrics: {
        month: { won: 4, lost: 2, revenue: 150000000 },
        week:  { won: 1, lost: 1, revenue: 45000000 },
        year:  { won: 12, lost: 4, revenue: 480000000 }
      }
    },
    {
      id: 'sp-rina',
      name: 'Rina',
      tenure: '3 tahun',
      activeLoad: 4,
      pastProspects: [
        { name: 'Bayu Kurniawan', result: 'Closed Won' },
        { name: 'Rudi Hartono', result: 'Aktif' }
      ],
      metrics: {
        month: { won: 2, lost: 1, revenue: 80000000 },
        week:  { won: 1, lost: 0, revenue: 40000000 },
        year:  { won: 9, lost: 2, revenue: 360000000 }
      }
    },
    {
      id: 'sp-dewi',
      name: 'Dewi',
      tenure: '10 bulan',
      activeLoad: 3,
      pastProspects: [
        { name: 'Rudi Hartono', result: 'Aktif' },
        { name: 'Dian Permata', result: 'Closed Won' }
      ],
      metrics: {
        month: { won: 2, lost: 1, revenue: 50000000 },
        week:  { won: 0, lost: 0, revenue: 0 },
        year:  { won: 5, lost: 2, revenue: 175000000 }
      }
    },
    {
      id: 'sp-bima',
      name: 'Bima',
      tenure: '2 bulan',
      activeLoad: 0,
      pastProspects: [],
      metrics: {
        month: { won: 0, lost: 0, revenue: 0 },
        week:  { won: 0, lost: 0, revenue: 0 },
        year:  { won: 0, lost: 0, revenue: 0 }
      }
    }
  ],

  prospects: [
    {
      id: 'pros-1',
      companyId: 'comp-1',
      name: 'Budi Santoso',
      roleTitle: 'Kaprodi Informatika',
      phone: '0812-3456-7890',
      email: 'budi@nusantaraedu.id',
      gender: 'Laki-laki',
      hobby: 'Fotografi; kopi hitam',
      photoName: 'budi.jpg',
      interest: 'Hot Lead',
      progress: 'Pitching',
      followUpCategory: 'Hot Lead',
      lastContactText: '1 Okt 2026',
      daysSinceContact: 19,
      lastActivity: '13 Okt 2026, 09:10',
      assigned: ['sp-pradipta', 'sp-aqil'],
      leaderId: 'sp-pradipta',
      active: true,
      dealValue: 50000000,
      relations: [
        { targetId: 'pros-2', targetName: 'Sari Wulandari', targetRole: 'Sekprodi', type: 'Kaprodi-Sekprodi' }
      ],
      history: [
        {
          id: 'h1',
          date: '13 Okt 2026 · 09:10',
          type: 'Perubahan Status',
          summary: 'Connected -> Pitching',
          actor: 'Pradipta (Salesperson)',
          detail: { tanggal: '13 Okt 2026', tujuan: 'Update Tahap', catatan: 'Prospek menyetujui sesi demo kurikulum.', hasil: 'Status berpindah dari Connected ke Pitching.' }
        },
        {
          id: 'h2',
          date: '12 Okt 2026 · 10:30',
          type: 'Notulen Meeting',
          summary: 'Pitching · Tertarik, minta proposal',
          actor: 'Pradipta (Salesperson)',
          detail: { tanggal: '12 Okt 2026', tujuan: 'Pitching', catatan: 'Minta contoh kurikulum.', hasil: 'Tertarik, minta proposal.' }
        },
        {
          id: 'h3',
          date: '10 Okt 2026 · 14:00',
          type: 'Riwayat Komunikasi',
          summary: 'WhatsApp · Konfirmasi jadwal demo',
          actor: 'Aqil (Salesperson)',
          detail: { tanggal: '10 Okt 2026', jalur: 'WhatsApp', topik: 'Konfirmasi jadwal demo produk MindBridge.', hasil: 'Jadwal disepakati 12 Okt pukul 10:30.' }
        },
        {
          id: 'h4',
          date: '09 Okt 2026 · 11:00',
          type: 'Catatan Pribadi',
          summary: 'Preferensi: fotografi dan kopi hitam',
          actor: 'Pradipta (Salesperson)',
          detail: { tanggal: '09 Okt 2026', catatan: 'Suka membahas topik fotografi kampus sebelum masuk presentasi.', hasil: 'Catatan bahan pendekatan.' }
        },
        {
          id: 'h5',
          date: '01 Sep 2026 · 15:00',
          type: 'Riwayat Deal',
          summary: 'Pelatihan Cloud · Rp 50.000.000',
          actor: 'Pradipta (Salesperson)',
          detail: { tanggal: '01 Sep 2026', produk: 'Pelatihan Cloud', nilai: 'Rp 50.000.000', hasil: 'Deal selesai dan berjalan baik.' }
        },
        {
          id: 'h6',
          date: '25 Agu 2026 · 09:00',
          type: 'Pergantian Salesperson',
          summary: 'Pradipta (Leader), Aqil (Anggota)',
          actor: 'Erindhito (Sales Manager)',
          detail: { tanggal: '25 Agu 2026', tim: 'Pradipta (Leader), Aqil (Anggota)', catatan: 'Penugasan awal tim sales.' }
        }
      ]
    },
    {
      id: 'pros-2',
      companyId: 'comp-1',
      name: 'Sari Wulandari',
      roleTitle: 'Sekprodi Informatika',
      phone: '0812-9876-5432',
      email: 'sari@nusantaraedu.id',
      gender: 'Perempuan',
      hobby: 'Membaca jurnal; teh hijau',
      photoName: 'sari.jpg',
      interest: 'Warm Lead',
      progress: 'Connected',
      followUpCategory: 'Customer',
      lastContactText: '10 Agu 2026',
      daysSinceContact: 71,
      lastActivity: '18 Okt 2026, 14:00',
      assigned: ['sp-pradipta', 'sp-aqil'],
      leaderId: 'sp-pradipta',
      active: true,
      dealValue: 45000000,
      relations: [
        { targetId: 'pros-1', targetName: 'Budi Santoso', targetRole: 'Kaprodi Informatika', type: 'Kaprodi-Sekprodi' }
      ],
      history: [
        {
          id: 'hs1',
          date: '18 Okt 2026 · 14:00',
          type: 'Riwayat Komunikasi',
          summary: 'WhatsApp · Konfirmasi jadwal demo',
          actor: 'Aqil (Salesperson)',
          detail: { tanggal: '18 Okt 2026', jalur: 'WhatsApp', topik: 'Konfirmasi demo LMS kampus.', hasil: 'Disepakati 21 Okt 2026.' }
        },
        {
          id: 'hs2',
          date: '14 Okt 2026 · 10:30',
          type: 'Notulen Meeting',
          summary: 'Connected · Tertarik, minta demo',
          actor: 'Pradipta (Salesperson)',
          detail: { tanggal: '14 Okt 2026', tujuan: 'Connected', catatan: 'Menanyakan integrasi LMS kampus.', hasil: 'Tertarik, minta demo lanjutan.' }
        }
      ]
    },
    {
      id: 'pros-3',
      companyId: 'comp-3',
      name: 'Andi Pratama',
      roleTitle: 'Kepala Sekolah',
      phone: '0813-2233-4455',
      email: 'andi@smkbinakarya.sch.id',
      gender: 'Laki-laki',
      hobby: 'Bersepeda',
      photoName: 'andi.jpg',
      interest: 'Cold Lead',
      progress: 'Contacting',
      followUpCategory: 'Loyal Customer',
      lastContactText: '1 Jun 2026',
      daysSinceContact: 141,
      lastActivity: '17 Okt 2026, 10:30',
      assigned: ['sp-aqil'],
      leaderId: 'sp-aqil',
      active: true,
      dealValue: 75000000,
      relations: [],
      history: []
    },
    {
      id: 'pros-4',
      companyId: 'comp-2',
      name: 'Rina Hartono',
      roleTitle: 'Dekan Fakultas Teknik',
      phone: '0811-7788-9900',
      email: 'rina@cakrawala.ac.id',
      gender: 'Perempuan',
      hobby: 'Musik klasik',
      photoName: 'rina.jpg',
      interest: 'Hot Lead',
      progress: 'Proposal',
      followUpCategory: 'Hot Lead',
      lastContactText: '4 Okt 2026',
      daysSinceContact: 16,
      lastActivity: '14 Okt 2026, 11:00',
      assigned: ['sp-pradipta'],
      leaderId: 'sp-pradipta',
      active: true,
      dealValue: 60000000,
      relations: [],
      history: [
        {
          id: 'hr1',
          date: '04 Okt 2026 · 13:15',
          type: 'Notulen Meeting',
          summary: 'Proposal · Menunggu review anggaran rektorat',
          actor: 'Aqil (Salesperson)',
          detail: { tanggal: '04 Okt 2026', tujuan: 'Proposal', catatan: 'Dokumen penawaran sudah dikirim.', hasil: 'Menunggu persetujuan anggaran.' }
        }
      ]
    },
    {
      id: 'pros-5',
      companyId: 'comp-5',
      name: 'Rudi Hartono',
      roleTitle: 'Direktur Akademik',
      phone: '0815-1122-3344',
      email: 'rudi@lenterailmu.id',
      gender: 'Laki-laki',
      hobby: 'Golf',
      photoName: 'rudi.jpg',
      interest: 'Hot Lead',
      progress: 'Proposal',
      followUpCategory: 'Hot Lead',
      lastContactText: '16 Okt 2026',
      daysSinceContact: 4,
      lastActivity: '16 Okt 2026, 09:00',
      assigned: ['sp-rina', 'sp-dewi'],
      leaderId: 'sp-rina',
      active: true,
      dealValue: 55000000,
      relations: [],
      history: [
        {
          id: 'hrd1',
          date: '16 Okt 2026 · 09:00',
          type: 'Perubahan Status',
          summary: 'Pitching -> Proposal',
          actor: 'Rina (Salesperson)',
          detail: { tanggal: '16 Okt 2026', statusLama: 'Pitching', statusBaru: 'Proposal' }
        }
      ]
    },
    {
      id: 'pros-6',
      companyId: 'comp-4',
      name: 'Dewi Lestari',
      roleTitle: 'Ketua Yayasan',
      phone: '0817-8899-0011',
      email: 'dewi@tunasbangsa.org',
      gender: 'Perempuan',
      hobby: 'Menulis',
      photoName: 'dewi.jpg',
      interest: 'Warm Lead',
      progress: 'Open',
      followUpCategory: 'Customer',
      lastContactText: '15 Agu 2026',
      daysSinceContact: 66,
      lastActivity: 'Belum ada aktivitas',
      assigned: [], // Belum di-assign agar Sales Manager bisa meng-assign di LD01!
      leaderId: null,
      active: true,
      dealValue: 40000000,
      relations: [],
      history: []
    }
  ],

  meetings: [
    {
      id: 'm1',
      date: '2026-10-20',
      time: '10:00',
      prospectId: 'pros-1',
      prospectName: 'Budi Santoso',
      place: 'Ruang Rapat Rektorat',
      purpose: 'Pitching',
      participants: ['Pradipta', 'Aqil']
    },
    {
      id: 'm2',
      date: '2026-10-21',
      time: '11:00',
      prospectId: 'pros-2',
      prospectName: 'Sari Wulandari',
      place: 'Zoom Meeting',
      purpose: 'Proposal',
      participants: ['Pradipta']
    },
    {
      id: 'm3',
      date: '2026-10-22',
      time: '10:00',
      prospectId: 'pros-1',
      prospectName: 'Budi Santoso',
      place: 'PT Nusantara Edukasi',
      purpose: 'Negotiating',
      participants: ['Pradipta', 'Aqil']
    },
    {
      id: 'm4',
      date: '2026-10-23',
      time: '14:00',
      prospectId: 'pros-4',
      prospectName: 'Rina Hartono',
      place: 'Kampus Cakrawala',
      purpose: 'Proposal',
      participants: ['Pradipta']
    }
  ],

  otherMeetings: [
    { date: '2026-10-21', time: '11:00', salesperson: 'Aqil' },
    { date: '2026-10-20', time: '14:00', salesperson: 'Rina' }
  ],

  closedWonDeals: [
    { name: 'Hendra Wijaya', salesperson: 'Pradipta', dealValue: 50000000, date: '01 Okt 2026' },
    { name: 'Maya Putri', salesperson: 'Aqil', dealValue: 45000000, date: '05 Okt 2026' },
    { name: 'Bayu Kurniawan', salesperson: 'Pradipta', dealValue: 60000000, date: '10 Okt 2026' }
  ],

  closedLostDeals: [
    { name: 'Fajar Nugroho', salesperson: 'Pradipta', date: '08 Okt 2026' },
    { name: 'Lina Marlina', salesperson: 'Aqil', date: '12 Okt 2026' }
  ]
};

window.MB.db = clone(INITIAL_DB);
