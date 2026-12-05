// 「ほねやすめ加熱炉」の動き。材料・装置・目標温度を選んで、加熱（冷却）の様子をシミュレーションする。
import { materials, devices, waterVapor } from '../data/meltBoil.js';

const ROOM = 25; // 室温
const KIND_LABEL = { metal: '金属・元素', ceramic: '酸化物・塩', chem: '液体・薬品', gas: '常温で気体' };
const BASE_COLOR = { metal: '#a3acb7', ceramic: '#ece7dc', chem: '#8fc3ea', gas: '#b9d6ee' };
const NO_SOLID = new Set(['He']); // 1気圧では固体にならない

// ---- 周期表の配置（行, 列）。6・7行目の3列目は「ランタノイド・アクチノイド」の案内マス ----
const PT_ROWS = [
  'H,,,,,,,,,,,,,,,,,He',
  'Li,Be,,,,,,,,,,,B,C,N,O,F,Ne',
  'Na,Mg,,,,,,,,,,,Al,Si,P,S,Cl,Ar',
  'K,Ca,Sc,Ti,V,Cr,Mn,Fe,Co,Ni,Cu,Zn,Ga,Ge,As,Se,Br,Kr',
  'Rb,Sr,Y,Zr,Nb,Mo,Tc,Ru,Rh,Pd,Ag,Cd,In,Sn,Sb,Te,I,Xe',
  'Cs,Ba,*La,Hf,Ta,W,Re,Os,Ir,Pt,Au,Hg,Tl,Pb,Bi,Po,At,Rn',
  'Fr,Ra,*Ac,Rf,Db,Sg,Bh,Hs,Mt,Ds,Rg,Cn,Nh,Fl,Mc,Lv,Ts,Og',
  '',
  ',,La,Ce,Pr,Nd,Pm,Sm,Eu,Gd,Tb,Dy,Ho,Er,Tm,Yb,Lu',
  ',,Ac,Th,Pa,U,Np,Pu,Am,Cm,Bk,Cf,Es,Fm,Md,No,Lr',
].map((r) => r.split(','));
// 単体（元素1種類だけでできたもの）かどうか。オゾンは酸素の仲間だけど O₂ を「酸素」のマスにするので化合物欄へ
const symbolOf = (m) => (/^[A-Z][a-z]?₂?$/.test(m.formula) ? m.formula.replace('₂', '') : null);

const MISSIONS = [
  {
    id: 'si',
    title: 'シリコンを溶かせ',
    text: 'ウェハーの材料、シリコンを溶かして液体にしよう。できるだけ安い装置で！',
    material: 'Si',
    check: (r) => r.phase === 'liquid',
    stars: (r) => (r.device.id === 'induction' ? 3 : r.device.id === 'ebeam' ? 2 : 1),
    hint: 'シリコンの融点は 1,414℃。それより高く、沸点より低い温度に。',
  },
  {
    id: 'solder',
    title: 'はんだ付け',
    text: '錫（スズ）を溶かして、銅の部品をくっつけたい。銅（融点 1,085℃）は溶かさないこと。',
    material: 'Sn',
    check: (r) => r.phase === 'liquid' && r.target < 1085,
    stars: (r) => (r.device.id === 'plate' ? 3 : r.device.id === 'furnace' ? 2 : 1),
    hint: '錫の融点は 232℃。ホットプレートでも届くかも？',
  },
  {
    id: 'boat',
    title: '蒸着ボートを選べ',
    text: 'アルミを蒸発させて膜をつけたい（約2,600℃まで加熱）。アルミを乗せる「ボート」の金属が溶けたら失敗。どの金属を使う？',
    choices: ['W', 'Ta', 'Mo', 'Pt', 'Fe', 'Ti', 'Cu'],
    fixed: { device: 'ebeam', target: 2600 },
    check: (r) => r.phase === 'solid',
    stars: (r) => (r.mat.mp - 2600 > 300 ? 3 : 2),
    hint: '2,600℃でも溶けない＝融点が2,600℃より高い金属。ぎりぎりだと不安定かも。',
  },
  {
    id: 'ln2',
    title: '窒素を液体にせよ',
    text: '空気中の窒素（常温では気体）を冷やして、液体窒素にしよう。',
    material: 'N₂',
    check: (r) => r.target <= r.mat.bp && r.target > r.mat.mp,
    stars: (r) => (r.device.id === 'ln2' ? 3 : 2),
    hint: '窒素の沸点は −196℃。それ以下まで冷やせる装置は？',
  },
  {
    id: 'vacboil',
    title: '真空で水を沸かせ',
    text: '火を使わずに、室温（25℃）のまま水を沸騰させよう。炉の中の空気をポンプで抜いて、圧力を下げると……？',
    material: 'H₂O',
    pressure: true,
    fixed: { device: 'plate', target: 25 },
    check: (r) => r.phase === 'gas' || r.phase === 'boiling',
    stars: (r) => (r.P >= 2000 ? 3 : 2),
    hint: '25℃の水の飽和蒸気圧は 3.17 kPa。圧力をそれより下げると沸騰します。引きすぎず、ぎりぎりを狙うと★3。',
  },
  {
    id: 'cooker',
    title: '圧力鍋',
    text: '水を 120℃ まで加熱しても、沸騰させずに液体のままにしたい。炉の中の圧力を何Paにする？',
    material: 'H₂O',
    pressure: true,
    fixed: { device: 'plate', target: 120 },
    check: (r) => r.phase === 'liquid',
    stars: (r) => (r.P <= 300000 ? 3 : 2),
    hint: '120℃の水の飽和蒸気圧は 198.7 kPa（約2気圧）。圧力をかけすぎると鍋が危ないので、ほどほどに。',
  },
];

