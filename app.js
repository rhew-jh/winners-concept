// 위너스 개념 카드 앱 (초5-1 ~ 중3-1)
// 배포할 때 아래 GAS_URL에 Apps Script 웹앱 주소를 넣으세요. (README 참고)
const CONFIG = {
  GAS_URL: "https://script.google.com/macros/s/AKfycbzU_yh9fDGUSZ6CJxj0Wz_Q84n_cMrwxRVkmDCOAbVVbkLSnQBNwxo1QKQ2EP4BCdyh/exec", // Apps Script 웹앱
  DEMO_PIN: "0000"    // 테스트용 PIN (테스트학생으로 로그인)
};

const DATA = window.CONCEPT_DATA;
const COURSES = window.CONCEPT_COURSES || [
  { id: "초5-1", grade: DATA.grade, gradeLabel: DATA.gradeLabel, units: DATA.units }
];
const HERO_VISUAL_TEXT = {
  u1: "계산 순서",
  u2: "약수 · 배수",
  u3: "규칙 찾기",
  u4: "약분 · 통분",
  u5: "통분 먼저",
  u6: "마당",
  "e6-u1": "분수 ÷ 자연수",
  "e6-u2": "각기둥 · 각뿔",
  "e6-u3": "소수 ÷ 자연수",
  "e6-u4": "비와 비율",
  "e6-u5": "띠 · 원그래프",
  "e6-u6": "부피 · 겉넓이",
  "m1-u1": "소인수분해",
  "m1-u2": "정수 · 유리수",
  "m1-u3": "문자와 식",
  "m1-u4": "일차방정식",
  "m1-u5": "좌표와 그래프",
  "m2-u1": "순환소수",
  "m2-u2": "식의 계산",
  "m2-u3": "일차부등식",
  "m2-u4": "연립방정식",
  "m2-u5": "일차함수",
  "m3-u1": "실수와 계산",
  "m3-u2": "곱셈 · 인수분해",
  "m3-u3": "이차방정식",
  "m3-u4": "이차함수"
};

let student = null; // { name, grade, demo }
let currentCourse = COURSES[0];
let currentUnit = null;
let unitFlow = null;

// 주소에 붙은 학년(?grade=중3, ?grade=초6-1 등)에 맞는 과정을 찾는다. 없으면 null.
function findCourse(gradeQuery) {
  const g = String(gradeQuery || "").replace(/\s/g, "");
  if (!g) return null;
  return COURSES.find((c) =>
    g === c.grade || g === c.id || g.indexOf(c.grade) === 0) || null;
}

// 학년별 직통 주소: ?grade=초5 / 초6 / 중1 / 중2 / 중3 (또는 초5-1 같은 과정 id)
// 1월 1일 일괄 승급 전에 시트 학년은 그대로 두고, 이 주소로 연 과정만 학생에게 보여 준다.
const forcedCourse = findCourse(new URLSearchParams(window.location.search).get("grade"));

const PRAISE_PHRASES = [
  "와, 정확히 맞혔어요!",
  "멋져요! 개념을 잘 기억했네요.",
  "대단해요! 차근차근 잘 풀었어요.",
  "정답이에요! 정말 잘했어요.",
  "좋아요! 풀이가 딱 맞았어요.",
  "훌륭해요! 자신 있게 풀었네요.",
  "맞았어요! 개념 카드가 도움이 됐죠?",
  "최고예요! 끝까지 집중했어요.",
  "잘했어요! 계산도 정확했어요.",
  "딩동댕! 정답을 찾았어요.",
  "대단한 실력이에요!",
  "정답! 다음 문제도 기대돼요."
];

const ENCOURAGE_PHRASES = [
  "괜찮아요. 해설을 보고 개념을 다시 확인해요.",
  "아쉬워요. 틀린 부분만 고치면 금방 알 수 있어요.",
  "괜찮아요. 실수는 배우는 과정이에요.",
  "조금 아쉬워요. 해설을 천천히 읽어 봐요.",
  "괜찮아요. 다음 문제에서 다시 도전해요.",
  "아깝네요. 핵심 개념을 한 번 더 떠올려 봐요.",
  "괜찮아요. 왜 틀렸는지 알면 실력이 늘어요.",
  "조금만 더 생각하면 맞힐 수 있었어요.",
  "아쉬워요. 해설 속 순서를 따라가 봐요.",
  "괜찮아요. 개념 카드를 기억하면 다음은 쉬워요.",
  "실수해도 괜찮아요. 중요한 건 다시 확인하는 거예요.",
  "아깝네요. 다음 문제에서 멋지게 해내 봐요."
];

const phraseQueues = { praise: [], encourage: [] };
const lastPhrase = { praise: "", encourage: "" };

