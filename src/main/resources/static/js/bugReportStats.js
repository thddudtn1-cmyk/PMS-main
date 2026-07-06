/**
 * bugReportStats.js
 * 관리자 전용 통계 대시보드
 * 기존 bugReport.js 와 동일한 패턴으로 동적 HTML 주입 방식으로 구현
 *
 * 사용법:
 *   1. bugReport.js 아래에 이 파일을 <script> 로 추가
 *   2. bugReport.js 의 injectHtml() 마지막에 injectStatsHtml() 호출 추가
 *   3. bugReport.js 의 bindEvents()  마지막에 bindStatsEvents()  호출 추가
 *   4. 관리자 handleMainButtonClick() 에서 openStatsDashboard() 호출
 *
 * 또는 bugReport.js 직접 수정 없이 아래 주석의 방법으로 자동 연결 가능
 */

// ── Chart.js 동적 로드 (미로드 시 자동 삽입) ──────────────────
(function loadChartJs() {
    if (window.Chart) return;
    const s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.js';
    document.head.appendChild(s);
})();

// ── 전역 상태 ─────────────────────────────────────────────────
let _statsChartDoughnut = null;
let _statsChartLine     = null;

const STATS_STATUS_LABEL = { N:'미조치', Y:'조치완료', R:'재결함', CLOSED:'종결', CANCEL:'취소' };
const STATS_STATUS_COLOR = { N:'#EF9F27', Y:'#639922', R:'#E24B4A', CLOSED:'#378ADD', CANCEL:'#888780' };
const STATS_STATUS_BADGE = {
    N:      'background:#FFF8E6;color:#854F0B',
    Y:      'background:#EAF3DE;color:#3B6D11',
    R:      'background:#FCEBEB;color:#A32D2D',
    CLOSED: 'background:#E6F1FB;color:#185FA5',
    CANCEL: 'background:#F1EFE8;color:#5F5E5A'
};

