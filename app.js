// ==========================================
// 철고 아카이브 (CWHS Archive) 메인 애플리케이션 로직
// ==========================================

const SUBJECT_LIST = ["독서와 작문", "영어II", "역학과 에너지", "물질과 에너지", "세포와 물질대사"];
const typeLabels = {
    "OX": "개념 확인 OX",
    "CHOICE": "5지선다 객관식",
    "SHORT": "주요 개념 단답형",
    "ESSAY": "서술형 대비"
};

// ==========================================
// 2. 상태 관리 및 로컬 스토리지
// ==========================================
const STORAGE_KEY = "cwhs_picnic_1600_v2";
let appState = {
    dailyGoal: 30,
    todayDate: new Date().toLocaleDateString('ko-KR'),
    todaySolved: 0,
    totalSolved: 0,
    totalCorrect: 0,
    solvedIds: [],
    wrongIds: [],
    bookmarkIds: []
};

function loadState() {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            appState = {
                ...appState,
                ...parsed,
                solvedIds: Array.isArray(parsed.solvedIds) ? parsed.solvedIds : [],
                wrongIds: Array.isArray(parsed.wrongIds) ? parsed.wrongIds : [],
                bookmarkIds: Array.isArray(parsed.bookmarkIds) ? parsed.bookmarkIds : []
            };
            const todayStr = new Date().toLocaleDateString('ko-KR');
            if (appState.todayDate !== todayStr) {
                appState.todayDate = todayStr;
                appState.todaySolved = 0;
                saveState();
            }
        } catch (e) {
            console.error("데이터 로드 실패", e);
        }
    }
    updateDashboardUI();
}

function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
    updateDashboardUI();
}

function changeDailyGoal() {
    const input = prompt("하루 목표 문제 수를 입력하세요 (예: 30):", appState.dailyGoal);
    if (input !== null) {
        const num = parseInt(input.trim());
        if (!isNaN(num) && num > 0 && num <= 2000) {
            appState.dailyGoal = num;
            saveState();
        } else {
            alert("1에서 2000 사이의 숫자를 입력해주세요.");
        }
    }
}

function updateDashboardUI() {
    document.getElementById('daily-date').innerText = appState.todayDate;
    document.getElementById('daily-solved').innerText = appState.todaySolved;
    document.getElementById('daily-goal').innerText = appState.dailyGoal;

    const pct = Math.min(100, Math.round((appState.todaySolved / appState.dailyGoal) * 100));
    document.getElementById('daily-progress-bar').style.width = pct + "%";

    const acc = appState.totalSolved === 0 ? 0 : Math.round((appState.totalCorrect / appState.totalSolved) * 100);
    document.getElementById('total-accuracy').innerText = acc + "%";
    document.getElementById('total-unique-solved').innerText = appState.solvedIds.length.toLocaleString();

    document.getElementById('wrong-count-badge').innerText = appState.wrongIds.length;
    document.getElementById('bookmark-count-badge').innerText = appState.bookmarkIds.length;

    renderMasteryGrid();
    updateStartButtonCount();
}

function renderMasteryGrid() {
    const container = document.getElementById('mastery-grid-container');
    container.innerHTML = "";
    const solvedSet = new Set(appState.solvedIds);
    const wrongSet = new Set(appState.wrongIds);

    SUBJECT_LIST.forEach(subj => {
        const subjQuestions = questionBank.filter(q => q.subject === subj);
        const total = subjQuestions.length;
        const solvedCount = subjQuestions.filter(q => solvedSet.has(q.id)).length;
        const wrongCount = subjQuestions.filter(q => wrongSet.has(q.id)).length;
        const pct = total === 0 ? 0 : Math.round((solvedCount / total) * 100);

        const item = document.createElement('div');
        item.className = 'mastery-item';
        item.onclick = () => quickSelectSubject(subj);
        item.innerHTML = `
            <div class="mastery-top">
                <span>${subj}</span>
                <span>${solvedCount} / ${total}제 (${pct}%)</span>
            </div>
            <div class="mastery-bar-bg">
                <div class="mastery-bar-fill" style="width:${pct}%;"></div>
            </div>
            <div style="display:flex; justify-content:space-between; font-size:0.76rem; font-weight:700; color:var(--text-dark); margin-top:4px;">
                <span>남은 문항: ${total - solvedCount}제</span>
                <span>오답 노트: ${wrongCount}제</span>
            </div>
        `;
        container.appendChild(item);
    });
}

