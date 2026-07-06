/* 프로젝트 WBS 작업관리 */
let wbsCanvas, wbsCtx;
let wbsIsDrawing = false;
let wbsStartX, wbsStartY;
let wbsCurrentTool = 'rect';
let wbsCurrentColor = '#2980b9';
let wbsLastX, wbsLastY;
let wbsColorPicker = null;
let wbsBgImageBase64 = '';
let wbsSavedImageData = null;
let wbsCompleteTargetId = null;
let wbsCaptureMode = 'complete'; // 'complete' | 'work'
let wbsPendingMemo = '';

const WBS_STATUS_LABEL = { BEFORE: '개발 전', IN_PROGRESS: '개발 중', DONE: '개발 완료' };
const WBS_STATUS_COLOR = { BEFORE: '#95a5a6', IN_PROGRESS: '#3498db', DONE: '#27ae60' };

window.addEventListener('load', function () {
    injectWbsHtml();
    bindWbsEvents();
});

function getWbsUserInfo() {
    const userName = sessionStorage.getItem('BUG_REPORT_USER_NAME');
    const userRole = sessionStorage.getItem('BUG_REPORT_USER_ROLE');
    if (userName && userRole) {
        return { userName, userRole };
    }
    return null;
}

function injectWbsHtml() {
    const uploadModal = `
        <div id="wbsUploadModal">
            <div class="wbs-modal-content">
                <span id="btnCloseWbsUpload" class="wbs-close">&times;</span>
                <h3>📂 WBS 엑셀 업로드</h3>
                <p class="wbs-help">엑셀 컬럼: 순번, 작업명, 작업내용, 시작일자, 종료일자, 담당 개발자</p>
                <div class="wbs-upload-actions">
                    <button id="btnWbsTemplateDownload" type="button" class="wbs-btn template">📥 엑셀 양식 다운로드</button>
                </div>
                <input type="file" id="wbsExcelFile" accept=".xlsx,.xls">
                <button id="btnWbsUploadSubmit" class="wbs-btn primary">업로드</button>
            </div>
        </div>
    `;

    const dashboardModal = `
        <div id="wbsDashboardModal">
            <div class="wbs-dashboard-content">
                <span id="btnCloseWbsDashboard" class="wbs-close">&times;</span>
                <div class="wbs-dashboard-header">
                    <h2>📋 프로젝트 WBS 작업 현황</h2>
                    <div id="wbsDashboardActions"></div>
                </div>
                <div class="wbs-table-wrap">
                    <table class="wbs-table">
                        <thead>
                            <tr>
                                <th>순번</th>
                                <th>작업명</th>
                                <th>작업내용</th>
                                <th>시작일</th>
                                <th>종료일</th>
                                <th>담당자</th>
                                <th>상태</th>
                                <th>개발자 메모</th>
                                <th>액션</th>
                            </tr>
                        </thead>
                        <tbody id="wbsTableBody"></tbody>
                    </table>
                </div>
            </div>
        </div>
    `;

    const paintModal = `
        <div id="wbsPaintModal">
            <div style="background:white; width:98%; height:98%; margin:1% auto; display:flex; flex-direction:column; border-radius:8px; overflow:hidden;">
                <div class="wbs-paint-toolbar">
                    <button id="btnWbsPaintRect" class="wbs-tool-btn active" type="button">🟥 박스</button>
                    <button id="btnWbsPaintBrush" class="wbs-tool-btn" type="button">✏️ 붓글씨</button>
                    <button id="btnWbsPaintText" class="wbs-tool-btn" type="button">🔤 텍스트</button>
                    <button id="btnWbsPaintClear" class="wbs-tool-btn" type="button">🧹 초기화</button>
                    ${typeof PaintUtil !== 'undefined' ? PaintUtil.colorPickerHtml('wbs') : ''}
                    <div style="flex-grow:1;"></div>
                    <span id="wbsPaintSaveLabel"></span>
                    <button id="btnWbsPaintSave" class="wbs-btn primary">💾 저장</button>
                    <button id="btnCloseWbsPaint" class="wbs-btn">❌ 취소</button>
                </div>
                <div style="flex-grow:1; overflow:auto; background:#ccc; display:flex; justify-content:center; padding:20px;">
                    <canvas id="wbsCanvas" style="background:white; box-shadow:0 0 10px rgba(0,0,0,0.5); cursor:crosshair;"></canvas>
                </div>
            </div>
        </div>
    `;

    const imageModal = `
        <div id="wbsImageModal">
            <span onclick="hideWbsModal('wbsImageModal')" class="wbs-close wbs-image-close">&times;</span>
            <img id="wbsPreviewImg" style="max-width:98%; margin-top:50px; border:5px solid white;">
        </div>
    `;

    document.body.insertAdjacentHTML('beforeend', uploadModal + dashboardModal + paintModal + imageModal);

    wbsCanvas = document.getElementById('wbsCanvas');
    wbsCtx = wbsCanvas.getContext('2d');
    applyWbsCanvasStyle();
}