// ── 1. HTML 주입 ───────────────────────────────────────────────
function injectStatsHtml() {
    const css = `
        <style id="bugStatsStyle">
        #bugStatsModal { display:none; position:fixed; z-index:10000004; left:0; top:0; width:100%; height:100%; background:rgba(0,0,0,0.75); overflow:auto; }
        .bss-wrap      { background:#f4f5f7; width:92%; max-width:1100px; margin:3% auto 40px; border-radius:10px; overflow:hidden; }
        .bss-header    { background:#2c3e50; color:#fff; padding:16px 24px; display:flex; align-items:center; justify-content:space-between; }
        .bss-header h2 { font-size:16px; font-weight:bold; margin:0; }
        .bss-close     { cursor:pointer; font-size:22px; background:none; border:none; color:#fff; line-height:1; }
        .bss-filter    { background:#fff; padding:12px 20px; display:flex; gap:10px; align-items:center; border-bottom:1px solid #e0e0e0; flex-wrap:wrap; }
        .bss-filter select { padding:6px 10px; border:1px solid #ccc; border-radius:5px; font-size:13px; font-family:inherit; }
        .bss-filter button { padding:6px 14px; background:#2c3e50; color:#fff; border:none; border-radius:5px; cursor:pointer; font-size:13px; }
        .bss-filter button:hover { background:#3d5166; }
        .bss-body      { padding:16px 20px; }
        .bss-kpi-row   { display:grid; grid-template-columns:repeat(4,1fr); gap:12px; margin-bottom:16px; }
        .bss-kpi       { background:#fff; border-radius:8px; padding:14px 16px; border:1px solid #e8e8e8; }
        .bss-kpi-label { font-size:12px; color:#888; margin-bottom:6px; }
        .bss-kpi-val   { font-size:28px; font-weight:bold; color:#2c3e50; line-height:1; }
        .bss-kpi-val.danger  { color:#c0392b; }
        .bss-kpi-val.success { color:#27ae60; }
        .bss-kpi-val.warn    { color:#e67e22; }
        .bss-kpi-sub   { font-size:11px; color:#aaa; margin-top:4px; }
        .bss-charts    { display:grid; grid-template-columns:1fr 1fr; gap:14px; margin-bottom:14px; }
        .bss-card      { background:#fff; border-radius:8px; border:1px solid #e8e8e8; padding:16px; }
        .bss-card-title{ font-size:13px; font-weight:bold; color:#2c3e50; margin-bottom:12px; }
        .bss-bar-row   { display:flex; align-items:center; gap:8px; margin-bottom:7px; }
        .bss-bar-label { font-size:12px; color:#666; width:68px; text-align:right; flex-shrink:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
        .bss-bar-bg    { flex:1; background:#f0f0f0; border-radius:4px; height:14px; overflow:hidden; }
        .bss-bar-fill  { height:100%; border-radius:4px; transition:width .5s ease; }
        .bss-bar-cnt   { font-size:12px; color:#888; width:24px; text-align:right; flex-shrink:0; }
        .bss-legend    { display:flex; flex-wrap:wrap; gap:10px; margin-bottom:10px; font-size:12px; color:#555; }
        .bss-leg-dot   { width:10px; height:10px; border-radius:2px; display:inline-block; vertical-align:middle; margin-right:4px; }
        .bss-tbl       { width:100%; border-collapse:collapse; font-size:12px; }
        .bss-tbl th    { background:#f7f8fa; padding:9px 10px; text-align:left; border-bottom:2px solid #e0e0e0; color:#555; font-size:11px; font-weight:bold; white-space:nowrap; }
        .bss-tbl td    { padding:9px 10px; border-bottom:1px solid #f0f0f0; color:#333; vertical-align:middle; }
        .bss-tbl tr:hover td { background:#fafbfc; }
        .bss-badge     { display:inline-block; padding:2px 8px; border-radius:20px; font-size:11px; font-weight:bold; }
        .bss-empty     { text-align:center; padding:28px; color:#aaa; font-size:13px; }
        @media(max-width:700px){
            .bss-kpi-row { grid-template-columns:1fr 1fr; }
            .bss-charts  { grid-template-columns:1fr; }
        }
        </style>
    `;

    const html = `
        <div id="bugStatsModal">
            <div class="bss-wrap">
                <div class="bss-header">
                    <h2>📊 버그리포트 통계 대시보드</h2>
                    <button class="bss-close" id="btnCloseStatsModal">&times;</button>
                </div>
                <div class="bss-filter">
                    <select id="bssFilterPeriod">
                        <option value="all">전체 기간</option>
                        <option value="7">최근 7일</option>
                        <option value="30">최근 30일</option>
                    </select>
                    <select id="bssFilterAssignee">
                        <option value="all">전체 담당자</option>
                    </select>
                    <select id="bssFilterStatus">
                        <option value="all">전체 상태</option>
                        <option value="N">미조치</option>
                        <option value="Y">조치완료</option>
                        <option value="R">재결함</option>
                        <option value="CLOSED">종결</option>
                        <option value="CANCEL">취소</option>
                    </select>
                    <button onclick="loadAndRenderStats()">🔄 새로고침</button>
                    <span id="bssUpdateTime" style="margin-left:auto;font-size:11px;color:#aaa;"></span>
                </div>
                <div class="bss-body">
                    <!-- KPI -->
                    <div class="bss-kpi-row">
                        <div class="bss-kpi">
                            <div class="bss-kpi-label">전체 접수</div>
                            <div class="bss-kpi-val" id="bssKpiTotal">-</div>
                            <div class="bss-kpi-sub" id="bssKpiTotalSub"></div>
                        </div>
                        <div class="bss-kpi">
                            <div class="bss-kpi-label">미조치</div>
                            <div class="bss-kpi-val danger" id="bssKpiPending">-</div>
                            <div class="bss-kpi-sub" id="bssKpiPendingSub"></div>
                        </div>
                        <div class="bss-kpi">
                            <div class="bss-kpi-label">조치 완료</div>
                            <div class="bss-kpi-val success" id="bssKpiDone">-</div>
                            <div class="bss-kpi-sub" id="bssKpiDoneSub"></div>
                        </div>
                        <div class="bss-kpi">
                            <div class="bss-kpi-label">재결함</div>
                            <div class="bss-kpi-val warn" id="bssKpiReopen">-</div>
                            <div class="bss-kpi-sub" id="bssKpiReopenSub"></div>
                        </div>
                    </div>

                    <!-- 차트 1행: 상태별 도넛 + 담당자별 바 -->
                    <div class="bss-charts">
                        <div class="bss-card">
                            <div class="bss-card-title">상태별 현황</div>
                            <div class="bss-legend" id="bssStatusLegend"></div>
                            <div style="position:relative;height:170px;">
                                <canvas id="bssStatusChart" role="img" aria-label="버그 상태별 도넛 차트"></canvas>
                            </div>
                        </div>
                        <div class="bss-card">
                            <div class="bss-card-title">담당자별 배정 현황</div>
                            <div id="bssAssigneeBar"></div>
                        </div>
                    </div>

                    <!-- 차트 2행: 테스터별 바 + 일별 추이 라인 -->
                    <div class="bss-charts">
                        <div class="bss-card">
                            <div class="bss-card-title">테스터별 접수 건수</div>
                            <div id="bssTesterBar"></div>
                        </div>
                        <div class="bss-card">
                            <div class="bss-card-title">일별 접수 추이 (최근 14일)</div>
                            <div style="position:relative;height:170px;">
                                <canvas id="bssTrendChart" role="img" aria-label="일별 버그 접수 추이 라인 차트"></canvas>
                            </div>
                        </div>
                    </div>

                    <!-- 미처리 목록 테이블 -->
                    <div class="bss-card">
                        <div class="bss-card-title">⚠ 미배정 / 미조치 목록</div>
                        <table class="bss-tbl">
                            <thead>
                                <tr>
                                    <th>버그 ID</th>
                                    <th>테스터</th>
                                    <th>접수일시</th>
                                    <th>담당자</th>
                                    <th>상태</th>
                                    <th style="width:35%;">코멘트</th>
                                </tr>
                            </thead>
                            <tbody id="bssPendingBody">
                                <tr><td colspan="6" class="bss-empty">로딩 중...</td></tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    `;

    document.head.insertAdjacentHTML('beforeend', css);
    document.body.insertAdjacentHTML('beforeend', html);
}

