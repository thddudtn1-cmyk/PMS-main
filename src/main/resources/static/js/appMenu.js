/**
 * 앱 메인 메뉴 — 로그인 전: 로그인 버튼만 / 로그인 후: 버그리포트·WBS 가로 배치
 */

function getAppSessionUser() {
    const userName = sessionStorage.getItem('BUG_REPORT_USER_NAME');
    const userRole = sessionStorage.getItem('BUG_REPORT_USER_ROLE');
    if (userName && userRole) {
        return { userName, userRole };
    }
    return null;
}

window.closeAllAppDropdowns = function () {
    document.querySelectorAll('.app-dropdown.open').forEach(function (el) {
        el.classList.remove('open');
    });
};

function toggleAppDropdown(menuId, event) {
    if (event) event.stopPropagation();
    const menu = document.getElementById(menuId);
    if (!menu) return;
    const wasOpen = menu.classList.contains('open');
    closeAllAppDropdowns();
    if (!wasOpen) {
        if (menuId === 'bugDropdownMenu') updateBugSubMenu();
        if (menuId === 'wbsDropdownMenu') updateWbsSubMenu();
        menu.classList.add('open');
    }
}

function getRoleDisplayName(userRole) {
    if (userRole === 'tester') return '테스터';
    if (userRole === 'developer') return '개발자';
    return '관리자';
}

window.updateAppMenus = function () {
    const u = getAppSessionUser();
    const loginBtn = document.getElementById('btnAppLogin');
    const loggedInMenu = document.getElementById('appLoggedInMenu');
    const roleBadge = document.getElementById('appUserRoleBadge');
    const heroLoginBtn = document.getElementById('btnHeroLogin');

    if (u) {
        if (loginBtn) loginBtn.style.display = 'none';
        if (loggedInMenu) loggedInMenu.style.display = 'flex';
        if (heroLoginBtn) heroLoginBtn.style.display = 'none';
        if (roleBadge) {
            roleBadge.textContent = `🪪 ${getRoleDisplayName(u.userRole)}: ${u.userName}`;
            roleBadge.style.display = 'flex';
        }
    } else {
        if (loginBtn) loginBtn.style.display = 'block';
        if (loggedInMenu) loggedInMenu.style.display = 'none';
        if (heroLoginBtn) heroLoginBtn.style.display = 'inline-flex';
        if (roleBadge) {
            roleBadge.textContent = '';
            roleBadge.style.display = 'none';
        }
        closeAllAppDropdowns();
    }

    updateBugSubMenu();
    updateWbsSubMenu();
};

function updateBugSubMenu() {
    const menu = document.getElementById('bugDropdownMenu');
    if (!menu) return;

    const u = getAppSessionUser();
    if (!u) {
        menu.innerHTML = '';
        return;
    }

    let html = '';

    if (u.userRole === 'tester') {
        html += `<button type="button" class="app-dropdown-item bug-theme" data-action="bug-capture">📸 버그 등록 (캡처) <kbd class="app-shortcut-hint">Shift+F9</kbd></button>`;
    }
    html += `<button type="button" class="app-dropdown-item bug-theme" data-action="bug-dashboard">📊 현황판</button>`;
    html += `<button type="button" class="app-dropdown-item bug-theme" data-action="bug-stats">📈 통계</button>`;

    if (u.userRole === 'developer' || u.userRole === 'admin') {
        html += `<button type="button" class="app-dropdown-item bug-theme" data-action="bug-excel">📥 엑셀 다운로드</button>`;
    }

    menu.innerHTML = html;
}

function updateWbsSubMenu() {
    const menu = document.getElementById('wbsDropdownMenu');
    if (!menu) return;

    const u = getAppSessionUser();
    if (!u) {
        menu.innerHTML = '';
        return;
    }

    const dashboardLabel = u.userRole === 'developer' ? '📋 나의 할일' : '📋 작업 현황';
    let html = `<button type="button" class="app-dropdown-item wbs-theme" data-action="wbs-dashboard">${dashboardLabel}</button>`;

    if (u.userRole === 'admin' || u.userRole === 'tester') {
        html += `<button type="button" class="app-dropdown-item wbs-theme" data-action="wbs-stats">📊 통계</button>`;
    }
    if (u.userRole === 'admin') {
        html += `<button type="button" class="app-dropdown-item wbs-theme" data-action="wbs-upload">📂 엑셀 업로드</button>`;
        html += `<button type="button" class="app-dropdown-item wbs-theme" data-action="wbs-excel">📥 엑셀 다운로드</button>`;
    }

    menu.innerHTML = html;
}

