/**
 * projectWbsStats.js
 * 프로젝트 WBS 통계 대시보드 (bugReportStats.js 와 동일 UI 패턴)
 */

(function loadChartJsForWbsStats() {
    if (window.Chart) return;
    const s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.js';
    document.head.appendChild(s);
})();

let _wbsStatsChartStatus = null;
let _wbsStatsChartProgress = null;
let _allWbsStatsTasks = [];

const WBS_STATS_STATUS_LABEL = { BEFORE: '개발 전', IN_PROGRESS: '개발 중', DONE: '개발 완료' };
const WBS_STATS_STATUS_COLOR = { BEFORE: '#95a5a6', IN_PROGRESS: '#3498db', DONE: '#27ae60' };
const WBS_STATS_STATUS_BADGE = {
    BEFORE: 'background:#F1EFE8;color:#5F5E5A',
    IN_PROGRESS: 'background:#E6F1FB;color:#185FA5',
    DONE: 'background:#EAF3DE;color:#3B6D11'
};

function injectWbsStatsHtml() {
    if (document.getElementById('wbsStatsModal')) return;

    const css = `
        <style id="wbsStatsStyle">
        #wbsStatsModal { display:none; position:fixed; z-index:10000009; left:0; top:0; width:100%; height:100%; background:rgba(0,0,0,0.75); overflow:auto; }
        </style>
    `;

    const html = `
        <div id="wbsStatsModal">
            <div class="bss-wrap">
                <div class="bss-header" style="background:#2980b9;">
                    <h2>📊 프로젝트 WBS 통계 대시보드</h2>
                    <button class="bss-close" id="btnCloseWbsStatsModal">&times;</button>
                </div>
                <div class="bss-filter">
                    <select id="wbsStatsFilterAssignee">
                        <option value="all">전체 담당자</option>
                    </select>
                    <select id="wbsStatsFilterStatus">
                        <option value="all">전체 상태</option>
                        <option value="BEFORE">개발 전</option>
                        <option value="IN_PROGRESS">개발 중</option>
                        <option value="DONE">개발 완료</option>
                    </select>
                    <select id="wbsStatsFilterDelay">
                        <option value="all">전체</option>
                        <option value="delayed">지연만</option>
                    </select>
                    <button onclick="loadAndRenderWbsStats()">🔄 새로고침</button>
                    <span id="wbsStatsUpdateTime" style="margin-left:auto;font-size:11px;color:#aaa;"></span>
                </div>
                <div class="bss-body">
                    <div class="bss-kpi-row">
                        <div class="bss-kpi">
                            <div class="bss-kpi-label">전체 진척도 (일정)</div>
                            <div class="bss-kpi-val" id="wbsStatsKpiSchedule">-</div>
                            <div class="bss-kpi-sub" id="wbsStatsKpiScheduleSub"></div>
                        </div>
                        <div class="bss-kpi">
                            <div class="bss-kpi-label">개발 진척도 (완료)</div>
                            <div class="bss-kpi-val success" id="wbsStatsKpiDev">-</div>
                            <div class="bss-kpi-sub" id="wbsStatsKpiDevSub"></div>
                        </div>
                        <div class="bss-kpi">
                            <div class="bss-kpi-label">지연 작업</div>
                            <div class="bss-kpi-val danger" id="wbsStatsKpiDelayed">-</div>
                            <div class="bss-kpi-sub" id="wbsStatsKpiDelayedSub"></div>
                        </div>
                        <div class="bss-kpi">
                            <div class="bss-kpi-label">최대 지연</div>
                            <div class="bss-kpi-val warn" id="wbsStatsKpiMaxDelay">-</div>
                            <div class="bss-kpi-sub" id="wbsStatsKpiMaxDelaySub"></div>
                        </div>
                    </div>

                    <div class="bss-charts">
                        <div class="bss-card">
                            <div class="bss-card-title">전체 vs 개발 진척도</div>
                            <div style="position:relative;height:170px;">
                                <canvas id="wbsStatsProgressChart" role="img" aria-label="진척도 비교 차트"></canvas>
                            </div>
                        </div>
                        <div class="bss-card">
                            <div class="bss-card-title">작업 상태별 현황</div>
                            <div class="bss-legend" id="wbsStatsStatusLegend"></div>
                            <div style="position:relative;height:170px;">
                                <canvas id="wbsStatsStatusChart" role="img" aria-label="WBS 상태별 도넛 차트"></canvas>
                            </div>
                        </div>
                    </div>

                    <div class="bss-charts">
                        <div class="bss-card">
                            <div class="bss-card-title">개발자별 개발 진척도</div>
                            <div id="wbsStatsDevBar"></div>
                        </div>
                        <div class="bss-card">
                            <div class="bss-card-title">개발자별 지연 건수</div>
                            <div id="wbsStatsDelayBar"></div>
                        </div>
                    </div>

                    <div class="bss-card">
                        <div class="bss-card-title">⚠ 지연 작업 목록</div>
                        <table class="bss-tbl">
                            <thead>
                                <tr>
                                    <th>순번</th>
                                    <th>작업명</th>
                                    <th>담당자</th>
                                    <th>종료일</th>
                                    <th>지연일수</th>
                                    <th>상태</th>
                                    <th style="width:30%;">작업내용</th>
                                </tr>
                            </thead>
                            <tbody id="wbsStatsDelayedBody">
                                <tr><td colspan="7" class="bss-empty">로딩 중...</td></tr>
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

function bindWbsStatsEvents() {
    document.getElementById('btnCloseWbsStatsModal').addEventListener('click', function () {
        document.getElementById('wbsStatsModal').style.display = 'none';
    });
    document.getElementById('wbsStatsFilterAssignee').addEventListener('change', renderWbsStatsDashboard);
    document.getElementById('wbsStatsFilterStatus').addEventListener('change', renderWbsStatsDashboard);
    document.getElementById('wbsStatsFilterDelay').addEventListener('change', renderWbsStatsDashboard);
}

window.openWbsStatsDashboard = function () {
    const userInfo = typeof getWbsUserInfo === 'function' ? getWbsUserInfo() : null;
    if (!userInfo) {
        alert('로그인이 필요합니다.');
        return;
    }
    if (userInfo.userRole !== 'admin' && userInfo.userRole !== 'tester') {
        alert('통계 대시보드는 관리자/테스터만 이용할 수 있습니다.');
        return;
    }
    document.getElementById('wbsStatsModal').style.display = 'block';
    loadAndRenderWbsStats();
};

window.loadAndRenderWbsStats = function () {
    $.ajax({
        url: '/api/wbs/list.json',
        type: 'GET',
        dataType: 'json',
        success: function (data) {
            _allWbsStatsTasks = data || [];
            _populateWbsStatsAssigneeFilter();
            renderWbsStatsDashboard();
            document.getElementById('wbsStatsUpdateTime').textContent =
                '갱신: ' + new Date().toLocaleTimeString('ko-KR');
        },
        error: function () {
            alert('WBS 통계 데이터를 불러오는데 실패했습니다.');
        }
    });
};

function _populateWbsStatsAssigneeFilter() {
    const set = new Set(_allWbsStatsTasks.map(t => t.assignee).filter(Boolean));
    const sel = document.getElementById('wbsStatsFilterAssignee');
    sel.innerHTML = '<option value="all">전체 담당자</option>' +
        [...set].map(a => `<option value="${a}">${a}</option>`).join('');
}

function _getFilteredWbsStatsTasks() {
    const assignee = document.getElementById('wbsStatsFilterAssignee').value;
    const status = document.getElementById('wbsStatsFilterStatus').value;
    const delay = document.getElementById('wbsStatsFilterDelay').value;

    return _allWbsStatsTasks.filter(t => {
        if (assignee !== 'all' && t.assignee !== assignee) return false;
        if (status !== 'all' && (t.status || 'BEFORE') !== status) return false;
        if (delay === 'delayed' && !_wbsIsDelayed(t)) return false;
        return true;
    });
}

function _wbsParseDate(str) {
    if (!str) return null;
    const normalized = String(str).trim().replace(/\./g, '-').substring(0, 10);
    const parts = normalized.split('-');
    if (parts.length !== 3) return null;
    const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    return isNaN(d.getTime()) ? null : d;
}

function _wbsToday() {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
}

function _wbsGetDelayDays(task) {
    if ((task.status || 'BEFORE') === 'DONE') return 0;
    const end = _wbsParseDate(task.endDate);
    if (!end) return 0;
    end.setHours(0, 0, 0, 0);
    const today = _wbsToday();
    if (end >= today) return 0;
    return Math.floor((today - end) / 86400000);
}

function _wbsIsDelayed(task) {
    return _wbsGetDelayDays(task) > 0;
}

function _wbsGetScheduleProgress(tasks) {
    let minStart = null;
    let maxEnd = null;
    tasks.forEach(t => {
        const s = _wbsParseDate(t.startDate);
        const e = _wbsParseDate(t.endDate);
        if (s && (!minStart || s < minStart)) minStart = s;
        if (e && (!maxEnd || e > maxEnd)) maxEnd = e;
    });
    if (!minStart || !maxEnd || maxEnd <= minStart) return { pct: null, rangeText: '' };

    const today = _wbsToday();
    const totalMs = maxEnd - minStart;
    const elapsedMs = Math.min(Math.max(today - minStart, 0), totalMs);
    const pct = Math.round(elapsedMs / totalMs * 100);
    const fmt = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return { pct, rangeText: `${fmt(minStart)} ~ ${fmt(maxEnd)}` };
}

function _wbsGetDevProgress(tasks) {
    const total = tasks.length;
    if (total === 0) return { pct: 0, done: 0, total: 0 };
    const done = tasks.filter(t => t.status === 'DONE').length;
    return { pct: Math.round(done / total * 100), done, total };
}

window.renderWbsStatsDashboard = function () {
    const tasks = _getFilteredWbsStatsTasks();
    const allForSchedule = _allWbsStatsTasks;
    _renderWbsStatsKpi(tasks, allForSchedule);
    _renderWbsStatsProgressChart(tasks, allForSchedule);
    _renderWbsStatsStatusChart(tasks);
    _renderWbsStatsDevBar(tasks);
    _renderWbsStatsDelayBar(tasks);
    _renderWbsStatsDelayedTable(tasks);
};

function _renderWbsStatsKpi(tasks, allTasks) {
    const schedule = _wbsGetScheduleProgress(allTasks);
    const dev = _wbsGetDevProgress(tasks);
    const delayedTasks = tasks.filter(_wbsIsDelayed);
    const delayedCount = delayedTasks.length;
    const maxDelay = delayedTasks.reduce((max, t) => Math.max(max, _wbsGetDelayDays(t)), 0);
    const avgDelay = delayedCount > 0
        ? Math.round(delayedTasks.reduce((sum, t) => sum + _wbsGetDelayDays(t), 0) / delayedCount)
        : 0;

    document.getElementById('wbsStatsKpiSchedule').textContent =
        schedule.pct !== null ? schedule.pct + '%' : '-';
    document.getElementById('wbsStatsKpiScheduleSub').textContent =
        schedule.rangeText || '일정 정보 없음';

    document.getElementById('wbsStatsKpiDev').textContent = dev.pct + '%';
    document.getElementById('wbsStatsKpiDevSub').textContent =
        `완료 ${dev.done}건 / 전체 ${dev.total}건`;

    document.getElementById('wbsStatsKpiDelayed').textContent = delayedCount;
    document.getElementById('wbsStatsKpiDelayedSub').textContent =
        tasks.length > 0 ? `전체의 ${Math.round(delayedCount / tasks.length * 100) || 0}%` : '-';

    document.getElementById('wbsStatsKpiMaxDelay').textContent =
        maxDelay > 0 ? maxDelay + '일' : '-';
    document.getElementById('wbsStatsKpiMaxDelaySub').textContent =
        avgDelay > 0 ? `평균 지연 ${avgDelay}일` : '지연 없음';
}

function _renderWbsStatsProgressChart(tasks, allTasks) {
    const schedule = _wbsGetScheduleProgress(allTasks);
    const dev = _wbsGetDevProgress(tasks);
    const schedulePct = schedule.pct !== null ? schedule.pct : 0;
    const devPct = dev.pct;

    if (_wbsStatsChartProgress) _wbsStatsChartProgress.destroy();
    const canvas = document.getElementById('wbsStatsProgressChart');
    if (!canvas || !window.Chart) return;

    _wbsStatsChartProgress = new Chart(canvas.getContext('2d'), {
        type: 'bar',
        data: {
            labels: ['일정 진척도', '개발 진척도'],
            datasets: [{
                label: '진척률 (%)',
                data: [schedulePct, devPct],
                backgroundColor: ['#7F77DD', '#27ae60'],
                borderRadius: 6,
                maxBarThickness: 48
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: ctx => ` ${ctx.parsed.y}%`
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    max: 100,
                    ticks: { stepSize: 20, callback: v => v + '%' }
                }
            }
        }
    });
}

function _renderWbsStatsStatusChart(tasks) {
    const counts = {};
    tasks.forEach(t => {
        const s = t.status || 'BEFORE';
        counts[s] = (counts[s] || 0) + 1;
    });
    const labels = Object.keys(counts);
    const data = labels.map(k => counts[k]);
    const colors = labels.map(k => WBS_STATS_STATUS_COLOR[k] || '#888');

    document.getElementById('wbsStatsStatusLegend').innerHTML = labels.length
        ? labels.map((k, i) =>
            `<span><span class="bss-leg-dot" style="background:${colors[i]}"></span>
             ${WBS_STATS_STATUS_LABEL[k] || k} ${data[i]}건</span>`
        ).join('')
        : '<span>데이터 없음</span>';

    if (_wbsStatsChartStatus) _wbsStatsChartStatus.destroy();
    const canvas = document.getElementById('wbsStatsStatusChart');
    if (!canvas || !window.Chart || labels.length === 0) return;

    _wbsStatsChartStatus = new Chart(canvas.getContext('2d'), {
        type: 'doughnut',
        data: {
            labels: labels.map(k => WBS_STATS_STATUS_LABEL[k] || k),
            datasets: [{ data, backgroundColor: colors, borderWidth: 2, borderColor: '#fff' }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '65%',
            plugins: { legend: { display: false } }
        }
    });
}

function _renderWbsStatsDevBar(tasks) {
    const el = document.getElementById('wbsStatsDevBar');
    const map = {};
    tasks.forEach(t => {
        const k = t.assignee || '미배정';
        if (!map[k]) map[k] = { total: 0, done: 0 };
        map[k].total++;
        if (t.status === 'DONE') map[k].done++;
    });

    const sorted = Object.entries(map).sort((a, b) => b[1].total - a[1].total).slice(0, 8);
    if (!sorted.length) {
        el.innerHTML = '<div class="bss-empty">데이터 없음</div>';
        return;
    }

    el.innerHTML = sorted.map(([name, info]) => {
        const pct = info.total > 0 ? Math.round(info.done / info.total * 100) : 0;
        return `
            <div class="bss-bar-row">
                <div class="bss-bar-label" title="${name}">${name}</div>
                <div class="bss-bar-bg">
                    <div class="bss-bar-fill" style="width:${pct}%;background:#27ae60"></div>
                </div>
                <div class="bss-bar-cnt">${pct}%</div>
            </div>`;
    }).join('');
}

function _renderWbsStatsDelayBar(tasks) {
    const el = document.getElementById('wbsStatsDelayBar');
    const map = {};
    tasks.filter(_wbsIsDelayed).forEach(t => {
        const k = t.assignee || '미배정';
        map[k] = (map[k] || 0) + 1;
    });

    const sorted = Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 8);
    if (!sorted.length) {
        el.innerHTML = '<div class="bss-empty">지연 작업 없음 👍</div>';
        return;
    }

    const max = sorted[0][1];
    el.innerHTML = sorted.map(([name, cnt]) => `
        <div class="bss-bar-row">
            <div class="bss-bar-label" title="${name}">${name}</div>
            <div class="bss-bar-bg">
                <div class="bss-bar-fill" style="width:${Math.round(cnt / max * 100)}%;background:#e74c3c"></div>
            </div>
            <div class="bss-bar-cnt">${cnt}</div>
        </div>
    `).join('');
}

function _renderWbsStatsDelayedTable(tasks) {
    const tbody = document.getElementById('wbsStatsDelayedBody');
    const delayed = tasks.filter(_wbsIsDelayed)
        .sort((a, b) => _wbsGetDelayDays(b) - _wbsGetDelayDays(a));

    if (!delayed.length) {
        tbody.innerHTML = '<tr><td colspan="7" class="bss-empty">지연 작업이 없습니다 👍</td></tr>';
        return;
    }

    tbody.innerHTML = delayed.slice(0, 50).map(t => {
        const content = (t.taskContent || '').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        const short = content.length > 40 ? content.substring(0, 40) + '…' : content;
        const status = t.status || 'BEFORE';
        const badge = WBS_STATS_STATUS_BADGE[status] || 'background:#eee;color:#555';
        const days = _wbsGetDelayDays(t);
        return `<tr>
            <td>${t.seqNo || '-'}</td>
            <td><strong>${t.taskName || '-'}</strong></td>
            <td>${t.assignee || '-'}</td>
            <td style="white-space:nowrap;color:#888;">${t.endDate || '-'}</td>
            <td style="color:#c0392b;font-weight:bold;">${days}일</td>
            <td><span class="bss-badge" style="${badge}">${WBS_STATS_STATUS_LABEL[status] || status}</span></td>
            <td style="white-space:pre-wrap;color:#555;">${short}</td>
        </tr>`;
    }).join('');
}

document.addEventListener('DOMContentLoaded', function () {
    setTimeout(function () {
        injectWbsStatsHtml();
        bindWbsStatsEvents();
    }, 600);
});