// ── 2. 이벤트 바인딩 ───────────────────────────────────────────
function bindStatsEvents() {
    document.getElementById('btnCloseStatsModal').addEventListener('click', function () {
        document.getElementById('bugStatsModal').style.display = 'none';
    });
    document.getElementById('bssFilterPeriod').addEventListener('change', function () { renderStats(); });
    document.getElementById('bssFilterAssignee').addEventListener('change', function () { renderStats(); });
    document.getElementById('bssFilterStatus').addEventListener('change', function () { renderStats(); });
}

// ── 3. 대시보드 열기 진입점 ────────────────────────────────────
window.openStatsDashboard = function () {
    document.getElementById('bugStatsModal').style.display = 'block';
    loadAndRenderStats();
};

// ── 4. 데이터 로드 ─────────────────────────────────────────────
let _allBugs = [];

function loadAndRenderStats() {
    $.ajax({
        url: '/api/bugreport/list.json',
        type: 'GET',
        dataType: 'json',
        success: function (data) {
            _allBugs = data || [];
            _populateAssigneeFilter();
            renderStats();
            document.getElementById('bssUpdateTime').textContent =
                '갱신: ' + new Date().toLocaleTimeString('ko-KR');
        },
        error: function () {
            alert('통계 데이터를 불러오는데 실패했습니다.');
        }
    });
}

function _populateAssigneeFilter() {
    const set = new Set(_allBugs.map(b => b.assignee).filter(Boolean));
    const sel = document.getElementById('bssFilterAssignee');
    sel.innerHTML = '<option value="all">전체 담당자</option>' +
        [...set].map(a => `<option value="${a}">${a}</option>`).join('');
}