function applyWbsCanvasStyle() {
    if (typeof PaintUtil !== 'undefined') {
        PaintUtil.applyStyle(wbsCtx, wbsCurrentColor, 3);
    } else {
        wbsCtx.strokeStyle = wbsCurrentColor;
        wbsCtx.fillStyle = wbsCurrentColor;
        wbsCtx.lineWidth = 3;
        wbsCtx.lineCap = 'round';
        wbsCtx.lineJoin = 'round';
    }
    wbsCtx.font = '20px Arial';
}

function bindWbsEvents() {
    document.getElementById('btnCloseWbsUpload').addEventListener('click', () => hideWbsModal('wbsUploadModal'));
    document.getElementById('btnWbsTemplateDownload').addEventListener('click', downloadWbsExcelTemplate);
    document.getElementById('btnWbsUploadSubmit').addEventListener('click', uploadWbsExcel);
    document.getElementById('btnCloseWbsDashboard').addEventListener('click', () => hideWbsModal('wbsDashboardModal'));

    document.getElementById('btnCloseWbsPaint').addEventListener('click', () => hideWbsModal('wbsPaintModal'));
    document.getElementById('btnWbsPaintClear').addEventListener('click', () => initWbsCanvas(wbsBgImageBase64));
    document.getElementById('btnWbsPaintSave').addEventListener('click', saveWbsPaintCapture);
    document.getElementById('btnWbsPaintRect').addEventListener('click', function () { setWbsTool('rect', this); });
    document.getElementById('btnWbsPaintBrush').addEventListener('click', function () { setWbsTool('brush', this); });
    document.getElementById('btnWbsPaintText').addEventListener('click', function () { setWbsTool('text', this); });

    if (typeof PaintUtil !== 'undefined') {
        wbsColorPicker = PaintUtil.initColorPicker({
            prefix: 'wbs',
            defaultColor: wbsCurrentColor,
            onChange: function (color) {
                wbsCurrentColor = color;
                applyWbsCanvasStyle();
            }
        });
    }

    wbsCanvas.addEventListener('mousedown', wbsStartDraw);
    wbsCanvas.addEventListener('mousemove', wbsDraw);
    wbsCanvas.addEventListener('mouseup', wbsStopDraw);
    wbsCanvas.addEventListener('mouseout', wbsStopDraw);
}

function uploadWbsExcel() {
    const fileInput = document.getElementById('wbsExcelFile');
    if (!fileInput.files || fileInput.files.length === 0) {
        alert('업로드할 엑셀 파일을 선택하세요.');
        return;
    }
    if (!confirm('기존 WBS 작업 목록이 새 엑셀 데이터로 교체됩니다. 계속하시겠습니까?')) {
        return;
    }

    const formData = new FormData();
    formData.append('file', fileInput.files[0]);
    const btn = document.getElementById('btnWbsUploadSubmit');
    btn.disabled = true;
    btn.textContent = '⏳ 업로드 중...';

    $.ajax({
        url: '/api/wbs/upload.json',
        type: 'POST',
        data: formData,
        processData: false,
        contentType: false,
        success: function (res) {
            if (res.status === 'success') {
                alert(`WBS ${res.count}건이 등록되었습니다.`);
                fileInput.value = '';
                hideWbsModal('wbsUploadModal');
                openWbsDashboard();
            } else {
                alert('업로드 실패: ' + res.message);
            }
        },
        error: function () { alert('업로드 중 통신 오류가 발생했습니다.'); },
        complete: function () {
            btn.disabled = false;
            btn.textContent = '업로드';
        }
    });
}

