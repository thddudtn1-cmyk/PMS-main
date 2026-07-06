// 전역 변수 설정
let canvas, ctx;
let isDrawing = false;
let startX, startY;
let currentTool = 'rect'; // 'rect' | 'text' | 'brush'
let bgImageBase64 = '';
let currentColor = '#e84118';
let lastX, lastY;
let bugColorPicker = null;
/* 담당자 중첩 가능 */
let developerList = '손흥민,김민재,이강인,이재성,홍정호';
let testerList = '손흥민,김민재,이강인,이재성,홍정호,홍명보,유상철,박지성,김태영,황선홍';
let adminList = '손흥민,김민재,이강인,차범근';
let savedImageData = null;
let reopenTargetId = null;//재결함
const SESSION_KEY_NAME = 'BUG_REPORT_USER_NAME';
const SESSION_KEY_ROLE = 'BUG_REPORT_USER_ROLE';

// 스크립트 로드 시 초기화
window.onload = function () {
    injectHtml();
    bindEvents();
    checkFakeLogin(); // 새로고침해도 상단 바 유지되도록 체크
};

/**
 * 1. 전체 UI HTML 주입 (로그인, 그림판, 네비게이션바, 현황판)
 */
function injectHtml() {
    // ① 가상 로그인 모달
    const loginModal = `
        <div id="bugLoginModal" style="display:none; position:fixed; z-index:10000000; left:0; top:0; width:100%; height:100%; background:rgba(0,0,0,0.5);">
            <div class="bug-modal-content" style="background:white; width:300px; margin:100px auto; padding:20px; border-radius:8px; position:relative;">
                <span id="btnCloseBugLogin" style="position:absolute; right:15px; top:10px; cursor:pointer; font-size:20px;">&times;</span>
                <h3 style="margin-top:0;">가상 로그인</h3>
                <select id="bugUserRole">
                    <option value="tester">🔍 테스터 (버그 등록)</option>
                    <option value="developer">💻 개발자 (엑셀 다운로드 & 조치)</option>
                    <option value="admin">👑 관리자 (담당자 배정 현황판)</option>
                </select>
                <input type="text" id="bugUserName" placeholder="본인의 이름을 입력하세요">
                <button id="btnBugLoginSubmit" style="width:100%; padding:10px; background:#e84118; color:white; border:none; border-radius:5px; cursor:pointer;">입장하기</button>
            </div>
        </div>
    `;

    // ② 그림판 모달
    const paintModal = `
        <div id="bugPaintModal" style="display:none; position:fixed; z-index:10000001; left:0; top:0; width:100%; height:100%; background:rgba(0,0,0,0.8);">
            <div style="background:white; width:98%; height:98%; margin:1% auto; display:flex; flex-direction:column; border-radius:8px; overflow:hidden;">
                <div class="bug-paint-toolbar" style="padding:10px; background:#f1f2f6; border-bottom:1px solid #ddd; display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
                    <button id="btnPaintToolRect" class="bug-paint-tool-btn active" type="button">🟥 박스 그리기</button>
                    <button id="btnPaintToolBrush" class="bug-paint-tool-btn" type="button">✏️ 붓글씨</button>
                    <button id="btnPaintToolText" class="bug-paint-tool-btn" type="button">🔤 텍스트 입력</button>
                    <button id="btnPaintToolClear" class="bug-paint-tool-btn" type="button">🧹 초기화</button>
                    ${typeof PaintUtil !== 'undefined' ? PaintUtil.colorPickerHtml('bug') : ''}
                    <div style="flex-grow:1;"></div>
                    <button id="btnPaintSave" class="bug-paint-save-btn">💾 버그 리포트 전송</button>
                    <button id="btnClosePaintModal" style="padding:8px; cursor:pointer;">❌ 취소</button>
                    <textarea id="bugFinalComment" placeholder="결함내용을 작성해 주세요(엔터가능)" style="width:100%;height:60px;padding:10px;margin-top:10px;border:1px solid #ccc;">
로그인 아이디 : 
메뉴 진입 경로 :
액션 순서 및 결함 내용 : 
</textarea>
                </div>
                <div style="flex-grow:1; overflow:auto; background:#ccc; display:flex; justify-content:center; align-items:flex-start; padding:20px;">
                    <canvas id="bugCanvas" style="background:white; box-shadow:0 0 10px rgba(0,0,0,0.5); cursor:crosshair;"></canvas>
                </div>
            </div>
        </div>
    `;

    // ④ 🌟 통합 버그 리포트 대시보드
    const dashboardModal = `
        <div id="bugAdminModal" style="display:none; position:fixed; z-index:10000002; left:0; top:0; width:100%; height:100%; background:rgba(0,0,0,0.7);">
            <div class="bug-admin-content" style="background:white; width:90%; max-height:80vh; margin:5% auto; padding:20px; border-radius:8px; overflow-y:auto; position:relative;">
                <span id="btnCloseAdminModal" style="position:absolute; right:20px; top:15px; cursor:pointer; font-size:24px;">&times;</span>
                <h2>📊 버그 리포트 통합 대시보드</h2>
                <div style="overflow-y: auto; height: calc(80vh - 80px);">
                    <table class="bug-admin-table" style="width:100%; border-collapse:collapse; margin-top:15px;">
                        <thead style="background:#f1f2f6;">
                            <tr>
                                <th style="border:1px solid #ddd; padding:10px;">ID</th>
                                <th style="border:1px solid #ddd; padding:10px;">테스터</th>
                                <th style="border:1px solid #ddd; padding:10px; width:30%;">결함 코멘트</th>
                                <th style="border:1px solid #ddd; padding:10px;">담당자</th>
                                <th style="border:1px solid #ddd; padding:10px;">상태</th>
                                <th style="border:1px solid #ddd; padding:10px; width:25%;">개발자 코멘트</th>
                                <th style="border:1px solid #ddd; padding:10px;">액션</th>
                            </tr>
                        </thead>
                        <tbody id="bugAdminTableBody"></tbody>
                    </table>
                </div>
            </div>
        </div>
    `;

    const imageModal = `
    <div id="bugImageModal" style="display:none; position:fixed; z-index:10000003; left:0; top:0; width:100%; height:100%; background:rgba(0,0,0,0.9); text-align:center; overflow:auto;"
        <span onclick="hideModal('bugImageModal')" style="position:absolute; right:30px; top:20px; color:white; font-size:40px; cursor:pointer;">&times;</span>
        <img id="bugPreviewImg" style="max-width:98%; margin-top:50px;border:5px solid white; box-shadow:0 0 20px rgba(0,0,0,0.5);">
    </div>  `;
    // 바디에 주입
    document.body.insertAdjacentHTML('beforeend', loginModal + paintModal + dashboardModal + imageModal);

    // 캔버스 초기화
    canvas = document.getElementById('bugCanvas');
    ctx = canvas.getContext('2d');
    applyBugCanvasStyle();
}