const fmt = (t) => {
  const v = Math.round(t * 10) / 10;
  return `${v.toLocaleString('ja-JP', { maximumFractionDigits: 1 })}℃`;
};
const yen = (n) => `${n.toLocaleString('ja-JP')}円`;
const phaseName = { solid: '固体', liquid: '液体', gas: '気体', melting: '固体と液体がまざった状態', boiling: '液体と気体がまざった状態', subliming: '固体と気体がまざった状態' };

// ---- 圧力（水だけ） ----
const ATM = 101325; // 1気圧（Pa）
const TRIPLE = 611; // これより低い圧力では、水は液体になれない（三重点）
const LOG_ATM = Math.log10(ATM);
// 圧力 P（Pa）で水が沸騰する温度。表の値を対数でつないで求める
function waterBoilAt(P) {
  const t = waterVapor;
  if (P <= t[0][1]) return t[0][0];
  if (P >= t[t.length - 1][1]) return t[t.length - 1][0];
  for (let i = 1; i < t.length; i++) {
    if (P <= t[i][1]) {
      const [T0, P0] = t[i - 1];
      const [T1, P1] = t[i];
      const k = (Math.log(P) - Math.log(P0)) / (Math.log(P1) - Math.log(P0));
      return Math.round((T0 + (T1 - T0) * k) * 10) / 10;
    }
  }
  return 100;
}
function fmtP(P) {
  const sig = (v) => Number(v.toPrecision(3)).toLocaleString('ja-JP', { maximumFractionDigits: 3 });
  const main = P >= 1e6 ? `${sig(P / 1e6)} MPa` : P >= 1000 ? `${sig(P / 1000)} kPa` : `${sig(P)} Pa`;
  const atm = P / ATM;
  return atm >= 0.01 ? `${main}（約${sig(atm)}気圧）` : main;
}
// 圧力をかえたときの「その場での」融点・沸点
function underPressure(mat, P) {
  if (P == null || mat.formula !== 'H₂O') return mat;
  const bp = waterBoilAt(P);
  if (P < TRIPLE) return { ...mat, mp: bp, bp, sub: true, P };
  return { ...mat, bp, P };
}

// 1気圧での状態
function phaseAt(mat, T) {
  if (mat.sub) return T > mat.bp ? 'gas' : T === mat.bp ? 'subliming' : 'solid';
  const solidOk = !NO_SOLID.has(mat.formula);
  if (T > mat.bp) return 'gas';
  if (T === mat.bp) return 'boiling';
  if (T > mat.mp || !solidOk) return 'liquid';
  if (T === mat.mp) return 'melting';
  return 'solid';
}

// 室温から目標温度までの「区間」を作る（温度が上がる／下がる区間と、融解・沸騰で温度が止まる区間）
function buildTimeline(mat, target) {
  const segs = [];
  const span = Math.abs(target - ROOM) || 1;
  const rate = Math.min(1200, Math.max(40, span / 4.5)); // ℃/秒
  const HOLD = 1.6;
  const solidOk = !NO_SOLID.has(mat.formula);
  let T = ROOM;
  const ramp = (to) => {
    if (to === T) return;
    segs.push({ type: 'ramp', from: T, to, dur: Math.abs(to - T) / rate });
    T = to;
  };
  const hold = (kind, stop) => segs.push({ type: kind, at: T, dur: stop ? HOLD / 2 : HOLD, stop });
  // 圧力を下げて、室温でも沸点を下回った（＝入れた瞬間に沸騰する）
  if (mat.P != null && mat.bp <= ROOM) {
    hold('boil', target === ROOM && mat.bp === ROOM);
    if (target === ROOM) return segs;
  }
  if (mat.sub && target < ROOM) {
    if (target <= mat.bp) {
      ramp(mat.bp);
      hold('deposit', target === mat.bp);
      if (target === mat.bp) return segs;
    }
    ramp(target);
    return segs;
  }
  if (target >= ROOM) {
    if (solidOk && mat.mp > ROOM && target >= mat.mp) {
      ramp(mat.mp);
      hold('melt', target === mat.mp);
      if (target === mat.mp) return segs;
    }
    if (mat.bp > ROOM && target >= mat.bp) {
      ramp(mat.bp);
      hold('boil', target === mat.bp);
      if (target === mat.bp) return segs;
    }
    ramp(target);
  } else {
    if (mat.bp < ROOM && target <= mat.bp) {
      ramp(mat.bp);
      hold('condense', target === mat.bp);
      if (target === mat.bp) return segs;
    }
    if (solidOk && mat.mp < ROOM && target <= mat.mp) {
      ramp(mat.mp);
      hold('freeze', target === mat.mp);
      if (target === mat.mp) return segs;
    }
    ramp(target);
  }
  return segs;
}