function openWbsDashboard() {
    const userInfo = getWbsUserInfo();
    if (!userInfo) return;

    $.ajax({
        url: '/api/wbs/list.json',
        type: 'GET',
        dataType: 'json',
        success: function (list) {
            let filtered = list;
            if (userInfo.userRole === 'developer') {
                filtered = list.filter(t => t.assignee === userInfo.userName);
            }

            const actions = document.getElementById('wbsDashboardActions');
            actions.innerHTML = '';

            const tbody = document.getElementById('wbsTableBody');
            tbody.innerHTML = '';

            if (filtered.length === 0) {
                tbody.innerHTML = '<tr><td colspan="9" class="wbs-empty">등록된 작업이 없습니다.</td></tr>';
                showWbsModal('wbsDashboardModal');
                return;
            }

            filtered.forEach(task => {
                const tr = document.createElement('tr');
                const safeName = escHtml(task.taskName);
                const safeContent = escHtml(task.taskContent);
                const status = task.status || 'BEFORE';
                const badgeStyle = `background:${WBS_STATUS_COLOR[status] || '#999'};color:white;`;
                const memoCellHtml = buildWbsMemoCell(task, userInfo);
                let actionHtml = buildWbsActionCell(task, userInfo, status);

                tr.innerHTML = `
                    <td>${escHtml(task.seqNo)}</td>
                    <td><strong>${safeName}</strong></td>
                    <td class="wbs-content-cell">${safeContent}</td>
                    <td>${escHtml(task.startDate)}</td>
                    <td>${escHtml(task.endDate)}</td>
                    <td>${escHtml(task.assignee)}</td>
                    <td><span class="wbs-badge" style="${badgeStyle}">${WBS_STATUS_LABEL[status] || status}</span></td>
                    <td class="wbs-memo-cell">${memoCellHtml}</td>
                    <td class="wbs-action-cell">${actionHtml}</td>
                `;
                tbody.appendChild(tr);
            });

            showWbsModal('wbsDashboardModal');
        },
        error: function () { alert('작업 목록을 불러오는데 실패했습니다.'); }
    });
}

window.handleWbsStatusChange = function (taskId) {
    const status = document.getElementById('wbsStatus_' + taskId).value;
    if (status === 'DONE') {
        if (!confirm('개발 완료 시 단위테스트 결과 캡처가 필요합니다. 화면 캡처를 시작할까요?')) {
            document.getElementById('wbsStatus_' + taskId).value = 'IN_PROGRESS';
            return;
        }
        wbsCompleteTargetId = taskId;
        wbsCaptureMode = 'complete';
        stashWbsMemo(taskId);
        hideWbsModal('wbsDashboardModal');
        updateWbsPaintSaveLabel();
        startWbsCaptureProcess();
    }
};

window.saveWbsStatus = function (taskId) {
    const select = document.getElementById('wbsStatus_' + taskId);
    if (!select) return;
    const status = select.value;
    const memoEl = document.getElementById('wbsMemo_' + taskId);
    const devMemo = memoEl ? memoEl.value.trim() : '';

    if (status === 'DONE') {
        handleWbsStatusChange(taskId);
        return;
    }

    $.ajax({
        url: '/api/wbs/update.json',
        type: 'POST',
        contentType: 'application/json; charset=utf-8',
        data: JSON.stringify({ taskId: taskId, status: status, devMemo: devMemo }),
        success: function (res) {
            if (res.status === 'success') {
                alert('작업 상태가 저장되었습니다.');
                openWbsDashboard();
            } else {
                alert('저장 실패: ' + res.message);
            }
        }
    });
};

window.saveWbsMemo = function (taskId) {
    const memoEl = document.getElementById('wbsMemo_' + taskId);
    if (!memoEl) return;
    const devMemo = memoEl.value.trim();
    if (!devMemo) {
        alert('메모 내용을 입력해 주세요.');
        return;
    }

    $.ajax({
        url: '/api/wbs/memo.json',
        type: 'POST',
        contentType: 'application/json; charset=utf-8',
        data: JSON.stringify({ taskId: taskId, devMemo: devMemo }),
        success: function (res) {
            if (res.status === 'success') {
                alert('메모가 저장되었습니다.');
                openWbsDashboard();
            } else {
                alert('저장 실패: ' + res.message);
            }
        }
    });
};

window.startWbsWorkCapture = function (taskId) {
    wbsCaptureMode = 'work';
    wbsCompleteTargetId = taskId;
    stashWbsMemo(taskId);
    hideWbsModal('wbsDashboardModal');
    updateWbsPaintSaveLabel();
    startWbsCaptureProcess();
};

function getWbsMemoValue(taskId) {
    const memoEl = document.getElementById('wbsMemo_' + taskId);
    return memoEl ? memoEl.value.trim() : wbsPendingMemo;
}

function stashWbsMemo(taskId) {
    wbsPendingMemo = getWbsMemoValue(taskId);
}