function applyBugCanvasStyle() {
    if (typeof PaintUtil !== 'undefined') {
        PaintUtil.applyStyle(ctx, currentColor, 3);
    } else {
        ctx.strokeStyle = currentColor;
        ctx.fillStyle = currentColor;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
    }
    ctx.font = '20px Arial';
}

/**
 * 2. 이벤트 바인딩 연결
 */
function bindEvents() {
    // 로그인 이벤트
    document.getElementById('btnCloseBugLogin').addEventListener('click', () => hideModal('bugLoginModal'));
    document.getElementById('btnBugLoginSubmit').addEventListener('click', doFakeLogin);

    const oldLogoutBtn = document.getElementById('btnBugReportLogout');
    if (oldLogoutBtn) oldLogoutBtn.addEventListener('click', doLogout);

    // 대시보드 이벤트
    document.getElementById('btnCloseAdminModal').addEventListener('click', () => hideModal('bugAdminModal'));
    // document.getElementById('bugAdminModal').addEventListener('click', () => hideModal('bugAdminModal'));

    // 그림판 모달 이벤트
    document.getElementById('btnClosePaintModal').addEventListener('click', () => hideModal('bugPaintModal'));
    document.getElementById('btnPaintToolClear').addEventListener('click', () => initCanvasDraw(bgImageBase64));
    document.getElementById('btnPaintSave').addEventListener('click', saveAndReportBug);

    // 툴 선택
    document.getElementById('btnPaintToolRect').addEventListener('click', function () { setTool('rect', this); });
    document.getElementById('btnPaintToolBrush').addEventListener('click', function () { setTool('brush', this); });
    document.getElementById('btnPaintToolText').addEventListener('click', function () { setTool('text', this); });

    if (typeof PaintUtil !== 'undefined') {
        bugColorPicker = PaintUtil.initColorPicker({
            prefix: 'bug',
            defaultColor: currentColor,
            onChange: function (color) {
                currentColor = color;
                applyBugCanvasStyle();
            }
        });
    }

    // 캔버스 마우스 드로잉 이벤트
    canvas.addEventListener('mousedown', startDrawing);
    canvas.addEventListener('mousemove', draw);
    canvas.addEventListener('mouseup', stopDrawing);
    canvas.addEventListener('mouseout', stopDrawing);
}

