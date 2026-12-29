/* ==========================================================================
   MindBridge Education — Core Router & Shared Helpers (js/app.js)
   ========================================================================== */

window.MB = window.MB || {};

(function () {
  const ROLE_META = {
    salesperson: {
      defaultMenu: 'follow-up',
      menus: [
        { id: 'follow-up', label: 'Follow-up' },
        { id: 'prospek-saya', label: 'Prospek Saya' },
        { id: 'perusahaan', label: 'Perusahaan' },
        { id: 'agenda', label: 'Agenda' }
      ]
    },
    manager: {
      defaultMenu: 'list-prospek',
      menus: [
        { id: 'list-prospek', label: 'List Prospek' },
        { id: 'sales-progress', label: 'Sales Progress Aktif' },
        { id: 'performa', label: 'Performa Salesperson' },
        { id: 'peringkat', label: 'Peringkat Salesperson' }
      ]
    }
  };

  window.MB.activeRole = 'salesperson';
  window.MB.ROLE_META = ROLE_META;

  window.MB.esc = function (str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  };

  window.MB.formatRp = function (num) {
    return 'Rp ' + Number(num || 0).toLocaleString('id-ID');
  };

  window.MB.formatDateIndo = function (iso) {
    if (!iso) return '';
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const parts = iso.split('-');
    if (parts.length !== 3) return iso;
    const d = parseInt(parts[2], 10);
    const m = months[parseInt(parts[1], 10) - 1] || parts[1];
    return `${d} ${m} ${parts[0]}`;
  };

  window.MB.initials = function (name) {
    if (!name) return '?';
    return name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();
  };

  window.MB.renderAvatar = function (person, sizeClass) {
    const cls = sizeClass ? `avatar ${sizeClass}` : 'avatar';
    if (person && person.photoDataUrl) {
      return `<span class="${cls}"><img src="${person.photoDataUrl}" alt="${window.MB.esc(person.name || 'Foto')}" /></span>`;
    }
    return `<span class="${cls}">${window.MB.initials(person ? person.name : '?')}</span>`;
  };

  window.MB.interestBadgeClass = function (val) {
    if (val === 'Hot Lead') return 'badge--hot';
    if (val === 'Warm Lead') return 'badge--warm';
    if (val === 'Cold Lead') return 'badge--cold';
    return 'badge--cust';
  };

  window.MB.progressBadgeClass = function (val) {
    if (val === 'Closed Won') return 'badge--prog-won';
    if (val === 'Closed Lost') return 'badge--prog-lost';
    if (['Pitching', 'Proposal', 'Connected'].includes(val)) return 'badge--prog-active';
    return 'badge--prog-neutral';
  };

  window.MB.isStatusJump = function (fromStatus, toStatus) {
    if (!fromStatus || !toStatus || fromStatus === toStatus) return false;
    const order = window.MB.PROGRESS_ORDER;
    const fromIdx = order.indexOf(fromStatus);
    const toIdx = order.indexOf(toStatus);
    if (fromIdx === -1 || toIdx === -1) return false;
    if (toStatus === 'Closed Won' && fromStatus !== 'Proposal') return true;
    if (toIdx - fromIdx > 1 && toStatus !== 'Closed Lost') return true;
    return false;
  };

  window.MB.formatTeamRole = function (p) {
    if (!p.assigned || p.assigned.length === 0) return 'Belum di-assign';
    const sales = window.MB.db.salespersons;
    if (p.assigned.length === 1) {
      const sp = sales.find(s => s.id === p.assigned[0]);
      return sp ? sp.name : '-';
    }
    return p.assigned.map(id => {
      const sp = sales.find(s => s.id === id);
      if (!sp) return id;
      return `${sp.name} (${id === p.leaderId ? 'Leader' : 'Anggota'})`;
    }).join(', ');
  };

  window.MB.renderSidebar = function (activeMenuId) {
    const meta = ROLE_META[window.MB.activeRole];
    const navEl = document.getElementById('sidebar-nav');
    if (!navEl) return;

    navEl.innerHTML = meta.menus.map(m => `
      <button type="button"
        class="sidebar__item ${m.id === activeMenuId ? 'sidebar__item--active' : ''}"
        data-menu="${m.id}">
        ${window.MB.esc(m.label)}
      </button>
    `).join('');

    navEl.querySelectorAll('.sidebar__item').forEach(btn => {
      btn.addEventListener('click', () => {
        window.MB.navigateMenu(btn.getAttribute('data-menu'));
      });
    });
  };

  window.MB.navigateMenu = function (menuId) {
    if (window.MB.activeRole === 'salesperson' && window.MB.salesperson) {
      window.MB.salesperson.openMenu(menuId);
    } else if (window.MB.activeRole === 'manager' && window.MB.manager) {
      window.MB.manager.openMenu(menuId);
    }
  };

  window.MB.switchRole = function (role) {
    window.MB.activeRole = role;
    const sel = document.getElementById('role-switcher');
    if (sel) sel.value = role;
    window.MB.navigateMenu(ROLE_META[role].defaultMenu);
  };

  window.MB.setMainContent = function (html, activeMenuId) {
    window.MB.renderSidebar(activeMenuId);
    const main = document.getElementById('main-content');
    if (main) {
      main.innerHTML = html;
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  };

  window.MB.showModal = function (title, bodyHtml, actionsHtml) {
    const root = document.getElementById('modal-root');
    if (!root) return;
    root.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal" role="dialog" aria-modal="true">
          <h3 class="modal__title">${window.MB.esc(title)}</h3>
          <div class="modal__body">${bodyHtml}</div>
          <div class="btn-group">${actionsHtml}</div>
        </div>
      </div>
    `;
  };

  window.MB.closeModal = function () {
    const root = document.getElementById('modal-root');
    if (root) root.innerHTML = '';
  };

  window.MB.initApp = function () {
    const sel = document.getElementById('role-switcher');
    if (sel) {
      sel.addEventListener('change', () => window.MB.switchRole(sel.value));
    }
    window.MB.switchRole('salesperson');
  };
})();