function buildWbsMemoCell(task, userInfo) {
    const memo = task.devMemo || '';
    if (userInfo.userRole === 'developer' && task.status !== 'DONE') {
        return `
            <textarea id="wbsMemo_${task.taskId}" class="wbs-memo-input" placeholder="작업 메모를 입력하세요">${escHtml(memo)}</textarea>
            <button class="wbs-btn small" onclick="saveWbsMemo('${task.taskId}')">메모 저장</button>
        `;
    }
    if (memo) {
        return `<div class="wbs-memo-read">${escHtml(memo)}</div>`;
    }
    return '<span class="wbs-memo-empty">-</span>';
}

function buildWbsActionCell(task, userInfo, status) {
    let html = '';
    if (userInfo.userRole === 'developer') {
        if (status !== 'DONE') {
            html = `
                <select id="wbsStatus_${task.taskId}" class="wbs-select" onchange="handleWbsStatusChange('${task.taskId}')">
                    <option value="BEFORE" ${status === 'BEFORE' ? 'selected' : ''}>개발 전</option>
                    <option value="IN_PROGRESS" ${status === 'IN_PROGRESS' ? 'selected' : ''}>개발 중</option>
                    <option value="DONE" ${status === 'DONE' ? 'selected' : ''}>개발 완료</option>
                </select>
                <button class="wbs-btn small" onclick="saveWbsStatus('${task.taskId}')">상태 저장</button>
                <button class="wbs-btn small capture" onclick="startWbsWorkCapture('${task.taskId}')">📷 화면 캡처</button>
            `;
            if (task.workImagePath) {
                html += `<button class="wbs-btn small" onclick="viewWbsWorkImage('${task.taskId}')">작업 캡처 보기</button>`;
            }
        } else {
            html = `<button class="wbs-btn small" onclick="viewWbsTestImage('${task.taskId}')">테스트 캡처 보기</button>`;
            if (task.workImagePath) {
                html += `<button class="wbs-btn small" onclick="viewWbsWorkImage('${task.taskId}')">작업 캡처 보기</button>`;
            }
        }
    } else if (userInfo.userRole === 'admin' || userInfo.userRole === 'tester') {
        if (status === 'DONE' && task.testImagePath) {
            html += `<button class="wbs-btn small" onclick="viewWbsTestImage('${task.taskId}')">테스트 캡처 보기</button>`;
        }
        if (task.workImagePath) {
            html += `<button class="wbs-btn small" onclick="viewWbsWorkImage('${task.taskId}')">작업 캡처 보기</button>`;
        }
        if (!html) html = '-';
    }
    return html;
}

function updateWbsPaintSaveLabel() {
    const label = document.getElementById('wbsPaintSaveLabel');
    const btn = document.getElementById('btnWbsPaintSave');
    if (wbsCaptureMode === 'work') {
        if (label) label.textContent = '작업 진행 캡처';
        if (btn) btn.textContent = '💾 캡처 저장';
    } else {
        if (label) label.textContent = '단위테스트 결과';
        if (btn) btn.textContent = '💾 단위테스트 결과 전송';
    }
}

function startWbsCaptureProcess() {
    html2canvas(document.body).then(function (renderedCanvas) {
        wbsBgImageBase64 = renderedCanvas.toDataURL('image/png');
        showWbsModal('wbsPaintModal');
        initWbsCanvas(wbsBgImageBase64);
    }).catch(function () {
        alert('캡처 중 오류가 발생했습니다.');
        wbsCompleteTargetId = null;
    });
}

function saveWbsPaintCapture() {
    if (!wbsCompleteTargetId) {
        alert('작업 정보가 없습니다.');
        return;
    }

    const devMemo = getWbsMemoValue(wbsCompleteTargetId);
    const imageData = wbsCanvas.toDataURL('image/png');
    const btn = document.getElementById('btnWbsPaintSave');

    if (wbsCaptureMode === 'work') {
        if (!confirm('화면 캡처를 저장하시겠습니까?')) return;
        btn.disabled = true;
        btn.textContent = '⏳ 저장 중...';

        $.ajax({
            url: '/api/wbs/memo.json',
            type: 'POST',
            contentType: 'application/json; charset=utf-8',
            data: JSON.stringify({
                taskId: wbsCompleteTargetId,
                devMemo: devMemo,
                imageData: imageData
            }),
            success: function (res) {
                if (res.status === 'success') {
                    alert('작업 캡처가 저장되었습니다!');
                    wbsCompleteTargetId = null;
                    wbsPendingMemo = '';
                    hideWbsModal('wbsPaintModal');
                    openWbsDashboard();
                } else {
                    alert('저장 실패: ' + res.message);
                }
            },
            error: function () { alert('전송 중 통신 오류가 발생했습니다.'); },
            complete: function () {
                btn.disabled = false;
                updateWbsPaintSaveLabel();
            }
        });
        return;
    }

    if (!confirm('단위테스트 캡처와 함께 개발 완료 처리하시겠습니까?')) return;
    btn.disabled = true;
    btn.textContent = '⏳ 전송 중...';

    $.ajax({
        url: '/api/wbs/complete.json',
        type: 'POST',
        contentType: 'application/json; charset=utf-8',
        data: JSON.stringify({
            taskId: wbsCompleteTargetId,
            imageData: imageData,
            devMemo: devMemo
        }),
        success: function (res) {
            if (res.status === 'success') {
                alert('개발 완료 및 단위테스트 캡처가 저장되었습니다!');
                wbsCompleteTargetId = null;
                wbsPendingMemo = '';
                hideWbsModal('wbsPaintModal');
                openWbsDashboard();
            } else {
                alert('저장 실패: ' + res.message);
            }
        },
        error: function () { alert('전송 중 통신 오류가 발생했습니다.'); },
        complete: function () {
            btn.disabled = false;
            updateWbsPaintSaveLabel();
        }
    });
}