/**
 * 3. 메인 기능 흐름 (하위 메뉴는 appMenu.js 에서 처리)
 */

/**
 * 4. 로그인 / 로그아웃 관리
 */
function checkFakeLogin() {
    const userName = sessionStorage.getItem(SESSION_KEY_NAME);
    const userRole = sessionStorage.getItem(SESSION_KEY_ROLE);

    if (userName && userRole) {
        if (typeof updateAppMenus === 'function') updateAppMenus();
        return { userName, userRole };
    }
    if (typeof updateAppMenus === 'function') updateAppMenus();
    return null;
}

function doFakeLogin() {
    const role = document.getElementById('bugUserRole').value;
    const name = document.getElementById('bugUserName').value.trim();

    if (!name) { alert('이름을 입력하세요.'); return; }

    if (role === 'tester' && testerList.indexOf(name) < 0) {
        alert('등록된 테스터가 아닙니다. \n사용자등록을 먼저 신청해 주세요( 관리자:김민준 )');
        return;
    }
    if (role === 'developer' && developerList.indexOf(name) < 0) {
        alert('등록된 개발자가 아닙니다. \n사용자등록을 먼저 신청해 주세요( 관리자:김민준 )');
        return;
    }
    if (role === 'admin' && developerList.indexOf(name) < 0) {
        alert('등록된 관리자가 아닙니다. \n사용자등록을 먼저 신청해 주세요( 관리자:김민준 )');
        return;
    }
    sessionStorage.setItem(SESSION_KEY_ROLE, role);
    sessionStorage.setItem(SESSION_KEY_NAME, name);
    hideModal('bugLoginModal');
    checkFakeLogin();

    // 테스터 로그인 시, 본인이 올린 결함 중 완료(Y)된 것 노티 피드백
    if (role === 'tester') {
        $.ajax({
            url: '/api/bugreport/list.json', type: 'GET', dataType: 'json',
            success: function (list) {
                const solvedBugs = list.filter(b => b.reporter === name && b.status === 'Y');
                if (solvedBugs.length > 0) {
                    alert(`🎉 [알림] ${name}님이 등록하신 결함 중 ${solvedBugs.length}건이 조치 완료되었습니다!\n[🐛 버그 리포트] → 현황판에서 확인하세요.`);
                } else {
                    alert(`${name}님 환영합니다! [🐛 버그 리포트] 메뉴에서 버그 등록을 선택하세요.`);
                }
            }
        });
    } else {
        let roleName = role === 'developer' ? '개발자' : '관리자';
        alert(`${name}님(${roleName}) 환영합니다!`);
    }
}

function doLogout() {
    sessionStorage.removeItem(SESSION_KEY_NAME);
    sessionStorage.removeItem(SESSION_KEY_ROLE);
    if (typeof updateAppMenus === 'function') updateAppMenus();
    alert('로그아웃 되었습니다.');
}

/**
 * 5. 현황판 대시보드 (역할별 맞춤 렌더링)
 */