function _getFiltered() {
    const days     = document.getElementById('bssFilterPeriod').value;
    const assignee = document.getElementById('bssFilterAssignee').value;
    const status   = document.getElementById('bssFilterStatus').value;
    const now      = Date.now();
    return _allBugs.filter(b => {
        if (days !== 'all') {
            const d = new Date(b.date).getTime();
            if (now - d > parseInt(days) * 86400000) return false;
        }
        if (assignee !== 'all' && b.assignee !== assignee) return false;
        if (status   !== 'all' && b.status   !== status)   return false;
        return true;
    });
}

// ── 5. 전체 렌더링 ─────────────────────────────────────────────
window.renderStats = function () {
    const bugs = _getFiltered();
    _renderKpi(bugs);
    _renderStatusChart(bugs);
    _renderBarChart('bssAssigneeBar', bugs, 'assignee', '#378ADD');
    _renderBarChart('bssTesterBar',   bugs, 'reporter',  '#1D9E75');
    _renderTrendChart(bugs);
    _renderPendingTable(bugs);
};

// ── 6. KPI 카드 ────────────────────────────────────────────────
function _renderKpi(bugs) {
    const total   = bugs.length;
    const pending = bugs.filter(b => b.status === 'N').length;
    const done    = bugs.filter(b => b.status === 'Y').length;
    const reopen  = bugs.filter(b => b.status === 'R').length;
    const pct = v => total > 0 ? Math.round(v / total * 100) + '%' : '-';

    document.getElementById('bssKpiTotal').textContent       = total;
    document.getElementById('bssKpiPending').textContent     = pending;
    document.getElementById('bssKpiDone').textContent        = done;
    document.getElementById('bssKpiReopen').textContent      = reopen;
    document.getElementById('bssKpiTotalSub').textContent    = '누적 접수 건수';
    document.getElementById('bssKpiPendingSub').textContent  = '전체의 ' + pct(pending);
    document.getElementById('bssKpiDoneSub').textContent     = '완료율 ' + pct(done);
    document.getElementById('bssKpiReopenSub').textContent   = '전체의 ' + pct(reopen);
}

// ── 7. 상태별 도넛 차트 ────────────────────────────────────────
function _renderStatusChart(bugs) {
    const counts = {};
    bugs.forEach(b => { counts[b.status] = (counts[b.status] || 0) + 1; });
    const labels = Object.keys(counts);
    const data   = labels.map(k => counts[k]);
    const colors = labels.map(k => STATS_STATUS_COLOR[k] || '#888');

    // 범례
    document.getElementById('bssStatusLegend').innerHTML = labels.map((k, i) =>
        `<span><span class="bss-leg-dot" style="background:${colors[i]}"></span>
         ${STATS_STATUS_LABEL[k] || k} ${data[i]}건</span>`
    ).join('');

    // 차트
    if (_statsChartDoughnut) _statsChartDoughnut.destroy();
    const ctx = document.getElementById('bssStatusChart').getContext('2d');
    _statsChartDoughnut = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels.map(k => STATS_STATUS_LABEL[k] || k),
            datasets: [{ data, backgroundColor: colors, borderWidth: 2, borderColor: '#fff' }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '65%',
            plugins: {
                legend: { display: false },
                tooltip: { callbacks: { label: ctx => ` ${ctx.label}: ${ctx.parsed}건` } }
            }
        }
    });
}

// ── 8. 수평 막대 차트 (담당자 / 테스터 공용) ──────────────────
function _renderBarChart(containerId, bugs, field, color) {
    const el  = document.getElementById(containerId);
    const map = {};
    bugs.forEach(b => {
        const k = b[field] || '알수없음';
        map[k] = (map[k] || 0) + 1;
    });
    const sorted = Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 8);
    if (!sorted.length) {
        el.innerHTML = '<div class="bss-empty">데이터 없음</div>';
        return;
    }
    const max = sorted[0][1];
    el.innerHTML = sorted.map(([label, cnt]) => `
        <div class="bss-bar-row">
            <div class="bss-bar-label" title="${label}">${label}</div>
            <div class="bss-bar-bg">
                <div class="bss-bar-fill" style="width:${Math.round(cnt / max * 100)}%;background:${color}"></div>
            </div>
            <div class="bss-bar-cnt">${cnt}</div>
        </div>
    `).join('');
}