function shuffled(items) {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function nextPhrase(kind) {
  const source = kind === "praise" ? PRAISE_PHRASES : ENCOURAGE_PHRASES;
  if (!phraseQueues[kind].length) {
    phraseQueues[kind] = shuffled(source);
    if (phraseQueues[kind][0] === lastPhrase[kind] && phraseQueues[kind].length > 1) {
      [phraseQueues[kind][0], phraseQueues[kind][1]] =
        [phraseQueues[kind][1], phraseQueues[kind][0]];
    }
  }
  const phrase = phraseQueues[kind].shift();
  lastPhrase[kind] = phrase;
  return phrase;
}

const $ = (id) => document.getElementById(id);

function esc(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function showView(id) {
  ["view-login", "view-units", "view-unit"].forEach((v) => {
    $(v).hidden = v !== id;
  });
  window.scrollTo(0, 0);
}

/* ---------- GAS 통신 ---------- */
// Apps Script는 CORS 사전 요청(OPTIONS)을 처리하지 못하므로 text/plain으로 보낸다.
async function gasPost(payload) {
  const res = await fetch(CONFIG.GAS_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(payload)
  });
  if (!res.ok) throw new Error("HTTP " + res.status);
  return res.json();
}

function queueRecord(rec) {
  try {
    const key = "conceptAppPendingRecords";
    const arr = JSON.parse(localStorage.getItem(key) || "[]");
    arr.push(rec);
    localStorage.setItem(key, JSON.stringify(arr));
  } catch (e) { /* 저장 실패해도 풀이는 계속 */ }
}

async function flushPendingRecords() {
  if (!CONFIG.GAS_URL) return;
  let arr = [];
  try {
    arr = JSON.parse(localStorage.getItem("conceptAppPendingRecords") || "[]");
  } catch (e) { arr = []; }
  if (!arr.length) return;
  const remain = [];
  for (const rec of arr) {
    try {
      await gasPost(rec);
    } catch (e) {
      remain.push(rec);
    }
  }
  try {
    localStorage.setItem("conceptAppPendingRecords", JSON.stringify(remain));
  } catch (e) { /* 무시 */ }
}

function courseForGrade(grade) {
  return findCourse(grade) || COURSES[0];
}

function sendRecord(unit, problemNo, correct) {
  const rec = {
    action: "record",
    name: student.name,
    grade: currentCourse.grade, // 시트 학년이 아니라 실제로 푼 과정의 학년으로 남긴다
    courseId: currentCourse.id,
    courseLabel: currentCourse.gradeLabel,
    unitId: unit.id,
    unitTitle: currentCourse.id + " " + unit.title,
    problemNo: problemNo,
    correct: correct,
    ts: new Date().toISOString()
  };
  if (student.demo || !CONFIG.GAS_URL) return; // 데모/미설정 시 전송 안 함
  gasPost(rec).catch(() => queueRecord(rec)); // 실패해도 풀이는 막지 않음
}

/* ---------- 진행 상태 (이 기기에 저장) ---------- */
function progressKey() {
  return "conceptAppProgress_" + (student ? student.name : "guest");
}

function loadProgress() {
  try {
    return JSON.parse(localStorage.getItem(progressKey()) || "{}");
  } catch (e) {
    return {};
  }
}

function saveProgress(p) {
  try {
    localStorage.setItem(progressKey(), JSON.stringify(p));
  } catch (e) { /* 무시 */ }
}

/* ---------- 로그인 ---------- */
async function login() {
  const pin = $("pin-input").value.trim();
  const err = $("login-error");
  err.hidden = true;

  if (!pin) {
    err.textContent = "PIN 번호를 입력해 주세요.";
    err.hidden = false;
    return;
  }

  // 데모 모드: GAS 미설정이거나 테스트 PIN
  if (!CONFIG.GAS_URL || pin === CONFIG.DEMO_PIN) {
    currentCourse = forcedCourse || COURSES[0];
    student = { name: "테스트학생", grade: currentCourse.grade, demo: true };
    enterUnits();
    return;
  }

  const btn = $("login-btn");
  btn.disabled = true;
  btn.textContent = "확인 중…";
  try {
    const r = await gasPost({ action: "login", pin: pin });
    if (r && r.ok) {
      student = { name: r.name, grade: r.grade || COURSES[0].grade, demo: false };
      // 주소에 ?grade=가 있으면 학생 시트 학년과 상관없이 그 과정으로 들어간다.
      currentCourse = forcedCourse || courseForGrade(student.grade);
      flushPendingRecords();
      enterUnits();
    } else {
      err.textContent = "PIN 번호를 다시 확인해 주세요.";
      err.hidden = false;
    }
  } catch (e) {
    err.textContent = "연결이 안 돼요. 잠시 후 다시 시도해 주세요.";
    err.hidden = false;
  } finally {
    btn.disabled = false;
    btn.textContent = "시작하기";
  }
}

function enterUnits() {
  $("units-badge").textContent = currentCourse.gradeLabel;
  $("units-title").textContent = student.name + "님, 단원을 골라요";
  $("units-sub").textContent = student.demo
    ? (forcedCourse
      ? forcedCourse.id + " 과정으로 열렸어요. 다른 과정도 골라 살펴볼 수 있어요."
      : "과정을 골라 단원을 살펴볼 수 있어요.")
    : (forcedCourse
      ? forcedCourse.id + " 과정으로 열렸어요. 개념 카드를 읽고 간단 문제를 풀어 봐요."
      : "개념 카드를 읽고 간단 문제를 풀어 봐요.");
  renderUnitList();
  showView("view-units");
}

function renderUnitList() {
  const progress = loadProgress();
  const list = $("unit-list");
  let html = "";
  if (student.demo) {
    html += '<div class="demo-banner" style="grid-column:1/-1">미리보기(데모) 모드예요. 기록은 저장되지 않아요.</div>';
    html += '<div class="course-picker" style="grid-column:1/-1" role="group" aria-label="과정 선택">';
    COURSES.forEach((course) => {
      html += '<button type="button" class="course-btn' +
        (course.id === currentCourse.id ? " selected" : "") +
        '" data-course="' + esc(course.id) + '">' + esc(course.id) + " 과정</button>";
    });
    html += "</div>";
  }
  currentCourse.units.forEach((unit, i) => {
    const p = progress[unit.id] || {};
    const attempted = Object.keys(p).length;
    const correctCount = Object.values(p).filter(Boolean).length;
    const progText = attempted === 0
      ? "아직 안 풀었어요"
      : attempted + "문제 풀었어요 · " + correctCount + "문제 맞혔어요";
    html +=
      '<button class="unit-card" data-unit="' + unit.id + '">' +
        '<span class="unit-num">' + (i + 1) + "단원</span>" +
        '<p class="unit-name">' + esc(unit.title) + "</p>" +
        '<p class="unit-desc">' + esc(unit.subtitle) + "</p>" +
        '<p class="unit-progress">' + progText + "</p>" +
      "</button>";
  });
  list.innerHTML = html;
  list.querySelectorAll(".course-btn").forEach((el) => {
    el.addEventListener("click", () => {
      const picked = COURSES.find((c) => c.id === el.dataset.course);
      if (!picked || picked.id === currentCourse.id) return;
      currentCourse = picked;
      enterUnits();
    });
  });
  list.querySelectorAll(".unit-card").forEach((el) => {
    el.addEventListener("click", () => openUnit(el.dataset.unit));
  });
}

/* ---------- SVG 그림 ---------- */
function shapeSVG(visual, accent) {
  const teal = "#0a9b8e", coral = "#f2765c", purple = "#8b6fd8";
  const fill = accent === "purple" ? "#f1ebfc" : "#e6f5f2";
  const labels = visual.labels || {};
  let body = "";
  const label = (x, y, text, color, anchor) =>
    text
      ? '<text x="' + x + '" y="' + y + '" font-size="15" font-weight="700" fill="' +
        color + '" text-anchor="' + (anchor || "middle") + '">' + esc(text) + "</text>"
      : "";

  if (visual.shape === "square") {
    body =
      '<rect x="55" y="30" width="90" height="90" fill="' + fill + '" stroke="' + teal + '" stroke-width="5"/>' +
      label(100, 20, labels.top, teal);
  } else if (visual.shape === "rect") {
    body =
      '<rect x="30" y="35" width="130" height="80" fill="' + fill + '"/>' +
      '<line x1="30" y1="35" x2="160" y2="35" stroke="' + teal + '" stroke-width="5"/>' +
      '<line x1="30" y1="115" x2="160" y2="115" stroke="' + teal + '" stroke-width="5"/>' +
      '<line x1="30" y1="35" x2="30" y2="115" stroke="' + coral + '" stroke-width="5"/>' +
      '<line x1="160" y1="35" x2="160" y2="115" stroke="' + coral + '" stroke-width="5"/>' +
      label(95, 24, labels.top, teal) +
      label(168, 80, labels.right, coral, "start");
  } else if (visual.shape === "para") {
    body =
      '<polygon points="55,35 175,35 145,115 25,115" fill="' + fill + '"/>' +
      '<line x1="55" y1="35" x2="175" y2="35" stroke="' + teal + '" stroke-width="5"/>' +
      '<line x1="25" y1="115" x2="145" y2="115" stroke="' + teal + '" stroke-width="5"/>' +
      '<line x1="55" y1="35" x2="25" y2="115" stroke="' + coral + '" stroke-width="5"/>' +
      '<line x1="175" y1="35" x2="145" y2="115" stroke="' + coral + '" stroke-width="5"/>' +
      label(115, 24, labels.top, teal) +
      label(85, 138, labels.bottom, teal) +
      label(182, 80, labels.right, coral, "start");
  } else if (visual.shape === "rhombus") {
    body =
      '<polygon points="100,20 165,75 100,130 35,75" fill="' + fill + '" stroke="' + purple + '" stroke-width="5"/>' +
      label(172, 55, labels.right, purple, "start");
  } else if (visual.shape === "tri") {
    body =
      '<polygon points="100,25 170,115 30,115" fill="' + fill + '" stroke="' + teal + '" stroke-width="5"/>' +
      '<line x1="100" y1="25" x2="100" y2="115" stroke="' + coral + '" stroke-width="3" stroke-dasharray="5 4"/>' +
      label(100, 138, labels.bottom, teal) +
      label(108, 75, labels.right, coral, "start");
  } else if (visual.shape === "trap") {
    body =
      '<polygon points="60,35 140,35 170,115 30,115" fill="' + fill + '" stroke="' + teal + '" stroke-width="5"/>' +
      label(100, 24, labels.top, teal) +
      label(100, 138, labels.bottom, teal) +
      label(178, 80, labels.right, coral, "start");
  }
  return '<svg viewBox="0 0 230 150" width="230" height="150" role="img" aria-label="도형 그림">' + body + "</svg>";
}

function fractionSVG(visual) {
  const w = 200, h = 44, pw = w / visual.parts;
  let cells = "";
  for (let i = 0; i < visual.parts; i++) {
    cells +=
      '<rect x="' + (10 + i * pw) + '" y="10" width="' + pw + '" height="' + h +
      '" fill="' + (i < visual.filled ? "#0a9b8e" : "#ffffff") +
      '" stroke="#0a9b8e" stroke-width="2.5"/>';
  }
  return (
    '<svg viewBox="0 0 220 95" width="220" height="95" role="img" aria-label="분수 그림">' +
    cells +
    '<text x="110" y="86" font-size="17" font-weight="800" fill="#078276" text-anchor="middle">' +
    esc(visual.label || "") + "</text></svg>"
  );
}

function heroSVG(unit) {
  const text = HERO_VISUAL_TEXT[unit.id] || unit.title;
  return (
    '<svg viewBox="0 0 230 110" width="230" height="110" role="img" aria-label="개념 그림">' +
    '<rect x="15" y="22" width="195" height="66" rx="10" fill="#dff3e4" stroke="#3aa655" stroke-width="5"/>' +
    '<circle cx="15" cy="22" r="7" fill="#f5a623"/>' +
    '<polygon points="196,10 214,18 196,26" fill="#f5a623"/>' +
    '<text x="112" y="66" font-size="24" font-weight="800" fill="#2e7d43" text-anchor="middle">' +
    esc(text) + "</text></svg>"
  );
}

function visualHTML(card) {
  const v = card.visual || { kind: "text", text: "" };
  if (v.kind === "shape") return shapeSVG(v, card.accent);
  if (v.kind === "fraction") return fractionSVG(v);
  if (v.kind === "table") {
    let html = '<table class="visual-table"><tr>';
    v.head.forEach((h) => { html += "<th>" + esc(h) + "</th>"; });
    html += "</tr><tr>";
    v.row.forEach((c) => { html += "<td>" + esc(c) + "</td>"; });
    html += "</tr></table>";
    return html;
  }
  if (v.kind === "steps") {
    return '<div class="visual-steps">' +
      v.items.map((s) => "<span>" + esc(s) + "</span>").join("") + "</div>";
  }
  return '<div class="visual-text">' + esc(v.text) + "</div>";
}

/* ---------- 단원 화면 ---------- */
function unitCards(unit) {
  const cards = [];
  unit.sections.forEach((section) => {
    section.cards.forEach((card, cardIndex) => {
      cards.push({ section: section, card: card, cardIndex: cardIndex });
    });
  });
  return cards;
}

function conceptModesForUnit(unit) {
  const modes = ["type", "choice", "drag"];
  const count = unitCards(unit).length;
  const balanced = [];
  while (balanced.length < count) balanced.push(...modes);
  return shuffled(balanced.slice(0, count));
}

function openUnit(unitId) {
  currentUnit = currentCourse.units.find((u) => u.id === unitId);
  if (!currentUnit) return;
  unitFlow = {
    stage: "intro",
    cardIndex: 0,
    conceptModes: conceptModesForUnit(currentUnit),
    problemIndex: 0,
    selectedChoice: undefined,
    checked: {},
    correct: {},
    traceTimer: null
  };
  $("unit-badge").textContent = currentCourse.gradeLabel;
  renderUnit();
  showView("view-unit");
}

function unitHeadingHTML(unit) {
  const unitIndex = currentCourse.units.indexOf(unit);
  return '<h1 class="unit-heading">' + (unitIndex + 1) + "단원 · " + esc(unit.title) + "</h1>" +
    '<p class="unit-subtitle">' + esc(unit.subtitle) + "</p>";
}

function flowProgressHTML(label, current, total) {
  const percent = total ? Math.round((current / total) * 100) : 0;
  return '<div class="flow-progress" aria-label="' + esc(label) + " " + current + "/" + total + '">' +
    '<div class="flow-progress-head"><span>' + esc(label) + '</span><strong>' +
      current + " / " + total + "</strong></div>" +
    '<div class="flow-progress-track"><div class="flow-progress-bar" style="width:' +
      percent + '%"></div></div></div>';
}

function conceptCardHTML(unit, item) {
  const card = item.card;
  const accent = card.accent || "teal";
  return '<div class="concept-card flow-concept-card">' +
    '<div class="concept-head">' +
      '<span class="concept-num ' + accent + '">' +
        String(item.cardIndex + 1).padStart(2, "0") + "</span>" +
      '<h3 class="concept-title">' + esc(card.title) + "</h3>" +
    "</div>" +
    '<p class="concept-desc">' + esc(card.desc) + "</p>" +
    '<div class="concept-visual">' + visualHTML(card) + "</div>" +
    '<div class="concept-formula-box">' +
      '<p class="formula-label">' + (unit.id === "u6" ? "공식" : "핵심") + "</p>" +
      '<p class="formula">' + esc(card.formula) + "</p>" +
      '<div class="example-row">' +
        '<p class="example">' + esc(card.example) + "</p>" +
        '<span class="result-badge ' + accent + '">' + esc(card.result) + "</span>" +
      "</div>" +
    "</div>" +
  "</div>";
}

function renderUnit() {
  if (!currentUnit || !unitFlow) return;
  if (unitFlow.stage === "intro") renderUnitIntro();
  else if (unitFlow.stage === "concept") renderConceptStep();
  else if (unitFlow.stage === "summary") renderUnitSummary();
  else if (unitFlow.stage === "problem") renderProblemStep();
  else if (unitFlow.stage === "result") renderUnitResult();
  window.scrollTo(0, 0);
}

function renderUnitIntro() {
  const unit = currentUnit;
  const cards = unitCards(unit);
  $("unit-content").innerHTML =
    unitHeadingHTML(unit) +
    '<div class="card hero-card">' +
      '<div class="hero-visual">' + heroSVG(unit) + "</div>" +
      '<div class="hero-text">' +
        '<p class="hero-q">' + esc(unit.hero.question) + "</p>" +
        '<p class="hero-a">' + esc(unit.hero.answer) + "</p>" +
        '<p class="hero-note">' + esc(unit.hero.note) + "</p>" +
      "</div>" +
    "</div>" +
    '<div class="flow-guide">' +
      '<h2>이렇게 공부해요</h2>' +
      '<p>개념 카드를 한 장씩 보고, 핵심 문장의 빈칸을 채워야 다음 카드로 넘어갈 수 있어요.</p>' +
      '<p>빈칸은 직접 쓰기, 동그라미 고르기, 단어 끌어놓기 중 하나로 나와요.</p>' +
      '<p>개념 카드를 모두 통과하면 간단 문제를 한 개씩 풀어요.</p>' +
    "</div>" +
    flowProgressHTML("개념 카드", 0, cards.length) +
    '<button id="start-concepts-btn" class="btn btn-primary btn-big flow-next-btn">개념 카드 시작하기</button>';

  $("start-concepts-btn").addEventListener("click", () => {
    unitFlow.stage = "concept";
    unitFlow.cardIndex = 0;
    renderUnit();
  });
}

function normalizeTrace(s) {
  return String(s)
    .toLowerCase()
    .replace(/[x✕✖]/g, "×")
    .replace(/\//g, "÷")
    .replace(/[\s.,!?·ㆍ,;:'"“”‘’()\[\]{}<>_~`–—]/g, "");
}

function cardBlanks(card) {
  return Array.isArray(card.blanks) && card.blanks.length ? card.blanks : [card.trace];
}

function blankDistractors(unit, card, index) {
  const answers = cardBlanks(card).map(normalizeTrace);
  let pool = [];
  if (Array.isArray(card.blankChoices) && Array.isArray(card.blankChoices[index])) {
    pool = card.blankChoices[index].slice();
  }
  if (pool.length < 3) {
    unitCards(unit).forEach((item) => {
      cardBlanks(item.card).forEach((word) => pool.push(word));
    });
  }
  const seen = new Set();
  return pool.filter((word) => {
    const key = normalizeTrace(word);
    if (!key || answers.includes(key) || seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 3);
}

function traceSentenceHTML(card, mode) {
  const blanks = cardBlanks(card);
  let rest = String(card.trace);
  let html = "";
  blanks.forEach((blank, index) => {
    const at = rest.indexOf(blank);
    if (at < 0) return;
    html += esc(rest.slice(0, at));
    const chars = Math.max(2, blank.replace(/\s/g, "").length);
    if (mode === "type") {
      const numeric = /^[0-9]+$/.test(blank) ? ' inputmode="numeric"' : "";
      html += '<input class="trace-blank-input" type="text" autocomplete="off" ' +
        'autocapitalize="off" spellcheck="false"' + numeric +
        ' style="--chars:' + chars + '" aria-label="' + (index + 1) + '번째 빈칸">';
    } else {
      html += '<button type="button" class="trace-slot" data-slot="' + index +
        '" style="--chars:' + chars + '" aria-label="' + (index + 1) +
        '번째 빈칸"><span class="trace-slot-number">' + (index + 1) +
        '</span><span class="trace-slot-value">?</span></button>';
    }
    rest = rest.slice(at + blank.length);
  });
  html += esc(rest);
  return html;
}

function choiceGroupsHTML(unit, card) {
  return '<div class="blank-choice-groups">' + cardBlanks(card).map((blank, index) => {
    const options = shuffled([blank].concat(blankDistractors(unit, card, index)));
    return '<div class="blank-choice-group" data-choice-group="' + index + '">' +
      '<p class="blank-choice-label">' + (index + 1) + '번 빈칸</p>' +
      '<div class="circle-choices">' + options.map((option) =>
        '<button type="button" class="circle-choice" data-blank="' + index +
        '" data-value="' + esc(option) + '"><span aria-hidden="true">○</span>' +
        esc(option) + "</button>"
      ).join("") + "</div></div>";
  }).join("") + "</div>";
}

function dragChipsForCard(unit, card) {
  const answers = cardBlanks(card);
  const answerKeys = answers.map(normalizeTrace);
  const distractorPool = [];
  answers.forEach((blank, index) => {
    blankDistractors(unit, card, index).forEach((word) => distractorPool.push(word));
  });
  const seen = new Set(answerKeys);
  const distractors = shuffled(distractorPool).filter((word) => {
    const key = normalizeTrace(word);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 3);
  return shuffled(answers.concat(distractors)).map((value, index) => ({
    id: "chip-" + index,
    value: value
  }));
}

function dragBankHTML(chips) {
  return '<div class="drag-bank-wrap">' +
    '<p class="blank-choice-label">단어 카드</p>' +
    '<div class="drag-bank" id="drag-bank">' + chips.map((chip) =>
      '<button type="button" class="word-chip" data-chip-id="' + chip.id +
      '" data-value="' + esc(chip.value) + '">' + esc(chip.value) + "</button>"
    ).join("") + "</div>" +
    '<p class="drag-hint">단어를 빈칸으로 끌어다 놓거나, 단어를 누른 뒤 빈칸을 눌러 보세요. 채운 빈칸을 누르면 단어가 돌아와요.</p>' +
  "</div>";
}

function renderConceptStep() {
  const unit = currentUnit;
  const cards = unitCards(unit);
  const item = cards[unitFlow.cardIndex];
  const isLast = unitFlow.cardIndex === cards.length - 1;
  const blanks = cardBlanks(item.card);
  const mode = (unitFlow.conceptModes && unitFlow.conceptModes[unitFlow.cardIndex]) || "type";
  const modeInfo = {
    type: {
      badge: "직접 쓰기",
      title: "핵심 단어 빈칸 채우기",
      guide: "핵심 문장을 천천히 읽고 빈칸에 알맞은 말을 입력해 보세요. 모두 맞혀야 다음으로 넘어갈 수 있어요.",
      empty: "빈칸을 모두 입력해 주세요."
    },
    choice: {
      badge: "동그라미",
      title: "동그라미 골라 채우기",
      guide: "핵심 문장을 천천히 읽고 빈칸마다 알맞은 말을 동그라미 보기에서 골라 보세요. 모두 맞혀야 다음으로 넘어갈 수 있어요.",
      empty: "빈칸마다 말을 하나씩 골라 주세요."
    },
    drag: {
      badge: "끌어놓기",
      title: "단어 끌어 채우기",
      guide: "핵심 문장을 천천히 읽고 알맞은 단어 카드를 빈칸으로 끌어다 놓아 보세요. 모두 맞혀야 다음으로 넘어갈 수 있어요.",
      empty: "빈칸을 단어 카드로 모두 채워 주세요."
    }
  }[mode];
  const dragChips = mode === "drag" ? dragChipsForCard(unit, item.card) : [];

  $("unit-content").innerHTML =
    unitHeadingHTML(unit) +
    flowProgressHTML("개념 카드", unitFlow.cardIndex + 1, cards.length) +
    '<h2 class="section-title">' + esc(item.section.title) + "</h2>" +
    (item.section.note ? '<p class="section-note">' + esc(item.section.note) + "</p>" : "") +
    conceptCardHTML(unit, item) +
    '<div class="trace-box" data-mode="' + mode + '">' +
      '<div class="trace-title-row"><h3>' + modeInfo.title + '</h3>' +
      '<span class="trace-mode-badge">' + modeInfo.badge + "</span></div>" +
      '<p class="trace-guide">' + modeInfo.guide + "</p>" +
      '<p class="trace-sentence" id="trace-sentence">' + traceSentenceHTML(item.card, mode) + "</p>" +
      (mode === "choice" ? choiceGroupsHTML(unit, item.card) : "") +
      (mode === "drag" ? dragBankHTML(dragChips) : "") +
      '<div class="feedback" id="trace-feedback" hidden></div>' +
      '<button id="trace-check-btn" class="btn btn-primary btn-big flow-next-btn">' +
        (isLast ? "확인하고 기억해요 보기" : "확인하고 다음 카드로") + "</button>" +
    "</div>";

  const inputs = Array.from(document.querySelectorAll(".trace-blank-input"));
  const slots = Array.from(document.querySelectorAll(".trace-slot"));
  const button = $("trace-check-btn");
  const feedback = $("trace-feedback");
  const selectedValues = blanks.map(() => "");
  const chipAssignments = blanks.map(() => null);
  let selectedChipId = null;
  let passed = false;

  function showFeedback(title, body) {
    feedback.hidden = false;
    feedback.className = "feedback wrong";
    feedback.innerHTML = '<p class="fb-title">' + esc(title) + "</p>" +
      (body ? "<p>" + esc(body) + "</p>" : "");
  }

  function clearWrong(index) {
    if (inputs[index]) inputs[index].classList.remove("trace-wrong");
    if (slots[index]) slots[index].classList.remove("trace-wrong");
  }

  function markWrong(index, wrong) {
    if (inputs[index]) inputs[index].classList.toggle("trace-wrong", wrong);
    if (slots[index]) slots[index].classList.toggle("trace-wrong", wrong);
  }

  if (mode === "type") {
    inputs.forEach((input, index) => {
      input.addEventListener("paste", (e) => {
        e.preventDefault();
        showFeedback("빈칸을 직접 입력해 주세요.");
        input.focus();
      });
      input.addEventListener("keydown", (e) => {
        if (e.key !== "Enter") return;
        e.preventDefault();
        if (index < inputs.length - 1 && input.value.trim()) {
          inputs[index + 1].focus();
        } else {
          checkTrace();
        }
      });
      input.addEventListener("input", () => clearWrong(index));
    });
    if (inputs[0]) inputs[0].focus();
  }

  if (mode === "choice") {
    document.querySelectorAll(".circle-choice").forEach((option) => {
      option.addEventListener("click", () => {
        if (passed) return;
        const index = Number(option.dataset.blank);
        selectedValues[index] = option.dataset.value;
        document.querySelectorAll('.circle-choice[data-blank="' + index + '"]')
          .forEach((el) => {
            el.classList.toggle("selected", el === option);
            el.classList.remove("wrong-choice");
            el.setAttribute("aria-pressed", el === option ? "true" : "false");
          });
        const slotValue = slots[index].querySelector(".trace-slot-value");
        slotValue.textContent = option.dataset.value;
        slots[index].classList.add("filled");
        clearWrong(index);
      });
    });
  }

  if (mode === "drag") {
    const chipEls = Array.from(document.querySelectorAll(".word-chip"));
    let suppressClickUntil = 0;

    function updateDragUI() {
      slots.forEach((slot, index) => {
        const valueEl = slot.querySelector(".trace-slot-value");
        valueEl.textContent = selectedValues[index] || "?";
        slot.classList.toggle("filled", Boolean(selectedValues[index]));
        slot.classList.toggle("drop-ready", Boolean(selectedChipId));
      });
      chipEls.forEach((chip) => {
        const used = chipAssignments.includes(chip.dataset.chipId);
        chip.classList.toggle("used", used);
        chip.classList.toggle("selected", chip.dataset.chipId === selectedChipId);
        chip.setAttribute("aria-pressed", chip.dataset.chipId === selectedChipId ? "true" : "false");
      });
    }

    function placeChip(chipId, slotIndex) {
      if (passed || !chipId) return;
      const chip = dragChips.find((item) => item.id === chipId);
      if (!chip) return;
      const previousSlot = chipAssignments.indexOf(chipId);
      if (previousSlot >= 0 && previousSlot !== slotIndex) {
        chipAssignments[previousSlot] = null;
        selectedValues[previousSlot] = "";
      }
      chipAssignments[slotIndex] = chipId;
      selectedValues[slotIndex] = chip.value;
      selectedChipId = null;
      clearWrong(slotIndex);
      updateDragUI();
    }

    function toggleChip(chipId) {
      if (passed || chipAssignments.includes(chipId)) return;
      selectedChipId = selectedChipId === chipId ? null : chipId;
      updateDragUI();
    }

    function slotAtPoint(x, y) {
      return slots.find((slot) => {
        const rect = slot.getBoundingClientRect();
        return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
      });
    }

    chipEls.forEach((chip) => {
      let drag = null;

      chip.addEventListener("pointerdown", (e) => {
        if (passed || chipAssignments.includes(chip.dataset.chipId)) return;
        drag = {
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          active: false,
          ghost: null
        };
        try { chip.setPointerCapture(e.pointerId); } catch (err) { /* 일부 브라우저 무시 */ }
      });

      chip.addEventListener("pointermove", (e) => {
        if (!drag || e.pointerId !== drag.pointerId) return;
        const dx = e.clientX - drag.startX;
        const dy = e.clientY - drag.startY;
        if (!drag.active && Math.hypot(dx, dy) < 8) return;
        if (!drag.active) {
          drag.active = true;
          selectedChipId = chip.dataset.chipId;
          drag.ghost = chip.cloneNode(true);
          drag.ghost.classList.add("drag-ghost");
          drag.ghost.removeAttribute("id");
          document.body.appendChild(drag.ghost);
          chip.classList.add("drag-source");
          updateDragUI();
        }
        e.preventDefault();
        drag.ghost.style.left = e.clientX + "px";
        drag.ghost.style.top = e.clientY + "px";
        const over = slotAtPoint(e.clientX, e.clientY);
        slots.forEach((slot) => slot.classList.toggle("drop-over", slot === over));
      });

      function finishPointer(e, cancelled) {
        if (!drag || e.pointerId !== drag.pointerId) return;
        const wasDragging = drag.active;
        const over = wasDragging && !cancelled ? slotAtPoint(e.clientX, e.clientY) : null;
        if (drag.ghost) drag.ghost.remove();
        chip.classList.remove("drag-source");
        slots.forEach((slot) => slot.classList.remove("drop-over"));
        drag = null;
        suppressClickUntil = Date.now() + 350;
        if (wasDragging) {
          if (over) {
            placeChip(chip.dataset.chipId, Number(over.dataset.slot));
          } else {
            selectedChipId = chip.dataset.chipId;
            updateDragUI();
          }
        } else if (!cancelled) {
          toggleChip(chip.dataset.chipId);
        }
      }

      chip.addEventListener("pointerup", (e) => finishPointer(e, false));
      chip.addEventListener("pointercancel", (e) => finishPointer(e, true));
      chip.addEventListener("click", () => {
        if (Date.now() < suppressClickUntil) return;
        toggleChip(chip.dataset.chipId);
      });
    });

    slots.forEach((slot, index) => {
      slot.addEventListener("click", () => {
        if (passed) return;
        if (selectedChipId) {
          placeChip(selectedChipId, index);
        } else if (chipAssignments[index]) {
          chipAssignments[index] = null;
          selectedValues[index] = "";
          clearWrong(index);
          updateDragUI();
        }
      });
    });
    updateDragUI();
  }

  function checkTrace() {
    if (passed) return;
    const values = mode === "type"
      ? inputs.map((input) => input.value)
      : selectedValues.slice();
    const emptyIndex = values.findIndex((value) => !String(value).trim());
    if (emptyIndex >= 0) {
      showFeedback(modeInfo.empty);
      markWrong(emptyIndex, true);
      if (inputs[emptyIndex]) inputs[emptyIndex].focus();
      else if (slots[emptyIndex]) slots[emptyIndex].focus();
      return;
    }

    let firstWrong = -1;
    values.forEach((value, index) => {
      const correct = normalizeTrace(value) === normalizeTrace(blanks[index]);
      markWrong(index, !correct);
      if (mode === "choice") {
        document.querySelectorAll('.circle-choice[data-blank="' + index + '"].selected')
          .forEach((el) => el.classList.toggle("wrong-choice", !correct));
      }
      if (!correct && firstWrong < 0) firstWrong = index;
    });
    if (firstWrong >= 0) {
      showFeedback("아직 달라요.", "핵심 문장을 천천히 다시 보고 빈칸을 채워 보세요.");
      if (inputs[firstWrong]) {
        inputs[firstWrong].focus();
        inputs[firstWrong].select();
      } else if (slots[firstWrong]) {
        slots[firstWrong].focus();
      }
      return;
    }

    passed = true;
    inputs.forEach((input) => { input.disabled = true; });
    slots.forEach((slot) => { slot.disabled = true; });
    document.querySelectorAll(".circle-choice, .word-chip")
      .forEach((el) => { el.disabled = true; });
    button.disabled = true;
    feedback.hidden = false;
    feedback.className = "feedback correct";
    feedback.innerHTML = '<p class="fb-title">좋아요! 핵심 단어를 정확히 채웠어요.</p>';

    const flowAtCheck = unitFlow;
    const cardAtCheck = unitFlow.cardIndex;
    unitFlow.traceTimer = setTimeout(() => {
      if (unitFlow !== flowAtCheck || unitFlow.stage !== "concept" ||
          unitFlow.cardIndex !== cardAtCheck) return;
      if (isLast) {
        unitFlow.stage = "summary";
      } else {
        unitFlow.cardIndex += 1;
      }
      renderUnit();
    }, 650);
  }

  button.addEventListener("click", checkTrace);
}

function renderUnitSummary() {
  const unit = currentUnit;
  let html = unitHeadingHTML(unit);
  html += flowProgressHTML("개념 카드", unitCards(unit).length, unitCards(unit).length);
  html += '<div class="memory-box"><h3>기억해요!</h3><ol>';
  unit.memory.forEach((m) => { html += "<li>" + esc(m) + "</li>"; });
  html += "</ol></div>";
  html += '<div class="reading-box"><h3>짧게 읽어 봐요</h3><p>' + esc(unit.reading) + "</p></div>";
  html += '<div class="flow-guide"><h2>이제 간단 문제를 풀어요</h2>' +
    '<p>문제는 한 개씩 나와요. 채점과 해설을 본 뒤 다음 문제로 넘어가요.</p></div>';
  html += '<button id="start-problems-btn" class="btn btn-primary btn-big flow-next-btn">간단 문제 시작하기</button>';
  $("unit-content").innerHTML = html;
  $("start-problems-btn").addEventListener("click", () => {
    unitFlow.stage = "problem";
    unitFlow.problemIndex = 0;
    unitFlow.selectedChoice = undefined;
    renderUnit();
  });
}

function normalizeAnswer(s) {
  return String(s).trim().replace(/\s+/g, " ").replace(/²/g, "2").toLowerCase();
}

function renderProblemStep() {
  const unit = currentUnit;
  const i = unitFlow.problemIndex;
  const prob = unit.problems[i];
  const isLast = i === unit.problems.length - 1;
  unitFlow.selectedChoice = undefined;

  let html = unitHeadingHTML(unit);
  html += flowProgressHTML("간단 문제", i + 1, unit.problems.length);
  html += '<div class="problem-card flow-problem-card" id="prob-' + i + '">';
  html += '<div class="problem-head"><span class="concept-num">' + (i + 1) + "번</span></div>";
  html += '<p class="problem-q">' + esc(prob.q) + "</p>";
  if (prob.type === "choice") {
    html += '<div class="choices">';
    prob.choices.forEach((choice, ci) => {
      html += '<button class="choice-btn" data-choice="' + ci + '">' + esc(choice) + "</button>";
    });
    html += "</div>";
  } else {
    html += '<div class="answer-row">' +
      '<input class="answer-input" id="answer-input" type="text" autocomplete="off" placeholder="답을 입력하세요">' +
      "</div>";
  }
  html += '<div class="feedback" id="problem-feedback" hidden></div>';
  html += '<div class="problem-actions">' +
    '<button id="problem-check-btn" class="btn btn-primary">확인하기</button>' +
    '<button id="problem-next-btn" class="btn btn-primary" disabled>' +
      (isLast ? "결과 보기" : "다음 문제") + "</button>" +
    "</div>";
  html += "</div>";
  $("unit-content").innerHTML = html;

  const card = $("prob-" + i);
  const checkBtn = $("problem-check-btn");
  const nextBtn = $("problem-next-btn");
  const feedback = $("problem-feedback");
  let checked = false;

  if (prob.type === "choice") {
    card.querySelectorAll(".choice-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (checked || btn.disabled) return;
        unitFlow.selectedChoice = Number(btn.dataset.choice);
        card.querySelectorAll(".choice-btn").forEach((b) => b.classList.remove("selected"));
        btn.classList.add("selected");
      });
    });
  } else {
    $("answer-input").addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !checked) checkBtn.click();
    });
  }

  checkBtn.addEventListener("click", () => {
    if (checked) return;
    let correct = false;
    let hasAnswer = true;

    if (prob.type === "choice") {
      if (unitFlow.selectedChoice === undefined) hasAnswer = false;
      else correct = unitFlow.selectedChoice === prob.answer;
    } else {
      const val = normalizeAnswer($("answer-input").value);
      if (!val) hasAnswer = false;
      else {
        const accepts = (prob.accept || [prob.answer]).map(normalizeAnswer);
        correct = accepts.includes(val);
      }
    }

    if (!hasAnswer) {
      feedback.hidden = false;
      feedback.className = "feedback wrong";
      feedback.innerHTML = '<p class="fb-title">답을 먼저 골라 주세요.</p>';
      return;
    }

    checked = true;
    if (!unitFlow.checked[i]) {
      unitFlow.checked[i] = true;
      unitFlow.correct[i] = correct;
      sendRecord(unit, i + 1, correct);
      const progress = loadProgress();
      if (!progress[unit.id]) progress[unit.id] = {};
      progress[unit.id][i] = correct;
      saveProgress(progress);
    }

    feedback.hidden = false;
    if (correct) {
      feedback.className = "feedback correct";
      feedback.innerHTML =
        '<p class="fb-title">' + esc(nextPhrase("praise")) + "</p>" +
        "<p>" + esc(prob.explain) + "</p>";
    } else {
      const answerText = prob.type === "choice" ? prob.choices[prob.answer] : prob.answer;
      feedback.className = "feedback wrong";
      feedback.innerHTML =
        '<p class="fb-title">' + esc(nextPhrase("encourage")) + "</p>" +
        '<p><strong>정답은 ' + esc(answerText) + "예요.</strong> " + esc(prob.explain) + "</p>";
    }

    checkBtn.disabled = true;
    checkBtn.textContent = "채점 완료";
    nextBtn.disabled = false;
    if (prob.type === "choice") {
      card.querySelectorAll(".choice-btn").forEach((b) => {
        b.disabled = true;
        if (Number(b.dataset.choice) === prob.answer) b.classList.add("correct");
        else if (Number(b.dataset.choice) === unitFlow.selectedChoice) b.classList.add("wrong");
      });
    } else {
      $("answer-input").disabled = true;
    }
    nextBtn.focus();
  });

  nextBtn.addEventListener("click", () => {
    if (nextBtn.disabled) return;
    if (isLast) {
      unitFlow.stage = "result";
    } else {
      unitFlow.problemIndex += 1;
    }
    renderUnit();
  });
}

function renderUnitResult() {
  const unit = currentUnit;
  const total = unit.problems.length;
  const correctCount = Object.values(unitFlow.correct).filter(Boolean).length;
  const message = correctCount === total
    ? "전부 맞혔어요. 정말 대단해요!"
    : correctCount >= Math.ceil(total / 2)
      ? "잘했어요. 틀린 문제는 해설을 떠올려 보세요."
      : "수고했어요. 개념 카드를 다시 보면 더 잘할 수 있어요.";

  $("unit-content").innerHTML =
    unitHeadingHTML(unit) +
    flowProgressHTML("간단 문제", total, total) +
    '<div class="unit-score flow-result">' +
      '<p class="result-score">' + total + "문제 중 " + correctCount + "문제를 맞혔어요.</p>" +
      '<p>' + esc(message) + "</p>" +
    "</div>" +
    '<div class="result-actions">' +
      '<button id="result-units-btn" class="btn btn-primary">단원 목록으로</button>' +
      '<button id="result-restart-btn" class="btn btn-ghost">개념부터 다시 보기</button>' +
    "</div>";

  $("result-units-btn").addEventListener("click", () => {
    renderUnitList();
    showView("view-units");
  });
  $("result-restart-btn").addEventListener("click", () => openUnit(unit.id));
}

/* ---------- 시작 ---------- */
document.addEventListener("DOMContentLoaded", () => {
  if (forcedCourse) {
    $("login-badge").textContent = forcedCourse.id + " 과정 · 읽기와 개념";
    $("login-sub").textContent = "PIN 번호를 입력하면 " + forcedCourse.id +
      " 과정이 바로 열려요.";
  } else {
    $("login-badge").textContent = "초5-1부터 중3-1까지 · 읽기와 개념";
  }
  $("login-btn").addEventListener("click", login);
  $("pin-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter") login();
  });
  $("logout-btn").addEventListener("click", () => {
    student = null;
    $("pin-input").value = "";
    showView("view-login");
  });
  $("back-btn").addEventListener("click", () => {
    renderUnitList();
    showView("view-units");
  });
});