function openUnifiedDashboard() {
    const userInfo = checkFakeLogin();
    if (!userInfo) return;

    $.ajax({
        url: '/api/bugreport/list.json', type: 'GET', dataType: 'json',
        success: function (list) {
            const tbody = document.getElementById('bugAdminTableBody');
            tbody.innerHTML = '';
            // console.log(list)
            // 데이터 필터링 (테스터=내것만, 개발자=배정된것만, 관리자=전부)
            let filteredList = list;
            if (userInfo.userRole === 'tester') {
                filteredList = list.filter(b => b.reporter === userInfo.userName);
            } else if (userInfo.userRole === 'developer') {
                filteredList = list.filter(b => b.assignee === userInfo.userName);
            }

            if (filteredList.length === 0) {
                tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:20px;">조회된 버그 리포트가 없습니다.</td></tr>`;
                showModal('bugAdminModal');
                return;
            }

            // 역순(최신순) 정렬
            filteredList.reverse().forEach(bug => {
                const tr = document.createElement('tr');

                // 공통 텍스트 렌더링 (따옴표 등 이스케이프 방지)
                const safeComment = bug.comment ? bug.comment.replace(/</g, "&lt;").replace(/>/g, "&gt;") : "";
                const safeDevComment = bug.devComment ? bug.devComment.replace(/</g, "&lt;").replace(/>/g, "&gt;") : "";
                
                let html = '';
                // 테스터 , 관리자는 취소, 종결된 로운 안보임
                if (userInfo.userRole === 'tester' && bug.status !== 'CLOSED' && bug.status !== 'CANCEL') {
                    html = `
                    <td style="border:1px solid #ddd; padding:10px; text-align:center;">${bug.bugId.replace('BUG_', '')}</td>
                    <td style="border:1px solid #ddd; padding:10px; text-align:center;">${bug.reporter}</td>
                    <td style="border:1px solid #ddd; padding:10px; text-align:left; font-size:13px;white-space:pre-wrap;">${safeComment}</td>
                    <td style="border:1px solid #ddd; padding:10px; text-align:center;">
                        <span style="color:${bug.assignee === '미정' ? 'red' : 'blue'}; font-weight:bold;">${bug.assignee}</span>
                    </td>
                `;
                } else if (userInfo.userRole === 'admin') {
                    html = `
                    <td style="border:1px solid #ddd; padding:10px; text-align:center;">${bug.bugId.replace('BUG_', '')}</td>
                    <td style="border:1px solid #ddd; padding:10px; text-align:center;">${bug.reporter}</td>
                    <td style="border:1px solid #ddd; padding:10px; text-align:left; font-size:13px;white-space:pre-wrap;">${safeComment}</td>
                    <td style="border:1px solid #ddd; padding:10px; text-align:center;">
                        <span style="color:${bug.assignee === '미정' ? 'red' : 'blue'}; font-weight:bold;">${bug.assignee}</span>
                    </td>
                `;
                }
                //개발자는 취소, 종결, 처리완료 결함은 보이지 않음
                if (userInfo.userRole === 'developer' && bug.status !== 'Y' && bug.status !== 'CLOSED' && bug.status !== 'CANCEL') {
                    html = `
                    <td style="border:1px solid #ddd; padding:10px; text-align:center;">${bug.bugId.replace('BUG_', '')}</td>
                    <td style="border:1px solid #ddd; padding:10px; text-align:center;">${bug.reporter}</td>
                    <td style="border:1px solid #ddd; padding:10px; text-align:left; font-size:13px;white-space:pre-wrap;">${safeComment}</td>
                    <td style="border:1px solid #ddd; padding:10px; text-align:center;">
                        <span style="color:${bug.assignee === '미정' ? 'red' : 'blue'}; font-weight:bold;">${bug.assignee}</span>
                    </td>
                `;
                }
                let actionHtml = ` <button class="bug-nav-btn" style="background-color:#f39c12 !important; margin-bottom:2px;" onclick="viewBugImage('${bug.imagePath}')">캡쳐보기</button>`;
                // 🌟 역할별 맞춤 컬럼 렌더링
                if (userInfo.userRole === 'developer') {
                    // 개발자 전용 액션 (상태 변경 및 코멘트 작성)
                    // <option value="Y" ${bug.status === 'CLOSED' ? 'selected' : ''}>종결됨</option>
                    //             <option value="Y" ${bug.status === 'CANCEL' ? 'selected' : ''}>취소됨</option>
                    if (bug.status !== 'Y' && bug.status !== 'CLOSED' && bug.status !== 'CANCEL') {
                        html += `
                        <td style="border:1px solid #ddd; padding:10px; text-align:center;">
                            <select id="status_${bug.bugId}" style="padding:5px;">
                                <option value="N" ${bug.status === 'N' ? 'selected' : ''}>N (접수)</option>
                                <option value="Y" ${bug.status === 'Y' ? 'selected' : ''}>Y (완료)</option>
                                <option value="Y" ${bug.status === 'R' ? 'selected' : ''}>R (재결함)</option>
                                
                            </select>
                        </td>
                        <td style="border:1px solid #ddd; padding:10px; text-align:center;">
                            <input type="text" id="devCom_${bug.bugId}" value="${safeDevComment}" style="width:95%; padding:6px; box-sizing:border-box;">
                        </td>
                        <td style="border:1px solid #ddd; padding:10px; text-align:center;">
                            ${actionHtml}<br>
                            <button class="bug-nav-btn" onclick="updateBugByDev('${bug.bugId}')">저장</button>
                        </td>
                    `;
                    }
                } else {
                    // 테스터 & 관리자 뷰 (읽기 전용 상태/코멘트, 단 관리자는 배정 가능)
                    let statusBadge = '<span style="color:gray;font-weight:bold;">N (대기중)</span>';
                    if (bug.status === 'Y') statusBadge = '<span style="color:green;font-weight:bold;">Y (조치완료)</span>';
                    if (bug.status === 'R') statusBadge = '<span style="color:red;font-weight:bold;">R (재결함)</span>';
                    if (bug.status === 'CLOSED') statusBadge = '<span style="color:red;font-weight:bold;">종결</span>';
                    if (bug.status === 'CANCEL') statusBadge = '<span style="color:red;font-weight:bold;">취소</span>';

                    let actionBtn = '-';
                    if (userInfo.userRole === 'admin') {
                        actionBtn = `<button class="bug-nav-btn" style="background-color:#9b59b6!important;" onclick="assignDeveloperToBug('${bug.bugId}', '${bug.assignee}')">담당 배정</button>`;
                    }
                    if (userInfo.userRole === 'tester' && bug.status === 'Y') {
                        actionBtn += `<br><button class="bug-nav-btn" style="background-color:#e74c3c !important; margin-top:2px;" onclick="startReopenProcess('${bug.bugId}')">재결함캡쳐</button> `;
                        actionBtn += `<br><button class="bug-nav-btn" style="background-color:#16a087 !important; margin-top:2px;" onclick="updateBugStatus('${bug.bugId}','CANCEL')">결함취소</button> `;
                        actionBtn += `<br><button class="bug-nav-btn" style="background-color:#236bd9 !important; margin-top:2px;" onclick="updateBugStatus('${bug.bugId}','CLOSED')">결함종결</button> `;

                    }
                    if (userInfo.userRole === 'tester' && bug.status !== 'CLOSED' && bug.status !== 'CANCEL') {
                        html += `
                        <td style="border:1px solid #ddd; padding:10px; text-align:center;">${statusBadge}</td>
                        <td style="border:1px solid #ddd; padding:10px; text-align:left; color:#d35400; font-weight:bold;">${safeDevComment}</td>
                        <td style="border:1px solid #ddd; padding:10px; text-align:center;">${actionHtml}<br>${actionBtn}</td>
                    `;
                    } else if (userInfo.userRole === 'admin') {
                        html += `
                        <td style="border:1px solid #ddd; padding:10px; text-align:center;">${statusBadge}</td>
                        <td style="border:1px solid #ddd; padding:10px; text-align:left; color:#d35400; font-weight:bold;">${safeDevComment}</td>
                        <td style="border:1px solid #ddd; padding:10px; text-align:center;">${actionHtml}<br>${actionBtn}</td>
                    `;
                    }

                }
                tr.innerHTML = html;
                tbody.appendChild(tr);
            });
            showModal('bugAdminModal');
        },
        error: function () { alert('현황판 데이터를 불러오는데 실패했습니다.'); }
    });
}