// t秒時点の温度と、液体・気体の割合（0〜1）
function sample(mat, segs, t) {
  let acc = 0;
  let T = ROOM;
  for (const s of segs) {
    if (t <= acc + s.dur) {
      const k = (t - acc) / s.dur;
      if (s.type === 'ramp') return mix(mat, s.from + (s.to - s.from) * k, null, 0);
      return mix(mat, s.at, s.type, s.stop ? k * 0.5 : k);
    }
    acc += s.dur;
    T = s.type === 'ramp' ? s.to : s.at;
  }
  const last = segs[segs.length - 1];
  if (last && last.type !== 'ramp') return mix(mat, last.at, last.type, last.stop ? 0.5 : 1);
  return mix(mat, T, null, 0);
}
function mix(mat, T, hold, k) {
  // liquid, gas の割合
  const solidOk = !NO_SOLID.has(mat.formula);
  if (hold === 'melt') return { T, liquid: k, gas: 0 };
  if (hold === 'boil') return { T, liquid: 1 - k, gas: k };
  if (hold === 'condense') return { T, liquid: k, gas: 1 - k };
  if (hold === 'freeze') return { T, liquid: 1 - k, gas: 0 };
  if (hold === 'deposit') return { T, liquid: 0, gas: 1 - k };
  if (T > mat.bp) return { T, liquid: 0, gas: 1 };
  if (T > mat.mp || !solidOk) return { T, liquid: 1, gas: 0 };
  return { T, liquid: 0, gas: 0 };
}

// 温度による発光色（おおまかな黒体放射のイメージ）
function glow(T) {
  const stops = [
    [500, [90, 10, 0], 0],
    [700, [150, 20, 0], 0.35],
    [1000, [220, 60, 10], 0.6],
    [1400, [255, 140, 30], 0.75],
    [2000, [255, 210, 110], 0.85],
    [3000, [255, 245, 220], 0.92],
  ];
  if (T < stops[0][0]) return null;
  for (let i = stops.length - 1; i >= 0; i--) {
    if (T >= stops[i][0]) {
      const [t0, c0, a0] = stops[i];
      const n = stops[i + 1];
      if (!n) return { c: c0, a: a0 };
      const k = (T - t0) / (n[0] - t0);
      return { c: c0.map((v, j) => Math.round(v + (n[1][j] - v) * k)), a: a0 + (n[2] - a0) * k };
    }
  }
  return null;
}

