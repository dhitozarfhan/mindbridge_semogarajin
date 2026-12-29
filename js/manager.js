/* ==========================================================================
   MindBridge Education — Sales Manager Workspace (js/manager.js)
   Revisi UCP 2 — UXD 2 (LD01–LD05 — 21 frame)
   ========================================================================== */

window.MB = window.MB || {};

(function () {
  const esc = window.MB.esc;
  const setMain = window.MB.setMainContent;
  const formatRp = window.MB.formatRp;

  let performaState = {
    periodType: 'Bulan',
    month: '10',
    year: '2026',
    startDate: '2026-10-01',
    endDate: '2026-10-31',
    appliedStart: '2026-10-01',
    appliedEnd: '2026-10-31',
    appliedType: 'Bulan',
    appliedMonth: '10',
    appliedYear: '2026',
    rincianTab: 'won',
    selectedDealName: null
  };

  let detailSpFilter = { search: '', result: '', page: 1, pageSize: 10 };
  let activeProgFilter = { search: '', progress: '', salesperson: '', page: 1, pageSize: 10 };
  let expandedReadonlyHist = {};
  let rankingMonth = '2026-10';

  function db() {
    return window.MB.db;
  }

  function renderHeader(title, breadcrumbItems, subtitle) {
    const bcHtml = breadcrumbItems && breadcrumbItems.length
      ? `<div class="breadcrumb">${breadcrumbItems.map(b =>
          b.onclick
            ? `<span class="breadcrumb__link" onclick="${b.onclick}">${esc(b.label)}</span>`
            : `<span>${esc(b.label)}</span>`
        ).join(' <span>&rsaquo;</span> ')}</div>`
      : '';
    return `
      <div class="page-header">
        <h1 class="page-header__title">${esc(title)}</h1>
        ${subtitle ? `<p class="page-header__subtitle">${esc(subtitle)}</p>` : ''}
        ${bcHtml}
      </div>
    `;
  }

  function getCompanyName(p) {
    const comp = db().companies.find(c => c.id === p.companyId);
    return comp ? comp.name : '-';
  }

  function formatSalespersonCell(p) {
    if (!p.assigned || p.assigned.length === 0) return '<span class="muted-cell">&mdash;</span>';
    const leader = db().salespersons.find(s => s.id === (p.leaderId || p.assigned[0]));
    const leaderName = leader ? leader.name : '-';
    if (p.assigned.length === 1) return `<strong>${esc(leaderName)}</strong>`;
    return `<strong>${esc(leaderName)}</strong><span class="data-table__sub">Leader &middot; +${p.assigned.length - 1} anggota</span>`;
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
        <span>Menampilkan ${start}&ndash;${end} dari ${total} ${esc(label)}</span>
        <div class="pagination__controls">
          <span>Baris per halaman: ${pageSize}</span>
          <button type="button" class="pagination__btn" ${cur <= 1 ? 'disabled' : ''} onclick="${onPageFnName}(${cur - 1})">&lsaquo;</button>
          ${nums}
          <button type="button" class="pagination__btn" ${cur >= totalPages ? 'disabled' : ''} onclick="${onPageFnName}(${cur + 1})">&rsaquo;</button>
        </div>
      </div>
    `;
  }

  // --------------------------------------------------------------------------
  // LD01 · List Prospek & Assign Salesperson (Frame 1–6)
  // --------------------------------------------------------------------------
  function renderListProspek(banner) {
    const prospects = db().prospects;
    setMain(`
      ${renderHeader('List Prospek', null, 'Lihat detail prospek sebelum mengatur assignment.')}
      ${banner ? `<div class="banner banner--${banner.type}">${esc(banner.text)}</div>` : ''}
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Nama Prospek</th>
              <th>Perusahaan</th>
              <th>Status Progress</th>
              <th>Status Assignment</th>
              <th>Salesperson</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            ${prospects.map(p => {
              const isAssigned = p.assigned && p.assigned.length > 0;
              return `
                <tr class="data-table__row--clickable" onclick="MB.manager.openAssignFlow('${p.id}')">
                  <td><strong>${esc(p.name)}</strong></td>
                  <td>${esc(getCompanyName(p))}</td>
                  <td><span class="badge ${window.MB.progressBadgeClass(p.progress)}">${esc(p.progress)}</span></td>
                  <td><span class="badge ${isAssigned ? 'badge--assigned' : 'badge--prog-neutral'}">${isAssigned ? 'Sudah di-assign' : 'Belum di-assign'}</span></td>
                  <td>${formatSalespersonCell(p)}</td>
                  <td class="data-table__chevron">&rsaquo;</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
      <p class="form-helper">Untuk tim, kolom Salesperson menampilkan Leader dan jumlah anggota tambahan. Buka baris untuk melihat semua nama.</p>
    `, 'list-prospek');
  }

  function openAssignFlow(prospectId) {
    const p = db().prospects.find(x => x.id === prospectId);
    if (!p) return;
    if (p.assigned && p.assigned.length > 0) renderAssignCurrent(p);
    else renderAssignSelect(p, [], null);
  }

  function renderProspectContextCard(p, defaultOpen) {
    const assignText = window.MB.formatTeamRole(p);
    return `
      <div class="card">
        <div class="form-helper" style="margin-top:0;">Nama Prospek</div>
        <h2 style="margin:2px 0 4px;font-size:20px;">${esc(p.name)}</h2>
        <div style="color:var(--color-text-secondary);margin-bottom:10px;">${esc(getCompanyName(p))}</div>
        <div style="margin-bottom:10px;">
          <span class="form-helper" style="margin-right:6px;">Status Progress:</span>
          <span class="badge ${window.MB.progressBadgeClass(p.progress)}">${esc(p.progress)}</span>
        </div>
        <div>
          <div class="form-helper" style="margin-top:0;">Assignment saat ini</div>
          <strong>${esc(assignText)}</strong>
        </div>
        <div class="expand-panel">
          <button type="button" class="expand-panel__trigger" id="btn-toggle-ctx-detail">
            ${defaultOpen ? '&#9662;' : '&#9656;'} Detail &amp; Riwayat Prospek
          </button>
          <div id="ctx-detail-body" style="display:${defaultOpen ? 'block' : 'none'};margin-top:10px;font-size:13px;">
            <div><strong>Jabatan:</strong> ${esc(p.roleTitle)}</div>
            <div><strong>Email:</strong> ${esc(p.email)}</div>
            <div><strong>No. Telp:</strong> ${esc(p.phone)}</div>
            <div style="margin-top:8px;"><strong>Riwayat Prospek:</strong></div>
            ${p.history.length ? p.history.slice(0, 3).map(h => `
              <div style="margin-top:6px;padding-top:6px;border-top:1px solid var(--color-border-soft);">
                <div class="form-helper" style="margin:0;">${esc(h.date)} · ${esc(h.type)}</div>
                <div>${esc(h.summary)}</div>
              </div>
            `).join('') : '<div class="form-helper">Belum ada riwayat.</div>'}
          </div>
        </div>
        <p class="form-helper">Tinjau data dan riwayat sebelum memilih salesperson.</p>
      </div>
    `;
  }

  function bindCtxDetailToggle() {
    const btn = document.getElementById('btn-toggle-ctx-detail');
    const body = document.getElementById('ctx-detail-body');
    if (btn && body) {
      btn.addEventListener('click', () => {
        const open = body.style.display === 'block';
        body.style.display = open ? 'none' : 'block';
        btn.innerHTML = (open ? '&#9656;' : '&#9662;') + ' Detail &amp; Riwayat Prospek';
      });
    }
  }

  function renderAssignCurrent(p, banner) {
    const leader = p.assigned.length > 1 ? db().salespersons.find(s => s.id === p.leaderId) : db().salespersons.find(s => s.id === p.assigned[0]);
    const members = p.assigned.length > 1 ? p.assigned.filter(id => id !== p.leaderId).map(id => {
      const sp = db().salespersons.find(s => s.id === id);
      return sp ? sp.name : id;
    }) : [];

    setMain(`
      ${renderHeader('Assign Salesperson', [
        { label: 'List Prospek', onclick: 'MB.manager.openMenu("list-prospek")' },
        { label: p.name },
        { label: 'Assign Salesperson' }
      ])}
      ${banner ? `<div class="banner banner--${banner.type}">${esc(banner.text)}</div>` : ''}
      <div class="split-grid">
        <div>${renderProspectContextCard(p, true)}</div>
        <div class="card">
          <h3 class="card__title">Assignment saat ini</h3>
          <div style="margin-bottom:10px;">
            <div class="form-helper" style="margin:0;">Leader</div>
            <strong>${esc(leader ? leader.name : '-')}</strong>
          </div>
          ${members.length ? `
            <div style="margin-bottom:16px;">
              <div class="form-helper" style="margin:0;">Anggota</div>
              <strong>${esc(members.join(', '))}</strong>
            </div>
          ` : '<div style="margin-bottom:16px;"></div>'}
          <div class="btn-group">
            <button class="btn btn--primary" type="button" id="btn-ubah-assign">Ubah Assignment</button>
            <button class="btn btn--secondary" type="button" onclick="MB.manager.openMenu('list-prospek')">Kembali ke daftar</button>
          </div>
          <p class="form-helper">Ubah Assignment membuka daftar pemilihan yang sama.</p>
        </div>
      </div>
    `, 'list-prospek');

    bindCtxDetailToggle();
    document.getElementById('btn-ubah-assign').addEventListener('click', () => {
      renderAssignSelect(p, p.assigned.slice(), p.leaderId);
    });
  }

  function renderAssignSelect(p, selectedIds, leaderId, banner) {
    let sel = selectedIds.slice();
    let ldr = leaderId;
    let expandSpId = sel.length ? sel[0] : null;

    function draw() {
      const activeSp = db().salespersons.find(s => s.id === expandSpId);
      const historyBox = !sel.length
        ? `<div class="form-helper" style="margin:0;">&#9656; Prospek yang Pernah Ditangani &mdash; pilih salesperson untuk melihat</div>`
        : activeSp
          ? `<div>
              <div style="font-weight:700;font-size:13px;margin-bottom:6px;">&#9662; Prospek yang Pernah Ditangani &mdash; ${esc(activeSp.name)}</div>
              ${activeSp.pastProspects.length
                ? activeSp.pastProspects.slice(0, 5).map(pp => `<div style="font-size:13px;color:var(--color-text-secondary);">${esc(pp.name)} &mdash; ${esc(pp.result)}</div>`).join('')
                : '<div class="form-helper" style="margin:0;">Belum pernah menangani prospek.</div>'}
            </div>`
          : '';

      setMain(`
        ${renderHeader('Assign Salesperson', [
          { label: 'List Prospek', onclick: 'MB.manager.openMenu("list-prospek")' },
          { label: p.name },
          { label: 'Assign Salesperson' }
        ])}
        ${banner ? `<div class="banner banner--${banner.type}">${esc(banner.text)}</div>` : ''}
        <div class="split-grid">
          <div>${renderProspectContextCard(p, false)}</div>
          <div class="card">
            <h3 class="card__title">Pilih Salesperson</h3>
            <p class="form-helper" style="margin-top:0;">Beban adalah jumlah prospek aktif sebelum assignment.</p>
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr><th>Pilih</th><th>Nama</th><th>Beban</th><th>Lama Bekerja</th><th>Leader</th></tr>
                </thead>
                <tbody>
                  ${db().salespersons.filter(s => s.id !== 'sp-bima').map(sp => {
                    const checked = sel.includes(sp.id);
                    const isLdr = ldr === sp.id;
                    return `
                      <tr>
                        <td><input type="checkbox" class="assign-cb" value="${sp.id}" ${checked ? 'checked' : ''} /></td>
                        <td>
                          <div style="display:flex;align-items:center;gap:8px;cursor:pointer;" onclick="MB.manager._expandSp('${sp.id}')">
                            <span class="avatar avatar--sm">${window.MB.initials(sp.name)}</span>
                            <strong>${esc(sp.name)}</strong>
                          </div>
                        </td>
                        <td>${sp.activeLoad} prospek aktif</td>
                        <td>${esc(sp.tenure)}</td>
                        <td><input type="radio" name="assign-leader-radio" class="assign-leader-rb" value="${sp.id}" ${isLdr ? 'checked' : ''} /></td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
            <div class="expand-panel" style="margin-bottom:14px;">${historyBox}</div>
            <p class="form-helper" style="margin-bottom:14px;">Jika lebih dari satu salesperson dipilih, tentukan tepat 1 Leader.</p>
            <div class="btn-group">
              <button class="btn btn--primary" type="button" id="btn-save-assign">Simpan Assignment</button>
              <button class="btn btn--secondary" type="button" onclick="MB.manager.openMenu('list-prospek')">Batal</button>
            </div>
            <p class="form-helper">Setelah berhasil: assignment tersimpan dan dicatat di Riwayat Prospek.</p>
          </div>
        </div>
      `, 'list-prospek');

      bindCtxDetailToggle();
      window.MB.manager._expandSp = function (spId) { expandSpId = spId; draw(); };

      document.querySelectorAll('.assign-cb').forEach(cb => {
        cb.addEventListener('change', () => {
          const id = cb.value;
          if (cb.checked) { if (!sel.includes(id)) sel.push(id); expandSpId = id; }
          else { sel = sel.filter(x => x !== id); if (ldr === id) ldr = null; }
          banner = null;
          draw();
        });
      });

      document.querySelectorAll('.assign-leader-rb').forEach(rb => {
        rb.addEventListener('change', () => {
          ldr = rb.value;
        });
      });

      document.getElementById('btn-save-assign').addEventListener('click', () => {
        if (sel.length === 0) {
          banner = { type: 'danger', text: 'Pilih minimal satu salesperson. Leader wajib ditentukan (hanya 1).' };
          draw();
          return;
        }
        if (sel.length > 1 && (!ldr || !sel.includes(ldr))) {
          banner = { type: 'danger', text: 'Pilih minimal satu salesperson. Leader wajib ditentukan (hanya 1).' };
          draw();
          return;
        }
        const finalLeader = sel.length === 1 ? sel[0] : ldr;
        p.assigned = sel.slice();
        p.leaderId = finalLeader;
        p.lastActivity = '20 Okt 2026, 10:20';
        p.history.unshift({
          id: 'hm-' + Date.now(),
          date: '20 Okt 2026 · 10:20',
          type: 'Pergantian Salesperson',
          summary: window.MB.formatTeamRole(p),
          actor: 'Erindhito (Sales Manager)',
          detail: { tanggal: '20 Okt 2026', tim: window.MB.formatTeamRole(p) }
        });
        renderAssignCurrent(p, { type: 'success', text: 'Assignment tersimpan dan dicatat di Riwayat Prospek.' });
      });
    }
    draw();
  }

  // --------------------------------------------------------------------------
  // LD02 · Performa Salesperson (Frame 7–11)
  // --------------------------------------------------------------------------
  function renderPerformaSalesperson(validationError) {
    const isInvalidPeriod = !!validationError;
    const isEmptyPeriod = !isInvalidPeriod && (
      (performaState.appliedType === 'Bulan' && performaState.appliedMonth !== '10') ||
      (performaState.appliedType === 'Rentang Waktu' && (performaState.appliedStart < '2026-01-01' || performaState.appliedStart > '2026-10-31'))
    );

    const key = performaState.appliedType === 'Minggu (Senin-Minggu)' ? 'week'
      : performaState.appliedType === 'Tahun' ? 'year' : 'month';

    const spRows = isEmptyPeriod ? [] : db().salespersons.filter(s => s.id !== 'sp-bima');
    const totalWon = spRows.reduce((acc, s) => acc + s.metrics[key].won, 0);
    const totalLost = spRows.reduce((acc, s) => acc + s.metrics[key].lost, 0);
    const totalRev = spRows.reduce((acc, s) => acc + s.metrics[key].revenue, 0);

    let filterInputs = '';
    if (performaState.periodType === 'Bulan') {
      filterInputs = `
        <div>
          <label class="form-label" for="perf-month">Bulan</label>
          <select id="perf-month" class="form-select">
            <option value="09" ${performaState.month === '09' ? 'selected' : ''}>September</option>
            <option value="10" ${performaState.month === '10' ? 'selected' : ''}>Oktober</option>
          </select>
        </div>
        <div>
          <label class="form-label" for="perf-year">Tahun</label>
          <select id="perf-year" class="form-select">
            <option value="2026" ${performaState.year === '2026' ? 'selected' : ''}>2026</option>
          </select>
        </div>
      `;
    } else if (performaState.periodType === 'Tahun') {
      filterInputs = `
        <div>
          <label class="form-label" for="perf-year">Tahun</label>
          <select id="perf-year" class="form-select">
            <option value="2026" selected>2026</option>
          </select>
        </div>
      `;
    } else {
      filterInputs = `
        <div>
          <label class="form-label" for="perf-start">Tanggal Awal</label>
          <input id="perf-start" type="date" class="form-control ${isInvalidPeriod ? 'form-control--error' : ''}" value="${performaState.startDate}" />
        </div>
        <div>
          <label class="form-label" for="perf-end">Tanggal Akhir</label>
          <input id="perf-end" type="date" class="form-control" value="${performaState.endDate}" />
        </div>
      `;
    }

    let contentArea = '';
    if (isInvalidPeriod) {
      contentArea = `
        <div class="banner banner--danger">${esc(validationError)}</div>
        <div class="card"><p style="margin:0;font-weight:600;">Tentukan periode yang valid, lalu pilih Terapkan Filter.</p></div>
      `;
    } else if (isEmptyPeriod) {
      contentArea = `
        <div class="kpi-grid">
          <div class="kpi-card"><div class="kpi-card__label">Jumlah Closed Won</div><div class="kpi-card__value">0</div></div>
          <div class="kpi-card"><div class="kpi-card__label">Jumlah Closed Lost</div><div class="kpi-card__value">0</div></div>
          <div class="kpi-card"><div class="kpi-card__label">Total Revenue</div><div class="kpi-card__value">Rp 0</div></div>
        </div>
        <div class="card"><h3 class="card__title">Per Salesperson</h3><p class="form-helper" style="margin:0;">Tidak ada data pada periode ini.</p></div>
        <div class="card"><h3 class="card__title">Rincian Prospek</h3><p class="form-helper" style="margin:0;">Belum ada prospek Closed Won atau Closed Lost pada periode ini.</p></div>
      `;
    } else {
      const dealsList = performaState.rincianTab === 'won' ? db().closedWonDeals : db().closedLostDeals;
      const selectedDeal = dealsList.find(d => d.name === performaState.selectedDealName);

      let rincianRight = '';
      if (!selectedDeal) {
        rincianRight = `
          <div style="color:var(--color-text-secondary);font-size:14px;">
            <p style="margin-top:0;">Pilih nama prospek untuk melihat rincian.</p>
            <p style="margin-bottom:0;">Revenue dihitung berdasarkan tanggal Closed Won. Closed Lost tidak memiliki revenue.</p>
          </div>
        `;
      } else if (performaState.rincianTab === 'won') {
        rincianRight = `
          <div>
            <h4 style="margin:0 0 12px;">Rincian Closed Won</h4>
            <div class="form-row-2" style="margin-bottom:14px;">
              <div><div class="form-helper" style="margin:0;">Nama Prospek</div><strong>${esc(selectedDeal.name)}</strong></div>
              <div><div class="form-helper" style="margin:0;">Salesperson Penanganan</div><strong>${esc(selectedDeal.salesperson)}</strong></div>
              <div><div class="form-helper" style="margin:0;">Nilai Deal</div><strong>${formatRp(selectedDeal.dealValue)}</strong></div>
              <div><div class="form-helper" style="margin:0;">Tanggal Closed Won</div><strong>${esc(selectedDeal.date)}</strong></div>
            </div>
            <button class="btn btn--secondary btn--sm" type="button" id="btn-close-rincian">Tutup Rincian</button>
          </div>
        `;
      } else {
        rincianRight = `
          <div>
            <h4 style="margin:0 0 12px;">Rincian Closed Lost</h4>
            <div style="margin-bottom:10px;"><div class="form-helper" style="margin:0;">Nama Prospek</div><strong>${esc(selectedDeal.name)}</strong></div>
            <p class="form-helper" style="margin:0 0 14px;">Closed Lost tidak memiliki revenue.</p>
            <button class="btn btn--secondary btn--sm" type="button" id="btn-close-rincian">Tutup Rincian</button>
          </div>
        `;
      }

      contentArea = `
        <div class="kpi-grid">
          <div class="kpi-card"><div class="kpi-card__label">Jumlah Closed Won</div><div class="kpi-card__value">${totalWon}</div></div>
          <div class="kpi-card"><div class="kpi-card__label">Jumlah Closed Lost</div><div class="kpi-card__value">${totalLost}</div></div>
          <div class="kpi-card"><div class="kpi-card__label">Total Revenue</div><div class="kpi-card__value">${formatRp(totalRev)}</div></div>
        </div>
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
            <h3 class="card__title" style="margin:0;">Per Salesperson</h3>
            <span class="form-helper" style="margin:0;">Pilih salesperson untuk melihat detail.</span>
          </div>
          <div class="table-wrap" style="margin-bottom:0;">
            <table class="data-table">
              <thead><tr><th>Salesperson</th><th>Closed Won</th><th>Closed Lost</th><th>Revenue</th><th>Prospek Aktif</th><th></th></tr></thead>
              <tbody>
                ${db().salespersons.map(s => `
                  <tr class="data-table__row--clickable" onclick="MB.manager.openDetailSalesperson('${s.id}')">
                    <td>
                      <div style="display:flex;align-items:center;gap:8px;">
                        <span class="avatar avatar--sm">${window.MB.initials(s.name)}</span>
                        <strong>${esc(s.name)}</strong>
                      </div>
                    </td>
                    <td>${s.metrics[key].won}</td>
                    <td>${s.metrics[key].lost}</td>
                    <td>${formatRp(s.metrics[key].revenue)}</td>
                    <td>${s.activeLoad}</td>
                    <td class="data-table__chevron">&rsaquo;</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
        <div class="card">
          <div class="btn-group" style="margin-bottom:14px;">
            <h3 class="card__title" style="margin:0 12px 0 0;">Rincian Prospek</h3>
            <button type="button" class="btn btn--sm ${performaState.rincianTab === 'won' ? 'btn--primary' : 'btn--secondary'}" id="tab-rincian-won">Closed Won</button>
            <button type="button" class="btn btn--sm ${performaState.rincianTab === 'lost' ? 'btn--primary' : 'btn--secondary'}" id="tab-rincian-lost">Closed Lost</button>
          </div>
          <div class="split-grid">
            <div class="table-wrap" style="margin-bottom:0;">
              <table class="data-table">
                <thead><tr><th>Nama Prospek</th><th></th></tr></thead>
                <tbody>
                  ${dealsList.map(d => `
                    <tr class="data-table__row--clickable ${performaState.selectedDealName === d.name ? 'data-table__row--selected' : ''}"
                        onclick="MB.manager._selectDeal('${esc(d.name)}')">
                      <td><strong>${esc(d.name)}</strong></td>
                      <td class="data-table__chevron">&rsaquo;</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
            <div style="padding:8px 12px;">${rincianRight}</div>
          </div>
        </div>
      `;
    }

    setMain(`
      ${renderHeader('Performa Salesperson', null, 'Ringkasan performa tim sales pada periode terpilih.')}
      <div class="card">
        <div class="btn-group" style="margin-bottom:14px;">
          ${['Minggu (Senin-Minggu)', 'Bulan', 'Tahun', 'Rentang Waktu'].map(pt => `
            <button type="button" class="btn btn--sm ${performaState.periodType === pt ? 'btn--primary' : 'btn--secondary'}"
              onclick="MB.manager._setPeriodType('${pt}')">${esc(pt)}</button>
          `).join('')}
        </div>
        <div style="display:flex;align-items:flex-end;gap:14px;flex-wrap:wrap;">
          ${filterInputs}
          <button type="button" class="btn btn--primary" id="btn-apply-filter">Terapkan Filter</button>
        </div>
        <p class="form-helper" style="margin-top:10px;">Pilih bulan dan tahun langsung. Mode Tahun hanya meminta tahun; mode Minggu memilih satu pekan. Tanggal awal dan akhir hanya untuk Rentang Waktu.</p>
      </div>
      ${contentArea}
    `, 'performa');

    document.getElementById('btn-apply-filter').addEventListener('click', () => {
      if (performaState.periodType === 'Bulan') {
        performaState.month = document.getElementById('perf-month').value;
        performaState.year = document.getElementById('perf-year').value;
        performaState.appliedMonth = performaState.month;
        performaState.appliedYear = performaState.year;
        performaState.appliedStart = `${performaState.year}-${performaState.month}-01`;
        performaState.appliedEnd = `${performaState.year}-${performaState.month}-31`;
      } else if (performaState.periodType === 'Tahun') {
        performaState.year = document.getElementById('perf-year').value;
        performaState.appliedStart = `${performaState.year}-01-01`;
        performaState.appliedEnd = `${performaState.year}-12-31`;
      } else {
        const s = document.getElementById('perf-start').value;
        const e = document.getElementById('perf-end').value;
        performaState.startDate = s;
        performaState.endDate = e;
        if (!s || !e || s > e) return renderPerformaSalesperson('Tanggal awal tidak boleh setelah tanggal akhir.');
        performaState.appliedStart = s;
        performaState.appliedEnd = e;
      }
      performaState.appliedType = performaState.periodType;
      performaState.selectedDealName = null;
      renderPerformaSalesperson();
    });

    const wonBtn = document.getElementById('tab-rincian-won');
    const lostBtn = document.getElementById('tab-rincian-lost');
    if (wonBtn) wonBtn.addEventListener('click', () => { performaState.rincianTab = 'won'; performaState.selectedDealName = null; renderPerformaSalesperson(); });
    if (lostBtn) lostBtn.addEventListener('click', () => { performaState.rincianTab = 'lost'; performaState.selectedDealName = null; renderPerformaSalesperson(); });
    const closeBtn = document.getElementById('btn-close-rincian');
    if (closeBtn) closeBtn.addEventListener('click', () => { performaState.selectedDealName = null; renderPerformaSalesperson(); });

    window.MB.manager._setPeriodType = function (pt) {
      performaState.periodType = pt;
      if (pt === 'Minggu (Senin-Minggu)') { performaState.startDate = '2026-10-19'; performaState.endDate = '2026-10-25'; }
      renderPerformaSalesperson();
    };
    window.MB.manager._selectDeal = function (name) { performaState.selectedDealName = name; renderPerformaSalesperson(); };
  }

  // --------------------------------------------------------------------------
  // LD03 · Detail Salesperson (Frame 12–13)
  // --------------------------------------------------------------------------
  function openDetailSalesperson(spId) {
    const sp = db().salespersons.find(s => s.id === spId);
    if (!sp) return;
    const key = performaState.appliedType === 'Minggu (Senin-Minggu)' ? 'week'
      : performaState.appliedType === 'Tahun' ? 'year' : 'month';
    const m = sp.metrics[key];

    const allPast = sp.pastProspects || [];
    const cntAktif = allPast.filter(x => x.result === 'Aktif').length;
    const cntWon = allPast.filter(x => x.result === 'Closed Won').length;
    const cntLost = allPast.filter(x => x.result === 'Closed Lost').length;

    const q = detailSpFilter.search.trim().toLowerCase();
    const filtered = allPast.filter(pp => {
      const matchQ = !q || pp.name.toLowerCase().includes(q);
      const matchR = !detailSpFilter.result || pp.result === detailSpFilter.result;
      return matchQ && matchR;
    });

    const startIdx = (detailSpFilter.page - 1) * detailSpFilter.pageSize;
    const paged = filtered.slice(startIdx, startIdx + detailSpFilter.pageSize);

    const tableArea = allPast.length === 0
      ? `<div class="card"><h3 class="card__title">Prospek yang Pernah Ditangani</h3><p class="form-helper" style="margin:0;">Belum ada prospek yang ditangani. Angka performa 0.</p></div>`
      : `<div class="card">
          <h3 class="card__title">Prospek yang Pernah Ditangani</h3>
          <p class="form-helper" style="margin:-6px 0 14px;">${allPast.length} prospek: ${cntAktif} aktif, ${cntWon} Closed Won, dan ${cntLost} Closed Lost.</p>
          <div class="toolbar">
            <div class="toolbar__field toolbar__field--grow">
              <label class="toolbar__label" for="dsp-search">Cari prospek</label>
              <input id="dsp-search" class="form-control" type="text" value="${esc(detailSpFilter.search)}" placeholder="Nama prospek..." />
            </div>
            <div class="toolbar__field">
              <label class="toolbar__label" for="dsp-result">Hasil</label>
              <select id="dsp-result" class="form-select">
                <option value="">Semua hasil</option>
                <option value="Aktif" ${detailSpFilter.result === 'Aktif' ? 'selected' : ''}>Aktif</option>
                <option value="Closed Won" ${detailSpFilter.result === 'Closed Won' ? 'selected' : ''}>Closed Won</option>
                <option value="Closed Lost" ${detailSpFilter.result === 'Closed Lost' ? 'selected' : ''}>Closed Lost</option>
              </select>
            </div>
            <button type="button" class="btn btn--secondary btn--sm" id="btn-dsp-reset">Reset filter</button>
          </div>
          <div class="table-wrap" style="margin-bottom:14px;">
            <table class="data-table">
              <thead><tr><th>Nama Prospek</th><th>Hasil</th></tr></thead>
              <tbody>
                ${paged.length ? paged.map(pp => `
                  <tr>
                    <td><strong>${esc(pp.name)}</strong></td>
                    <td><span class="badge ${pp.result === 'Closed Won' ? 'badge--prog-won' : (pp.result === 'Closed Lost' ? 'badge--prog-lost' : 'badge--prog-active')}">${esc(pp.result)}</span></td>
                  </tr>
                `).join('') : '<tr><td colspan="2" class="muted-cell">Tidak ada prospek sesuai filter.</td></tr>'}
              </tbody>
            </table>
          </div>
          ${renderPagination(filtered.length, detailSpFilter.page, detailSpFilter.pageSize, 'MB.manager._dspPage', 'prospek')}
        </div>`;

    setMain(`
      ${renderHeader(`Detail Salesperson: ${sp.name}`, [
        { label: 'Performa Salesperson', onclick: 'MB.manager.openMenu("performa")' },
        { label: sp.name }
      ])}
      <div class="card" style="display:flex;align-items:center;gap:14px;">
        <div class="avatar avatar--lg">${window.MB.initials(sp.name)}</div>
        <div>
          <h2 style="margin:0;font-size:20px;">${esc(sp.name)}</h2>
          <div class="form-helper" style="margin:4px 0 0;">Salesperson &middot; Lama Bekerja: ${esc(sp.tenure)}</div>
        </div>
      </div>
      <p class="form-helper" style="margin-bottom:10px;">Periode: ${window.MB.formatDateIndo(performaState.appliedStart)} &ndash; ${window.MB.formatDateIndo(performaState.appliedEnd)}</p>
      <div class="kpi-grid kpi-grid--4">
        <div class="kpi-card"><div class="kpi-card__label">Jumlah Closed Won</div><div class="kpi-card__value">${m.won}</div></div>
        <div class="kpi-card"><div class="kpi-card__label">Jumlah Closed Lost</div><div class="kpi-card__value">${m.lost}</div></div>
        <div class="kpi-card"><div class="kpi-card__label">Total Revenue</div><div class="kpi-card__value" style="font-size:22px;">${formatRp(m.revenue)}</div></div>
        <div class="kpi-card"><div class="kpi-card__label">Prospek Aktif</div><div class="kpi-card__value">${sp.activeLoad}</div></div>
      </div>
      ${tableArea}
      <button class="btn btn--secondary" type="button" onclick="MB.manager.openMenu('performa')">Kembali ke Performa Salesperson</button>
    `, 'performa');

    const sEl = document.getElementById('dsp-search');
    const rEl = document.getElementById('dsp-result');
    const rstEl = document.getElementById('btn-dsp-reset');
    if (sEl) sEl.addEventListener('input', (e) => { detailSpFilter.search = e.target.value; detailSpFilter.page = 1; openDetailSalesperson(spId); });
    if (rEl) rEl.addEventListener('change', (e) => { detailSpFilter.result = e.target.value; detailSpFilter.page = 1; openDetailSalesperson(spId); });
    if (rstEl) rstEl.addEventListener('click', () => { detailSpFilter = { search: '', result: '', page: 1, pageSize: 10 }; openDetailSalesperson(spId); });
    window.MB.manager._dspPage = (pg) => { detailSpFilter.page = pg; openDetailSalesperson(spId); };
  }

  // --------------------------------------------------------------------------
  // LD04 · Sales Progress Aktif (Frame 14–18)
  // --------------------------------------------------------------------------
  function renderSalesProgressAktif() {
    const baseActive = db().prospects.filter(p => p.active);
    const q = activeProgFilter.search.trim().toLowerCase();

    const filtered = baseActive.filter(p => {
      const compName = getCompanyName(p).toLowerCase();
      const matchQ = !q || p.name.toLowerCase().includes(q) || compName.includes(q);
      const matchProg = !activeProgFilter.progress || p.progress === activeProgFilter.progress;
      const matchSp = !activeProgFilter.salesperson || (p.assigned && p.assigned.includes(activeProgFilter.salesperson));
      return matchQ && matchProg && matchSp;
    });

    const startIdx = (activeProgFilter.page - 1) * activeProgFilter.pageSize;
    const paged = filtered.slice(startIdx, startIdx + activeProgFilter.pageSize);

    const toolbar = `
      <div class="toolbar">
        <div class="toolbar__field toolbar__field--grow">
          <label class="toolbar__label" for="ap-search">Cari prospek</label>
          <input id="ap-search" class="form-control" type="text" value="${esc(activeProgFilter.search)}" placeholder="Nama prospek atau perusahaan" />
        </div>
        <div class="toolbar__field">
          <label class="toolbar__label" for="ap-prog">Status Progress</label>
          <select id="ap-prog" class="form-select">
            <option value="">Semua status</option>
            ${window.MB.PROGRESS_ORDER.filter(x => x !== 'Closed Won' && x !== 'Closed Lost').map(o => `<option value="${o}" ${activeProgFilter.progress === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}
          </select>
        </div>
        <div class="toolbar__field">
          <label class="toolbar__label" for="ap-sp">Salesperson</label>
          <select id="ap-sp" class="form-select">
            <option value="">Semua salesperson</option>
            ${db().salespersons.filter(s => s.id !== 'sp-bima').map(s => `<option value="${s.id}" ${activeProgFilter.salesperson === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}
          </select>
        </div>
        <button type="button" class="btn btn--secondary btn--sm" id="btn-ap-reset">Reset filter</button>
      </div>
    `;

    const body = paged.length === 0
      ? `<div class="empty-box"><div class="empty-box__title">Tidak ada prospek aktif.</div></div>`
      : `
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Nama Prospek</th><th>Status Progress</th><th>Salesperson Penanganan</th><th>Aktivitas Terakhir</th><th></th></tr></thead>
            <tbody>
              ${paged.map(p => {
                const spText = window.MB.formatTeamRole(p);
                const noAct = p.lastActivity === 'Belum ada aktivitas';
                return `
                  <tr class="data-table__row--clickable" onclick="MB.manager.openDetailProspekReadonly('${p.id}')">
                    <td><strong>${esc(p.name)}</strong><span class="data-table__sub">${esc(getCompanyName(p))}</span></td>
                    <td><span class="badge ${window.MB.progressBadgeClass(p.progress)}">${esc(p.progress)}</span></td>
                    <td class="${p.assigned.length === 0 ? 'muted-cell' : ''}">${esc(spText)}</td>
                    <td class="${noAct ? 'muted-cell' : ''}">${esc(p.lastActivity)}</td>
                    <td class="data-table__chevron">&rsaquo;</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
        ${renderPagination(filtered.length, activeProgFilter.page, activeProgFilter.pageSize, 'MB.manager._apPage', 'prospek aktif')}
      `;

    setMain(`
      ${renderHeader('Sales Progress Aktif', null, 'Prospek yang proses sales-nya masih aktif.')}
      ${toolbar}
      ${body}
      <p class="form-helper">Hanya melihat data. Pilih prospek untuk melihat detail dan riwayat.</p>
    `, 'sales-progress');

    document.getElementById('ap-search').addEventListener('input', (e) => { activeProgFilter.search = e.target.value; activeProgFilter.page = 1; renderSalesProgressAktif(); });
    document.getElementById('ap-prog').addEventListener('change', (e) => { activeProgFilter.progress = e.target.value; activeProgFilter.page = 1; renderSalesProgressAktif(); });
    document.getElementById('ap-sp').addEventListener('change', (e) => { activeProgFilter.salesperson = e.target.value; activeProgFilter.page = 1; renderSalesProgressAktif(); });
    document.getElementById('btn-ap-reset').addEventListener('click', () => { activeProgFilter = { search: '', progress: '', salesperson: '', page: 1, pageSize: 10 }; renderSalesProgressAktif(); });
    window.MB.manager._apPage = (pg) => { activeProgFilter.page = pg; renderSalesProgressAktif(); };
  }

  function openDetailProspekReadonly(prospectId) {
    const p = db().prospects.find(x => x.id === prospectId);
    if (!p) return;
    const trailSteps = window.MB.PROGRESS_ORDER;
    const timText = window.MB.formatTeamRole(p);

    const historyHtml = p.history.length
      ? `<div class="timeline">${p.history.map((h, idx) => {
          const hid = h.id || `rh-${idx}`;
          const isOpen = !!expandedReadonlyHist[hid];
          const d = h.detail || {};
          return `
            <div class="timeline__item">
              <div class="timeline__meta"><span>${esc(h.date)}</span><span class="badge badge--prog-neutral">${esc(h.type)}</span></div>
              <div class="timeline__title">${esc(h.summary)}</div>
              <div class="timeline__actor">Pelaku: ${esc(h.actor)}</div>
              ${isOpen ? `
                <div class="timeline__detail">
                  ${Object.keys(d).length
                    ? Object.keys(d).map(k => `<div><strong>${esc(k.charAt(0).toUpperCase() + k.slice(1))}:</strong> ${esc(d[k])}</div>`).join('')
                    : `<div>${esc(h.summary)}</div>`}
                </div>
              ` : ''}
              <button type="button" class="btn--link" onclick="MB.manager._toggleReadonlyHist('${p.id}', '${hid}')">
                ${isOpen ? '&#9662; Sembunyikan isi' : '&#9656; Lihat Isi Lengkap'}
              </button>
            </div>
          `;
        }).join('')}</div>`
      : '<p class="form-helper">Riwayat masih kosong.</p>';

    setMain(`
      ${renderHeader('Detail Prospek', [
        { label: 'Sales Progress Aktif', onclick: 'MB.manager.openMenu("sales-progress")' },
        { label: p.name }
      ])}
      <div class="card" style="display:flex;align-items:center;gap:16px;">
        <div class="avatar avatar--lg">${window.MB.initials(p.name)}</div>
        <div>
          <h2 style="margin:0;font-size:20px;">${esc(p.name)}</h2>
          <div style="color:var(--color-text-secondary);margin:3px 0 8px;">${esc(p.roleTitle)}, ${esc(getCompanyName(p))}</div>
          <div class="btn-group" style="gap:8px;">
            <span class="badge ${window.MB.interestBadgeClass(p.interest)}">${esc(p.interest)}</span>
            <span class="badge ${window.MB.progressBadgeClass(p.progress)}">${esc(p.progress)}</span>
            <span class="form-helper" style="margin:0;">Tim: ${esc(timText)}</span>
          </div>
        </div>
      </div>
      <div class="banner banner--info">Hanya melihat data &middot; Perubahan dilakukan melalui menu terkait.</div>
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
            ${p.relations && p.relations.length ? p.relations.map(r => `
              <div><strong style="color:var(--color-primary-700);">${esc(r.targetName)}</strong><div class="form-helper" style="margin:0;">${esc(r.type)}</div></div>
            `).join('') : '<p class="form-helper" style="margin:0;">Belum ada relasi tercatat.</p>'}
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
      <button class="btn btn--secondary" type="button" onclick="MB.manager.openMenu('sales-progress')">Kembali ke Sales Progress Aktif</button>
    `, 'sales-progress');

    window.MB.manager._toggleReadonlyHist = function (pid, hid) {
      expandedReadonlyHist[hid] = !expandedReadonlyHist[hid];
      openDetailProspekReadonly(pid);
    };
  }

  // --------------------------------------------------------------------------
  // LD05 · Peringkat Salesperson (Frame 19–21)
  // --------------------------------------------------------------------------
  function renderPeringkat() {
    const isFuture = rankingMonth > '2026-10';
    const isEmpty = !isFuture && rankingMonth !== '2026-10';

    let body = '';
    if (isFuture) {
      body = `
        <div class="banner banner--danger">Bulan tidak boleh melewati bulan berjalan. Pilih bulan lain.</div>
        <div class="card" style="margin-bottom:14px;">Urutan: Closed Won terbanyak, jika sama revenue terbesar. Closed Lost hanya informasi.</div>
        <div class="card"><p style="margin:0;font-weight:600;">Pilih bulan yang valid untuk menampilkan peringkat.</p></div>
      `;
    } else if (isEmpty) {
      body = `
        <div class="card" style="margin-bottom:14px;">Urutan: Closed Won terbanyak, jika sama revenue terbesar. Closed Lost hanya informasi.</div>
        <div class="empty-box"><div class="empty-box__title">Belum ada peringkat untuk bulan ini.</div></div>
      `;
    } else {
      const ranked = db().salespersons
        .filter(s => s.id !== 'sp-bima')
        .slice()
        .sort((a, b) => {
          if (b.metrics.month.won !== a.metrics.month.won) return b.metrics.month.won - a.metrics.month.won;
          return b.metrics.month.revenue - a.metrics.month.revenue;
        });

      body = `
        <div class="card" style="margin-bottom:14px;">Urutan: Closed Won terbanyak, jika sama revenue terbesar. Closed Lost hanya informasi.</div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>Peringkat</th><th>Nama Salesperson</th><th>Closed Won</th><th>Revenue</th><th class="muted-cell">Closed Lost</th></tr>
            </thead>
            <tbody>
              ${ranked.map((s, idx) => `
                <tr>
                  <td><strong>#${idx + 1}</strong></td>
                  <td>
                    <div style="display:flex;align-items:center;gap:8px;">
                      <span class="avatar avatar--sm">${window.MB.initials(s.name)}</span>
                      <strong>${esc(s.name)}</strong>
                    </div>
                  </td>
                  <td><strong>${s.metrics.month.won}</strong></td>
                  <td>${formatRp(s.metrics.month.revenue)}</td>
                  <td class="muted-cell">${s.metrics.month.lost}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    }

    setMain(`
      ${renderHeader('Peringkat Salesperson', null, 'Peringkat bulanan untuk mengapresiasi dan membimbing salesperson.')}
      <div class="card" style="max-width:340px;">
        <label class="form-label" for="rank-month">Bulan</label>
        <select id="rank-month" class="form-select ${isFuture ? 'form-select--error' : ''}">
          <option value="2026-09" ${rankingMonth === '2026-09' ? 'selected' : ''}>September 2026</option>
          <option value="2026-10" ${rankingMonth === '2026-10' ? 'selected' : ''}>Oktober 2026</option>
          <option value="2026-11" ${rankingMonth === '2026-11' ? 'selected' : ''}>November 2026</option>
        </select>
        ${!isFuture ? '<div class="form-helper">Tidak dapat memilih bulan melewati bulan berjalan.</div>' : ''}
      </div>
      ${body}
    `, 'peringkat');

    document.getElementById('rank-month').addEventListener('change', function () {
      rankingMonth = this.value;
      renderPeringkat();
    });
  }

  window.MB.manager = {
    openMenu: function (menuId) {
      if (menuId === 'list-prospek') renderListProspek();
      else if (menuId === 'sales-progress') renderSalesProgressAktif();
      else if (menuId === 'performa') renderPerformaSalesperson();
      else if (menuId === 'peringkat') renderPeringkat();
    },
    openAssignFlow,
    openDetailSalesperson,
    openDetailProspekReadonly
  };
})();