/**
 * 6. 백엔드 통신 API 함수들 (저장, 다운로드, 업데이트, 담당자배정)
 */

// 개발자: 엑셀 파일 다운로드 (window.location.href 사용)
function downloadExcelReport() {
    if (!confirm('지금까지 접수된 버그 현황을 엑셀로 다운로드 하시겠습니까?')) return;
    window.location.href = '/api/bugreport/download.json';
}

// 개발자: 결함 상태 & 코멘트 업데이트
window.updateBugByDev = function (bugId) {
    const status = document.getElementById(`status_${bugId}`).value;
    const devComment = document.getElementById(`devCom_${bugId}`).value.trim();

    $.ajax({
        url: '/api/bugreport/update.json', type: 'POST',
        contentType: 'application/json; charset=utf-8',
        data: JSON.stringify({ bugId: bugId, status: status, devComment: devComment }),
        dataType: 'json',
        success: function (res) {
            if (res.status === 'success') {
                alert('조치 상태와 코멘트가 저장되었습니다!');
                openUnifiedDashboard(); // 리프레시
            } else { alert('저장 실패: ' + res.message); }
        }
    });
};
window.updateBugStatus = function (bugId, newStatus) {
    const statusText = newStatus === 'CLOSED' ? '종결' : '취소';
    if (!confirm(`정말 이 결함을 [${statusText}] 처리하시겠습니까?`)) { return; }
    $.ajax({
        url: '/api/bugreport/updateForTester.json', type: 'POST',
        contentType: 'application/json; charset=utf-8',
        data: JSON.stringify({ bugId: bugId, status: newStatus }),
        dataType: 'json',
        success: function (res) {
            if (res.status === 'success') {
                alert(`결함이 ${statusText} 처리 되었습니다.`);
                openUnifiedDashboard(); // 리프레시
            } else { alert('저장 실패: ' + res.message); }
        }
    });
}
// 관리자: 담당자 배정
window.assignDeveloperToBug = function (bugId, currentAssignee) {
    const devName = prompt(`담당 개발자 이름을 입력하세요:`, currentAssignee === '미정' ? '' : currentAssignee);
    if (!devName || devName.trim() === '') return;

    $.ajax({
        url: '/api/bugreport/assign.json', type: 'POST',
        contentType: 'application/json; charset=utf-8',
        data: JSON.stringify({ bugId: bugId, assignee: devName.trim() }),
        dataType: 'json',
        success: function (res) {
            if (res.status === 'success') {
                alert(`${devName} 개발자가 배정되었습니다!`);
                openUnifiedDashboard(); // 리프레시
            } else { alert('배정 실패: ' + res.message); }
        }
    });
};