function quickSelectSubject(subjName) {
    const pills = document.querySelectorAll('#subject-selector .subject-pill');
    pills.forEach(p => {
        if (p.getAttribute('data-val') === subjName) {
            selectSubject(p);
            p.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    });
}

// ==========================================
// 3. 탭 전환 및 필터 선택 (접이식 세로형 세부 단원 UX)
// ==========================================
let selectedSubject = "ALL";
let selectedUnit = "ALL";
let selectedType = "ALL";
let selectedDiff = "ALL";
let selectedFilterMode = "UNSOLVED_FIRST";
let selectedCount = 10;

function switchTab(tabName) {
    document.querySelectorAll('.view-section').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(el => el.classList.remove('active'));

    const viewEl = document.getElementById('view-' + tabName);
    if (viewEl) viewEl.classList.add('active');
    const tabBtn = document.getElementById('tab-btn-' + tabName);
    if (tabBtn) tabBtn.classList.add('active');

    if (tabName === 'wrong') renderWrongList();
    if (tabName === 'bookmark') renderBookmarkList();
    if (tabName === 'home') updateDashboardUI();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function selectSubject(el) {
    document.querySelectorAll('#subject-selector .subject-pill').forEach(p => p.classList.remove('selected'));
    el.classList.add('selected');
    selectedSubject = el.getAttribute('data-val');
    selectedUnit = "ALL";
    renderUnitChips();
    updateStartButtonCount();
}

function toggleUnitAccordion() {
    const list = document.getElementById('unit-selector');
    const ind = document.getElementById('unit-toggle-indicator');
    const isOpen = list.classList.toggle('open');
    ind.innerText = isOpen ? '단원 목록 접기' : '단원 목록 펼치기';
}

function renderUnitChips() {
    const wrapper = document.getElementById('unit-selector-wrapper');
    const container = document.getElementById('unit-selector');
    const summary = document.getElementById('unit-selected-summary');
    const ind = document.getElementById('unit-toggle-indicator');
    container.innerHTML = "";
    container.classList.remove('open');
    ind.innerText = "단원 목록 펼치기";

    if (selectedSubject === "ALL") {
        wrapper.style.display = "none";
        return;
    }

    const units = [...new Set(questionBank.filter(q => q.subject === selectedSubject).map(q => q.unit))];
    wrapper.style.display = "block";
    summary.innerText = "1-1. 세부 단원 선택 (현재: 전체 단원)";

    const totalSubjCount = questionBank.filter(q => q.subject === selectedSubject).length;
    const allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.className = 'chip-btn unit-chip selected';
    allBtn.setAttribute('data-val', 'ALL');
    allBtn.innerHTML = `<span>전체 단원</span><span>${totalSubjCount}제</span>`;
    allBtn.onclick = () => selectUnitChip(allBtn, '전체 단원');
    container.appendChild(allBtn);

    units.forEach(u => {
        const cnt = questionBank.filter(q => q.subject === selectedSubject && q.unit === u).length;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'chip-btn unit-chip';
        btn.setAttribute('data-val', u);
        btn.innerHTML = `<span>${u}</span><span>${cnt}제</span>`;
        btn.onclick = () => selectUnitChip(btn, u);
        container.appendChild(btn);
    });
}

function selectUnitChip(el, labelText) {
    document.querySelectorAll('.unit-chip').forEach(c => c.classList.remove('selected'));
    el.classList.add('selected');
    selectedUnit = el.getAttribute('data-val');
    document.getElementById('unit-selected-summary').innerText = `1-1. 세부 단원 선택 (현재: ${labelText})`;
    document.getElementById('unit-selector').classList.remove('open');
    document.getElementById('unit-toggle-indicator').innerText = "단원 목록 펼치기";
    updateStartButtonCount();
}

function selectChip(el, category) {
    if (category === 'type') {
        document.querySelectorAll('.type-chip').forEach(c => c.classList.remove('selected'));
        el.classList.add('selected');
        selectedType = el.getAttribute('data-val');
    } else if (category === 'diff') {
        document.querySelectorAll('.diff-chip').forEach(c => c.classList.remove('selected'));
        el.classList.add('selected');
        selectedDiff = el.getAttribute('data-val');
    } else if (category === 'filterMode') {
        document.querySelectorAll('.mode-chip').forEach(c => c.classList.remove('selected'));
        el.classList.add('selected');
        selectedFilterMode = el.getAttribute('data-val');
    } else if (category === 'count') {
        document.querySelectorAll('.count-chip').forEach(c => c.classList.remove('selected'));
        el.classList.add('selected');
        selectedCount = parseInt(el.getAttribute('data-val'));
    }
    updateStartButtonCount();
}

function getFilteredPool(modeOverride) {
    const wrongSet = new Set(appState.wrongIds);
    const bookmarkSet = new Set(appState.bookmarkIds);

    if (modeOverride === 'wrong') {
        const wSubj = document.getElementById('wrong-subj-filter').value;
        const wType = document.getElementById('wrong-type-filter').value;
        const wKey = document.getElementById('wrong-search-input').value.trim().toLowerCase();
        return questionBank.filter(q => {
            if (!wrongSet.has(q.id)) return false;
            if (wSubj !== "ALL" && q.subject !== wSubj) return false;
            if (wType !== "ALL" && q.type !== wType) return false;
            if (wKey && !(`${q.q} ${q.concept} ${q.a} ${q.exp}`).toLowerCase().includes(wKey)) return false;
            return true;
        });
    }

    if (modeOverride === 'bookmark') {
        return questionBank.filter(q => bookmarkSet.has(q.id));
    }

    return questionBank.filter(q => {
        if (selectedSubject !== "ALL" && q.subject !== selectedSubject) return false;
        if (selectedUnit !== "ALL" && q.unit !== selectedUnit) return false;
        if (selectedType !== "ALL" && q.type !== selectedType) return false;
        if (selectedDiff !== "ALL" && q.diff !== selectedDiff) return false;
        if (selectedFilterMode === "WRONG_ONLY" && !wrongSet.has(q.id)) return false;
        if (selectedFilterMode === "BOOKMARK_ONLY" && !bookmarkSet.has(q.id)) return false;
        return true;
    });
}

function updateStartButtonCount() {
    const pool = getFilteredPool('custom');
    const btn = document.getElementById('main-start-btn');
    if (!btn) return;
    if (pool.length === 0) {
        btn.innerText = "조건에 해당하는 문제가 없습니다 (필터를 조정해 주세요)";
    } else {
        const actualCount = Math.min(selectedCount, pool.length);
        btn.innerText = `학습 시작하기 (해당 ${pool.length.toLocaleString()}문항 중 ${actualCount}문제 출제)`;
    }
}

// ==========================================
// 4. 퀴즈 엔진 및 스마트 채점
// ==========================================
let sessionQuestions = [];
let currentIdx = 0;
let userSelection = null;
let isSubmitted = false;
let sessionCorrectCount = 0;
let sessionWrongCount = 0;
let sessionWrongQuestions = [];

function shuffleArray(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

function startQuizSession(mode, customList) {
    let pool = [];
    if (mode === 'session_retry' && Array.isArray(customList)) {
        pool = [...customList];
    } else {
        pool = getFilteredPool(mode);
    }

    if (pool.length === 0) {
        if (mode === 'wrong' || selectedFilterMode === 'WRONG_ONLY') {
            alert("조건에 해당하는 오답 노트가 없습니다.");
        } else if (mode === 'bookmark' || selectedFilterMode === 'BOOKMARK_ONLY') {
            alert("저장된 별표 문제가 없습니다. 문제 풀이 화면에서 별표를 추가해 보세요.");
        } else {
            alert("선택한 조건에 해당하는 문제가 없습니다. 필터를 변경해 보세요.");
        }
        return;
    }

    let orderedPool = [];
    if (mode === 'custom' && selectedFilterMode === 'UNSOLVED_FIRST') {
        const solvedSet = new Set(appState.solvedIds);
        const unsolved = shuffleArray(pool.filter(q => !solvedSet.has(q.id)));
        const solved = shuffleArray(pool.filter(q => solvedSet.has(q.id)));
        orderedPool = [...unsolved, ...solved];
    } else {
        orderedPool = shuffleArray(pool);
    }

    const targetLen = (mode === 'custom') ? Math.min(selectedCount, orderedPool.length) : orderedPool.length;
    sessionQuestions = orderedPool.slice(0, targetLen);
    currentIdx = 0;
    sessionCorrectCount = 0;
    sessionWrongCount = 0;
    sessionWrongQuestions = [];

    document.querySelectorAll('.view-section').forEach(el => el.classList.remove('active'));
    document.getElementById('view-quiz').classList.add('active');
    renderCurrentQuestion();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderCurrentQuestion() {
    isSubmitted = false;
    userSelection = null;

    const q = sessionQuestions[currentIdx];
    document.getElementById('quiz-badge').innerText = `${q.subject} | ${typeLabels[q.type]} (${q.code})`;
    document.getElementById('quiz-unit-badge').innerText = q.unit;

    const diffBadge = document.getElementById('quiz-diff-badge');
    diffBadge.innerText = `난이도 ${q.diff}`;
    diffBadge.className = `q-badge-diff diff-${q.diff}`;

    document.getElementById('session-score-o').innerText = sessionCorrectCount;
    document.getElementById('session-score-x').innerText = sessionWrongCount;
    document.getElementById('quiz-progress-text').innerText = `${currentIdx + 1} / ${sessionQuestions.length}`;
    document.getElementById('session-progress-bar').style.width = ((currentIdx / sessionQuestions.length) * 100) + "%";

    document.getElementById('quiz-concept-tag').innerText = `핵심 개념: ${q.concept}`;
    document.getElementById('quiz-question').innerText = q.q;

    updateBookmarkButtonUI();

    const area = document.getElementById('quiz-answer-area');
    area.innerHTML = "";

    if (q.type === "OX") {
        area.innerHTML = `
            <div class="ox-container">
                <button class="ox-btn o-btn" id="ox-btn-O" onclick="pickOX(this, 'O')">
                    <span>O</span>
                    <span class="sub-hint">맞음 (단축키 1 또는 O)</span>
                </button>
                <button class="ox-btn x-btn" id="ox-btn-X" onclick="pickOX(this, 'X')">
                    <span>X</span>
                    <span class="sub-hint">틀림 (단축키 2 또는 X)</span>
                </button>
            </div>
        `;
    } else if (q.type === "CHOICE") {
        const list = document.createElement('div');
        list.className = 'choice-list';
        const nums = ['1', '2', '3', '4', '5'];
        q.options.forEach((opt, i) => {
            const btn = document.createElement('button');
            btn.className = 'choice-btn';
            btn.id = `choice-btn-${i}`;
            btn.innerHTML = `<span class="choice-num">${nums[i]}</span> <span>${opt}</span>`;
            btn.onclick = () => pickChoice(btn, i);
            list.appendChild(btn);
        });
        area.appendChild(list);
    } else if (q.type === "SHORT") {
        area.innerHTML = `
            <input type="text" id="short-input" class="text-input" autocomplete="off" placeholder="핵심 개념어나 수치를 입력하세요 (괄호 안 부연 설명 생략 가능)..." oninput="userSelection = this.value">
        `;
        setTimeout(() => {
            const inp = document.getElementById('short-input');
            if (inp) inp.focus();
        }, 60);
    } else if (q.type === "ESSAY") {
        area.innerHTML = `
            <textarea id="essay-input" class="text-input" rows="4" placeholder="핵심 키워드를 포함하여 서술형 답안을 작성해 보세요 (제출 후 채점 기준표로 자가 채점합니다)..." oninput="userSelection = this.value"></textarea>
        `;
        setTimeout(() => {
            const inp = document.getElementById('essay-input');
            if (inp) inp.focus();
        }, 60);
    }

    document.getElementById('btn-submit').style.display = 'block';
    document.getElementById('btn-next').style.display = 'none';
    const fb = document.getElementById('quiz-feedback');
    fb.style.display = 'none';
    fb.className = 'feedback-box';
}

function pickOX(btn, val) {
    if (isSubmitted) return;
    document.querySelectorAll('.ox-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    userSelection = val;
}

function pickChoice(btn, idx) {
    if (isSubmitted) return;
    document.querySelectorAll('.choice-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    userSelection = idx;
}

function normalizeShortText(str) {
    return String(str)
        .toLowerCase()
        .replace(/[\s'"“”‘’·\-\_]/g, '')
        .replace(/퍼센트/g, '%');
}

function evaluateShortAnswer(userRaw, goldRaw) {
    const uTrim = userRaw.trim();
    if (!uTrim) return false;
    const uNorm = normalizeShortText(uTrim);
    const gNorm = normalizeShortText(goldRaw);
    if (uNorm === gNorm) return true;

    const candidates = new Set();
    candidates.add(goldRaw);

    const outsideParen = goldRaw.replace(/\([^)]*\)/g, '').trim();
    if (outsideParen) candidates.add(outsideParen);

    const parenMatches = [...goldRaw.matchAll(/\(([^)]+)\)/g)];
    parenMatches.forEach(m => {
        let inside = m[1].trim();
        inside = inside.replace(/^또는\s*/i, '').trim();
        candidates.add(inside);
        inside.split(/,|\/|또는/).forEach(part => {
            if (part.trim()) candidates.add(part.trim());
        });
    });

    goldRaw.split(/또는/).forEach(part => {
        const cleaned = part.replace(/[()]/g, '').trim();
        if (cleaned) candidates.add(cleaned);
    });

    const numUnitMatch = outsideParen.match(/^([+\-]?\d+(?:\.\d+)?(?:\s*\/\s*\d+)?)\s*(?:kj\/mol|kj|j\/k|j|kcal\/kg|kcal\/\(kg·°c\)|kcal|m\/s²|m\/s|m|cm|k|°c|기압|분자|개|%)/i);
    if (numUnitMatch) {
        candidates.add(numUnitMatch[1]);
        candidates.add(numUnitMatch[1].replace(/^\+/, ''));
    }

    const noComma = outsideParen.replace(/,/g, '');
    candidates.add(noComma);

    for (const cand of candidates) {
        const cNorm = normalizeShortText(cand);
        if (cNorm && uNorm === cNorm) return true;
    }
    return false;
}

function checkAnswer() {
    if (isSubmitted) return;
    const q = sessionQuestions[currentIdx];

    if (q.type === "SHORT") {
        const inp = document.getElementById('short-input');
        userSelection = inp ? inp.value.trim() : "";
    } else if (q.type === "ESSAY") {
        const inp = document.getElementById('essay-input');
        userSelection = inp ? inp.value.trim() : "";
    }

    if (userSelection === null || userSelection === "") {
        alert("정답을 선택하거나 입력해주세요.");
        return;
    }

    isSubmitted = true;
    const fb = document.getElementById('quiz-feedback');

    if (q.type === "ESSAY") {
        fb.style.display = 'block';
        fb.className = 'feedback-box essay-review';
        fb.innerHTML = `
            <div style="font-size:1.05rem; font-weight:900; margin-bottom:10px;">서술형 모범 답안 및 채점 기준</div>
            <div style="background:var(--bg-light); padding:14px; border-radius:10px; border:1.5px solid var(--border-top-color); margin-bottom:10px;">
                <strong>[모범 답안]</strong><br>${q.a}
            </div>
            <div style="background:var(--bg-light); padding:12px; border-radius:10px; border:1.5px solid var(--border-top-color); font-size:0.92rem;">
                <strong>${q.exp}</strong>
            </div>
            <div class="self-grade-row" id="essay-self-grade-box">
                <button class="self-btn" onclick="recordEssayResult(true)">핵심 키워드 포함 (정답 처리)</button>
                <button class="self-btn" onclick="recordEssayResult(false)">부족함 (오답 노트에 저장)</button>
            </div>
        `;
        document.getElementById('btn-submit').style.display = 'none';
        return;
    }

    let isCorrect = false;
    if (q.type === "OX") {
        isCorrect = (userSelection === q.a);
        const btnO = document.getElementById('ox-btn-O');
        const btnX = document.getElementById('ox-btn-X');
        if (q.a === 'O' && btnO) btnO.classList.add('correct-highlight');
        if (q.a === 'X' && btnX) btnX.classList.add('correct-highlight');
        if (!isCorrect) {
            const pickedBtn = document.getElementById('ox-btn-' + userSelection);
            if (pickedBtn) pickedBtn.classList.add('wrong-highlight');
        }
    } else if (q.type === "CHOICE") {
        isCorrect = (userSelection === q.aIdx);
        const ansBtn = document.getElementById(`choice-btn-${q.aIdx}`);
        if (ansBtn) ansBtn.classList.add('correct-highlight');
        if (!isCorrect) {
            const pickedBtn = document.getElementById(`choice-btn-${userSelection}`);
            if (pickedBtn) pickedBtn.classList.add('wrong-highlight');
        }
    } else if (q.type === "SHORT") {
        isCorrect = evaluateShortAnswer(userSelection, q.a);
    }

    finalizeQuestionResult(q, isCorrect);
}

function recordEssayResult(isCorrect) {
    const q = sessionQuestions[currentIdx];
    const box = document.getElementById('essay-self-grade-box');
    if (box) {
        box.innerHTML = isCorrect
            ? `<div style="grid-column:1/-1; text-align:center; font-weight:900; padding:10px; background:var(--border-top-color); color:var(--bg-light); border-radius:10px;">정답 처리되었습니다.</div>`
            : `<div style="grid-column:1/-1; text-align:center; font-weight:900; padding:10px; background:var(--status-bg); color:var(--bg-light); border-radius:10px;">오답 노트에 추가되었습니다.</div>`;
    }
    finalizeQuestionResult(q, isCorrect, true);
}

function finalizeQuestionResult(q, isCorrect, isEssayAlreadyRendered) {
    appState.todaySolved += 1;
    appState.totalSolved += 1;
    if (!appState.solvedIds.includes(q.id)) {
        appState.solvedIds.push(q.id);
    }

    const fb = document.getElementById('quiz-feedback');
    fb.style.display = 'block';
    const nums = ['1번', '2번', '3번', '4번', '5번'];
    const displayAns = (q.type === 'CHOICE') ? `${nums[q.aIdx]} (${q.a})` : q.a;

    if (isCorrect) {
        appState.totalCorrect += 1;
        sessionCorrectCount += 1;
        appState.wrongIds = appState.wrongIds.filter(id => id !== q.id);

        if (!isEssayAlreadyRendered) {
            fb.className = 'feedback-box correct';
            fb.innerHTML = `
                <div style="font-size:1.1rem; font-weight:900; margin-bottom:6px;">정답입니다.</div>
                <div style="margin-bottom:8px;"><strong>정답:</strong> ${displayAns}</div>
                <div style="background:var(--bg-light); padding:12px; border-radius:10px; border:1.5px solid var(--border-top-color); font-size:0.95rem;">
                    <strong>해설:</strong> ${q.exp}
                </div>
            `;
        }
    } else {
        sessionWrongCount += 1;
        if (!sessionWrongQuestions.some(item => item.id === q.id)) {
            sessionWrongQuestions.push(q);
        }
        if (!appState.wrongIds.includes(q.id)) {
            appState.wrongIds.push(q.id);
        }

        if (!isEssayAlreadyRendered) {
            const overrideHtml = (q.type === "SHORT")
                ? `<div><button class="override-btn" onclick="overrideShortAsCorrect()">내 답안('${userSelection.replace(/</g, '&lt;')}')도 정답으로 인정하기</button></div>`
                : ``;
            fb.className = 'feedback-box incorrect';
            fb.innerHTML = `
                <div style="font-size:1.1rem; font-weight:900; margin-bottom:6px;">오답입니다. (오답 노트 자동 저장)</div>
                <div style="margin-bottom:8px;"><strong>정답:</strong> ${displayAns}</div>
                <div style="background:var(--bg-light); padding:12px; border-radius:10px; border:1.5px solid var(--border-top-color); font-size:0.95rem;">
                    <strong>해설:</strong> ${q.exp}
                </div>
                ${overrideHtml}
            `;
        }
    }

    document.getElementById('session-score-o').innerText = sessionCorrectCount;
    document.getElementById('session-score-x').innerText = sessionWrongCount;
    saveState();

    document.getElementById('btn-submit').style.display = 'none';
    const nextBtn = document.getElementById('btn-next');
    nextBtn.style.display = 'block';
    nextBtn.innerText = (currentIdx + 1 >= sessionQuestions.length)
        ? "학습 결과 리포트 보기 (Enter / Space)"
        : "다음 문제로 (Enter / Space)";
}

function overrideShortAsCorrect() {
    const q = sessionQuestions[currentIdx];
    appState.totalCorrect += 1;
    sessionCorrectCount += 1;
    sessionWrongCount = Math.max(0, sessionWrongCount - 1);
    sessionWrongQuestions = sessionWrongQuestions.filter(item => item.id !== q.id);
    appState.wrongIds = appState.wrongIds.filter(id => id !== q.id);

    document.getElementById('session-score-o').innerText = sessionCorrectCount;
    document.getElementById('session-score-x').innerText = sessionWrongCount;
    saveState();

    const fb = document.getElementById('quiz-feedback');
    fb.className = 'feedback-box correct';
    fb.innerHTML = `
        <div style="font-size:1.1rem; font-weight:900; margin-bottom:6px;">정답으로 인정 처리되었습니다. (오답 노트에서 제외됨)</div>
        <div style="margin-bottom:8px;"><strong>표준 정답:</strong> ${q.a}</div>
        <div style="background:var(--bg-light); padding:12px; border-radius:10px; border:1.5px solid var(--border-top-color); font-size:0.95rem;">
            <strong>해설:</strong> ${q.exp}
        </div>
    `;
}

function nextQuestion() {
    const card = document.getElementById('quiz-card-box');
    card.classList.remove('slide-in');
    card.classList.add('slide-out');

    setTimeout(() => {
        currentIdx++;
        card.classList.remove('slide-out');
        if (currentIdx >= sessionQuestions.length) {
            showSessionResult();
        } else {
            renderCurrentQuestion();
            void card.offsetWidth;
            card.classList.add('slide-in');
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    }, 200);
}

function showSessionResult() {
    document.querySelectorAll('.view-section').forEach(el => el.classList.remove('active'));
    document.getElementById('view-result').classList.add('active');

    const total = sessionQuestions.length;
    const acc = total === 0 ? 0 : Math.round((sessionCorrectCount / total) * 100);
    document.getElementById('res-accuracy').innerText = acc + "%";
    document.getElementById('res-score').innerText = `${sessionCorrectCount} / ${total}`;
    document.getElementById('res-wrong-count').innerText = `${sessionWrongQuestions.length}문항`;

    const retryBtn = document.getElementById('btn-retry-session-wrong');
    const reviewWrapper = document.getElementById('session-review-wrapper');
    const wrongListDiv = document.getElementById('session-wrong-list');
    wrongListDiv.innerHTML = "";

    if (sessionWrongQuestions.length === 0) {
        retryBtn.style.display = 'none';
        reviewWrapper.style.display = 'none';
        document.getElementById('result-subtitle').innerText = "완벽합니다. 이번 세션의 모든 문제를 맞혔습니다.";
    } else {
        retryBtn.style.display = 'inline-block';
        reviewWrapper.style.display = 'block';
        document.getElementById('result-subtitle').innerText = `틀린 ${sessionWrongQuestions.length}문항은 오답 노트에 자동 저장되었습니다. 지금 바로 복습해 보세요.`;
        sessionWrongQuestions.forEach(q => {
            wrongListDiv.appendChild(createQuestionCardElement(q, false));
        });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function retrySessionWrongs() {
    if (sessionWrongQuestions.length === 0) return;
    startQuizSession('session_retry', sessionWrongQuestions);
}

function confirmExitQuiz() {
    if (confirm("진행 중인 학습 세션을 종료하고 설정 화면으로 돌아갈까요? (지금까지 푼 문제는 저장됩니다)")) {
        switchTab('home');
    }
}

// ==========================================
// 5. 별표(북마크) 기능 및 키보드 단축키
// ==========================================
function toggleCurrentBookmark() {
    if (!sessionQuestions[currentIdx]) return;
    const qId = sessionQuestions[currentIdx].id;
    toggleBookmarkById(qId);
    updateBookmarkButtonUI();
}

function toggleBookmarkById(qId) {
    if (appState.bookmarkIds.includes(qId)) {
        appState.bookmarkIds = appState.bookmarkIds.filter(id => id !== qId);
    } else {
        appState.bookmarkIds.push(qId);
    }
    saveState();
}

function updateBookmarkButtonUI() {
    const btn = document.getElementById('quiz-bookmark-btn');
    if (!btn || !sessionQuestions[currentIdx]) return;
    const isBookmarked = appState.bookmarkIds.includes(sessionQuestions[currentIdx].id);
    btn.className = isBookmarked ? 'bookmark-btn active' : 'bookmark-btn';
    btn.innerText = isBookmarked ? '별표됨' : '별표';
}

document.addEventListener('keydown', function(e) {
    const quizView = document.getElementById('view-quiz');
    if (!quizView.classList.contains('active')) return;

    const activeTag = document.activeElement ? document.activeElement.tagName.toLowerCase() : '';
    const isTyping = (activeTag === 'input' || activeTag === 'textarea');
    const q = sessionQuestions[currentIdx];
    if (!q) return;

    if (e.key === 'Enter') {
        if (activeTag === 'textarea' && !e.ctrlKey && !e.metaKey && !isSubmitted) {
            return;
        }
        e.preventDefault();
        if (!isSubmitted) {
            checkAnswer();
        } else if (document.getElementById('btn-next').style.display !== 'none') {
            nextQuestion();
        }
        return;
    }

    if (isTyping) return;

    if (e.key === ' ' && isSubmitted && document.getElementById('btn-next').style.display !== 'none') {
        e.preventDefault();
        nextQuestion();
        return;
    }

    if (e.key.toLowerCase() === 'b') {
        e.preventDefault();
        toggleCurrentBookmark();
        return;
    }

    if (isSubmitted) return;

    if (q.type === 'OX') {
        if (e.key === '1' || e.key.toLowerCase() === 'o') {
            const btnO = document.getElementById('ox-btn-O');
            if (btnO) pickOX(btnO, 'O');
        } else if (e.key === '2' || e.key.toLowerCase() === 'x') {
            const btnX = document.getElementById('ox-btn-X');
            if (btnX) pickOX(btnX, 'X');
        }
    } else if (q.type === 'CHOICE') {
        if (['1', '2', '3', '4', '5'].includes(e.key)) {
            const idx = parseInt(e.key) - 1;
            const btn = document.getElementById(`choice-btn-${idx}`);
            if (btn) pickChoice(btn, idx);
        }
    }
});

// ==========================================
// 6. 오답 노트 · 별표 노트 렌더링
// ==========================================
function createQuestionCardElement(q, showRemoveWrongBtn) {
    const nums = ['1.', '2.', '3.', '4.', '5.'];
    const ansText = (q.type === 'CHOICE') ? `${nums[q.aIdx]} ${q.a}` : q.a;
    const isBookmarked = appState.bookmarkIds.includes(q.id);

    let optionsHtml = "";
    if (q.type === 'CHOICE' && Array.isArray(q.options)) {
        optionsHtml = `<div style="margin:8px 0 12px 0; font-size:0.92rem; display:flex; flex-direction:column; gap:4px;">` +
            q.options.map((opt, idx) => `<div style="${idx === q.aIdx ? 'font-weight:900; color:var(--text-dark);' : 'color:var(--status-bg);'}">${nums[idx]} ${opt}</div>`).join('') +
            `</div>`;
    }

    const itemDiv = document.createElement('div');
    itemDiv.className = 'card';
    itemDiv.style.padding = '18px 20px';
    itemDiv.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
            <div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center;">
                <span class="q-badge" style="font-size:0.78rem; padding:3px 10px;">[${q.subject}] ${typeLabels[q.type]} (${q.code})</span>
                <span class="q-badge-unit" style="font-size:0.78rem; padding:3px 10px;">${q.unit}</span>
                <span class="q-badge-diff diff-${q.diff}" style="font-size:0.76rem; padding:2px 8px;">난이도 ${q.diff}</span>
            </div>
            <div style="display:flex; gap:6px;">
                <button class="chip-btn ${isBookmarked ? 'selected' : ''}" style="padding:5px 12px; font-size:0.78rem;" onclick="toggleBookmarkById('${q.id}'); refreshCurrentActiveList();">
                    ${isBookmarked ? '별표됨' : '별표'}
                </button>
                ${showRemoveWrongBtn ? `<button class="chip-btn" style="padding:5px 12px; font-size:0.78rem;" onclick="removeWrongId('${q.id}')">오답 해제</button>` : ''}
            </div>
        </div>
        <div style="font-size:0.82rem; font-weight:800; color:var(--status-bg); margin-bottom:6px;">핵심 개념: ${q.concept}</div>
        <div style="font-weight:800; font-size:1.05rem; line-height:1.5; margin-bottom:10px;">${q.q}</div>
        ${optionsHtml}
        <div style="background:var(--bg-light); padding:12px 14px; border-radius:10px; border:1.5px solid var(--border-top-color); font-size:0.92rem; line-height:1.5;">
            <div style="margin-bottom:4px;"><strong>정답:</strong> <span style="font-weight:900;">${ansText}</span></div>
            <div><strong>해설:</strong> ${q.exp}</div>
        </div>
    `;
    return itemDiv;
}

function refreshCurrentActiveList() {
    if (document.getElementById('view-wrong').classList.contains('active')) renderWrongList();
    if (document.getElementById('view-bookmark').classList.contains('active')) renderBookmarkList();
}

function removeWrongId(qId) {
    appState.wrongIds = appState.wrongIds.filter(id => id !== qId);
    saveState();
    renderWrongList();
}

function renderWrongList() {
    const container = document.getElementById('wrong-list-container');
    container.innerHTML = "";
    const filtered = getFilteredPool('wrong');
    document.getElementById('wrong-total-label').innerText = `필터됨 ${filtered.length} / 전체 오답 ${appState.wrongIds.length}문항`;

    if (filtered.length === 0) {
        container.innerHTML = `<div class="card" style="text-align:center; padding:40px; font-weight:800;">조건에 해당하는 오답 노트가 없습니다.</div>`;
        return;
    }

    filtered.forEach(q => {
        container.appendChild(createQuestionCardElement(q, true));
    });
}

function renderBookmarkList() {
    const container = document.getElementById('bookmark-list-container');
    container.innerHTML = "";
    const list = getFilteredPool('bookmark');
    document.getElementById('bookmark-total-label').innerText = `총 ${list.length}문항`;

    if (list.length === 0) {
        container.innerHTML = `<div class="card" style="text-align:center; padding:40px; font-weight:800;">저장된 별표 문제가 없습니다. 문제 풀이 중 우측 상단의 [별표] 버튼이나 단축키 [B]를 눌러 중요 문제를 저장해 보세요.</div>`;
        return;
    }

    list.forEach(q => {
        container.appendChild(createQuestionCardElement(q, false));
    });
}

// ==========================================
// 7. 백업(JSON) 및 초기화 기능
// ==========================================
function exportBackup() {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(appState, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    const dateTag = new Date().toISOString().slice(0, 10);
    downloadAnchor.setAttribute("download", `개념피크닉_2000제_학습백업_${dateTag}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
}

function importBackup(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const imported = JSON.parse(e.target.result);
            if (typeof imported.totalSolved === 'number') {
                appState = {
                    ...appState,
                    ...imported,
                    solvedIds: Array.isArray(imported.solvedIds) ? imported.solvedIds : [],
                    wrongIds: Array.isArray(imported.wrongIds) ? imported.wrongIds : [],
                    bookmarkIds: Array.isArray(imported.bookmarkIds) ? imported.bookmarkIds : []
                };
                saveState();
                alert("백업 파일을 성공적으로 불러왔습니다.");
            } else {
                alert("올바른 백업 파일 형식이 아닙니다.");
            }
        } catch (err) {
            alert("파일을 읽는 중 오류가 발생했습니다.");
        }
    };
    reader.readAsText(file);
}

function resetAllData() {
    if (confirm("정말로 모든 학습 진도, 오답 노트, 별표 기록을 초기화하시겠습니까?")) {
        localStorage.removeItem(STORAGE_KEY);
        appState = {
            dailyGoal: 30,
            todayDate: new Date().toLocaleDateString('ko-KR'),
            todaySolved: 0,
            totalSolved: 0,
            totalCorrect: 0,
            solvedIds: [],
            wrongIds: [],
            bookmarkIds: []
        };
        saveState();
        alert("초기화가 완료되었습니다.");
    }
}

// 초기 실행
loadState();
