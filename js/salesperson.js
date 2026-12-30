/* ==========================================================================
   MindBridge Education — Salesperson Unified Workspace (js/salesperson.js)
   Revisi UCP 2:
   - UXD 1 (S01, S02, S07, S08 — 25 frame)
   - UXD 3 (S03, S04, S05, S06 — 22 frame)
   ========================================================================== */

window.MB = window.MB || {};

(function () {
  const esc = window.MB.esc;
  const setMain = window.MB.setMainContent;

  let expandedHistoryIds = {};
  let selectedMeetingId = null; // tidak ada meeting yang dipilih otomatis

  // Filter & Pagination states
  let followUpQuery = '';
  let companyState = { search: '', industry: '', sort: 'asc', page: 1, pageSize: 20 };
  let prospectState = { search: '', interest: '', progress: '', sort: 'asc', page: 1, pageSize: 20 };
  let newlyAddedProspectIds = {};

  // Helper minggu: Senin–Minggu dari tanggal ISO (YYYY-MM-DD)
  const MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const DAYS_ID = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

  function isoToDate(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function dateToIso(dt) {
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  // Senin dari minggu yang memuat tanggal iso
  function mondayOf(iso) {
    const dt = isoToDate(iso);
    const offset = (dt.getDay() + 6) % 7; // Senin = 0
    dt.setDate(dt.getDate() - offset);
    return dt;
  }

  function buildWeek(mondayDate) {
    const days = [];
    for (let i = 0; i < 7; i++) {
      const dt = new Date(mondayDate);
      dt.setDate(mondayDate.getDate() + i);
      days.push({
        iso: dateToIso(dt),
        label: DAYS_ID[i],
        dateLabel: `${dt.getDate()} ${MONTHS_ID[dt.getMonth()]}`
      });
    }
    const sunday = new Date(mondayDate);
    sunday.setDate(mondayDate.getDate() + 6);
    const y1 = mondayDate.getFullYear();
    const y2 = sunday.getFullYear();
    const first = days[0].dateLabel;
    const last = days[6].dateLabel;
    const label = y1 === y2
      ? `${first}–${last} ${y1}`
      : `${first} ${y1}–${last} ${y2}`;
    return { label, days };
  }

  // Minggu yang sedang ditampilkan di Agenda (Senin)
  let agendaWeekAnchor = null;

  const TIME_SLOTS = [];
  for (let h = 8; h <= 20; h++) {
    const hh = String(h).padStart(2, '0');
    TIME_SLOTS.push(`${hh}:00`);
    if (h < 20) TIME_SLOTS.push(`${hh}:30`);
  }

  function db() {
    return window.MB.db;
  }

  function renderHeader(title, breadcrumbItems, subtitle, rightHtml) {
    const bcHtml = breadcrumbItems && breadcrumbItems.length
      ? `<div class="breadcrumb">${breadcrumbItems.map(b =>
          b.onclick
            ? `<span class="breadcrumb__link" onclick="${b.onclick}">${esc(b.label)}</span>`
            : `<span>${esc(b.label)}</span>`
        ).join(' <span>&rsaquo;</span> ')}</div>`
      : '';
    return `
      <div class="page-header ${rightHtml ? 'page-header--row' : ''}">
        <div>
          <h1 class="page-header__title">${esc(title)}</h1>
          ${subtitle ? `<p class="page-header__subtitle">${esc(subtitle)}</p>` : ''}
          ${bcHtml}
        </div>
        ${rightHtml ? `<div style="display:flex;flex-direction:column;align-items:flex-end;gap:8px;">${rightHtml}</div>` : ''}
      </div>
    `;
  }

  function renderPagination(total, page, pageSize, onPageFnName, label) {
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const cur = Math.min(Math.max(1, page), totalPages);
    const start = total === 0 ? 0 : (cur - 1) * pageSize + 1;
    const end = Math.min(total, cur * pageSize);

    let nums = '';
    for (let i = 1; i <= totalPages; i++) {
      nums += `<button type="button" class="pagination__btn ${i === cur ? 'pagination__btn--active' : ''}" onclick="${onPageFnName}(${i})">${i}</button>`;
    }

    return `
      <div class="pagination">
        <span>${start}&ndash;${end} dari ${total} ${esc(label)} &middot; ${pageSize} per halaman</span>
        <div class="pagination__controls">
          <button type="button" class="pagination__btn" ${cur <= 1 ? 'disabled' : ''} onclick="${onPageFnName}(${cur - 1})">&lsaquo; Sebelumnya</button>
          ${nums}
          <button type="button" class="pagination__btn" ${cur >= totalPages ? 'disabled' : ''} onclick="${onPageFnName}(${cur + 1})">Berikutnya &rsaquo;</button>
        </div>
      </div>
    `;
  }

  function syncClosedMetrics(p, oldProgress, newProgress) {
    if (oldProgress === newProgress) return;
    if (newProgress === 'Closed Won' || newProgress === 'Closed Lost') {
      p.active = false;
      const leader = db().salespersons.find(s => s.id === (p.leaderId || (p.assigned && p.assigned[0])));
      const spName = leader ? leader.name : 'Pradipta';
      if (newProgress === 'Closed Won') {
        const val = p.dealValue || 50000000;
        if (!db().closedWonDeals.find(d => d.name === p.name)) {
          db().closedWonDeals.unshift({ name: p.name, salesperson: spName, dealValue: val, date: '20 Okt 2026' });
        }
        if (leader) {
          leader.metrics.month.won += 1;
          leader.metrics.month.revenue += val;
          leader.metrics.year.won += 1;
          leader.metrics.year.revenue += val;
        }
      } else {
        if (!db().closedLostDeals.find(d => d.name === p.name)) {
          db().closedLostDeals.unshift({ name: p.name, salesperson: spName, date: '20 Okt 2026' });
        }
        if (leader) {
          leader.metrics.month.lost += 1;
          leader.metrics.year.lost += 1;
        }
      }
    } else {
      p.active = true;
    }
  }

  // --------------------------------------------------------------------------
  // S03 · Follow-up (Frame 1–4)
  // --------------------------------------------------------------------------
  function renderFollowup(banner) {
    const baseList = db().prospects
      .filter(p => p.active && p.daysSinceContact > 0 && p.assigned && (p.assigned.includes('sp-pradipta') || p.assigned.includes('sp-aqil')))
      .slice()
      .sort((a, b) => b.daysSinceContact - a.daysSinceContact);

    const q = followUpQuery.trim().toLowerCase();
    const list = q
      ? baseList.filter(p => {
          const comp = db().companies.find(c => c.id === p.companyId);
          return p.name.toLowerCase().includes(q) || (comp && comp.name.toLowerCase().includes(q));
        })
      : baseList;

    const searchHtml = `
      <form id="form-followup-search" class="toolbar" style="margin-bottom:18px;">
        <div class="toolbar__field toolbar__field--grow">
          <label class="toolbar__label" for="fu-search">Cari prospek atau perusahaan</label>
          <input id="fu-search" class="form-control" type="text" value="${esc(followUpQuery)}" placeholder="Masukkan nama prospek atau perusahaan" />
        </div>
        <button class="btn btn--secondary" type="submit">Cari</button>
        ${q ? `<button class="btn btn--secondary" type="button" id="btn-fu-clear">Hapus pencarian</button>` : ''}
      </form>
    `;

    let body = '';
    if (baseList.length === 0) {
      body = `
        <div class="empty-box">
          <div class="empty-box__title">Tidak ada prospek/customer yang perlu di-follow-up saat ini.</div>
          <p style="margin:0 0 16px;">Prospek yang melewati batas waktu tanpa kontak akan muncul di sini.</p>
          <button class="btn btn--secondary" type="button" onclick="MB.salesperson.openMenu('prospek-saya')">Buka Prospek Saya</button>
        </div>
      `;
    } else if (list.length === 0) {
      body = `
        ${searchHtml}
        <div class="empty-box">
          <div class="empty-box__title">Tidak ada hasil untuk "${esc(followUpQuery)}".</div>
          <p style="margin:0;">Coba kata kunci lain atau hapus pencarian untuk kembali ke daftar lengkap.</p>
        </div>
      `;
    } else {
      body = `
        ${searchHtml}
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Nama</th>
                <th>Kategori Follow-up</th>
                <th>Terakhir Dihubungi</th>
                <th>Durasi Tanpa Kontak</th>
                <th>Perusahaan</th>
              </tr>
            </thead>
            <tbody>
              ${list.map(p => {
                const comp = db().companies.find(c => c.id === p.companyId);
                return `
                  <tr class="data-table__row--clickable" onclick="MB.salesperson.openDetailProspek('${p.id}', 'follow-up')">
                    <td><span class="table-link">${esc(p.name)}</span></td>
                    <td><span class="badge ${window.MB.interestBadgeClass(p.followUpCategory)}">${esc(p.followUpCategory)}</span></td>
                    <td>${esc(p.lastContactText)}</td>
                    <td><strong>${p.daysSinceContact} hari</strong></td>
                    <td>${esc(comp ? comp.name : '-')}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `;
    }

    setMain(`
      ${renderHeader('Follow-up', null, 'Hot Lead: 2 minggu · Customer: 2 bulan · Loyal Customer: 4 bulan tanpa kontak')}
      ${banner ? `<div class="banner banner--${banner.type}">${esc(banner.text)}</div>` : ''}
      ${body}
    `, 'follow-up');

    const form = document.getElementById('form-followup-search');
    if (form) {
      form.addEventListener('submit', (ev) => {
        ev.preventDefault();
        followUpQuery = document.getElementById('fu-search').value;
        renderFollowup();
      });
    }
    const clearBtn = document.getElementById('btn-fu-clear');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        followUpQuery = '';
        renderFollowup();
      });
    }
  }

  // --------------------------------------------------------------------------
  // S02 · Prospek Saya (Frame 10–11)
  // --------------------------------------------------------------------------
  function renderProspekSaya() {
    const baseAssigned = db().prospects.filter(p =>
      p.assigned && (p.assigned.includes('sp-pradipta') || p.assigned.includes('sp-aqil'))
    );

    if (baseAssigned.length === 0) {
      setMain(`
        ${renderHeader('Prospek Saya', null, 'Prospek yang di-assign kepadamu.')}
        <div class="empty-box">
          <div class="empty-box__title">Belum ada prospek yang di-assign kepadamu.</div>
          <p style="margin:0;">Prospek yang ditugaskan oleh Sales Manager akan muncul di sini.</p>
        </div>
      `, 'prospek-saya');
      return;
    }

    const q = prospectState.search.trim().toLowerCase();
    let filtered = baseAssigned.filter(p => {
      const comp = db().companies.find(c => c.id === p.companyId);
      const matchQ = !q || p.name.toLowerCase().includes(q) || (comp && comp.name.toLowerCase().includes(q));
      const matchInt = !prospectState.interest || p.interest === prospectState.interest;
      const matchProg = !prospectState.progress || p.progress === prospectState.progress;
      return matchQ && matchInt && matchProg;
    });

    filtered.sort((a, b) => prospectState.sort === 'asc'
      ? a.name.localeCompare(b.name)
      : b.name.localeCompare(a.name));

    const startIdx = (prospectState.page - 1) * prospectState.pageSize;
    const paged = filtered.slice(startIdx, startIdx + prospectState.pageSize);

    setMain(`
      ${renderHeader('Prospek Saya', null, 'Prospek yang di-assign kepadamu.')}
      <div class="toolbar">
        <div class="toolbar__field toolbar__field--grow">
          <input id="ps-search" class="form-control" type="text" value="${esc(prospectState.search)}" placeholder="Cari nama prospek atau perusahaan..." />
        </div>
        <div class="toolbar__field">
          <select id="ps-interest" class="form-select">
            <option value="">Semua interest</option>
            ${window.MB.INTEREST_OPTIONS.map(o => `<option value="${o}" ${prospectState.interest === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}
          </select>
        </div>
        <div class="toolbar__field">
          <select id="ps-progress" class="form-select">
            <option value="">Semua progress</option>
            ${window.MB.PROGRESS_ORDER.map(o => `<option value="${o}" ${prospectState.progress === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}
          </select>
        </div>
        <div class="toolbar__field" style="min-width:140px;">
          <select id="ps-sort" class="form-select">
            <option value="asc" ${prospectState.sort === 'asc' ? 'selected' : ''}>Nama: A–Z</option>
            <option value="desc" ${prospectState.sort === 'desc' ? 'selected' : ''}>Nama: Z–A</option>
          </select>
        </div>
      </div>

      ${paged.length === 0
        ? `<div class="empty-box"><div class="empty-box__title">Tidak ada prospek yang sesuai dengan filter.</div></div>`
        : `
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Nama Prospek</th>
                  <th>Perusahaan</th>
                  <th>Status Interest</th>
                  <th>Status Progress</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                ${paged.map(p => {
                  const comp = db().companies.find(c => c.id === p.companyId);
                  return `
                    <tr>
                      <td>
                        <div style="display:flex;align-items:center;gap:10px;">
                          ${window.MB.renderAvatar(p, 'avatar--sm')}
                          <strong>${esc(p.name)}</strong>
                        </div>
                      </td>
                      <td>${esc(comp ? comp.name : '-')}</td>
                      <td><span class="badge ${window.MB.interestBadgeClass(p.interest)}">${esc(p.interest)}</span></td>
                      <td><span class="badge ${window.MB.progressBadgeClass(p.progress)}">${esc(p.progress)}</span></td>
                      <td><span class="table-link" style="font-size:13px;" onclick="MB.salesperson.openDetailProspek('${p.id}', 'prospek-saya')">Lihat detail &rsaquo;</span></td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
          <p class="form-helper" style="margin-bottom:14px;">Klik Lihat detail untuk membaca profil dan riwayat prospek.</p>
          ${renderPagination(filtered.length, prospectState.page, prospectState.pageSize, 'MB.salesperson._psPage', 'prospek')}
        `}
    `, 'prospek-saya');

    document.getElementById('ps-search').addEventListener('input', (e) => { prospectState.search = e.target.value; prospectState.page = 1; renderProspekSaya(); });
    document.getElementById('ps-interest').addEventListener('change', (e) => { prospectState.interest = e.target.value; prospectState.page = 1; renderProspekSaya(); });
    document.getElementById('ps-progress').addEventListener('change', (e) => { prospectState.progress = e.target.value; prospectState.page = 1; renderProspekSaya(); });
    document.getElementById('ps-sort').addEventListener('change', (e) => { prospectState.sort = e.target.value; renderProspekSaya(); });
    window.MB.salesperson._psPage = (pg) => { prospectState.page = pg; renderProspekSaya(); };
  }

  // --------------------------------------------------------------------------
  // S02 · Detail Prospek Hub (Frame 12–14, 24–25)
  // --------------------------------------------------------------------------
  function openDetailProspek(prospectId, sourceMenu, toastMsg) {
    const p = db().prospects.find(x => x.id === prospectId);
    if (!p) return renderProspekSaya();

    const comp = db().companies.find(c => c.id === p.companyId);
    const activeMenu = sourceMenu || 'prospek-saya';
    const parentLabel = activeMenu === 'perusahaan' ? 'Perusahaan'
      : activeMenu === 'follow-up' ? 'Follow-up'
      : activeMenu === 'agenda' ? 'Agenda'
      : 'Prospek Saya';

    const trailSteps = window.MB.PROGRESS_ORDER;
    const teamText = window.MB.formatTeamRole(p);

    const historyHtml = (!p.history || p.history.length === 0)
      ? '<p class="form-helper" style="font-size:14px;">Riwayat masih kosong.</p>'
      : `<div class="timeline">
          ${p.history.map(h => {
            const isOpen = !!expandedHistoryIds[h.id];
            const d = h.detail || {};
            return `
              <div class="timeline__item">
                <div class="timeline__meta">
                  <span>${esc(h.date)}</span>
                  <span class="badge badge--prog-neutral">${esc(h.type)}</span>
                </div>
                <div class="timeline__title">${esc(h.summary)}</div>
                <div class="timeline__actor">Pelaku: ${esc(h.actor)}</div>
                ${isOpen ? `
                  <div class="timeline__detail">
                    ${Object.keys(d).map(k => `<div><strong>${esc(k.charAt(0).toUpperCase() + k.slice(1))}:</strong> ${esc(d[k])}</div>`).join('')}
                  </div>
                ` : ''}
                <button type="button" class="btn--link" onclick="MB.salesperson.toggleHistory('${p.id}', '${h.id}', '${activeMenu}')">
                  ${isOpen ? '&#9662; Tutup Isi Lengkap' : '&#9656; Lihat Isi Lengkap'}
                </button>
              </div>
            `;
          }).join('')}
        </div>`;

    const relationsHtml = (!p.relations || p.relations.length === 0)
      ? '<p class="form-helper" style="margin-bottom:10px;">Belum ada relasi tercatat.</p>'
      : p.relations.map(r => `
          <div style="margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid var(--color-border-soft);">
            <div><strong style="color:var(--color-primary-700);">${esc(r.targetName)} (${esc(r.targetRole)})</strong></div>
            <div class="form-helper" style="margin-top:2px;">Hubungan: ${esc(r.type)}</div>
          </div>
        `).join('');

    const rightHeader = toastMsg
      ? `<div class="toast-banner">&#10003; ${esc(toastMsg)}</div>`
      : '';

    setMain(`
      ${renderHeader('Detail Prospek', [
        { label: parentLabel, onclick: `MB.salesperson.openMenu('${activeMenu}')` },
        { label: p.name }
      ], null, rightHeader)}

      <div class="card">
        <div style="display:flex;align-items:center;gap:16px;margin-bottom:16px;">
          ${window.MB.renderAvatar(p, 'avatar--lg')}
          <div>
            <h2 style="margin:0;font-size:20px;">${esc(p.name)}</h2>
            <div style="color:var(--color-text-secondary);margin:3px 0 8px;">${esc(p.roleTitle)}, ${esc(comp ? comp.name : '-')}</div>
            <div class="btn-group" style="gap:8px;">
              <span class="badge ${window.MB.interestBadgeClass(p.interest)}">${esc(p.interest)}</span>
              <span class="badge ${window.MB.progressBadgeClass(p.progress)}">${esc(p.progress)}</span>
              <span class="form-helper" style="margin:0;">Peran: ${esc(teamText)}</span>
            </div>
          </div>
        </div>
        <div class="btn-group">
          <button class="btn btn--secondary btn--sm" type="button" onclick="MB.salesperson.openCatatHasil('${p.id}', null, '${activeMenu}')">Catat Hasil Pertemuan</button>
          <button class="btn btn--primary btn--sm" type="button" onclick="MB.salesperson.openJadwalkanMeeting('${p.id}', '${activeMenu}')">Jadwalkan Meeting</button>
          <button class="btn btn--secondary btn--sm" type="button" onclick="MB.salesperson.openUbahProspek('${p.id}', '${activeMenu}')">Ubah Data Prospek</button>
        </div>
      </div>

      <div class="hub-grid">
        <div>
          <div class="card">
            <h3 class="card__title">Klasifikasi Prospek</h3>
            <div class="form-helper" style="margin-top:0;">Status Interest</div>
            <div style="margin:4px 0 12px;"><strong>${esc(p.interest)}</strong></div>
            <div class="form-helper">Status Progress</div>
            <div class="progress-trail" style="margin-top:6px;">
              ${trailSteps.map(st => `<span class="${st === p.progress ? 'progress-trail__step--current' : ''}">${esc(st)}</span>`).join(' &rsaquo; ')}
            </div>
          </div>

          <div class="card">
            <h3 class="card__title">Informasi Kontak</h3>
            <div style="margin-bottom:8px;"><span class="form-helper" style="display:block;margin:0;">Email</span><strong>${esc(p.email)}</strong></div>
            <div style="margin-bottom:8px;"><span class="form-helper" style="display:block;margin:0;">No. Telp</span><strong>${esc(p.phone)}</strong></div>
            <div style="margin-bottom:8px;"><span class="form-helper" style="display:block;margin:0;">Hobby/Preferensi</span><strong>${esc(p.hobby || '-')}</strong></div>
            <div><span class="form-helper" style="display:block;margin:0;">Jenis Kelamin</span><strong>${esc(p.gender)}</strong></div>
          </div>

          <div class="card">
            <h3 class="card__title">Relasi Antar Prospek</h3>
            ${relationsHtml}
            <button class="btn btn--primary btn--sm" type="button" onclick="MB.salesperson.openTambahRelasi('${p.id}', '${activeMenu}')">+ Tambah Relasi</button>
          </div>
        </div>

        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:12px;">
            <h3 class="card__title" style="margin:0;">Riwayat Prospek</h3>
            <span class="form-helper" style="margin:0;">Terbaru &rarr; terlama</span>
          </div>
          ${historyHtml}
        </div>
      </div>
    `, activeMenu);
  }

  // Nama hanya boleh huruf, spasi, titik, koma, apostrof, dan tanda hubung
  const NAME_PATTERN = /^(?=.*\p{L})[\p{L}\p{M} .,'’-]+$/u;
  const NAME_ERROR = 'Nama hanya boleh berisi huruf, spasi, dan tanda . , \' -';

  function blockNameSymbols(id) {
    const input = document.getElementById(id);
    input.addEventListener('input', function () {
      const clean = (text) => text.replace(/[^\p{L}\p{M} .,'’-]/gu, '');
      const value = clean(this.value);
      if (value === this.value) return;
      const caret = clean(this.value.slice(0, this.selectionStart)).length;
      this.value = value;
      this.setSelectionRange(caret, caret);
    });
  }

  // Tahap yang dilewati. Closed Lost wajar dari tahap mana pun.
  function skippedStages(from, to) {
    const stages = ['New', 'Open', 'Contacting', 'Connected', 'Pitching', 'Proposal', 'Closed Won'];
    if (from === 'Closed Lost') return to === 'Closed Won' ? ['Proposal'] : [];
    const a = stages.indexOf(from);
    const b = stages.indexOf(to);
    return a === -1 || b === -1 ? [] : stages.slice(a + 1, b);
  }

  function confirmStatusJump(from, to, onConfirm) {
    window.MB.showModal(
      'Konfirmasi Status Progress',
      `<div style="font-size:16px;font-weight:700;color:var(--color-text-primary);margin-bottom:8px;">${esc(from)} &rarr; ${esc(to)}</div>
       <p style="margin:0;">Perubahan ini melewati tahap ${esc(skippedStages(from, to).join(', '))}. Status belum disimpan. Apakah Anda ingin melanjutkan?</p>`,
      `
        <button type="button" class="btn btn--secondary" id="modal-back-form">Kembali ke Form</button>
        <button type="button" class="btn btn--primary" id="modal-confirm-jump">Lanjutkan Simpan</button>
      `
    );
    document.getElementById('modal-back-form').addEventListener('click', () => window.MB.closeModal());
    document.getElementById('modal-confirm-jump').addEventListener('click', () => {
      window.MB.closeModal();
      onConfirm();
    });
  }

  function toggleHistory(prospectId, historyId, sourceMenu) {
    expandedHistoryIds[historyId] = !expandedHistoryIds[historyId];
    const scrollY = window.scrollY; // render ulang menggulir ke atas, jadi posisi disimpan
    openDetailProspek(prospectId, sourceMenu);
    window.scrollTo({ top: scrollY, behavior: 'instant' });
  }

  // --------------------------------------------------------------------------
  // S01 · Daftar Perusahaan (Frame 1)
  // --------------------------------------------------------------------------
  function renderListPerusahaan() {
    const allCompanies = db().companies;
    const industries = Array.from(new Set(allCompanies.map(c => c.industry)));
    const q = companyState.search.trim().toLowerCase();

    let filtered = allCompanies.filter(c => {
      const matchQ = !q || c.name.toLowerCase().includes(q);
      const matchInd = !companyState.industry || c.industry === companyState.industry;
      return matchQ && matchInd;
    });
    filtered.sort((a, b) => companyState.sort === 'asc'
      ? a.name.localeCompare(b.name)
      : b.name.localeCompare(a.name));

    const startIdx = (companyState.page - 1) * companyState.pageSize;
    const paged = filtered.slice(startIdx, startIdx + companyState.pageSize);

    setMain(`
      ${renderHeader('List Perusahaan', null, 'Kelola perusahaan dan prospek terkait.')}
      <div style="margin-bottom:16px;">
        <button class="btn btn--primary" type="button" onclick="MB.salesperson.openTambahPerusahaan()">Tambah Perusahaan Baru</button>
      </div>
      <div class="toolbar">
        <div class="toolbar__field toolbar__field--grow">
          <input id="comp-search" class="form-control" type="text" value="${esc(companyState.search)}" placeholder="Cari nama perusahaan..." />
        </div>
        <div class="toolbar__field">
          <select id="comp-ind-filter" class="form-select">
            <option value="">Semua bidang</option>
            ${industries.map(ind => `<option value="${esc(ind)}" ${companyState.industry === ind ? 'selected' : ''}>${esc(ind)}</option>`).join('')}
          </select>
        </div>
        <div class="toolbar__field" style="min-width:140px;">
          <select id="comp-sort" class="form-select">
            <option value="asc" ${companyState.sort === 'asc' ? 'selected' : ''}>Nama: A–Z</option>
            <option value="desc" ${companyState.sort === 'desc' ? 'selected' : ''}>Nama: Z–A</option>
          </select>
        </div>
      </div>
      <p class="form-helper" style="margin-bottom:12px;">Pilih Lihat detail untuk membuka profil perusahaan dan daftar prospeknya.</p>

      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Nama Perusahaan</th>
              <th>Bidang/Jenis</th>
              <th>Alamat</th>
              <th>No. Telepon</th>
              <th>Email</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${paged.map(c => `
              <tr>
                <td><strong>${esc(c.name)}</strong></td>
                <td>${esc(c.industry)}</td>
                <td class="muted-cell">${esc(c.address || '—')}</td>
                <td class="muted-cell">${esc(c.phone || '—')}</td>
                <td class="muted-cell">${esc(c.email || '—')}</td>
                <td><span class="table-link" style="font-size:13px;" onclick="MB.salesperson.openDetailPerusahaan('${c.id}')">Lihat detail &rsaquo;</span></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      ${renderPagination(filtered.length, companyState.page, companyState.pageSize, 'MB.salesperson._compPage', 'perusahaan')}
    `, 'perusahaan');

    document.getElementById('comp-search').addEventListener('input', (e) => { companyState.search = e.target.value; companyState.page = 1; renderListPerusahaan(); });
    document.getElementById('comp-ind-filter').addEventListener('change', (e) => { companyState.industry = e.target.value; companyState.page = 1; renderListPerusahaan(); });
    document.getElementById('comp-sort').addEventListener('change', (e) => { companyState.sort = e.target.value; renderListPerusahaan(); });
    window.MB.salesperson._compPage = (pg) => { companyState.page = pg; renderListPerusahaan(); };
  }

  // --------------------------------------------------------------------------
  // S01 · Tambah Perusahaan (Frame 2–4)
  // --------------------------------------------------------------------------
  function openTambahPerusahaan(formValues, errors, bannerMsg) {
    const v = formValues || { name: '', address: '', phone: '', email: '', leaderName: '', industry: '' };
    const e = errors || {};
    const industryOpts = ['Universitas', 'Sekolah', 'Yayasan', 'Lembaga Pelatihan', 'Lainnya'];

    setMain(`
      ${renderHeader('Tambah Perusahaan Baru', [
        { label: 'Perusahaan', onclick: 'MB.salesperson.openMenu("perusahaan")' },
        { label: 'Tambah Perusahaan Baru' }
      ])}
      ${bannerMsg ? `<div class="banner banner--warning">${esc(bannerMsg)}</div>` : ''}
      <div class="card form-card">
        <form id="form-tambah-perusahaan" novalidate>
          <div class="form-group">
            <label class="form-label" for="comp-name">Nama Perusahaan <span class="form-label__req">*</span></label>
            <input id="comp-name" class="form-control ${e.name ? 'form-control--error' : ''}" type="text" value="${esc(v.name)}" placeholder="Masukkan nama perusahaan" />
            ${e.name ? `<div class="form-error">${esc(e.name)}</div>` : ''}
          </div>
          <div class="form-group">
            <label class="form-label" for="comp-address">Alamat <span class="form-label__req">*</span></label>
            <textarea id="comp-address" class="form-textarea ${e.address ? 'form-control--error' : ''}" rows="2" placeholder="Masukkan alamat lengkap">${esc(v.address)}</textarea>
            ${e.address ? `<div class="form-error">${esc(e.address)}</div>` : ''}
          </div>
          <div class="form-group">
            <label class="form-label" for="comp-phone">No. Telp <span class="form-label__req">*</span></label>
            <input id="comp-phone" class="form-control ${e.phone ? 'form-control--error' : ''}" type="text" value="${esc(v.phone)}" placeholder="Masukkan nomor telepon" />
            ${e.phone ? `<div class="form-error">${esc(e.phone)}</div>` : '<div class="form-helper">Gunakan angka dan kode wilayah, contoh 0274-123456.</div>'}
          </div>
          <div class="form-group">
            <label class="form-label" for="comp-email">Email <span class="form-label__req">*</span></label>
            <input id="comp-email" class="form-control ${e.email ? 'form-control--error' : ''}" type="email" value="${esc(v.email)}" placeholder="Masukkan email perusahaan" />
            ${e.email ? `<div class="form-error">${esc(e.email)}</div>` : '<div class="form-helper">Gunakan format nama@domain, contoh info@nusantaraedu.id.</div>'}
          </div>
          <div class="form-group">
            <label class="form-label" for="comp-leader">Nama Pimpinan</label>
            <input id="comp-leader" class="form-control" type="text" value="${esc(v.leaderName)}" placeholder="Masukkan nama pimpinan" />
          </div>
          <div class="form-group">
            <label class="form-label" for="comp-industry">Bidang/Jenis Perusahaan</label>
            <select id="comp-industry" class="form-select" style="display:${v.industry === 'Lainnya' ? 'none' : 'block'};">
              <option value="">Pilih bidang/jenis perusahaan</option>
              ${industryOpts.map(o => `<option value="${o}" ${v.industry === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}
            </select>
            <div id="comp-industry-custom-wrap" style="display:${v.industry === 'Lainnya' ? 'block' : 'none'};">
              <input id="comp-industry-custom" class="form-control ${e.customIndustry ? 'form-control--error' : ''}" type="text" value="${esc(v.customIndustry || '')}" placeholder="Ketik bidang/jenis perusahaan" aria-label="Bidang/Jenis Perusahaan" />
              ${e.customIndustry ? `<div class="form-error">${esc(e.customIndustry)}</div>` : ''}
              <button type="button" class="btn--link" id="comp-industry-back">Pilih dari daftar</button>
            </div>
          </div>
          <div class="btn-group" style="margin-top:20px;">
            <button class="btn btn--primary" type="submit">Simpan</button>
            <button class="btn btn--secondary" type="button" onclick="MB.salesperson.openMenu('perusahaan')">Batal</button>
          </div>
          <p class="form-helper">Isian tetap tersimpan di form jika penyimpanan gagal.</p>
        </form>
      </div>
    `, 'perusahaan');

    const industrySel = document.getElementById('comp-industry');
    const industryWrap = document.getElementById('comp-industry-custom-wrap');
    const industryInput = document.getElementById('comp-industry-custom');
    industrySel.addEventListener('change', function () {
      if (this.value !== 'Lainnya') return;
      industrySel.style.display = 'none';
      industryWrap.style.display = 'block';
      industryInput.focus();
    });
    document.getElementById('comp-industry-back').addEventListener('click', () => {
      industrySel.value = '';
      industryInput.value = '';
      industrySel.style.display = 'block';
      industryWrap.style.display = 'none';
      industrySel.focus();
    });

    document.getElementById('form-tambah-perusahaan').addEventListener('submit', function (ev) {
      ev.preventDefault();
      const vals = {
        name: document.getElementById('comp-name').value.trim(),
        address: document.getElementById('comp-address').value.trim(),
        phone: document.getElementById('comp-phone').value.trim(),
        email: document.getElementById('comp-email').value.trim(),
        leaderName: document.getElementById('comp-leader').value.trim(),
        industry: document.getElementById('comp-industry').value || 'Lainnya',
        customIndustry: document.getElementById('comp-industry-custom').value.trim()
      };
      const errs = {};
      if (!vals.name) errs.name = 'Nama perusahaan wajib diisi.';
      if (!vals.address) errs.address = 'Alamat wajib diisi.';
      if (!vals.phone || !/^[0-9+\-\s]{6,20}$/.test(vals.phone)) errs.phone = 'Format No. Telp tidak valid. Contoh: 0274-123456.';
      if (!vals.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(vals.email)) errs.email = 'Format email salah. Contoh: info@nusantaraedu.id.';

      const isOtherIndustry = industrySel.value === 'Lainnya';
      if (isOtherIndustry && !vals.customIndustry) errs.customIndustry = 'Bidang/jenis perusahaan wajib diisi.';

      const dup = db().companies.find(c =>
        vals.name && vals.email &&
        c.name.toLowerCase() === vals.name.toLowerCase() &&
        c.email.toLowerCase() === vals.email.toLowerCase()
      );

      if (Object.keys(errs).length > 0 || dup) {
        const msg = dup
          ? 'Periksa isian. ' + (errs.address ? 'Alamat wajib diisi; ' : '') + 'nama dan email sudah terdaftar. Data belum disimpan.'
          : 'Periksa isian yang bermasalah. Data belum disimpan.';
        return openTambahPerusahaan(vals, errs, msg);
      }

      const { customIndustry, ...data } = vals;
      if (isOtherIndustry) data.industry = customIndustry;
      const newComp = { id: 'comp-' + Date.now(), ...data };
      db().companies.push(newComp);
      openDetailPerusahaan(newComp.id, 'Perusahaan berhasil disimpan.');
    });
  }

  // --------------------------------------------------------------------------
  // S01 · Detail Perusahaan (Frame 5, 6, 9)
  // --------------------------------------------------------------------------
  function openDetailPerusahaan(companyId, toastMsg) {
    const comp = db().companies.find(c => c.id === companyId);
    if (!comp) return renderListPerusahaan();
    const prospects = db().prospects.filter(p => p.companyId === comp.id);

    const prospectSection = prospects.length === 0
      ? `<div class="empty-box" style="padding:28px;"><div class="empty-box__title" style="margin-bottom:0;">Belum ada prospek untuk perusahaan ini.</div></div>`
      : `
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Nama</th><th>Posisi/Jabatan</th></tr></thead>
            <tbody>
              ${prospects.map(p => `
                <tr class="data-table__row--clickable" onclick="MB.salesperson.openDetailProspek('${p.id}', 'perusahaan')">
                  <td>
                    <div style="display:flex;align-items:center;gap:10px;">
                      ${window.MB.renderAvatar(p, 'avatar--sm')}
                      <span class="table-link">${esc(p.name)}</span>
                      ${newlyAddedProspectIds[p.id] ? '<span class="badge badge--new">Baru</span>' : ''}
                    </div>
                  </td>
                  <td>${esc(p.roleTitle)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
        <p class="form-helper">Pilih prospek untuk membaca detail dan riwayat penanganan.</p>
      `;

    const rightHeader = `
      ${toastMsg ? `<div class="toast-banner">&#10003; ${esc(toastMsg)}</div>` : ''}
      <button class="btn btn--secondary btn--sm" type="button" onclick="MB.salesperson.openMenu('perusahaan')">&larr; Kembali ke Daftar Perusahaan</button>
    `;

    setMain(`
      ${renderHeader('Detail Perusahaan', [
        { label: 'Perusahaan', onclick: 'MB.salesperson.openMenu("perusahaan")' },
        { label: comp.name }
      ], null, rightHeader)}
      <div class="card">
        <h2 style="margin:0 0 14px; font-size:18px;">${esc(comp.name)}</h2>
        <div class="form-row-2" style="gap:16px;">
          <div>
            <div style="margin-bottom:10px;"><span class="form-helper" style="display:block;margin:0;">Alamat</span><strong>${esc(comp.address)}</strong></div>
            <div style="margin-bottom:10px;"><span class="form-helper" style="display:block;margin:0;">No. Telp</span><strong>${esc(comp.phone)}</strong></div>
            <div><span class="form-helper" style="display:block;margin:0;">Email</span><strong>${esc(comp.email)}</strong></div>
          </div>
          <div>
            <div style="margin-bottom:10px;"><span class="form-helper" style="display:block;margin:0;">Nama Pimpinan</span><strong>${esc(comp.leaderName || '-')}</strong></div>
            <div><span class="form-helper" style="display:block;margin:0;">Bidang/Jenis Perusahaan</span><strong>${esc(comp.industry)}</strong></div>
          </div>
        </div>
      </div>
      <h3 style="margin:20px 0 10px; font-size:16px;">Prospek Perusahaan</h3>
      <div style="margin-bottom:14px;">
        <button class="btn btn--primary" type="button" onclick="MB.salesperson.openTambahProspek('${comp.id}')">Tambah Prospek</button>
      </div>
      ${prospectSection}
    `, 'perusahaan');
  }

  // --------------------------------------------------------------------------
  // S01 · Tambah Prospek (Frame 7–9)
  // --------------------------------------------------------------------------
  function openTambahProspek(companyId, formValues, errors) {
    const comp = db().companies.find(c => c.id === companyId);
    if (!comp) return;
    const v = formValues || { name: '', roleTitle: '', phone: '', email: '', gender: 'Laki-laki', hobby: '', photoName: '', photoDataUrl: '', photoValid: true };
    const e = errors || {};

    const rightHeader = `<button class="btn btn--secondary btn--sm" type="button" onclick="MB.salesperson.openDetailPerusahaan('${comp.id}')">&larr; Kembali ke Detail Perusahaan</button>`;

    setMain(`
      ${renderHeader('Tambah Prospek Baru', [
        { label: 'Perusahaan', onclick: 'MB.salesperson.openMenu("perusahaan")' },
        { label: comp.name, onclick: `MB.salesperson.openDetailPerusahaan('${comp.id}')` },
        { label: 'Tambah Prospek' }
      ], null, rightHeader)}
      <div class="card form-card">
        <form id="form-tambah-prospek" novalidate>
          <div class="form-group">
            <label class="form-label" for="pros-name">Nama Prospek <span class="form-label__req">*</span></label>
            <input id="pros-name" class="form-control ${e.name ? 'form-control--error' : ''}" type="text" value="${esc(v.name)}" placeholder="Masukkan nama prospek" />
            ${e.name ? `<div class="form-error">${esc(e.name)}</div>` : ''}
          </div>
          <div class="form-group">
            <label class="form-label" for="pros-role">Posisi/Jabatan <span class="form-label__req">*</span></label>
            <input id="pros-role" class="form-control ${e.roleTitle ? 'form-control--error' : ''}" type="text" value="${esc(v.roleTitle)}" placeholder="Masukkan posisi/jabatan" />
            ${e.roleTitle ? `<div class="form-error">${esc(e.roleTitle)}</div>` : ''}
          </div>
          <div class="form-group">
            <label class="form-label" for="pros-phone">No. Telp <span class="form-label__req">*</span></label>
            <input id="pros-phone" class="form-control ${e.phone ? 'form-control--error' : ''}" type="text" value="${esc(v.phone)}" placeholder="Masukkan nomor telepon" />
            ${e.phone ? `<div class="form-error">${esc(e.phone)}</div>` : '<div class="form-helper">Gunakan angka, contoh 0812-3456-7890.</div>'}
          </div>
          <div class="form-group">
            <label class="form-label" for="pros-email">Email <span class="form-label__req">*</span></label>
            <input id="pros-email" class="form-control ${e.email ? 'form-control--error' : ''}" type="email" value="${esc(v.email)}" placeholder="Masukkan email prospek" />
            ${e.email ? `<div class="form-error">${esc(e.email)}</div>` : '<div class="form-helper">Gunakan format nama@domain, contoh budi@nusantaraedu.id.</div>'}
          </div>

          <div class="form-group">
            <label class="form-label">Foto Prospek</label>
            <div style="display:flex; align-items:center; gap:14px;">
              <div class="avatar avatar--lg" id="pros-photo-preview">${v.photoDataUrl ? `<img src="${v.photoDataUrl}" alt="Preview Foto" />` : '+'}</div>
              <div>
                <div class="btn-group" style="gap:8px;">
                  <label class="btn btn--secondary btn--sm" style="cursor:pointer;">
                    Unggah Foto
                    <input id="pros-photo-input" type="file" accept=".jpg,.jpeg,.png,image/jpeg,image/png" style="display:none;" />
                  </label>
                  <button type="button" class="btn btn--secondary btn--sm" id="pros-photo-clear" style="display:${v.photoDataUrl ? 'inline-flex' : 'none'};">Hapus Foto</button>
                </div>
                <div class="form-helper">JPG/PNG, maks 2 MB. <span id="pros-photo-filename">${v.photoName ? 'File: ' + esc(v.photoName) : ''}</span></div>
                <div class="form-error" id="pros-photo-error" style="display:${e.photo ? 'block' : 'none'};">${esc(e.photo || '')}</div>
              </div>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Jenis Kelamin</label>
            <div class="btn-group">
              <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;">
                <input type="radio" name="pros-gender" value="Laki-laki" ${v.gender === 'Laki-laki' ? 'checked' : ''} /> Laki-laki
              </label>
              <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;">
                <input type="radio" name="pros-gender" value="Perempuan" ${v.gender === 'Perempuan' ? 'checked' : ''} /> Perempuan
              </label>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label" for="pros-hobby">Hobby/Preferensi</label>
            <input id="pros-hobby" class="form-control" type="text" value="${esc(v.hobby)}" placeholder="Contoh: fotografi, kopi hitam (opsional)" />
          </div>
          <div class="btn-group" style="margin-top:20px;">
            <button class="btn btn--primary" type="submit">Simpan Prospek</button>
            <button class="btn btn--secondary" type="button" onclick="MB.salesperson.openDetailPerusahaan('${comp.id}')">Batal</button>
          </div>
          <p class="form-helper">Isian tetap tersimpan di form jika penyimpanan gagal.</p>
        </form>
      </div>
    `, 'perusahaan');

    let photoState = { name: v.photoName || '', dataUrl: v.photoDataUrl || '', valid: v.photoValid !== false };
    const previewEl = document.getElementById('pros-photo-preview');
    const filenameEl = document.getElementById('pros-photo-filename');
    const errEl = document.getElementById('pros-photo-error');
    const clearPhotoBtn = document.getElementById('pros-photo-clear');

    document.getElementById('pros-photo-input').addEventListener('change', function () {
      const f = this.files[0];
      if (!f) return;
      const extOk = /\.(jpe?g|png)$/i.test(f.name) || f.type === 'image/jpeg' || f.type === 'image/png';
      const sizeOk = f.size <= 2 * 1024 * 1024;
      if (!extOk || !sizeOk) {
        photoState = { name: f.name, dataUrl: '', valid: false };
        previewEl.textContent = '!';
        filenameEl.textContent = 'File: ' + f.name;
        errEl.textContent = !extOk
          ? 'Format foto tidak sesuai. Gunakan JPG atau PNG.'
          : 'Ukuran foto melebihi 2 MB. Pilih file lebih kecil.';
        errEl.style.display = 'block';
        clearPhotoBtn.style.display = 'inline-flex';
        return;
      }
      const reader = new FileReader();
      reader.onload = function (ev) {
        photoState = { name: f.name, dataUrl: ev.target.result, valid: true };
        previewEl.innerHTML = `<img src="${ev.target.result}" alt="Preview Foto" />`;
        filenameEl.textContent = 'File: ' + f.name;
        errEl.style.display = 'none';
        clearPhotoBtn.style.display = 'inline-flex';
      };
      reader.readAsDataURL(f);
    });

    clearPhotoBtn.addEventListener('click', () => {
      photoState = { name: '', dataUrl: '', valid: true };
      document.getElementById('pros-photo-input').value = '';
      previewEl.textContent = '+';
      filenameEl.textContent = '';
      errEl.style.display = 'none';
      clearPhotoBtn.style.display = 'none';
    });

    blockNameSymbols('pros-name');
    document.getElementById('form-tambah-prospek').addEventListener('submit', function (ev) {
      ev.preventDefault();
      const genderChecked = document.querySelector('input[name="pros-gender"]:checked');
      const vals = {
        name: document.getElementById('pros-name').value.trim(),
        roleTitle: document.getElementById('pros-role').value.trim(),
        phone: document.getElementById('pros-phone').value.trim(),
        email: document.getElementById('pros-email').value.trim(),
        gender: genderChecked ? genderChecked.value : 'Laki-laki',
        hobby: document.getElementById('pros-hobby').value.trim(),
        photoName: photoState.name,
        photoDataUrl: photoState.dataUrl,
        photoValid: photoState.valid
      };

      const errs = {};
      if (!vals.name) errs.name = 'Nama prospek wajib diisi.';
      else if (!NAME_PATTERN.test(vals.name)) errs.name = NAME_ERROR;
      if (!vals.roleTitle) errs.roleTitle = 'Posisi/Jabatan wajib diisi.';
      if (!vals.phone || !/^[0-9+\-\s]{6,20}$/.test(vals.phone)) errs.phone = 'Format No. Telp tidak valid. Contoh: 0812-3456-7890.';
      if (!vals.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(vals.email)) errs.email = 'Format email salah. Contoh: budi@nusantaraedu.id.';
      if (!vals.photoValid) errs.photo = 'Foto tidak sesuai format/ukuran (JPG/PNG maks 2 MB).';

      if (Object.keys(errs).length > 0) return openTambahProspek(comp.id, vals, errs);

      const newProspect = {
        id: 'pros-' + Date.now(),
        companyId: comp.id,
        name: vals.name,
        roleTitle: vals.roleTitle,
        phone: vals.phone,
        email: vals.email,
        gender: vals.gender,
        hobby: vals.hobby || '-',
        photoName: vals.photoName || 'default.jpg',
        photoDataUrl: vals.photoDataUrl || '',
        interest: 'Warm Lead',
        progress: 'New',
        followUpCategory: 'Hot Lead',
        lastContactText: '20 Okt 2026',
        daysSinceContact: 0,
        lastActivity: 'Baru ditambahkan',
        assigned: [],
        leaderId: null,
        active: true,
        dealValue: 40000000,
        relations: [],
        history: []
      };
      db().prospects.unshift(newProspect);
      newlyAddedProspectIds[newProspect.id] = true;

      // Sesuai Revisi Frame 9: langsung kembali ke Detail Perusahaan dengan toast & badge Baru
      openDetailPerusahaan(comp.id, `${newProspect.name} berhasil ditambahkan.`);
    });
  }

  // --------------------------------------------------------------------------
  // S07 · Tambah Relasi (Frame 15–18)
  // --------------------------------------------------------------------------
  function openTambahRelasi(prospectId, sourceMenu, formValues, bannerMsg) {
    const p = db().prospects.find(x => x.id === prospectId);
    if (!p) return;
    const comp = db().companies.find(c => c.id === p.companyId);
    const others = db().prospects.filter(x => x.companyId === p.companyId && x.id !== p.id);
    const activeMenu = sourceMenu || 'prospek-saya';

    const rightHeader = `<button class="btn btn--secondary btn--sm" type="button" onclick="MB.salesperson.openDetailProspek('${p.id}', '${activeMenu}')">&larr; Kembali ke Detail Prospek</button>`;

    if (others.length === 0) {
      setMain(`
        ${renderHeader('Tambah Relasi', [
          { label: p.name, onclick: `MB.salesperson.openDetailProspek('${p.id}', '${activeMenu}')` },
          { label: 'Tambah Relasi' }
        ], null, rightHeader)}
        <div class="card form-card">
          <div style="margin-bottom:6px;">Prospek Asal: <strong>${esc(p.name)}</strong></div>
          <div class="form-helper" style="margin-bottom:16px;">Perusahaan: ${esc(comp ? comp.name : '-')}</div>
          <p style="font-weight:600;">Tidak ada prospek lain di perusahaan ini, sehingga relasi tidak bisa dibuat.</p>
          <button class="btn btn--secondary" type="button" onclick="MB.salesperson.openDetailProspek('${p.id}', '${activeMenu}')">Kembali ke Detail Prospek</button>
        </div>
      `, activeMenu);
      return;
    }

    const v = formValues || { targetId: '', type: '', customType: '' };
    setMain(`
      ${renderHeader('Tambah Relasi', [
        { label: p.name, onclick: `MB.salesperson.openDetailProspek('${p.id}', '${activeMenu}')` },
        { label: 'Tambah Relasi' }
      ], null, rightHeader)}
      ${bannerMsg ? `<div class="banner banner--warning">${esc(bannerMsg)}</div>` : ''}
      <div class="card form-card">
        <div style="margin-bottom:4px;">Prospek Asal: <strong>${esc(p.name)}</strong></div>
        <div class="form-helper" style="margin-bottom:18px;">Perusahaan: ${esc(comp ? comp.name : '-')}</div>
        <form id="form-tambah-relasi">
          <div class="form-group">
            <label class="form-label" for="rel-target">Prospek Tujuan <span class="form-label__req">*</span></label>
            <select id="rel-target" class="form-select">
              <option value="">Pilih prospek tujuan</option>
              ${others.map(o => `<option value="${o.id}" ${v.targetId === o.id ? 'selected' : ''}>${esc(o.name)} — ${esc(o.roleTitle)}</option>`).join('')}
            </select>
            <div class="form-helper">Pilih dari daftar prospek di perusahaan yang sama. Tidak perlu mengetik nama.</div>
          </div>
          <div class="form-group">
            <label class="form-label" for="rel-type">Jenis Hubungan <span class="form-label__req">*</span></label>
            <select id="rel-type" class="form-select">
              <option value="">Pilih jenis hubungan</option>
              ${['Atasan-Bawahan', 'Kaprodi-Sekprodi', 'Dosen-Tendik', 'Lainnya'].map(opt =>
                `<option value="${opt}" ${v.type === opt ? 'selected' : ''}>${esc(opt)}</option>`
              ).join('')}
            </select>
            <div class="form-helper">Atasan-Bawahan · Kaprodi-Sekprodi · Dosen-Tendik · Lainnya: isi jenis hubungan sendiri</div>
          </div>
          <div class="form-group" id="rel-custom-wrap" style="display:${v.type === 'Lainnya' ? 'block' : 'none'};">
            <label class="form-label" for="rel-custom">Jenis Hubungan Lainnya <span class="form-label__req">*</span></label>
            <input id="rel-custom" class="form-control" type="text" value="${esc(v.customType || '')}" placeholder="Tuliskan jenis hubungan, contoh: Rekan Proyek" />
            <div class="form-helper">Kolom ini muncul otomatis saat opsi Lainnya dipilih.</div>
          </div>
          <div class="btn-group" style="margin-top:20px;">
            <button class="btn btn--primary" type="submit">Simpan Relasi</button>
            <button class="btn btn--secondary" type="button" onclick="MB.salesperson.openDetailProspek('${p.id}', '${activeMenu}')">Batal</button>
          </div>
        </form>
      </div>
    `, activeMenu);

    const typeSel = document.getElementById('rel-type');
    typeSel.addEventListener('change', function () {
      document.getElementById('rel-custom-wrap').style.display = this.value === 'Lainnya' ? 'block' : 'none';
    });

    document.getElementById('form-tambah-relasi').addEventListener('submit', function (ev) {
      ev.preventDefault();
      const targetId = document.getElementById('rel-target').value;
      const type = typeSel.value;
      const customType = document.getElementById('rel-custom').value.trim();
      const finalType = type === 'Lainnya' ? customType : type;

      if (!targetId) return openTambahRelasi(p.id, activeMenu, { targetId, type, customType }, 'Pilih prospek tujuan terlebih dahulu.');
      if (!finalType) return openTambahRelasi(p.id, activeMenu, { targetId, type, customType }, 'Jenis hubungan wajib diisi.');

      const targetObj = others.find(o => o.id === targetId);
      if (p.relations.find(r => r.targetId === targetId && r.type.toLowerCase() === finalType.toLowerCase())) {
        return openTambahRelasi(p.id, activeMenu, { targetId, type, customType }, `Relasi sudah tercatat. Hubungan ${finalType} antara ${p.name} dan ${targetObj.name} sudah ada. Ganti prospek tujuan atau jenis hubungan.`);
      }

      p.relations.push({ targetId, targetName: targetObj.name, targetRole: targetObj.roleTitle, type: finalType });
      openDetailProspek(p.id, activeMenu, 'Relasi antar prospek berhasil disimpan.');
    });
  }

  // --------------------------------------------------------------------------
  // S08 · Ubah Data Prospek (Frame 19–25)
  // --------------------------------------------------------------------------
  function openUbahProspek(prospectId, sourceMenu, formValues, errors, bannerMsg) {
    const p = db().prospects.find(x => x.id === prospectId);
    if (!p) return;
    const activeMenu = sourceMenu || 'prospek-saya';
    const v = formValues || {
      name: p.name, roleTitle: p.roleTitle, phone: p.phone, email: p.email,
      interest: p.interest, progress: p.progress, gender: p.gender, hobby: p.hobby,
      photoName: p.photoName || '', photoDataUrl: p.photoDataUrl || '', photoValid: true
    };
    const e = errors || {};

    setMain(`
      ${renderHeader(`Ubah Data Prospek: ${p.name}`, [
        { label: p.name, onclick: `MB.salesperson.openDetailProspek('${p.id}', '${activeMenu}')` },
        { label: 'Ubah Data Prospek' }
      ])}
      ${bannerMsg ? `<div class="banner banner--warning">${esc(bannerMsg)}</div>` : ''}
      <div class="card form-card">
        <form id="form-ubah-prospek" novalidate>
          <div class="form-group">
            <label class="form-label" for="edit-name">Nama Prospek <span class="form-label__req">*</span></label>
            <input id="edit-name" class="form-control ${e.name ? 'form-control--error' : ''}" type="text" value="${esc(v.name)}" />
            ${e.name ? `<div class="form-error">${esc(e.name)}</div>` : ''}
          </div>
          <div class="form-group">
            <label class="form-label" for="edit-role">Posisi/Jabatan <span class="form-label__req">*</span></label>
            <input id="edit-role" class="form-control ${e.roleTitle ? 'form-control--error' : ''}" type="text" value="${esc(v.roleTitle)}" />
            ${e.roleTitle ? `<div class="form-error">${esc(e.roleTitle)}</div>` : ''}
          </div>
          <div class="form-group">
            <label class="form-label" for="edit-phone">No. Telp <span class="form-label__req">*</span></label>
            <input id="edit-phone" class="form-control ${e.phone ? 'form-control--error' : ''}" type="text" value="${esc(v.phone)}" />
            ${e.phone ? `<div class="form-error">${esc(e.phone)}</div>` : '<div class="form-helper">Gunakan angka, contoh 0812-3456-7890.</div>'}
          </div>
          <div class="form-group">
            <label class="form-label" for="edit-email">Email <span class="form-label__req">*</span></label>
            <input id="edit-email" class="form-control ${e.email ? 'form-control--error' : ''}" type="email" value="${esc(v.email)}" />
            ${e.email ? `<div class="form-error">${esc(e.email)}</div>` : '<div class="form-helper">Gunakan format nama@domain, contoh budi@nusantaraedu.id.</div>'}
          </div>
          <div class="form-group">
            <label class="form-label" for="edit-interest">Status Interest</label>
            <select id="edit-interest" class="form-select">
              ${window.MB.INTEREST_OPTIONS.map(opt => `<option value="${opt}" ${v.interest === opt ? 'selected' : ''}>${esc(opt)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="edit-progress">Status Progress</label>
            <select id="edit-progress" class="form-select">
              ${window.MB.PROGRESS_ORDER.map(opt => `<option value="${opt}" ${v.progress === opt ? 'selected' : ''}>${esc(opt)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Foto Prospek</label>
            <div style="display:flex;align-items:center;gap:14px;">
              <div class="avatar avatar--lg" id="edit-photo-preview">${v.photoDataUrl ? `<img src="${v.photoDataUrl}" alt="Foto Prospek" />` : window.MB.initials(p.name)}</div>
              <div>
                <div class="btn-group" style="gap:8px;">
                  <label class="btn btn--secondary btn--sm" style="cursor:pointer;">
                    Ubah Foto
                    <input id="edit-photo-input" type="file" accept=".jpg,.jpeg,.png,image/jpeg,image/png" style="display:none;" />
                  </label>
                  <button type="button" class="btn btn--secondary btn--sm" id="edit-photo-clear" style="display:${v.photoDataUrl ? 'inline-flex' : 'none'};">Hapus Foto</button>
                </div>
                <div class="form-helper">JPG/PNG, maks 2 MB. <span id="edit-photo-filename">${v.photoName ? 'File saat ini: ' + esc(v.photoName) : ''}</span></div>
                <div class="form-error" id="edit-photo-error" style="display:${e.photo ? 'block' : 'none'};">${esc(e.photo || '')}</div>
              </div>
            </div>
          </div>
          <div class="form-section-title">Informasi Tambahan</div>
          <div class="form-group">
            <label class="form-label">Jenis Kelamin</label>
            <div class="btn-group">
              <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;">
                <input type="radio" name="edit-gender" value="Laki-laki" ${v.gender === 'Laki-laki' ? 'checked' : ''} /> Laki-laki
              </label>
              <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;">
                <input type="radio" name="edit-gender" value="Perempuan" ${v.gender === 'Perempuan' ? 'checked' : ''} /> Perempuan
              </label>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label" for="edit-hobby">Hobby/Preferensi</label>
            <input id="edit-hobby" class="form-control" type="text" value="${esc(v.hobby)}" />
          </div>
          <div class="btn-group" style="margin-top:20px;">
            <button class="btn btn--primary" type="submit">Simpan Perubahan</button>
            <button class="btn btn--secondary" type="button" onclick="MB.salesperson.openDetailProspek('${p.id}', '${activeMenu}')">Batal</button>
          </div>
          <p class="form-helper">Perubahan status dicatat di Riwayat Prospek hanya setelah simpan berhasil.</p>
        </form>
      </div>
    `, activeMenu);

    let editPhotoState = { name: v.photoName || '', dataUrl: v.photoDataUrl || '', valid: v.photoValid !== false };
    const editPreview = document.getElementById('edit-photo-preview');
    const editFname = document.getElementById('edit-photo-filename');
    const editErr = document.getElementById('edit-photo-error');
    const editClearBtn = document.getElementById('edit-photo-clear');

    document.getElementById('edit-photo-input').addEventListener('change', function () {
      const f = this.files[0];
      if (!f) return;
      const extOk = /\.(jpe?g|png)$/i.test(f.name) || f.type === 'image/jpeg' || f.type === 'image/png';
      const sizeOk = f.size <= 2 * 1024 * 1024;
      if (!extOk || !sizeOk) {
        editPhotoState = { name: f.name, dataUrl: editPhotoState.dataUrl, valid: false };
        editFname.textContent = 'File dipilih: ' + f.name;
        editErr.textContent = !extOk
          ? 'Format foto tidak sesuai. Gunakan JPG atau PNG.'
          : 'Ukuran foto melebihi 2 MB. Pilih file lebih kecil.';
        editErr.style.display = 'block';
        return;
      }
      const reader = new FileReader();
      reader.onload = function (ev) {
        editPhotoState = { name: f.name, dataUrl: ev.target.result, valid: true };
        editPreview.innerHTML = `<img src="${ev.target.result}" alt="Preview Foto" />`;
        editFname.textContent = 'File baru: ' + f.name;
        editErr.style.display = 'none';
        editClearBtn.style.display = 'inline-flex';
      };
      reader.readAsDataURL(f);
    });

    editClearBtn.addEventListener('click', () => {
      editPhotoState = { name: '', dataUrl: '', valid: true };
      document.getElementById('edit-photo-input').value = '';
      editPreview.textContent = window.MB.initials(p.name);
      editFname.textContent = '';
      editErr.style.display = 'none';
      editClearBtn.style.display = 'none';
    });

    blockNameSymbols('edit-name');
    document.getElementById('form-ubah-prospek').addEventListener('submit', function (ev) {
      ev.preventDefault();
      const genderChecked = document.querySelector('input[name="edit-gender"]:checked');
      const vals = {
        name: document.getElementById('edit-name').value.trim(),
        roleTitle: document.getElementById('edit-role').value.trim(),
        phone: document.getElementById('edit-phone').value.trim(),
        email: document.getElementById('edit-email').value.trim(),
        interest: document.getElementById('edit-interest').value,
        progress: document.getElementById('edit-progress').value,
        gender: genderChecked ? genderChecked.value : p.gender,
        hobby: document.getElementById('edit-hobby').value.trim(),
        photoName: editPhotoState.name,
        photoDataUrl: editPhotoState.dataUrl,
        photoValid: editPhotoState.valid
      };

      const changed = (
        vals.name !== p.name || vals.roleTitle !== p.roleTitle || vals.phone !== p.phone ||
        vals.email !== p.email || vals.interest !== p.interest || vals.progress !== p.progress ||
        vals.gender !== p.gender || vals.hobby !== p.hobby ||
        vals.photoDataUrl !== (p.photoDataUrl || '')
      );

      const errs = {};
      if (!vals.name) errs.name = 'Nama wajib diisi.';
      else if (!NAME_PATTERN.test(vals.name)) errs.name = NAME_ERROR;
      if (!vals.roleTitle) errs.roleTitle = 'Posisi/Jabatan wajib diisi.';
      if (!vals.phone || !/^[0-9+\-\s]{6,20}$/.test(vals.phone)) errs.phone = 'Format No. Telp tidak valid.';
      if (!vals.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(vals.email)) errs.email = 'Format email salah.';
      if (!vals.photoValid) errs.photo = 'Foto tidak sesuai format/ukuran (JPG/PNG maks 2 MB).';

      if (Object.keys(errs).length > 0) return openUbahProspek(p.id, activeMenu, vals, errs, 'Data belum disimpan. Perbaiki isian yang salah, lalu coba lagi.');
      if (!changed) return openUbahProspek(p.id, activeMenu, vals, {}, 'Tidak ada perubahan untuk disimpan. Form masih berisi data saat ini.');

      // Revisi Frame 23: Modal dialog konfirmasi loncatan status (bukan layar terpisah!)
      if (skippedStages(p.progress, vals.progress).length > 0) {
        confirmStatusJump(p.progress, vals.progress, () => commitUpdateProspek(p, vals, activeMenu));
        return;
      }

      commitUpdateProspek(p, vals, activeMenu);
    });
  }

  function commitUpdateProspek(p, vals, activeMenu) {
    const oldProgress = p.progress;
    const oldInterest = p.interest;
    p.name = vals.name;
    p.roleTitle = vals.roleTitle;
    p.phone = vals.phone;
    p.email = vals.email;
    p.interest = vals.interest;
    p.progress = vals.progress;
    p.gender = vals.gender;
    p.hobby = vals.hobby;
    if (vals.photoName !== undefined) p.photoName = vals.photoName;
    if (vals.photoDataUrl !== undefined) p.photoDataUrl = vals.photoDataUrl;
    p.lastActivity = '20 Okt 2026, 10:15';

    syncClosedMetrics(p, oldProgress, vals.progress);

    if (oldProgress !== vals.progress) {
      p.history.unshift({
        id: 'h-' + Date.now(),
        date: '20 Okt 2026 · 10:15',
        type: 'Perubahan Status',
        summary: `${oldProgress} -> ${vals.progress}`,
        actor: 'Pradipta (Salesperson)',
        detail: { tanggal: '20 Okt 2026', statusLama: oldProgress, statusBaru: vals.progress }
      });
    } else if (oldInterest !== vals.interest) {
      p.history.unshift({
        id: 'h-' + Date.now(),
        date: '20 Okt 2026 · 10:15',
        type: 'Perubahan Status',
        summary: `Interest: ${oldInterest} -> ${vals.interest}`,
        actor: 'Pradipta (Salesperson)',
        detail: { tanggal: '20 Okt 2026', statusLama: oldInterest, statusBaru: vals.interest }
      });
    }

    openDetailProspek(p.id, activeMenu, 'Perubahan berhasil disimpan.');
  }

  // --------------------------------------------------------------------------
  // S04 · Jadwalkan Meeting (Frame 6–12 & Frame 22 Lanjutan)
  // --------------------------------------------------------------------------
  function openJadwalkanMeeting(prospectId, sourceMenu, formValues, errors, bannerMsg, isFollowUp) {
    const p = db().prospects.find(x => x.id === prospectId);
    if (!p) return;
    const comp = db().companies.find(c => c.id === p.companyId);
    const activeMenu = sourceMenu || 'prospek-saya';

    let state = {
      date: (formValues && formValues.date) || '',
      time: (formValues && formValues.time) || '',
      purpose: (formValues && formValues.purpose) || '',
      place: (formValues && formValues.place) || '',
      participants: (formValues && formValues.participants) ? formValues.participants.slice() : ['Pradipta']
    };
    let openPicker = null; // null | 'date' | 'time' | 'participants'
    let spSearch = '';
    let calYear = 2026;
    let calMonth = 9; // 0 = Januari, 9 = Oktober
    const allSales = ['Pradipta', 'Aqil', 'Rina', 'Dewi'];
    const e = errors || {};

    function renderMiniCal() {
      const namaBulan = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
      const dows = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
      const jumlahHari = new Date(calYear, calMonth + 1, 0).getDate();
      const offset = (new Date(calYear, calMonth, 1).getDay() + 6) % 7; // Senin = 0
      const mm = String(calMonth + 1).padStart(2, '0');

      const cells = [];
      for (let i = 0; i < offset; i++) cells.push(`<span></span>`);
      for (let day = 1; day <= jumlahHari; day++) {
        const dd = String(day).padStart(2, '0');
        const iso = `${calYear}-${mm}-${dd}`;
        const sel = state.date === iso;
        const past = iso < window.MB.REF_DATE; // tanggal sebelum tanggal acuan tidak bisa dijadwalkan
        cells.push(`<button type="button" class="mini-cal__day ${sel ? 'mini-cal__day--selected' : ''}" data-cal-iso="${iso}" ${past ? 'disabled' : ''} style="${past ? 'opacity:0.35;cursor:not-allowed;' : ''}">${day}</button>`);
      }

      return `
        <div class="picker-panel">
          <div class="mini-cal__head">
            <button type="button" data-cal-nav="-1" aria-label="Bulan sebelumnya">&#8249;</button>
            <span>${namaBulan[calMonth]} ${calYear}</span>
            <button type="button" data-cal-nav="1" aria-label="Bulan berikutnya">&#8250;</button>
          </div>
          <div class="mini-cal__grid">
            ${dows.map(d => `<div class="mini-cal__dow">${d}</div>`).join('')}
            ${cells.join('')}
          </div>
          <div class="form-helper" style="margin-top:8px;">Pilih tanggal meeting. Tanggal sebelum 20 Okt 2026 tidak bisa dipilih.</div>
        </div>
      `;
    }

    function draw() {
      const pageTitle = isFollowUp ? 'Jadwalkan Meeting Lanjutan' : 'Jadwalkan Meeting';
      const filteredSales = allSales.filter(s => s.toLowerCase().includes(spSearch.trim().toLowerCase()));

      setMain(`
        ${renderHeader(pageTitle, [
          { label: activeMenu === 'agenda' ? 'Agenda' : p.name, onclick: activeMenu === 'agenda' ? 'MB.salesperson.openMenu("agenda")' : `MB.salesperson.openDetailProspek('${p.id}', '${activeMenu}')` },
          { label: pageTitle }
        ], `${p.name} · ${comp ? comp.name : '-'}`)}
        ${bannerMsg ? `<div class="banner banner--${isFollowUp && !bannerMsg.includes('bentrok') ? 'info' : 'warning'}">${esc(bannerMsg)}</div>` : ''}

        <div class="card form-card">
          <form id="form-jadwalkan-meeting" novalidate>
            <div class="form-group">
              <label class="form-label" for="meet-prospect">Nama Prospek</label>
              <input id="meet-prospect" class="form-control form-control--locked" type="text" value="${esc(p.name)} (${esc(comp ? comp.name : '-')})" readonly />
            </div>

            <div class="form-row-2">
              <div class="form-group picker-wrap">
                <label class="form-label">Tanggal <span class="form-label__req">*</span></label>
                <button type="button" id="btn-pick-date" class="picker-trigger ${e.date ? 'picker-trigger--error' : ''}">
                  <span>${state.date ? window.MB.formatDateIndo(state.date) : 'Pilih tanggal'}</span>
                  <span>&#9662;</span>
                </button>
                ${openPicker === 'date' ? renderMiniCal() : ''}
                ${e.date ? `<div class="form-error">! ${esc(e.date)}</div>` : ''}
              </div>

              <div class="form-group picker-wrap">
                <label class="form-label">Waktu <span class="form-label__req">*</span></label>
                <button type="button" id="btn-pick-time" class="picker-trigger ${e.time ? 'picker-trigger--error' : ''}">
                  <span>${state.time || 'Pilih jam'}</span>
                  <span>&#9662;</span>
                </button>
                ${openPicker === 'time' ? `
                  <div class="picker-panel">
                    <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--color-text-muted);margin-bottom:6px;">
                      <strong>Pilih jam</strong><span>Format 24 jam</span>
                    </div>
                    <div class="time-list">
                      ${TIME_SLOTS.map(ts => `
                        <button type="button" class="time-list__item ${state.time === ts ? 'time-list__item--selected' : ''}" data-time-slot="${ts}">
                          <span>${ts}</span>${state.time === ts ? '<span>&#10003;</span>' : ''}
                        </button>
                      `).join('')}
                    </div>
                  </div>
                ` : ''}
                ${e.time ? `<div class="form-error">! ${esc(e.time)}</div>` : ''}
              </div>
            </div>

            <div class="form-group">
              <label class="form-label" for="meet-purpose">Tujuan Meeting <span class="form-label__req">*</span></label>
              <select id="meet-purpose" class="form-select ${e.purpose ? 'form-select--error' : ''}">
                <option value="">Pilih tujuan meeting</option>
                ${window.MB.MEETING_PURPOSES.map(mp => `<option value="${mp}" ${state.purpose === mp ? 'selected' : ''}>${esc(mp)}</option>`).join('')}
              </select>
              ${e.purpose ? `<div class="form-error">! ${esc(e.purpose)}</div>` : ''}
            </div>

            <div class="form-group">
              <label class="form-label" for="meet-place">Tempat <span class="form-label__req">*</span></label>
              <input id="meet-place" type="text" class="form-control ${e.place ? 'form-control--error' : ''}" value="${esc(state.place)}" placeholder="Tempat meeting" />
              ${e.place ? `<div class="form-error">! ${esc(e.place)}</div>` : ''}
            </div>

            <div class="form-group picker-wrap">
              <label class="form-label">Salesperson Peserta</label>
              <button type="button" id="btn-pick-sp" class="picker-trigger">
                <span>${state.participants.length ? esc(state.participants.join(', ')) : 'Pilih salesperson peserta'}</span>
                <span>&#9662;</span>
              </button>
              <div class="form-helper">Klik dropdown, centang satu atau lebih nama, lalu pilih Terapkan pilihan.</div>
              ${openPicker === 'participants' ? `
                <div class="picker-panel">
                  <input id="sp-picker-search" class="form-control" type="text" value="${esc(spSearch)}" placeholder="Cari nama salesperson" />
                  <div class="multi-list">
                    ${filteredSales.map(sp => `
                      <label class="multi-list__item">
                        <input type="checkbox" class="sp-pick-cb" value="${sp}" ${state.participants.includes(sp) ? 'checked' : ''} />
                        <span>${esc(sp)}</span>
                      </label>
                    `).join('')}
                  </div>
                  <div style="text-align:right;">
                    <button type="button" class="btn btn--secondary btn--sm" id="btn-apply-sp">Terapkan pilihan</button>
                  </div>
                </div>
              ` : ''}
            </div>

            <div class="btn-group" style="margin-top:20px;">
              <button class="btn btn--primary" type="submit">Simpan Jadwal</button>
              <button class="btn btn--secondary" type="button" onclick="${isFollowUp ? "MB.salesperson.openMenu('agenda')" : `MB.salesperson.openDetailProspek('${p.id}', '${activeMenu}')`}">
                ${isFollowUp ? 'Batal dan kembali ke Agenda' : 'Batal'}
              </button>
            </div>
          </form>
        </div>
      `, activeMenu);

      function syncInputs() {
        const pur = document.getElementById('meet-purpose');
        const pl = document.getElementById('meet-place');
        if (pur) state.purpose = pur.value;
        if (pl) state.place = pl.value;
      }

      document.getElementById('btn-pick-date').addEventListener('click', () => { syncInputs(); openPicker = openPicker === 'date' ? null : 'date'; draw(); });
      document.getElementById('btn-pick-time').addEventListener('click', () => { syncInputs(); openPicker = openPicker === 'time' ? null : 'time'; draw(); });
      document.getElementById('btn-pick-sp').addEventListener('click', () => { syncInputs(); openPicker = openPicker === 'participants' ? null : 'participants'; draw(); });

      document.querySelectorAll('[data-cal-iso]').forEach(btn => {
        btn.addEventListener('click', () => {
          syncInputs();
          state.date = btn.getAttribute('data-cal-iso');
          openPicker = null;
          draw();
        });
      });

      // Navigasi bulan sebelumnya / berikutnya
      document.querySelectorAll('[data-cal-nav]').forEach(btn => {
        btn.addEventListener('click', () => {
          syncInputs();
          calMonth += Number(btn.getAttribute('data-cal-nav'));
          if (calMonth < 0) { calMonth = 11; calYear--; }
          if (calMonth > 11) { calMonth = 0; calYear++; }
          draw(); // openPicker tetap 'date', sehingga kalender tetap terbuka
        });
      });

      document.querySelectorAll('[data-time-slot]').forEach(btn => {
        btn.addEventListener('click', () => {
          syncInputs();
          state.time = btn.getAttribute('data-time-slot');
          openPicker = null;
          draw();
        });
      });

      const spSearchEl = document.getElementById('sp-picker-search');
      if (spSearchEl) {
        spSearchEl.addEventListener('input', (ev) => {
          syncInputs();
          spSearch = ev.target.value;
          draw();
        });
      }

      const applySpBtn = document.getElementById('btn-apply-sp');
      if (applySpBtn) {
        applySpBtn.addEventListener('click', () => {
          syncInputs();
          state.participants = Array.from(document.querySelectorAll('.sp-pick-cb:checked')).map(el => el.value);
          openPicker = null;
          draw();
        });
      }

      document.getElementById('form-jadwalkan-meeting').addEventListener('submit', function (ev) {
        ev.preventDefault();
        syncInputs();
        const errs = {};
        if (!state.date) errs.date = 'Tanggal meeting wajib dipilih.';
        else if (state.date < window.MB.REF_DATE) errs.date = 'Pilih tanggal yang akan datang.';
        if (!state.time) errs.time = 'Waktu meeting wajib dipilih.';
        if (!state.purpose) errs.purpose = 'Tujuan meeting wajib dipilih.';
        if (!state.place.trim()) errs.place = 'Tempat wajib diisi.';

        if (Object.keys(errs).length > 0) {
          return openJadwalkanMeeting(p.id, activeMenu, state, errs, null, isFollowUp);
        }

        const conflictSelf = db().meetings.find(m =>
          m.date === state.date && m.time === state.time && m.participants.some(sp => state.participants.includes(sp))
        );
        const conflictOther = db().otherMeetings.find(om =>
          om.date === state.date && om.time === state.time && state.participants.includes(om.salesperson)
        );

        if (conflictSelf || conflictOther) {
          let conflictMsg;
          if (conflictSelf) {
            const sharedSp = conflictSelf.participants.find(sp => state.participants.includes(sp));
            conflictMsg = `Jadwal bentrok: ${sharedSp} sudah punya meeting dengan ${conflictSelf.prospectName} pada jam ${state.time}. Ubah jam atau peserta.`;
          } else {
            conflictMsg = `Jadwal bentrok: ${conflictOther.salesperson} sudah punya meeting lain pada jam ${state.time}. Ubah jam atau peserta.`;
          }
          return openJadwalkanMeeting(p.id, activeMenu, state, {}, conflictMsg, isFollowUp);
        }

        const newMeeting = {
          id: 'm-' + Date.now(),
          date: state.date,
          time: state.time,
          prospectId: p.id,
          prospectName: p.name,
          place: state.place.trim(),
          purpose: state.purpose,
          participants: state.participants.length ? state.participants : ['Pradipta']
        };
        db().meetings.push(newMeeting);
        selectedMeetingId = newMeeting.id;

        setMain(`
          ${renderHeader('Jadwalkan Meeting', [
            { label: p.name, onclick: `MB.salesperson.openDetailProspek('${p.id}', '${activeMenu}')` },
            { label: 'Jadwalkan Meeting' }
          ], `${p.name} · ${comp ? comp.name : '-'}`)}
          <div class="card form-card">
            <h2 style="margin:0 0 6px;font-size:20px;">Meeting Tersimpan</h2>
            <p style="margin:0 0 10px;color:var(--color-text-secondary);">Meeting masuk ke Agenda.</p>
            <div class="form-helper" style="margin:0 0 18px;">
              ${window.MB.formatDateIndo(newMeeting.date)} · ${esc(newMeeting.time)} &middot; ${esc(newMeeting.place)} &middot; ${esc(newMeeting.purpose)} &middot; ${esc(newMeeting.participants.join(', '))}
            </div>
            <div class="btn-group">
              <button class="btn btn--primary" type="button" onclick="MB.salesperson.openMenu('agenda')">Lihat Agenda</button>
              <button class="btn btn--secondary" type="button" onclick="MB.salesperson.openDetailProspek('${p.id}', '${activeMenu}')">Kembali ke Detail Prospek</button>
            </div>
          </div>
        `, activeMenu);
      });
    }

    draw();
  }

  // --------------------------------------------------------------------------
  // S05 · Agenda (Frame 13–15)
  // --------------------------------------------------------------------------
  function renderAgenda() {
    if (!agendaWeekAnchor) agendaWeekAnchor = mondayOf(window.MB.REF_DATE);
    const week = buildWeek(agendaWeekAnchor);

    const hours = [];
    for (let h = 8; h <= 20; h++) hours.push(`${String(h).padStart(2, '0')}:00`);
    const weekDaysSet = new Set(week.days.map(d => d.iso));
    const weekMeetings = db().meetings.filter(m => weekDaysSet.has(m.date));

    let body = '';
    if (weekMeetings.length === 0) {
      body = `
        <div class="empty-box">
          <div class="empty-box__title">Belum ada meeting terjadwal pada minggu ini.</div>
          <p style="margin:0 0 16px;">Gunakan tombol ‹ dan › untuk melihat minggu lain, atau jadwalkan meeting dari Detail Prospek.</p>
          <button class="btn btn--secondary" type="button" onclick="MB.salesperson.openMenu('prospek-saya')">Buka Prospek Saya</button>
        </div>
      `;
    } else {
      // Tidak ada meeting yang dipilih otomatis; detail muncul setelah tester mengklik meeting
      const activeM = weekMeetings.find(m => m.id === selectedMeetingId) || null;

      const detailHtml = activeM
        ? `
          <h3 class="card__title">Detail Meeting</h3>
          <div style="margin-bottom:10px;"><span class="form-helper" style="display:block;margin:0;">Waktu</span><strong>${window.MB.formatDateIndo(activeM.date)}, ${esc(activeM.time)}</strong></div>
          <div style="margin-bottom:10px;"><span class="form-helper" style="display:block;margin:0;">Nama Prospek</span><strong>${esc(activeM.prospectName)}</strong></div>
          <div style="margin-bottom:10px;"><span class="form-helper" style="display:block;margin:0;">Tempat</span><strong>${esc(activeM.place)}</strong></div>
          <div style="margin-bottom:10px;"><span class="form-helper" style="display:block;margin:0;">Tujuan Meeting</span><strong>${esc(activeM.purpose)}</strong></div>
          <div style="margin-bottom:18px;"><span class="form-helper" style="display:block;margin:0;">Salesperson Peserta</span><strong>${esc(activeM.participants.join(', '))}</strong></div>
          <div style="display:flex;flex-direction:column;gap:8px;">
            <button class="btn btn--primary" type="button" onclick="MB.salesperson.openCatatHasil('${activeM.prospectId}', '${activeM.id}', 'agenda')">Catat Hasil Pertemuan</button>
            <button class="btn btn--secondary" type="button" onclick="MB.salesperson.openDetailProspek('${activeM.prospectId}', 'agenda')">Lihat Detail dan Riwayat Prospek</button>
          </div>
        `
        : `<h3 class="card__title">Detail Meeting</h3>
           <p class="form-helper">Klik salah satu meeting di kalender untuk melihat detailnya.</p>`;

      body = `
        <div style="display:grid;grid-template-columns:1fr 310px;gap:20px;align-items:start;">
          <div class="calendar-grid">
            <div class="calendar-grid__head">Jam</div>
            ${week.days.map(d => `<div class="calendar-grid__head">${esc(d.label)}<br><span style="font-weight:400;">${esc(d.dateLabel)}</span></div>`).join('')}
            ${hours.map(hr => `
              <div class="calendar-grid__time">${hr}</div>
              ${week.days.map(d => {
                const cellMeetings = weekMeetings.filter(m => m.date === d.iso && m.time.slice(0, 2) === hr.slice(0, 2));
                return `
                  <div class="calendar-grid__cell">
                    ${cellMeetings.map(m => `
                      <button type="button" class="calendar-event ${activeM && m.id === activeM.id ? 'calendar-event--active' : ''}"
                        onclick="MB.salesperson._selectMeeting('${m.id}')">
                        <strong>${esc(m.time)}</strong><br>${esc(m.prospectName)}
                      </button>
                    `).join('')}
                  </div>
                `;
              }).join('')}
            `).join('')}
          </div>

          <div class="card" style="margin-bottom:0;">
            ${detailHtml}
          </div>
        </div>
      `;
    }

    setMain(`
      ${renderHeader('Agenda', null, 'Agenda meeting milik Pradipta')}
      <div class="calendar-nav">
        <button class="btn btn--secondary btn--sm" type="button" id="btn-prev-week">&lsaquo;</button>
        <div style="background:#fff;border:1px solid var(--color-border);border-radius:var(--radius-md);padding:6px 14px;font-weight:700;font-size:14px;">
          ${esc(week.label)}
        </div>
        <button class="btn btn--secondary btn--sm" type="button" id="btn-next-week">&rsaquo;</button>
      </div>
      ${body}
    `, 'agenda');

    document.getElementById('btn-prev-week').addEventListener('click', () => {
      const a = agendaWeekAnchor;
      agendaWeekAnchor = new Date(a.getFullYear(), a.getMonth(), a.getDate() - 7);
      renderAgenda();
    });
    document.getElementById('btn-next-week').addEventListener('click', () => {
      const a = agendaWeekAnchor;
      agendaWeekAnchor = new Date(a.getFullYear(), a.getMonth(), a.getDate() + 7);
      renderAgenda();
    });
    window.MB.salesperson._selectMeeting = function (mId) { selectedMeetingId = mId; renderAgenda(); };
  }

  // --------------------------------------------------------------------------
  // S06 · Catat Hasil Pertemuan (Frame 16–22)
  // --------------------------------------------------------------------------
  function openCatatHasil(prospectId, meetingId, sourceMenu, formValues, errors) {
    const p = db().prospects.find(x => x.id === prospectId);
    if (!p) return;
    const comp = db().companies.find(c => c.id === p.companyId);
    const meeting = meetingId ? db().meetings.find(m => m.id === meetingId) : null;
    const fromMeeting = !!meeting;
    const activeMenu = sourceMenu || (fromMeeting ? 'agenda' : 'prospek-saya');

    const v = formValues || {
      result: '',
      notes: '',
      date: meeting ? meeting.date : window.MB.REF_DATE, // default: tanggal acuan 20 Okt 2026
      purpose: meeting ? meeting.purpose : '',
      interest: p.interest,
      progress: p.progress,
      followUpMeeting: false
    };
    const e = errors || {};

    setMain(`
      ${renderHeader('Catat Hasil Pertemuan', [
        { label: fromMeeting ? 'Agenda' : 'Prospek Saya', onclick: fromMeeting ? 'MB.salesperson.openMenu("agenda")' : 'MB.salesperson.openMenu("prospek-saya")' },
        { label: fromMeeting ? 'Detail Meeting' : 'Detail Prospek', onclick: fromMeeting ? 'MB.salesperson.openMenu("agenda")' : `MB.salesperson.openDetailProspek('${p.id}', '${activeMenu}')` },
        { label: 'Catat Hasil Pertemuan' }
      ], `${p.name} · ${comp ? comp.name : '-'}`)}

      <div style="margin-bottom:14px;">
        <button class="btn btn--secondary btn--sm" type="button" onclick="${fromMeeting ? "MB.salesperson.openMenu('agenda')" : `MB.salesperson.openDetailProspek('${p.id}', '${activeMenu}')`}">
          &larr; ${fromMeeting ? 'Kembali ke Detail Meeting' : 'Kembali ke Detail Prospek'}
        </button>
      </div>

      <div class="card form-card">
        <form id="form-catat-hasil" novalidate>
          <div class="form-group">
            <label class="form-label" for="res-hasil">Hasil Pertemuan <span class="form-label__req">*</span></label>
            <input id="res-hasil" class="form-control ${e.result ? 'form-control--error' : ''}" type="text" value="${esc(v.result)}" placeholder="Tuliskan hasil pertemuan" />
            ${e.result ? `<div class="form-error">! ${esc(e.result)}</div>` : ''}
          </div>
          <div class="form-group">
            <label class="form-label" for="res-notes">Catatan Meeting</label>
            <textarea id="res-notes" class="form-textarea" rows="3" placeholder="Tambahkan catatan meeting">${esc(v.notes)}</textarea>
          </div>
          <div class="form-group">
            <label class="form-label" for="res-date">Tanggal Meeting ${fromMeeting ? '' : '<span class="form-label__req">*</span>'}</label>
            <input id="res-date" type="date" max="${window.MB.REF_DATE}" class="form-control ${fromMeeting ? 'form-control--locked' : (e.date ? 'form-control--error' : '')}" value="${esc(v.date)}" ${fromMeeting ? 'readonly' : ''} />
            <div class="form-helper">Tanggal tidak boleh setelah 20 Okt 2026.</div>
            ${e.date ? `<div class="form-error">! ${esc(e.date)}</div>` : ''}
          </div>
          <div class="form-group">
            <label class="form-label" for="res-purpose">Tujuan Meeting ${fromMeeting ? '' : '<span class="form-label__req">*</span>'}</label>
            ${fromMeeting
              ? `<input id="res-purpose" type="text" class="form-control form-control--locked" value="${esc(v.purpose)}" readonly />`
              : `<select id="res-purpose" class="form-select ${e.purpose ? 'form-select--error' : ''}">
                  <option value="">Pilih tujuan meeting</option>
                  ${window.MB.MEETING_PURPOSES.map(mp => `<option value="${mp}" ${v.purpose === mp ? 'selected' : ''}>${esc(mp)}</option>`).join('')}
                </select>`}
            ${e.purpose ? `<div class="form-error">! ${esc(e.purpose)}</div>` : ''}
          </div>
          <div class="form-section-title">Perbarui Status (jika perlu)</div>
          <div class="form-group">
            <label class="form-label" for="res-interest">Status Interest</label>
            <select id="res-interest" class="form-select">
              ${window.MB.INTEREST_OPTIONS.map(opt => `<option value="${opt}" ${v.interest === opt ? 'selected' : ''}>${esc(opt)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="res-progress">Status Progress</label>
            <select id="res-progress" class="form-select">
              ${window.MB.PROGRESS_ORDER.map(opt => `<option value="${opt}" ${v.progress === opt ? 'selected' : ''}>${esc(opt)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label style="display:inline-flex;align-items:center;gap:8px;cursor:pointer;font-size:14px;">
              <input id="res-followup-cb" type="checkbox" ${v.followUpMeeting ? 'checked' : ''} /> Jadwalkan meeting lanjutan
            </label>
            <div id="followup-hint" class="${v.followUpMeeting ? 'banner banner--info' : 'form-helper'}" style="margin-top:6px;">
              ${v.followUpMeeting
                ? `Setelah hasil tersimpan, form Jadwalkan Meeting Lanjutan terbuka dengan ${esc(p.name)} terisi otomatis.`
                : 'Jika dicentang, setelah hasil tersimpan Anda akan diarahkan ke form jadwal untuk prospek ini.'}
            </div>
          </div>
          <div class="btn-group" style="margin-top:20px;">
            <button class="btn btn--primary" type="submit" id="btn-submit-hasil">${v.followUpMeeting ? 'Simpan Hasil & Lanjut ke Jadwal' : 'Simpan Hasil Pertemuan'}</button>
            <button class="btn btn--secondary" type="button" onclick="${fromMeeting ? "MB.salesperson.openMenu('agenda')" : `MB.salesperson.openDetailProspek('${p.id}', '${activeMenu}')`}">Batal</button>
          </div>
        </form>
      </div>
    `, activeMenu);

    const fuCb = document.getElementById('res-followup-cb');
    fuCb.addEventListener('change', () => {
      const hint = document.getElementById('followup-hint');
      const btn = document.getElementById('btn-submit-hasil');
      if (fuCb.checked) {
        hint.className = 'banner banner--info';
        hint.textContent = `Setelah hasil tersimpan, form Jadwalkan Meeting Lanjutan terbuka dengan ${p.name} terisi otomatis.`;
        btn.textContent = 'Simpan Hasil & Lanjut ke Jadwal';
      } else {
        hint.className = 'form-helper';
        hint.textContent = 'Jika dicentang, setelah hasil tersimpan Anda akan diarahkan ke form jadwal untuk prospek ini.';
        btn.textContent = 'Simpan Hasil Pertemuan';
      }
    });

    document.getElementById('form-catat-hasil').addEventListener('submit', function (ev) {
      ev.preventDefault();
      const vals = {
        result: document.getElementById('res-hasil').value.trim(),
        notes: document.getElementById('res-notes').value.trim(),
        date: document.getElementById('res-date').value,
        purpose: document.getElementById('res-purpose').value,
        interest: document.getElementById('res-interest').value,
        progress: document.getElementById('res-progress').value,
        followUpMeeting: fuCb.checked
      };

      const errs = {};
      if (!vals.result) errs.result = 'Hasil pertemuan wajib diisi.';
      if (!fromMeeting && !vals.date) errs.date = 'Tanggal meeting wajib diisi.';
      else if (!fromMeeting && vals.date > window.MB.REF_DATE) errs.date = 'Tanggal meeting tidak boleh setelah 20 Okt 2026.';
      if (!fromMeeting && !vals.purpose) errs.purpose = 'Tujuan meeting wajib dipilih.';
      if (Object.keys(errs).length > 0) return openCatatHasil(p.id, meetingId, activeMenu, vals, errs);

      if (skippedStages(p.progress, vals.progress).length > 0) {
        confirmStatusJump(p.progress, vals.progress, () => commitCatatHasil(p, vals, activeMenu));
        return;
      }

      commitCatatHasil(p, vals, activeMenu);
    });
  }

  function commitCatatHasil(p, vals, activeMenu) {
    const comp = db().companies.find(c => c.id === p.companyId);
    const oldProgress = p.progress;
    const statusChanged = oldProgress !== vals.progress;

    p.interest = vals.interest;
    p.progress = vals.progress;
    p.lastContactText = '20 Okt 2026';
    p.daysSinceContact = 0;
    p.lastActivity = '20 Okt 2026, 15:30';

    syncClosedMetrics(p, oldProgress, vals.progress);

    if (statusChanged) {
      p.history.unshift({
        id: 'hc-' + Date.now() + '-st',
        date: '20 Okt 2026 · 15:30',
        type: 'Perubahan Status',
        summary: `${oldProgress} -> ${vals.progress}`,
        actor: 'Pradipta (Salesperson)',
        detail: { statusLama: oldProgress, statusBaru: vals.progress }
      });
    }

    p.history.unshift({
      id: 'hc-' + Date.now(),
      date: '20 Okt 2026 · 15:30',
      type: 'Notulen Meeting',
      summary: `${vals.purpose} · ${vals.result}`,
      actor: 'Pradipta (Salesperson)',
      detail: { tanggal: window.MB.formatDateIndo(vals.date), tujuan: vals.purpose, catatan: vals.notes || '-', hasil: vals.result }
    });

    // Revisi Frame 22: Jika centang meeting lanjutan, langsung buka Jadwalkan Meeting Lanjutan
    if (vals.followUpMeeting) {
      openJadwalkanMeeting(p.id, 'agenda', null, {}, 'Hasil pertemuan sudah tersimpan. Isi jadwal baru untuk prospek yang sama.', true);
      return;
    }

    setMain(`
      ${renderHeader('Catat Hasil Pertemuan', [
        { label: activeMenu === 'agenda' ? 'Agenda' : 'Prospek Saya', onclick: `MB.salesperson.openMenu('${activeMenu}')` },
        { label: p.name },
        { label: 'Catat Hasil Pertemuan' }
      ], `${p.name} · ${comp ? comp.name : '-'}`)}
      <div class="card form-card">
        <h2 style="margin:0 0 8px;font-size:20px;">Hasil Pertemuan Tersimpan</h2>
        <p style="margin:0 0 8px;color:var(--color-text-secondary);">Hasil pertemuan tersimpan di Riwayat Prospek.</p>
        <div class="form-helper" style="margin:0 0 6px;">20 Okt 2026 · 15:30 &middot; Pradipta (Salesperson)</div>
        ${statusChanged ? `<div style="font-weight:700;margin-bottom:16px;">Perubahan Status Progress: ${esc(oldProgress)} &rarr; ${esc(vals.progress)}</div>` : '<div style="margin-bottom:16px;"></div>'}
        <button class="btn btn--primary" type="button" id="btn-hasil-selesai">Selesai</button>
      </div>
    `, activeMenu);

    document.getElementById('btn-hasil-selesai').addEventListener('click', () => {
      if (activeMenu === 'agenda') renderAgenda();
      else openDetailProspek(p.id, activeMenu);
    });
  }

  window.MB.salesperson = {
    openMenu: function (menuId) {
      if (menuId === 'follow-up') renderFollowup();
      else if (menuId === 'prospek-saya') renderProspekSaya();
      else if (menuId === 'perusahaan') renderListPerusahaan();
      else if (menuId === 'agenda') renderAgenda();
    },
    openDetailProspek,
    toggleHistory,
    openTambahPerusahaan,
    openDetailPerusahaan,
    openTambahProspek,
    openTambahRelasi,
    openUbahProspek,
    openJadwalkanMeeting,
    openCatatHasil
  };
})();