function handleBugDropdownAction(action) {
    closeAllAppDropdowns();
    switch (action) {
        case 'bug-capture':
            if (typeof startBugReportProcess === 'function') startBugReportProcess();
            break;
        case 'bug-dashboard':
            if (typeof openUnifiedDashboard === 'function') openUnifiedDashboard();
            break;
        case 'bug-stats':
            if (typeof openStatsDashboard === 'function') openStatsDashboard();
            break;
        case 'bug-excel':
            if (typeof downloadExcelReport === 'function') downloadExcelReport();
            break;
    }
}

function handleWbsDropdownAction(action) {
    closeAllAppDropdowns();
    switch (action) {
        case 'wbs-dashboard':
            if (typeof openWbsDashboard === 'function') openWbsDashboard();
            break;
        case 'wbs-stats':
            if (typeof openWbsStatsDashboard === 'function') openWbsStatsDashboard();
            break;
        case 'wbs-upload':
            if (typeof showWbsModal === 'function') showWbsModal('wbsUploadModal');
            break;
        case 'wbs-excel':
            if (typeof downloadWbsExcel === 'function') downloadWbsExcel();
            break;
    }
}

function initAppMenu() {
    const loginBtn = document.getElementById('btnAppLogin');
    const logoutBtn = document.getElementById('btnAppLogout');
    const bugMain = document.getElementById('btnBugReportMain');
    const wbsMain = document.getElementById('btnWbsMain');
    const bugMenu = document.getElementById('bugDropdownMenu');
    const wbsMenu = document.getElementById('wbsDropdownMenu');

    if (loginBtn) {
        loginBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            closeAllAppDropdowns();
            if (typeof showModal === 'function') showModal('bugLoginModal');
        });
    }

    if (logoutBtn) {
        logoutBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            closeAllAppDropdowns();
            if (typeof doLogout === 'function') doLogout();
        });
    }

    if (bugMain) {
        bugMain.addEventListener('click', function (e) {
            toggleAppDropdown('bugDropdownMenu', e);
        });
    }
    if (wbsMain) {
        wbsMain.addEventListener('click', function (e) {
            toggleAppDropdown('wbsDropdownMenu', e);
        });
    }

    if (bugMenu) {
        bugMenu.addEventListener('click', function (e) {
            e.stopPropagation();
            const btn = e.target.closest('[data-action]');
            if (btn) handleBugDropdownAction(btn.getAttribute('data-action'));
        });
    }
    if (wbsMenu) {
        wbsMenu.addEventListener('click', function (e) {
            e.stopPropagation();
            const btn = e.target.closest('[data-action]');
            if (btn) handleWbsDropdownAction(btn.getAttribute('data-action'));
        });
    }

    document.addEventListener('click', closeAllAppDropdowns);
    updateAppMenus();
    initCaptureShortcut();
}

function isEditableTarget(el) {
    if (!el || !el.tagName) return false;
    const tag = el.tagName.toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
    return !!el.isContentEditable;
}

function isCaptureModalOpen() {
    const ids = ['bugPaintModal', 'wbsPaintModal'];
    return ids.some(function (id) {
        const el = document.getElementById(id);
        if (!el) return false;
        return el.style.display !== 'none' && window.getComputedStyle(el).display !== 'none';
    });
}

function triggerBugCaptureShortcut() {
    const u = getAppSessionUser();
    if (!u || u.userRole !== 'tester') return;
    if (isCaptureModalOpen()) return;
    closeAllAppDropdowns();
    if (typeof startBugReportProcess === 'function') {
        startBugReportProcess();
    }
}

/**
 * 버그 캡처 단축키: Shift+F9
 * (Windows/Chrome/Edge 기본 단축키와 충돌하지 않음)
 */
function initCaptureShortcut() {
    document.addEventListener('keydown', function (e) {
        if (!e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
        if (e.key !== 'F9') return;
        if (isEditableTarget(e.target)) return;

        e.preventDefault();
        e.stopPropagation();
        triggerBugCaptureShortcut();
    }, true);
}

document.addEventListener('DOMContentLoaded', function () {
    setTimeout(initAppMenu, 300);
});