//캡쳐이미지 보기 
window.viewBugImage = function (originalPath) {
    if (!originalPath) { alert('첨부된 이미지가 없습니다.'); return; }
    const imgTag = document.getElementById('bugPreviewImg');

    // imgTag.src = originalPath;

    const pathParts = originalPath.split('/');
    const bugId = pathParts[4];
    const targetFile = bugId;
    imgTag.src = '/api/bugreport/image.json?bugId=' + encodeURIComponent(targetFile);
    showModal('bugImageModal');
}

//재결함 캡쳐
window.startReopenProcess = function (bugId) {
    if (!confirm('이 결함이 조치되지 않아 신규 캡쳐를 진행하시겠습니까?')) return;
    reopenTargetId = bugId;
    hideModal('bugAdminModal');
    startBugReportProcess();
}

// 테스터: 버그 저장 전송 로직 (다중클릭 방지 적용)
function saveAndReportBug() {
    // const comment = prompt('서버 엑셀에 기록될 최종 결함 코멘트를 입력하세요:');

    const commentBox = document.getElementById('bugFinalComment');
    const comment = commentBox.value.trim();
    let finalComment = comment;
    if (reopenTargetId) {
        finalComment = `[재결함 : ${reopenTargetId}]` + comment;
    }
    if (!comment) { alert('코멘트를 입력해야 저장됩니다.'); return; }
    if (!confirm('결함을 서버로 전송하시겠습니까?')) return;

    // 다중클릭 방지
    const saveBtn = document.getElementById('btnPaintSave');
    saveBtn.disabled = true;
    saveBtn.innerText = '⏳ 전송 중...';

    const editedImageBase64 = canvas.toDataURL('image/png');
    const userInfo = checkFakeLogin();

    $.ajax({
        url: '/api/bugreport/save.json', type: 'POST',
        contentType: 'application/json; charset=utf-8',
        data: JSON.stringify({
            reporterName: userInfo.userName,
            comment: finalComment,
            imageData: editedImageBase64
        }),
        dataType: 'json',
        success: function (data) {
            if (data.status === 'success') {
                alert(`전송 성공! (ID: ${data.bugId})\n상단 현황판에서 접수 내역을 확인하세요.`);
                commentBox.value = '로그인 아이디 : \n메뉴 진입 경로 : \n액션 순서 및 결함 내용 : ';
                reopenTargetId = '';
                hideModal('bugPaintModal');
            } else { alert(`전송 실패: ${data.message}`); }
        },
        error: function (xhr, status, error) { alert('전송 중 통신 오류가 발생했습니다.'); },
        complete: function () {
            saveBtn.disabled = false;
            saveBtn.innerText = '💾 버그 리포트 전송';
        }
    });
}