// ── 9. 일별 추이 라인 차트 ────────────────────────────────────
function _renderTrendChart(bugs) {
    const map = {};
    bugs.forEach(b => {
        if (!b.date) return;
        const day = b.date.substring(0, 10);
        map[day] = (map[day] || 0) + 1;
    });
    const sorted = Object.entries(map).sort((a, b) => a[0].localeCompare(b[0])).slice(-14);
    const labels = sorted.map(d => d[0].substring(5));  // MM-DD
    const data   = sorted.map(d => d[1]);

    if (_statsChartLine) _statsChartLine.destroy();
    const ctx = document.getElementById('bssTrendChart').getContext('2d');
    _statsChartLine = new Chart(ctx, {
        type: 'line',
        data: {
            labels,
            datasets: [{
                label: '접수 건수',
                data,
                borderColor: '#7F77DD',
                backgroundColor: 'rgba(127,119,221,0.12)',
                borderWidth: 2,
                pointRadius: 4,
                pointBackgroundColor: '#7F77DD',
                fill: true,
                tension: 0.3
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                x: { ticks: { font: { size: 11 }, color: '#888', autoSkip: true, maxRotation: 45 } },
                y: { ticks: { font: { size: 11 }, color: '#888', stepSize: 1 }, beginAtZero: true }
            }
        }
    });
}

// ── 10. 미처리 목록 테이블 ────────────────────────────────────
function _renderPendingTable(bugs) {
    const pending = bugs.filter(b => b.status === 'N' || b.assignee === '미정');
    const tbody   = document.getElementById('bssPendingBody');

    if (!pending.length) {
        tbody.innerHTML = '<tr><td colspan="6" class="bss-empty">미처리 항목이 없습니다 👍</td></tr>';
        return;
    }

    tbody.innerHTML = pending.slice(0, 30).map(b => {
        const id      = (b.bugId || '').replace('BUG_', '');
        const comment = (b.comment || '').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        const short   = comment.length > 50 ? comment.substring(0, 50) + '…' : comment;
        const badgeStyle = STATS_STATUS_BADGE[b.status] || 'background:#eee;color:#555';
        const statusLabel = STATS_STATUS_LABEL[b.status] || b.status;
        const assigneeColor = b.assignee === '미정' ? 'color:#c0392b;font-weight:bold;' : '';
        return `<tr>
            <td style="font-family:monospace;font-size:11px;color:#555;">${id}</td>
            <td>${b.reporter || '-'}</td>
            <td style="color:#888;white-space:nowrap;">${(b.date || '').substring(0, 16)}</td>
            <td style="${assigneeColor}">${b.assignee || '미정'}</td>
            <td><span class="bss-badge" style="${badgeStyle}">${statusLabel}</span></td>
            <td style="white-space:pre-wrap;color:#555;">${short}</td>
        </tr>`;
    }).join('');
}

// ── 11. bugReport.js 자동 연결 (원본 수정 없이 후킹) ──────────
//
// bugReport.js 파일을 수정할 수 있다면 아래 주석을 참고하여 직접 호출하세요.
// 수정이 어려울 경우 이 파일 하단의 자동 후킹 코드가 대신 연결합니다.
//
// [injectHtml() 마지막에 추가]
//   injectStatsHtml();
//
// [bindEvents() 마지막에 추가]
//   bindStatsEvents();
//
// [handleMainButtonClick() 관리자 분기에 추가]
//   } else if (userInfo.userRole === 'admin') {
//       openStatsDashboard();   // ← 통계 화면
//       openUnifiedDashboard(); // ← 기존 현황판 (유지 또는 제거)
//   }
//
// ── 자동 후킹 (bugReport.js 수정 없이 연결) ───────────────────
document.addEventListener('DOMContentLoaded', function () {
    setTimeout(function () {
        injectStatsHtml();
        bindStatsEvents();
    }, 500);
});