window.viewWbsTestImage = function (taskId) {
    document.getElementById('wbsPreviewImg').src =
        '/api/wbs/image.json?taskId=' + encodeURIComponent(taskId) + '&type=test';
    showWbsModal('wbsImageModal');
};

window.viewWbsWorkImage = function (taskId) {
    document.getElementById('wbsPreviewImg').src =
        '/api/wbs/image.json?taskId=' + encodeURIComponent(taskId) + '&type=work';
    showWbsModal('wbsImageModal');
};

window.downloadWbsExcel = function () {
    window.location.href = '/api/wbs/download.json';
};

window.downloadWbsExcelTemplate = function () {
    window.location.href = '/api/wbs/template.json';
};

function initWbsCanvas(base64Str) {
    const img = new Image();
    img.onload = function () {
        wbsCanvas.width = img.width;
        wbsCanvas.height = img.height;
        wbsCtx.drawImage(img, 0, 0);
        applyWbsCanvasStyle();
    };
    img.src = base64Str;
}

function setWbsTool(tool, btn) {
    wbsCurrentTool = tool;
    document.querySelectorAll('.wbs-tool-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
}

function wbsStartDraw(e) {
    const coords = typeof PaintUtil !== 'undefined'
        ? PaintUtil.getCanvasCoords(wbsCanvas, e)
        : { x: e.offsetX, y: e.offsetY };

    if (wbsCurrentTool === 'text') {
        const text = prompt('입력할 텍스트:');
        if (text) {
            applyWbsCanvasStyle();
            wbsCtx.fillText(text, coords.x, coords.y);
        }
        return;
    }

    wbsIsDrawing = true;
    wbsStartX = coords.x;
    wbsStartY = coords.y;
    wbsLastX = coords.x;
    wbsLastY = coords.y;

    if (wbsCurrentTool === 'brush') {
        applyWbsCanvasStyle();
        wbsCtx.beginPath();
        wbsCtx.moveTo(coords.x, coords.y);
        return;
    }

    wbsSavedImageData = wbsCtx.getImageData(0, 0, wbsCanvas.width, wbsCanvas.height);
}

function wbsDraw(e) {
    if (!wbsIsDrawing) return;

    const coords = typeof PaintUtil !== 'undefined'
        ? PaintUtil.getCanvasCoords(wbsCanvas, e)
        : { x: e.offsetX, y: e.offsetY };

    if (wbsCurrentTool === 'brush') {
        applyWbsCanvasStyle();
        wbsCtx.beginPath();
        wbsCtx.moveTo(wbsLastX, wbsLastY);
        wbsCtx.lineTo(coords.x, coords.y);
        wbsCtx.stroke();
        wbsLastX = coords.x;
        wbsLastY = coords.y;
        return;
    }

    if (wbsCurrentTool !== 'rect') return;

    const width = coords.x - wbsStartX;
    const height = coords.y - wbsStartY;
    wbsCtx.putImageData(wbsSavedImageData, 0, 0);
    applyWbsCanvasStyle();
    wbsCtx.strokeRect(wbsStartX, wbsStartY, width, height);
}

function wbsStopDraw() {
    wbsIsDrawing = false;
}

function showWbsModal(id) {
    document.getElementById(id).style.display = 'block';
}

window.hideWbsModal = function (id) {
    document.getElementById(id).style.display = 'none';
};

function escHtml(str) {
    if (!str) return '';
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

window.showWbsModal = showWbsModal;
window.openWbsDashboard = openWbsDashboard;