export function init(root) {
  if (!root) return;
  const $ = (sel) => root.querySelector(sel);
  const devBox = $('#hl-devices');
  const range = $('#hl-range');
  const num = $('#hl-target');
  const startBtn = $('#hl-start');
  const result = $('#hl-result');
  const showAns = $('#hl-show');
  const matInfo = $('#hl-matinfo');
  const tempOut = $('#hl-temp');
  const stateOut = $('#hl-state');
  const missionBox = $('#hl-missions');
  const missionInfo = $('#hl-mission-info');
  const modeBtns = root.querySelectorAll('[data-mode]');
  const scene = $('#hl-scene');
  const graph = $('#hl-graph');
  const sctx = scene.getContext('2d');
  const gctx = graph.getContext('2d');

  let mode = 'free';
  let pressure = null; // null＝1気圧（表の値そのまま）
  let mission = null;
  let device = devices.find((d) => d.id === 'furnace');
  let running = false;
  let anim = 0;
  let particles = [];

  // ---- 材料の選択肢（周期表＋化合物） ----
  const picker = $('#hl-picker');
  const ptBox = $('#hl-ptable');
  const cpBox = $('#hl-compounds');
  const tabBtns = root.querySelectorAll('[data-tab]');
  const bySymbol = new Map();
  for (const m of materials) {
    const sym = symbolOf(m);
    if (sym) bySymbol.set(sym, m);
  }
  const compounds = materials.filter((m) => !symbolOf(m));
  const buttons = new Map(); // formula -> button
  let selected = 'Fe';
  let allowed = null; // null = 全部えらべる
  let pickerLocked = false;

  function pickBtn(m, cls, label) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.dataset.kind = m.kind;
    b.title = `${m.name}（${m.formula}）`;
    b.setAttribute('aria-label', b.title);
    if (typeof label === 'string') b.textContent = label;
    else b.append(...label);
    b.addEventListener('click', () => {
      if (pickerLocked || running) return;
      setSelected(m.formula);
      updateInfo();
    });
    buttons.set(m.formula, b);
    return b;
  }

  function buildPicker() {
    PT_ROWS.forEach((row, r) => {
      row.forEach((sym, c) => {
        if (!sym) return;
        let cell;
        if (sym.startsWith('*')) {
          cell = document.createElement('span');
          cell.className = 'pt-cell pt-note';
          cell.textContent = sym === '*La' ? '57-71' : '89-103';
        } else if (bySymbol.has(sym)) {
          const m = bySymbol.get(sym);
          const sy = document.createElement('b');
          sy.textContent = sym;
          const nm = document.createElement('small');
          nm.textContent = m.name.replace(/（.*）/, '');
          cell = pickBtn(m, 'pt-cell', [sy, nm]);
        } else {
          cell = document.createElement('span');
          cell.className = 'pt-cell pt-none';
          cell.textContent = sym;
          cell.title = 'データなし';
        }
        cell.style.gridRow = String(r + 1);
        cell.style.gridColumn = String(c + 1);
        ptBox.append(cell);
      });
    });
    for (const kind of Object.keys(KIND_LABEL)) {
      const list = compounds.filter((m) => m.kind === kind);
      if (!list.length) continue;
      const h = document.createElement('h3');
      h.textContent = KIND_LABEL[kind];
      const wrap = document.createElement('div');
      wrap.className = 'cp-list';
      for (const m of list) {
        const f = document.createElement('b');
        f.textContent = m.formula;
        const nm = document.createElement('span');
        nm.textContent = m.name;
        wrap.append(pickBtn(m, 'cp-chip', [nm, f]));
      }
      cpBox.append(h, wrap);
    }
  }

  function setTab(t) {
    tabBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tab === t)));
    ptBox.parentElement.hidden = t !== 'pt';
    cpBox.hidden = t !== 'cp';
  }
  tabBtns.forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));

  function refreshPicker() {
    for (const [f, b] of buttons) {
      const ok = !pickerLocked && (!allowed || allowed.has(f));
      b.disabled = !ok && f !== selected;
      b.classList.toggle('is-off', !ok);
      b.setAttribute('aria-pressed', String(f === selected));
    }
    picker.classList.toggle('locked', pickerLocked);
  }
  function setSelected(f) {
    selected = f;
    const m = materials.find((x) => x.formula === f);
    setTab(m && symbolOf(m) ? 'pt' : 'cp');
    refreshPicker();
  }
  // 以前の <select> と同じ使い方ができるようにする小さな窓口
  const matSel = {
    get value() {
      return selected;
    },
    set value(v) {
      setSelected(v);
    },
    set disabled(v) {
      pickerLocked = v;
      refreshPicker();
    },
  };
  function fillMaterials(list) {
    allowed = list.length === materials.length ? null : new Set(list.map((m) => m.formula));
    if (allowed && !allowed.has(selected)) selected = list[0].formula;
    setSelected(selected);
  }
  buildPicker();
  const baseMat = () => materials.find((m) => m.formula === matSel.value);
  const currentMat = () => underPressure(baseMat(), pressure);

  // ---- 圧力（水を選んだときだけ） ----
  const pBox = $('#hl-pressure');
  const pRange = $('#hl-prange');
  const pOut = $('#hl-pout');
  pRange.min = '-2';
  pRange.max = String(Math.log10(22100000).toFixed(2));
  pRange.step = '0.01';
  function syncPressure() {
    const P = pressure ?? ATM;
    pRange.value = String(Math.log10(P));
    pOut.textContent = pressure == null ? `1気圧（${fmtP(ATM).replace(/（.*/, '')}）` : fmtP(P);
    pBox.querySelectorAll('[data-p]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.p === 'atm' && pressure == null) || Number(b.dataset.p) === pressure)));
  }
  function setPressure(P) {
    pressure = P;
    syncPressure();
    result.replaceChildren();
    updateInfo();
  }
  pRange.addEventListener('input', () => {
    const v = Number(pRange.value);
    if (Math.abs(v - LOG_ATM) < 0.02) return setPressure(null);
    const P = 10 ** v;
    setPressure(Number(P.toPrecision(3)));
  });
  pBox.querySelectorAll('[data-p]').forEach((b) =>
    b.addEventListener('click', () => {
      if (running) return;
      setPressure(b.dataset.p === 'atm' ? null : Number(b.dataset.p));
    }),
  );
  function showPressureBox() {
    const m = baseMat();
    const on = !!m && m.formula === 'H₂O' && (mode === 'free' || !!(mission && mission.pressure));
    pBox.hidden = !on;
    if (!on && pressure != null) {
      pressure = null;
      syncPressure();
    }
  }

  // ---- 装置の選択肢 ----
  function fillDevices() {
    devBox.replaceChildren();
    for (const d of devices) {
      const label = document.createElement('label');
      label.className = 'dev';
      const r = document.createElement('input');
      r.type = 'radio';
      r.name = 'hl-device';
      r.value = d.id;
      r.checked = d.id === device.id;
      r.addEventListener('change', () => {
        device = d;
        syncRange(true);
      });
      const b = document.createElement('b');
      b.textContent = d.name;
      const s = document.createElement('span');
      s.textContent = `${d.note}・${yen(d.cost)}`;
      label.append(r, b, s);
      devBox.append(label);
    }
  }
  function setDeviceLock(locked) {
    devBox.querySelectorAll('input').forEach((i) => (i.disabled = locked));
  }

  function syncRange(reset) {
    range.min = num.min = device.min;
    range.max = num.max = device.max;
    range.step = 1;
    let v = Number(num.value);
    if (reset || isNaN(v)) v = device.max > ROOM ? Math.round((ROOM + device.max) / 2) : Math.round((device.min + ROOM) / 2);
    v = Math.min(device.max, Math.max(device.min, v));
    range.value = num.value = v;
    startBtn.textContent = v >= ROOM ? '加熱スタート' : '冷却スタート';
  }
  range.addEventListener('input', () => {
    num.value = range.value;
    syncRange(false);
  });
  num.addEventListener('change', () => syncRange(false));

  function updateInfo() {
    showPressureBox();
    const m = currentMat();
    if (!m) return;
    const room = phaseAt(baseMat(), ROOM);
    const where = m.P != null ? 'この圧力では' : '';
    matInfo.textContent = `${m.name}（${m.formula}）：` + (showAns.checked
      ? m.sub
        ? `${where}液体になれません。${fmt(m.bp)} で、氷から直接気体になります（昇華）`
        : `${where}融点 ${fmt(m.mp)} ／ 沸点 ${fmt(m.bp)}${NO_SOLID.has(m.formula) ? '（1気圧では固体にならない）' : ''}`
      : `室温（${ROOM}℃）では${phaseName[room]}。融点と沸点は、やってみてのお楽しみ。`);
    if (!running) drawIdle();
  }
  showAns.addEventListener('change', updateInfo);

  // ---- モード切り替え ----
  function setMode(m) {
    mode = m;
    modeBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
    missionBox.hidden = m !== 'mission';
    result.replaceChildren();
    if (m === 'free') {
      mission = null;
      pressure = null;
      syncPressure();
      missionInfo.hidden = true;
      fillMaterials(materials);
      matSel.disabled = false;
      setDeviceLock(false);
      range.disabled = num.disabled = false;
      matSel.value = 'Fe';
      updateInfo();
    } else {
      renderMissionList();
      pickMission(MISSIONS[0]);
    }
  }
  modeBtns.forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));

  function renderMissionList() {
    const list = missionBox.querySelector('.missions');
    list.replaceChildren();
    MISSIONS.forEach((ms, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mission-btn';
      const best = Number(localStorageGet(`hl-star-${ms.id}`) || 0);
      b.textContent = `${i + 1}. ${ms.title} ${'★'.repeat(best)}${'☆'.repeat(3 - best)}`;
      b.addEventListener('click', () => pickMission(ms));
      list.append(b);
    });
  }
  function pickMission(ms) {
    mission = ms;
    pressure = null;
    syncPressure();
    missionBox.querySelectorAll('.mission-btn').forEach((b, i) => b.setAttribute('aria-pressed', String(MISSIONS[i] === ms)));
    missionInfo.hidden = false;
    missionInfo.querySelector('h3').textContent = ms.title;
    missionInfo.querySelector('.text').textContent = ms.text;
    missionInfo.querySelector('.hint').textContent = `ヒント：${ms.hint}`;
    result.replaceChildren();
    if (ms.choices) {
      fillMaterials(materials.filter((m) => ms.choices.includes(m.formula)));
      matSel.disabled = false;
    } else {
      fillMaterials(materials);
      matSel.value = ms.material;
      matSel.disabled = true;
    }
    if (ms.fixed) {
      device = devices.find((d) => d.id === ms.fixed.device);
      fillDevices();
      setDeviceLock(true);
      num.value = ms.fixed.target;
      syncRange(false);
      range.disabled = num.disabled = true;
    } else {
      fillDevices();
      setDeviceLock(false);
      range.disabled = num.disabled = false;
      syncRange(false);
    }
    updateInfo();
  }

  // ---- 描画 ----
  function fitCanvas(c) {
    const r = c.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.round(r.width * dpr);
    c.height = Math.round(r.height * dpr);
    return dpr;
  }
  const css = (name) => getComputedStyle(root).getPropertyValue(name).trim() || '#000';

  function drawScene(mat, st, t) {
    const dpr = fitCanvas(scene);
    const W = scene.width / dpr;
    const H = scene.height / dpr;
    const c = sctx;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    const cold = st.T < ROOM - 1;
    // チャンバー
    c.fillStyle = cold ? '#dfeaf5' : '#eef0f2';
    c.strokeStyle = '#5d6676';
    c.lineWidth = 3;
    roundRect(c, 10, 10, W - 20, H - 20, 14);
    c.fill();
    c.stroke();
    // 窓のハイライト
    c.fillStyle = 'rgba(255,255,255,.5)';
    c.fillRect(22, 22, 8, H - 60);
    // ヒーター／冷却コイル
    const hy = H - 34;
    const heatK = Math.min(1, Math.max(0, (st.T - ROOM) / 1500));
    c.strokeStyle = cold ? '#3c8fd6' : `rgb(${120 + 135 * heatK},${60 + 40 * heatK},${40})`;
    c.lineWidth = 6;
    c.beginPath();
    for (let x = W * 0.22; x <= W * 0.78; x += 4) c.lineTo(x, hy + Math.sin(x / 8) * 4);
    c.stroke();
    // るつぼ
    const cx = W / 2;
    const cw = Math.min(170, W * 0.42);
    const ch = 84;
    const top = hy - 18 - ch;
    c.fillStyle = '#c9ced6';
    c.strokeStyle = '#1b2130';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(cx - cw / 2, top);
    c.lineTo(cx - cw / 2 + 12, top + ch);
    c.lineTo(cx + cw / 2 - 12, top + ch);
    c.lineTo(cx + cw / 2, top);
    c.stroke();
    // 中身
    const base = BASE_COLOR[mat.kind];
    const g = glow(st.T);
    const solidAmt = Math.max(0, 1 - st.liquid - st.gas);
    const fillH = ch * 0.55;
    // 液体
    if (st.liquid > 0.001) {
      const lh = fillH * (st.liquid + solidAmt * 0.0);
      const y = top + ch - 4 - Math.max(lh, 6);
      c.save();
      c.beginPath();
      c.moveTo(cx - cw / 2 + 16, y);
      for (let x = cx - cw / 2 + 16; x <= cx + cw / 2 - 16; x += 4) c.lineTo(x, y + Math.sin(x / 9 + t * 3) * 2);
      c.lineTo(cx + cw / 2 - 16, top + ch - 4);
      c.lineTo(cx - cw / 2 + 16, top + ch - 4);
      c.closePath();
      c.fillStyle = g ? `rgb(${g.c})` : base;
      c.globalAlpha = mat.kind === 'chem' || mat.kind === 'gas' ? 0.75 : 1;
      c.fill();
      c.restore();
      // 泡
      if (st.gas > 0 && st.gas < 1) {
        c.fillStyle = 'rgba(255,255,255,.8)';
        for (let i = 0; i < 6; i++) {
          const bx = cx - cw / 2 + 24 + ((i * 37 + t * 40) % (cw - 48));
          const by = top + ch - 8 - ((t * 60 + i * 13) % Math.max(8, lh));
          c.beginPath();
          c.arc(bx, by, 3, 0, Math.PI * 2);
          c.fill();
        }
      }
    }
    // 固体（溶けるほど小さく）
    if (solidAmt > 0.001) {
      const bw = (cw * 0.5) * (0.35 + 0.65 * solidAmt);
      const bh = fillH * (0.35 + 0.65 * solidAmt);
      const by = top + ch - 4 - bh;
      c.fillStyle = g ? `rgb(${g.c})` : base;
      c.strokeStyle = '#1b2130';
      c.lineWidth = 2;
      roundRect(c, cx - bw / 2, by, bw, bh, 6);
      c.fill();
      c.stroke();
      if (!g) {
        c.fillStyle = 'rgba(255,255,255,.45)';
        c.fillRect(cx - bw / 2 + 6, by + 6, bw * 0.25, 4);
      }
    }
    // 光のにじみ
    if (g) {
      const rg = c.createRadialGradient(cx, top + ch - 20, 5, cx, top + ch - 20, cw);
      rg.addColorStop(0, `rgba(${g.c},${g.a * 0.55})`);
      rg.addColorStop(1, `rgba(${g.c},0)`);
      c.fillStyle = rg;
      c.fillRect(0, 0, W, H);
    }
    // 気体の粒
    const want = Math.round(st.gas * 70);
    while (particles.length < want) particles.push({ x: cx + (Math.random() - 0.5) * cw * 0.6, y: top + ch * 0.4, vx: (Math.random() - 0.5) * 40, vy: -20 - Math.random() * 40 });
    particles.length = Math.min(particles.length, want);
    c.fillStyle = mat.kind === 'gas' || mat.kind === 'chem' ? 'rgba(60,143,214,.55)' : g ? `rgba(${g.c},.7)` : 'rgba(120,130,145,.6)';
    for (const p of particles) {
      p.x += p.vx / 60;
      p.y += p.vy / 60;
      if (p.y < 20 || p.y > H - 30) p.vy *= -1;
      if (p.x < 20 || p.x > W - 20) p.vx *= -1;
      p.vy += (Math.random() - 0.5) * 6;
      c.beginPath();
      c.arc(p.x, p.y, 3, 0, Math.PI * 2);
      c.fill();
    }
    // 温度計
    tempOut.textContent = fmt(st.T);
  }
  function drawIdle() {
    const m = currentMat();
    if (!m) return;
    particles = [];
    const p = phaseAt(baseMat(), ROOM);
    const st = { T: ROOM, liquid: p === 'liquid' ? 1 : 0, gas: p === 'gas' ? 1 : 0 };
    drawScene(m, st, 0);
    stateOut.textContent = phaseName[p];
    drawGraph(m, [], 0, Number(num.value));
  }

  function drawGraph(mat, pts, tMax, target) {
    const dpr = fitCanvas(graph);
    const W = graph.width / dpr;
    const H = graph.height / dpr;
    const c = gctx;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    const L = 54, R = 12, T0 = 14, B = 30;
    const lo = Math.min(ROOM, target) - 40;
    const hi = Math.max(ROOM, target) + 40;
    const y = (v) => T0 + (H - T0 - B) * (1 - (v - lo) / (hi - lo));
    const x = (t) => L + (W - L - R) * (tMax ? t / tMax : 0);
    const ink = css('--ink');
    const muted = css('--muted');
    const rule = css('--rule');
    c.font = '12px system-ui, sans-serif';
    c.strokeStyle = rule;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(L, T0);
    c.lineTo(L, H - B);
    c.lineTo(W - R, H - B);
    c.stroke();
    c.fillStyle = muted;
    c.textAlign = 'right';
    for (const v of [lo + 40, hi - 40]) {
      c.fillText(fmt(v), L - 6, y(v) + 4);
    }
    c.textAlign = 'center';
    c.fillText('時間 →', (L + W - R) / 2, H - 8);
    // 融点・沸点の線（答えを表示しているときだけ）
    if (showAns.checked || (pts.length && !running)) {
      const marks = [];
      if (mat.sub) marks.push(['昇華点', mat.bp]);
      else {
        if (!NO_SOLID.has(mat.formula)) marks.push(['融点', mat.mp]);
        marks.push(['沸点', mat.bp]);
      }
      const close = marks.length === 2 && Math.abs(y(marks[0][1]) - y(marks[1][1])) < 16;
      for (const [name, v] of marks) {
        if (v < lo || v > hi) continue;
        c.strokeStyle = name === '融点' ? '#3c8fd6' : '#c8343c';
        c.setLineDash([5, 4]);
        c.beginPath();
        c.moveTo(L, y(v));
        c.lineTo(W - R, y(v));
        c.stroke();
        c.setLineDash([]);
        c.fillStyle = ink;
        c.textAlign = 'left';
        c.fillText(`${name} ${fmt(v)}`, L + 6, close && name === '融点' ? y(v) + 14 : y(v) - 5);
      }
    }
    if (pts.length > 1) {
      c.strokeStyle = '#e2ac2f';
      c.lineWidth = 2.5;
      c.beginPath();
      pts.forEach(([t, v], i) => (i ? c.lineTo(x(t), y(v)) : c.moveTo(x(t), y(v))));
      c.stroke();
    }
  }

  // ---- 実行 ----
  startBtn.addEventListener('click', () => {
    if (running) return;
    const mat = currentMat();
    let target = Math.round(Number(num.value));
    if (isNaN(target)) return;
    target = Math.min(device.max, Math.max(device.min, target));
    num.value = range.value = target;
    const segs = buildTimeline(mat, target);
    const total = segs.reduce((s, x) => s + x.dur, 0) || 0.5;
    const pts = [];
    particles = [];
    running = true;
    startBtn.disabled = true;
    result.replaceChildren();
    if (window.matchMedia('(max-width: 760px)').matches) scene.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const t0 = performance.now();
    const step = (now) => {
      const t = Math.min(total, (now - t0) / 1000);
      const st = sample(mat, segs, t);
      pts.push([t, st.T]);
      drawScene(mat, st, t);
      drawGraph(mat, pts, total, target);
      stateOut.textContent =
        st.gas > 0 && st.gas < 1 && st.liquid > 0
          ? phaseName.boiling
          : st.gas > 0 && st.gas < 1 && st.liquid === 0
            ? phaseName.subliming
          : st.liquid > 0 && st.liquid < 1 && st.gas === 0 && st.T === mat.mp
            ? phaseName.melting
            : st.gas >= 1
              ? phaseName.gas
              : st.liquid >= 1
                ? phaseName.liquid
                : phaseName.solid;
      if (t < total) {
        anim = requestAnimationFrame(step);
      } else {
        running = false;
        startBtn.disabled = false;
        drawGraph(mat, pts, total, target);
        finish(mat, target);
        idleLoop(mat, sample(mat, segs, total));
      }
    };
    cancelAnimationFrame(anim);
    anim = requestAnimationFrame(step);
  });

  // 終わったあとも、液体のゆらぎや気体の粒を動かし続ける
  function idleLoop(mat, st) {
    const loop = (now) => {
      if (running) return;
      drawScene(mat, st, now / 1000);
      anim = requestAnimationFrame(loop);
    };
    anim = requestAnimationFrame(loop);
  }

  function finish(mat, target) {
    const phase = phaseAt(mat, target);
    const lines = [];
    lines.push(`${mat.name} を ${fmt(target)} にした結果：${phaseName[phase]}`);
    const solidOk = !NO_SOLID.has(mat.formula);
    if (mat.P != null) {
      lines.push(`炉の中の圧力：${fmtP(mat.P)}。この圧力での水の${mat.sub ? '昇華点' : '沸点'}は ${fmt(mat.bp)}。`);
      if (mat.bp <= ROOM) lines.push(`圧力が低いので、室温 ${ROOM}℃ のままでも沸騰しました。`);
    }
    if (mat.sub) {
      if (phase === 'subliming') lines.push(`ちょうど ${fmt(mat.bp)}。気体が氷になっている途中です。`);
      else if (target < ROOM)
        lines.push(target <= mat.bp ? `この圧力では液体になれないので、気体からいきなり氷になりました（昇華）。` : `あと ${fmt(target - mat.bp)} 冷やすと、液体を通らずに氷になります。`);
      lines.push(`圧力が 611 Pa（水の三重点）より低いと、水は液体でいられません。フリーズドライはこの性質を使っています。`);
    } else if (phase === 'melting') lines.push(`ちょうど融点 ${fmt(mat.mp)}。溶けている途中で、固体と液体がまざっています。`);
    else if (phase === 'boiling') lines.push(`ちょうど沸点 ${fmt(mat.bp)}。液体と気体がまざっています。`);
    else if (target > ROOM) {
      if (solidOk && mat.mp > ROOM) lines.push(target >= mat.mp ? `融点 ${fmt(mat.mp)} を超えたので、溶けました。` : `融点は ${fmt(mat.mp)}。溶けるまで、あと ${fmt(mat.mp - target)} です。`);
      if (mat.bp > ROOM && target >= mat.mp) lines.push(target >= mat.bp ? `沸点 ${fmt(mat.bp)} を超えたので、沸騰して気体になりました。` : `沸点は ${fmt(mat.bp)}。まだ ${fmt(mat.bp - target)} 余裕があります。`);
    } else if (target < ROOM) {
      if (mat.bp < ROOM) lines.push(target <= mat.bp ? `沸点 ${fmt(mat.bp)} より冷えたので、液体になりました。` : `沸点は ${fmt(mat.bp)}。あと ${fmt(target - mat.bp)} 冷やすと液体になります。`);
      if (solidOk && mat.mp < ROOM && target <= mat.bp) lines.push(target <= mat.mp ? `融点 ${fmt(mat.mp)} より冷えたので、固まりました。` : `融点は ${fmt(mat.mp)}。そこまで冷やすと固体になります。`);
      if (!solidOk && phase !== 'boiling') lines.push('ヘリウムは、1気圧ではどれだけ冷やしても固体になりません（表の融点は高い圧力をかけたときの値）。');
    }
    lines.push(`使った装置：${device.name}（${yen(device.cost)}）`);

    const box = document.createElement('div');
    box.className = 'res';
    if (mission) {
      const r = { mat, target, phase, device, P: mat.P ?? ATM };
      const ok = mission.check(r);
      const h = document.createElement('p');
      h.className = ok ? 'ok' : 'ng';
      if (ok) {
        const s = mission.stars(r);
        h.textContent = `ミッション成功！ ${'★'.repeat(s)}${'☆'.repeat(3 - s)}`;
        const best = Number(localStorageGet(`hl-star-${mission.id}`) || 0);
        if (s > best) localStorageSet(`hl-star-${mission.id}`, String(s));
        renderMissionList();
        missionBox.querySelectorAll('.mission-btn').forEach((b, i) => b.setAttribute('aria-pressed', String(MISSIONS[i] === mission)));
        if (s < 3)
          lines.push(
            mission.id === 'boat'
              ? 'もっと融点に余裕のある金属なら★3。'
              : mission.id === 'vacboil'
                ? '圧力を下げすぎかも。ぎりぎりを狙うと★3。'
                : mission.id === 'cooker'
                  ? '圧力をかけすぎかも。必要なぶんだけにすると★3。'
                  : 'もっと安い装置でもできるかも？ ★3をねらおう。',
          );
      } else {
        h.textContent = 'ミッション失敗……もう一度！';
      }
      box.append(h);
    }
    for (const t of lines) {
      const p = document.createElement('p');
      p.textContent = t;
      box.append(p);
    }
    result.replaceChildren(box);
  }

  function localStorageGet(k) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  }
  function localStorageSet(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch {}
  }

  window.addEventListener('resize', () => {
    if (!running) drawIdle();
  });

  fillDevices();
  setMode('free');
  syncRange(true);
  updateInfo();
}

function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