/**
 * 7. HTML2Canvas 및 그림판 로직 (기존 유지)
 */
function startBugReportProcess() {
    // alert('현재 화면을 캡처합니다. 확인을 누르고 1~2초만 기다려주세요.');
    html2canvas(document.body).then(function (renderedCanvas) {
        bgImageBase64 = renderedCanvas.toDataURL("image/png");
        showModal('bugPaintModal');
        initCanvasDraw(bgImageBase64);
    }).catch(function (err) { alert('캡처 중 오류가 발생했습니다.'); });
}

function initCanvasDraw(base64Str) {
    const img = new Image();
    img.onload = function () {
        // 화면 크기에 맞게 캔버스 사이즈 조절
        // const maxWidth = window.innerWidth * 0.8;
        // const maxHeight = window.innerHeight * 0.7;
        // let finalWidth = img.width;
        // let finalHeight = img.height;

        // if (img.width > maxWidth) { finalWidth = maxWidth; finalHeight = img.height * (maxWidth / img.width); }
        // if (finalHeight > maxHeight) { finalHeight = maxHeight; finalWidth = finalWidth * (maxHeight / finalHeight); }

        // canvas.width = finalWidth;
        // canvas.height = finalHeight;
        canvas.width = img.width;
        canvas.height = img.height;
        // ctx.drawImage(img, 0, 0, finalWidth, finalHeight);
        ctx.drawImage(img, 0, 0);
        applyBugCanvasStyle();
    };
    img.src = base64Str;
}

function setTool(tool, btnElement) {
    currentTool = tool;
    document.querySelectorAll('.bug-paint-tool-btn').forEach(function (btn) {
        btn.classList.remove('active');
    });
    btnElement.classList.add('active');
    if (canvas) {
        canvas.style.cursor = tool === 'brush' ? 'crosshair' : 'crosshair';
    }
}

function startDrawing(e) {
    const coords = typeof PaintUtil !== 'undefined'
        ? PaintUtil.getCanvasCoords(canvas, e)
        : { x: e.offsetX, y: e.offsetY };

    if (currentTool === 'text') {
        const text = prompt('입력할 텍스트를 작성하세요:');
        if (text) {
            applyBugCanvasStyle();
            ctx.fillText(text, coords.x, coords.y);
        }
        return;
    }

    isDrawing = true;
    startX = coords.x;
    startY = coords.y;
    lastX = coords.x;
    lastY = coords.y;

    if (currentTool === 'brush') {
        applyBugCanvasStyle();
        ctx.beginPath();
        ctx.moveTo(coords.x, coords.y);
        return;
    }

    savedImageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
}

function draw(e) {
    if (!isDrawing) return;

    const coords = typeof PaintUtil !== 'undefined'
        ? PaintUtil.getCanvasCoords(canvas, e)
        : { x: e.offsetX, y: e.offsetY };

    if (currentTool === 'brush') {
        applyBugCanvasStyle();
        ctx.beginPath();
        ctx.moveTo(lastX, lastY);
        ctx.lineTo(coords.x, coords.y);
        ctx.stroke();
        lastX = coords.x;
        lastY = coords.y;
        return;
    }

    if (currentTool !== 'rect') return;

    const width = coords.x - startX;
    const height = coords.y - startY;
    ctx.putImageData(savedImageData, 0, 0);
    applyBugCanvasStyle();
    ctx.strokeRect(startX, startY, width, height);
}

function stopDrawing(e) {
    // if (!isDrawing || currentTool !== 'rect') { isDrawing = false; return; }
    // const rect = canvas.getBoundingClientRect();
    // const currentX = e.clientX - rect.left;
    // const currentY = e.clientY - rect.top;
    // const width = currentX - startX;
    // const height = currentY - startY;

    // if (Math.abs(width) > 5 && Math.abs(height) > 5) {
    //     ctx.strokeRect(startX, startY, width, height);
    // }
    isDrawing = false;
}

/**
 * 8. 모달 제어 유틸리티
 */
function showModal(id) { document.getElementById(id).style.display = 'block'; }
function hideModal(id) { document.getElementById(id).style.display = 'none'; }