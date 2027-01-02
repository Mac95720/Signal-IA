const APP_VERSION = "v4.13";
let deferredInstallPrompt = null;
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferredInstallPrompt = e; updatePWAStatus("Lista para instalar en PC / Móvil."); });
const CATALOG = [
  { symbol: "EUR/USD", name: "Euro / Dólar", type: "forex", mode: "Digital", region: "Europa / EE. UU." },
  { symbol: "GBP/USD", name: "Libra / Dólar", type: "forex", mode: "Digital", region: "Reino Unido / EE. UU." },
  { symbol: "USD/JPY", name: "Dólar / Yen", type: "forex", mode: "Digital", region: "EE. UU. / Japón" },
  { symbol: "EUR/JPY", name: "Euro / Yen", type: "forex", mode: "Digital", region: "Europa / Japón" },
  { symbol: "GBP/JPY", name: "Libra / Yen", type: "forex", mode: "Digital", region: "Reino Unido / Japón" },
  { symbol: "AUD/USD", name: "Dólar Australiano", type: "forex", mode: "Digital", region: "Australia / EE. UU." },
  { symbol: "USD/CAD", name: "Dólar Canadiense", type: "forex", mode: "Digital", region: "EE. UU. / Canadá" },
  { symbol: "EUR/GBP", name: "Euro / Libra", type: "forex", mode: "Digital", region: "Europa / R. Unido" },
  { symbol: "USD/CHF", name: "Franco Suizo", type: "forex", mode: "Digital", region: "EE. UU. / Suiza" },
  { symbol: "NZD/USD", name: "Dólar Neozelandés", type: "forex", mode: "Digital", region: "N. Zelanda / EE. UU." },
  { symbol: "USD/CLP", name: "Peso Chileno", type: "forex", mode: "Binaria", region: "Chile / Latam" },
  { symbol: "USD/MXN", name: "Peso Mexicano", type: "forex", mode: "Binaria", region: "México / Latam" },
  { symbol: "USD/BRL", name: "Real Brasileño", type: "forex", mode: "Binaria", region: "Brasil / Latam" },
  { symbol: "USD/COP", name: "Peso Colombiano", type: "forex", mode: "Binaria", region: "Colombia / Latam" }
];

const MAX_HISTORY = 40;
let historyData = JSON.parse(localStorage.getItem("signal_history") || "[]").slice(0, MAX_HISTORY);
let soundEnabled = true;
let autoTimer = null;
let autoProgressTimer = null;
let countdownTimer = null;
let lastDirection = null;
let isInitialBoot = true;

window.onload = () => {
  try {
  const savedKey = localStorage.getItem("td_api_key");
  if (savedKey) {
    document.getElementById("apiKeyInput").value = savedKey;
    setApiStatus("warn", "API guardada");
  }
  const savedConsensus = localStorage.getItem("signal_consensus");
  if (savedConsensus && ["3", "4", "5", "6", "7"].includes(savedConsensus)) {
    document.getElementById("consensusSelect").value = savedConsensus;
  }
  updateMarketBadge();
  renderStrategySelector();
  renderPlaceholderStrategies();
  startCountdown(document.getElementById("intervalSelect").value);
  renderAssetsGrid("all");
  renderHistory();
  updateQLearningUI();
  updatePWAStatus();
  setTimeout(() => { isInitialBoot = false; }, 300);

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./service-worker.js?v=4.13").catch(() => {});
  }
  } catch (err) {
    updatePWAStatus("Iniciado con advertencia: " + (err && err.message ? err.message : "revisa consola"));
  }
};

function toggleApiDrawer() {
  const details = document.getElementById("apiDetails");
  switchTab("analisis", document.querySelectorAll(".tab")[0]);
  details.open = true;
  details.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function setApiStatus(state, text) {
  const led = document.getElementById("apiLed");
  const label = document.getElementById("apiStatusText");
  led.className = "led " + (state === "ok" ? "led-ok" : state === "err" ? "led-err" : "led-warn");
  label.textContent = text;
}

function toggleKeyVisibility() {
  const input = document.getElementById("apiKeyInput");
  const btn = document.getElementById("toggleKeyBtn");
  const isHidden = input.type === "password";
  input.type = isHidden ? "text" : "password";
  btn.textContent = isHidden ? "🙈" : "👁";
}

function saveKey() {
  const val = document.getElementById("apiKeyInput").value.trim();
  if (!val) {
    setApiStatus("err", "Ingresa una API Key válida");
    return;
  }
  localStorage.setItem("td_api_key", val);
  setApiStatus("warn", "Guardada. Verificando...");
  testConnection();
}

async function testConnection() {
  const apiKey = localStorage.getItem("td_api_key");
  if (!apiKey) {
    setApiStatus("err", "Falta API Key");
    return;
  }
  setApiStatus("warn", "Conectando...");
  try {
    const res = await fetch(`https://api.twelvedata.com/price?symbol=EUR/USD&apikey=${encodeURIComponent(apiKey)}`);
    const data = await res.json();
    if (data.price) setApiStatus("ok", "API Conectada");
    else setApiStatus("err", data.message ? data.message.slice(0, 32) : "Clave inválida");
  } catch (e) {
    setApiStatus("err", "Sin conexión");
  }
}

function isAssetOpen(asset) {
  if (asset.type === "crypto") return true;
  const now = new Date();
  const day = now.getUTCDay();
  const hour = now.getUTCHours();
  if (day === 6) return false;
  if (day === 0 && hour < 22) return false;
  if (day === 5 && hour >= 22) return false;
  if (asset.type === "stock") {
    const mins = hour * 60 + now.getUTCMinutes();
    return mins >= (14 * 60 + 30) && mins <= (21 * 60);
  }
  return true;
}

function formatPrice(symbol, price) {
  if (Number.isNaN(price)) return "--";
  if (symbol.includes("JPY")) return price.toFixed(3);
  if (symbol === "USD/CLP" || symbol === "USD/COP" || symbol === "XAU/USD") return price.toFixed(2);
  const asset = CATALOG.find(a => a.symbol === symbol);
  if (asset && (asset.type === "stock" || asset.type === "crypto")) return price.toFixed(2);
  return price.toFixed(5);
}

function updateMarketBadge() {
  const sym = document.getElementById("symbolSelect").value;
  const asset = CATALOG.find(a => a.symbol === sym) || { type: "forex", region: "Global" };
  const open = isAssetOpen(asset);
  const pill = document.getElementById("marketStatusPill");
  pill.className = "market-pill " + (open ? "open" : "otc");
  pill.textContent = open ? `● ${sym} · ABIERTA` : `● ${sym} OTC`;
}

function getRequiredConsensus() {
  const el = document.getElementById("consensusSelect");
  const val = parseInt(el ? el.value : "4", 10);
  return [3, 4, 5, 6, 7].includes(val) ? val : 4;
}

function onConsensusChange() {
  const req = getRequiredConsensus();
  localStorage.setItem("signal_consensus", String(req));
  document.getElementById("resConsensus").textContent = `0/7`;
  document.getElementById("consensusBanner").className = "consensus-banner neutral";
  document.getElementById("consensusBanner").textContent = `◆ META ${req}/7`;
}

function renderPlaceholderStrategies() {
  const defs = [
    ["Tendencia", "0/7", "EMA 5/9/21 · SMA 20 · Pendiente EMA 9 · Cruce"],
    ["Reversión", "0/7", "RSI 7 (30/70) · RSI 14 · Estocástico · Bandas"],
    ["Canales", "0/7", "Rango 15 · Posición % · Extremos · Rebote"],
    ["Momentum", "0/7", "Velas 1/2/3/5 · Aceleración · Cuerpo · Cierre"],
    ["Estructura", "0/7", "Apertura previa · Max/Min · Ruptura · Sesgo"],
    ["Confluencia MT", "0/4", "EMA 50 · RSI 14 · Sesgo multi-período"],
    ["Velas Japonesas", "0/6", "Martillo · Envolvente · Doji · Harami · Estrella · 3 Soldados/Cuervos"]
  ];
  document.getElementById("strategiesList").innerHTML = defs.map(([name, ratio, detail]) => {
    const active = isStrategyEnabled(name);
    return `
    <div class="strat-item ${active ? "" : "disabled"}">
      <div class="strat-row-top">
        <div class="strat-left">
          <input type="checkbox" class="strat-check-left" ${active ? "checked" : ""} onchange="toggleStrategyEnabled('${name}', this.checked)" title="Habilitar o deshabilitar ${name}" />
          <div><span class="strat-name">${name}</span> <span class="strat-ratio">${ratio}</span></div>
        </div>
        <span class="pill ${active ? "neutral" : "disabled-pill"}">${active ? "sin señal" : "deshabilitada"}</span>
      </div>
      <div class="strat-detail">${detail}</div>
    </div>
  `;
  }).join("");
}

function onAssetOrIntervalChange() {
  if (isInitialBoot) { updateAutoLabel(); return; }
  updateAutoLabel();
  lastDirection = null;
  updateMarketBadge();
  startCountdown(document.getElementById("intervalSelect").value);
  document.getElementById("resTime").textContent = document.getElementById("intervalSelect").value;
  document.getElementById("resPrice").textContent = "--";
  document.getElementById("signalText").textContent = "Espera";
  document.getElementById("signalSub").textContent = "Pulsa Analizar o activa Auto";
  document.getElementById("heroArrow").className = "hero-arrow neutral";
  document.getElementById("heroArrow").textContent = "—";
  document.getElementById("signalCard").className = "hero-card";
  renderStrategySelector();
  renderPlaceholderStrategies();
  if (document.getElementById("autoToggle").checked) {
    toggleAutoMode();
  }
}

function getAutoIntervalMs(intervalStr) {
  if (intervalStr === "5min") return 30000;
  if (intervalStr === "15min") return 60000;
  return 10000;
}

function updateAutoLabel() {
  const intervalStr = document.getElementById("intervalSelect").value;
  const sec = Math.round(getAutoIntervalMs(intervalStr) / 1000);
  const el = document.getElementById("autoLabelText");
  if (el) el.textContent = `Auto (${sec}s)`;
}

function toggleAutoMode() {
  const isAuto = document.getElementById("autoToggle").checked;
  const manualBtn = document.getElementById("analyzeBtn");
  const progWrap = document.getElementById("autoProgressWrap");
  const progBar = document.getElementById("autoProgressBar");

  clearInterval(autoTimer);
  clearInterval(autoProgressTimer);

  updateAutoLabel();
  if (isAuto) {
    manualBtn.disabled = true;
    progWrap.classList.remove("hidden");
    runAnalysis();
    let elapsed = 0;
    const totalMs = getAutoIntervalMs(document.getElementById("intervalSelect").value);
    progBar.style.width = "0%";
    autoProgressTimer = setInterval(() => {
      elapsed += 250;
      progBar.style.width = Math.min(100, (elapsed / totalMs) * 100) + "%";
    }, 250);
    autoTimer = setInterval(() => {
      elapsed = 0;
      progBar.style.width = "0%";
      runAnalysis();
    }, totalMs);
  } else {
    manualBtn.disabled = false;
    progWrap.classList.add("hidden");
    progBar.style.width = "0%";
  }
}

function toggleSound() {
  soundEnabled = !soundEnabled;
  document.getElementById("soundBtn").textContent = soundEnabled ? "🔔" : "🔕";
}

function playAlertTone(dir) {
  if (!soundEnabled) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = "sine";
    if (dir === "ALZA") {
      osc.frequency.setValueAtTime(520, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.25);
    } else {
      osc.frequency.setValueAtTime(660, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(330, ctx.currentTime + 0.25);
    }
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
    osc.start();
    osc.stop(ctx.currentTime + 0.3);
  } catch (e) {}
}

function startCountdown(intervalStr) {
  clearInterval(countdownTimer);
  const mins = parseInt(intervalStr, 10) || 1;
  const intervalSec = mins * 60;
  const statusTxt = document.getElementById("windowStatusText");

  const updateTick = () => {
    const nowSec = Math.floor(Date.now() / 1000);
    const remaining = intervalSec - (nowSec % intervalSec);
    const m = Math.floor(remaining / 60);
    const s = remaining % 60;
    const formatted = `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    if (remaining <= 12) {
      statusTxt.innerHTML = `Por cerrar · <strong id="countdownDisplay" style="color:#fcd34d">${formatted}</strong>`;
    } else {
      statusTxt.innerHTML = `Cierre en <strong id="countdownDisplay">${formatted}</strong>`;
    }
  };
  updateTick();
  countdownTimer = setInterval(updateTick, 1000);
}

function calcEMA(prices, period) {
  if (prices.length < period) return prices.reduce((a, b) => a + b, 0) / prices.length;
  const k = 2 / (period + 1);
  let ema = prices.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (let i = period; i < prices.length; i++) ema = prices[i] * k + ema * (1 - k);
  return ema;
}

function calcSMA(prices, period) {
  const slice = prices.slice(-period);
  return slice.reduce((a, b) => a + b, 0) / slice.length;
}

function calcRSI(prices, period = 7) {
  if (prices.length <= period) return 50;
  let avgGain = 0, avgLoss = 0;
  for (let i = 1; i <= period; i++) {
    const d = prices[i] - prices[i - 1];
    if (d >= 0) avgGain += d; else avgLoss -= d;
  }
  avgGain /= period; avgLoss /= period;
  for (let i = period + 1; i < prices.length; i++) {
    const d = prices[i] - prices[i - 1];
    avgGain = (avgGain * (period - 1) + (d > 0 ? d : 0)) / period;
    avgLoss = (avgLoss * (period - 1) + (d < 0 ? -d : 0)) / period;
  }
  if (avgLoss === 0) return avgGain === 0 ? 50 : 100;
  return 100 - (100 / (1 + avgGain / avgLoss));
}

function voteFromScore(up, down, total) {
  if (up > down && up >= Math.ceil(total * 0.5)) return { dir: "Alza", count: up };
  if (down > up && down >= Math.ceil(total * 0.5)) return { dir: "Caída", count: down };
  return { dir: "sin señal", count: Math.max(up, down) };
}

const Q_STORAGE_KEY = "signal_q_memory_v38";
const Q_LEARNING_ENABLED_KEY = "signal_q_enabled_v38";
const Q_ALPHA = 0.22;
const Q_GAMMA = 0.55;
const Q_EPSILON = 0.08;
const Q_WEIGHT_MIN = 0.5;
const Q_WEIGHT_MAX = 1.5;
const STRATEGY_NAMES = ["Tendencia", "Reversión", "Canales", "Momentum", "Estructura", "Confluencia MT", "Velas Japonesas"];

let qLearningEnabled = localStorage.getItem(Q_LEARNING_ENABLED_KEY) !== "false";
let qMemory = loadQMemory();
let lastContextKey = null;

const ENABLED_STRATEGIES_KEY = "signal_enabled_strategies_v48";
function loadEnabledStrategies() {
  try {
    const raw = localStorage.getItem(ENABLED_STRATEGIES_KEY);
    if (!raw) return Object.fromEntries(STRATEGY_NAMES.map(n => [n, true]));
    const parsed = JSON.parse(raw);
    const out = {};
    STRATEGY_NAMES.forEach(n => { out[n] = parsed[n] !== false; });
    if (!Object.values(out).some(Boolean)) {
      STRATEGY_NAMES.forEach(n => { out[n] = true; });
    }
    return out;
  } catch (e) {
    return Object.fromEntries(STRATEGY_NAMES.map(n => [n, true]));
  }
}
let enabledStrategies = loadEnabledStrategies();

function isStrategyEnabled(name) {
  return enabledStrategies[name] !== false;
}

function getActiveStrategyNames() {
  const active = STRATEGY_NAMES.filter(isStrategyEnabled);
  return active.length ? active : STRATEGY_NAMES.slice();
}

function renderStrategySelector() {
  const bar = document.getElementById("strategySelectorBar");
  const countEl = document.getElementById("enabledStrategiesCount");
  const activeCount = STRATEGY_NAMES.filter(isStrategyEnabled).length;
  if (countEl) countEl.textContent = `${activeCount}/${STRATEGY_NAMES.length} activas`;
  if (!bar) return;

  bar.innerHTML = STRATEGY_NAMES.map(name => {
    const checked = isStrategyEnabled(name);
    return `
      <label class="strat-toggle-chip ${checked ? "active" : ""}">
        <input type="checkbox" ${checked ? "checked" : ""} onchange="toggleStrategyEnabled('${name}', this.checked)" />
        <span>${name}</span>
      </label>
    `;
  }).join("");
}

function toggleStrategyEnabled(name, isChecked) {
  const next = { ...enabledStrategies, [name]: Boolean(isChecked) };
  if (!Object.values(next).some(Boolean)) {
    renderStrategySelector();
    updatePWAStatus("Debe quedar al menos 1 estrategia activa.");
    return;
  }
  enabledStrategies = next;
  localStorage.setItem(ENABLED_STRATEGIES_KEY, JSON.stringify(enabledStrategies));
  renderStrategySelector();
  renderPlaceholderStrategies();
  updateQLearningUI(lastContextKey);
}


function createDefaultQMemory() {
  return {
    version: "v4.13",
    updatedAt: new Date().toISOString(),
    tables: {},      // contextKey -> { stratName: qValue }
    counts: {},      // contextKey -> { stratName: sampleCount }
    regimeStats: {},  // contextKey -> { wins, losses }
    activityLog: []   // últimas acciones de aprendizaje para verificación visual
  };
}

function loadQMemory() {
  try {
    const raw = localStorage.getItem(Q_STORAGE_KEY);
    if (!raw) return createDefaultQMemory();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return createDefaultQMemory();
    return {
      version: "v4.13",
      updatedAt: parsed.updatedAt || new Date().toISOString(),
      tables: parsed.tables || {},
      counts: parsed.counts || {},
      regimeStats: parsed.regimeStats || {},
      activityLog: Array.isArray(parsed.activityLog) ? parsed.activityLog.slice(0, 12) : []
    };
  } catch (e) {
    return createDefaultQMemory();
  }
}

function saveQMemory() {
  qMemory.updatedAt = new Date().toISOString();
  localStorage.setItem(Q_STORAGE_KEY, JSON.stringify(qMemory));
}

function getContextKey(symbol, interval, regime) {
  return `${symbol}|${interval}|${regime || "Normal"}`;
}

function ensureQContext(ctxKey) {
  if (!qMemory.tables[ctxKey]) {
    qMemory.tables[ctxKey] = {};
    STRATEGY_NAMES.forEach(n => { qMemory.tables[ctxKey][n] = 0; });
  }
  if (!qMemory.counts[ctxKey]) {
    qMemory.counts[ctxKey] = {};
    STRATEGY_NAMES.forEach(n => { qMemory.counts[ctxKey][n] = 0; });
  }
  if (!qMemory.regimeStats[ctxKey]) {
    qMemory.regimeStats[ctxKey] = { wins: 0, losses: 0 };
  }
}

function qToWeight(qVal) {
  const mapped = 1.0 + Math.tanh(qVal * 0.5) * 0.5;
  return Math.max(Q_WEIGHT_MIN, Math.min(Q_WEIGHT_MAX, mapped));
}

function detectMarketRegime(candles) {
  if (!candles || candles.length < 16) {
    return { name: "Normal", label: "Normal", ratio: 1.0 };
  }
  const slice = candles.slice(-20);
  const trs = [];
  for (let i = 1; i < slice.length; i++) {
    const h = parseFloat(slice[i].high);
    const l = parseFloat(slice[i].low);
    const pc = parseFloat(slice[i - 1].close);
    const tr = Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc));
    if (!Number.isNaN(tr)) trs.push(tr);
  }
  if (!trs.length) return { name: "Normal", label: "Normal", ratio: 1.0 };
  const recent = trs.slice(-6).reduce((a, b) => a + b, 0) / Math.min(6, trs.length);
  const baseline = trs.reduce((a, b) => a + b, 0) / trs.length || 1;
  const ratio = recent / baseline;

  if (ratio >= 1.38) return { name: "Caótica", label: "Caótica", ratio };
  if (ratio <= 0.72) return { name: "Calmada", label: "Calmada", ratio };
  return { name: "Normal", label: "Normal", ratio };
}

function updateRegimeBadge(regimeObj) {
  const el = document.getElementById("regimeBadge");
  if (!el) return;
  const name = regimeObj ? regimeObj.name : "Normal";
  el.className = "regime-pill " + (name === "Caótica" ? "chaotic" : (name === "Calmada" ? "calm" : "normal"));
  el.textContent = `${name}`;
}

function pushQActivityLog(type, text) {
  if (!Array.isArray(qMemory.activityLog)) qMemory.activityLog = [];
  const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  qMemory.activityLog.unshift({ type, time, text });
  qMemory.activityLog = qMemory.activityLog.slice(0, 12);
}


function evaluateStrategyRosterSuggestion(activeKey, engineMeta = null) {
  const norm = ensureNorm(activeKey);
  const stats = (qMemory.regimeStats && qMemory.regimeStats[activeKey]) || { wins: 0, losses: 0 };
  const totalCtx = stats.wins + stats.losses;
  const winRate = totalCtx > 0 ? stats.wins / totalCtx : 0;
  const regimeName = (engineMeta && engineMeta.regime && engineMeta.regime.name) || (activeKey.split("|")[2] || "Normal");

  if (norm.status === "trial" && norm.trial) {
    const done = norm.trial.wins + norm.trial.losses;
    return {
      mode: "scheduled",
      badge: `En prueba ${done}/${norm.trial.target}`,
      text: `Auto-ajuste en validación en ${activeKey}: consenso ${getRequiredConsensus()}/7 y pesos Q activos. Se consolidará como norma o hará rollback al cerrar ${norm.trial.target} señales.`
    };
  }

  if (norm.status === "locked" && norm.consensusHardened) {
    return {
      mode: "applied",
      badge: "Auto-ajuste aplicado",
      text: `Norma aplicada en ${activeKey}: consenso endurecido a ${norm.normConsensus || getRequiredConsensus()}/7 (base ${(winRate * 100).toFixed(0)}% en ${totalCtx} señales).`
    };
  }

  if (totalCtx >= 10 && winRate < 0.48) {
    const req = getRequiredConsensus();
    const af = getActiveAutoFilters(activeKey);
    const activeNames = getAutoFilterLabels(af);
    const filterMsg = activeNames.length
      ? `filtros activos: ${activeNames.join(", ")}`
      : (regimeName === "Caótica"
        ? "listo para activar ATR Guard"
        : (regimeName === "Calmada"
          ? "listo para activar Bollinger Squeeze"
          : "listo para activar Wick Ratio"));
    return {
      mode: "applied",
      badge: activeNames.length ? "Filtros activos" : "Auto-ajuste activo",
      text: `Efectividad en ${activeKey}: ${(winRate * 100).toFixed(0)}% en ${totalCtx} señales. Consenso ${req}/7 y ${filterMsg} operando de forma automática (sin requerir código).`
    };
  }

  const countsCtx = (qMemory.counts && qMemory.counts[activeKey]) || {};
  const tablesCtx = (qMemory.tables && qMemory.tables[activeKey]) || {};

  const candidates = STRATEGY_NAMES.map(name => {
    const samples = countsCtx[name] || 0;
    const qVal = tablesCtx[name] || 0;
    const weight = qToWeight(qVal);
    return { name, samples, qVal, weight };
  });

  const minSamplesForAudit = 6;
  const audited = candidates.filter(c => c.samples >= minSamplesForAudit);

  if (totalCtx < minSamplesForAudit || audited.length === 0) {
    return {
      mode: "keep",
      badge: "Dejar tal cual",
      text: `Sin cambios sugeridos: faltan datos en ${activeKey} (${totalCtx}/${minSamplesForAudit} señales verificadas). Se mantiene la lista actual de 6 estrategias.`
    };
  }

  // 1. Evaluar si conviene quitar una estrategia de bajo rendimiento persistente
  const weak = audited
    .filter(c => c.weight <= 0.68 || c.qVal <= -1.1)
    .sort((a, b) => a.weight - b.weight)[0];

  if (weak) {
    return {
      mode: "remove",
      badge: `Sugerencia: Quitar ${weak.name}`,
      text: `En ${activeKey}, ${weak.name} acumula ${weak.samples} muestras con peso ×${weak.weight.toFixed(2)} (Q=${weak.qVal.toFixed(2)}). Sugerencia: probar retirarla temporalmente o aislarla del consenso.`
    };
  }

  // 2. Evaluar si conviene agregar una estrategia candidata según régimen/efectividad
  const avgWeight = candidates.reduce((acc, c) => acc + c.weight, 0) / candidates.length;

  if (totalCtx >= 10 && winRate < 0.48) {
    const candidate = regimeName === "Caótica"
      ? "Filtro ATR / Volatilidad (evitar entradas en picos)"
      : (regimeName === "Calmada"
        ? "Ruptura de Rango / Bollinger Squeeze"
        : "Filtro de Volumen / Vela de Rechazo (Wick Ratio)");
    return {
      mode: "add",
      badge: "Sugerencia: Agregar prueba",
      text: `Efectividad en ${activeKey}: ${(winRate * 100).toFixed(0)}% en ${totalCtx} señales. Sugerencia: probar agregar "${candidate}" para enriquecer el filtro.`
    };
  }

  // 3. Si el rendimiento es sano o estable, dejar tal cual
  return {
    mode: "keep",
    badge: "Dejar tal cual",
    text: `Lista óptima por ahora en ${activeKey}: ${totalCtx} señales (${(winRate * 100).toFixed(0)}% efect.), peso promedio ×${avgWeight.toFixed(2)} y sin estrategias bajo umbral crítico. No hace falta agregar ni quitar.`
  };
}

function updateQLearningUI(ctxKey, exploredNames = []) {
  const toggle = document.getElementById("qLearningToggle");
  const statusLbl = document.getElementById("qLearningStatusLabel");
  const summaryEl = document.getElementById("qSummaryText");
  const bannerEl = document.getElementById("qActivityBanner");
  const gridEl = document.getElementById("qWeightsGrid");
  const logEl = document.getElementById("qActivityLog");
  if (!toggle || !summaryEl || !gridEl) return;

  toggle.checked = qLearningEnabled;
  if (statusLbl) statusLbl.textContent = qLearningEnabled ? "Activa" : "Pausada";

  const activeKey = ctxKey || lastContextKey || `${document.getElementById("symbolSelect").value}|${document.getElementById("intervalSelect").value}|Normal`;
  ensureQContext(activeKey);
  const stats = qMemory.regimeStats[activeKey] || { wins: 0, losses: 0 };
  const totalCtxSamples = stats.wins + stats.losses;
  const expText = exploredNames.length ? ` · Explorando: ${exploredNames.join(", ")}` : "";
  const norm = ensureNorm(activeKey);
  const normTag = norm.status === 'locked' ? ' · NORMA FIJADA' : (norm.status === 'trial' && norm.trial ? ` · PRUEBA ${norm.trial.wins + norm.trial.losses}/${norm.trial.target}` : ' · APRENDIENDO');
  summaryEl.textContent = `${activeKey} · W:${stats.wins} / L:${stats.losses}${normTag}${expText}`;

  const liveDot = document.getElementById("qLiveDot");
  const liveTxt = document.getElementById("qLiveStateText");
  const nextEl = document.getElementById("qNextActionText");
  const pendingCount = historyData.filter(i => i.status === "pending").length;
  const ctxPending = historyData.filter(i => i.status === "pending" && `${i.symbol}|${i.interval}|${i.regime || "Normal"}` === activeKey).length;

  if (bannerEl) {
    if (!qLearningEnabled) {
      if (liveDot) liveDot.className = "q-dot paused";
      if (liveTxt) liveTxt.textContent = "Aprendizaje en pausa";
      bannerEl.className = "q-activity-banner paused";
      bannerEl.textContent = "⏸ Pesos fijados temporalmente en ×1.00. Activa el interruptor para que Q-learning vuelva a ajustar estrategias.";
      if (nextEl) nextEl.textContent = "Próximo ajuste: detenido mientras esté en pausa.";
    } else if (totalCtxSamples === 0) {
      if (liveDot) liveDot.className = "q-dot waiting";
      if (liveTxt) liveTxt.textContent = ctxPending > 0 ? `Esperando cierre de ${ctxPending} señal(es)` : "Necesita más datos para aprender";
      bannerEl.className = "q-activity-banner waiting";
      bannerEl.textContent = `⏳ 0 señales auto-verificadas en ${activeKey}. ${ctxPending > 0 ? `Hay ${ctxPending} pendiente(s) esperando la vela siguiente.` : "Genera señales y espera a que cierren para calcular el primer ajuste."}`;
      if (nextEl) nextEl.textContent = "Qué hará al recibir el resultado: si acierta sube el peso (+1.0) y si falla castiga (-1.5) a las estrategias alineadas.";
    } else {
      const diffs = STRATEGY_NAMES.map(name => ({
        name,
        w: qToWeight(qMemory.tables[activeKey][name] || 0)
      }));
      const top = diffs.slice().sort((a, b) => b.w - a.w)[0];
      const low = diffs.slice().sort((a, b) => a.w - b.w)[0];
      if (liveDot) liveDot.className = "q-dot learning";
      if (liveTxt) liveTxt.textContent = `Aprendiendo activamente (${totalCtxSamples} verificadas${pendingCount ? ` · ${pendingCount} pend.` : ""})`;
      bannerEl.className = "q-activity-banner learning";
      bannerEl.textContent = `✅ Pesos ajustados en ${activeKey}. Más confiable: ${top.name} (×${top.w.toFixed(2)}) · Más castigada: ${low.name} (×${low.w.toFixed(2)}).${expText}`;
      if (nextEl) nextEl.textContent = `Próximo ajuste: al cerrar ${pendingCount || "la próxima"} señal(es), recalculará Q con α=0.22 y exploración ε=8%.`;
    }
  }

  gridEl.innerHTML = STRATEGY_NAMES.map(name => {
    const qVal = qMemory.tables[activeKey][name] || 0;
    const samples = qMemory.counts[activeKey][name] || 0;
    const w = qLearningEnabled ? qToWeight(qVal) : 1.0;
    const active = isStrategyEnabled(name);
    return `
      <div class="q-weight-chip ${active ? "" : "disabled"}">
        <span><strong>${name}</strong> <span class="muted-small">(${samples}${active ? "" : " · OFF"})</span></span>
        <span class="${!active ? "muted-small" : (w >= 1.05 ? "up-text" : (w <= 0.92 ? "down-text" : "teal-text"))}">×${w.toFixed(2)}</span>
      </div>
    `;
  }).join("");

  if (logEl) {
    const items = Array.isArray(qMemory.activityLog) ? qMemory.activityLog : [];
    if (!items.length) {
      logEl.innerHTML = `<div class="q-log-empty">Aún no hay ajustes registrados. Cuando una señal se auto-verifique (ACERTADA/FALLADA), aquí verás qué estrategia subió o bajó su peso.</div>`;
    } else {
      logEl.innerHTML = items.map(it =>
        `<div class="q-log-item ${it.type || ""}"><strong>${it.time}</strong> · ${it.text}</div>`
      ).join("");
    }
  }

  const sugBadge = document.getElementById("qSuggestionBadge");
  const sugBody = document.getElementById("qSuggestionBody");
  if (sugBadge && sugBody) {
    const sug = evaluateStrategyRosterSuggestion(activeKey, { regime: { name: activeKey.split("|")[2] || "Normal" } });
    sugBadge.className = `q-sug-badge ${sug.mode}`;
    sugBadge.textContent = sug.badge;
    sugBody.textContent = sug.text;
  }
}


const Q_NORM_STORAGE_KEY = "signal_q_norms_v48";
const Q_AUTO_ADJUST_KEY = "signal_q_auto_adjust_v48";
const MIN_TRIALS_FOR_NORM = 12;
let qAutoAdjustEnabled = localStorage.getItem(Q_AUTO_ADJUST_KEY) !== "false";
let qNorms = loadQNorms();

function createDefaultNormEntry(ctxKey) {
  return {
    ctxKey,
    status: "learning",
    baselineRate: null,
    normConsensus: null,
    normEnabled: null,
    trial: null,
    cooldownUntil: 0,
    updatedAt: new Date().toISOString()
  };
}
function loadQNorms() {
  try { return JSON.parse(localStorage.getItem(Q_NORM_STORAGE_KEY) || "{}"); } catch (e) { return {}; }
}
function saveQNorms() {
  localStorage.setItem(Q_NORM_STORAGE_KEY, JSON.stringify(qNorms));
}
function ensureNorm(ctxKey) {
  if (!qNorms[ctxKey]) qNorms[ctxKey] = createDefaultNormEntry(ctxKey);
  if (!qNorms[ctxKey].autoFilters) {
    qNorms[ctxKey].autoFilters = { wickRatio: false, atrGuard: false, squeezeGuard: false };
  }
  return qNorms[ctxKey];
}

function getActiveAutoFilters(ctxKey) {
  const norm = ensureNorm(ctxKey);
  return norm.autoFilters || { wickRatio: false, atrGuard: false, squeezeGuard: false };
}

function getAutoFilterLabels(af) {
  const names = [];
  if (af.wickRatio) names.push("Wick Ratio");
  if (af.atrGuard) names.push("ATR Guard");
  if (af.squeezeGuard) names.push("Bollinger Squeeze");
  return names;
}
function applySavedNormIfAny(ctxKey) {
  if (!qAutoAdjustEnabled) return;
  const norm = ensureNorm(ctxKey);
  if (norm.status === "locked" && norm.normEnabled) {
    enabledStrategies = { ...enabledStrategies, ...norm.normEnabled };
    localStorage.setItem(ENABLED_STRATEGIES_KEY, JSON.stringify(enabledStrategies));
    if (norm.normConsensus && ["3", "4", "5", "6", "7"].includes(String(norm.normConsensus))) {
      const sel = document.getElementById("consensusSelect");
      if (sel) sel.value = String(norm.normConsensus);
      localStorage.setItem("signal_consensus", String(norm.normConsensus));
    }
    renderStrategySelector();
  }
}
function evaluateAutoNormLifecycle(ctxKey, won) {
  if (!qAutoAdjustEnabled) return;
  const norm = ensureNorm(ctxKey);
  const stats = qMemory.regimeStats[ctxKey] || { wins: 0, losses: 0 };
  const total = stats.wins + stats.losses;
  const currentRate = total ? stats.wins / total : 0;

  if (norm.status === "trial" && norm.trial) {
    if (won) norm.trial.wins += 1;
    else norm.trial.losses += 1;
    const done = norm.trial.wins + norm.trial.losses;
    if (done < norm.trial.target) {
      saveQNorms();
      return;
    }
    const trialRate = norm.trial.wins / done;
    const baseRate = norm.baselineRate ?? currentRate;
    const passed = trialRate >= baseRate - 0.02 && trialRate >= 0.50;
    if (passed) {
      norm.status = "locked";
      norm.normEnabled = { ...enabledStrategies };
      norm.normConsensus = getRequiredConsensus();
      norm.baselineRate = Math.max(baseRate, trialRate);
      norm.trial = null;
      norm.updatedAt = new Date().toISOString();
      pushQActivityLog("win", `NORMA GRABADA en ${ctxKey}: ${(trialRate * 100).toFixed(0)}% en ${done} señales (consenso ${norm.normConsensus}).`);
    } else {
      enabledStrategies = { ...norm.trial.snapshotEnabled };
      localStorage.setItem(ENABLED_STRATEGIES_KEY, JSON.stringify(enabledStrategies));
      const sel = document.getElementById("consensusSelect");
      if (sel) sel.value = String(norm.trial.snapshotConsensus);
      localStorage.setItem("signal_consensus", String(norm.trial.snapshotConsensus));
      if (norm.trial.snapshotAutoFilters) {
        norm.autoFilters = { ...norm.trial.snapshotAutoFilters };
      }
      norm.status = total >= MIN_TRIALS_FOR_NORM ? "locked" : "learning";
      norm.trial = null;
      norm.cooldownUntil = Date.now() + 1000 * 60 * 60 * 6;
      pushQActivityLog("loss", `ROLLBACK en ${ctxKey}: prueba ${(trialRate * 100).toFixed(0)}% no superó la base; se restauró la configuración previa.`);
    }
    renderStrategySelector();
    saveQNorms();
    return;
  }

  if (Date.now() < (norm.cooldownUntil || 0) || total < MIN_TRIALS_FOR_NORM) return;
  const sug = evaluateStrategyRosterSuggestion(ctxKey, { regime: { name: ctxKey.split("|")[2] || "Normal" } });
  if (total >= 10 && currentRate < 0.48 && norm.status === "learning") {
    const req = getRequiredConsensus();
    const regimeName = ctxKey.split("|")[2] || "Normal";
    const af = getActiveAutoFilters(ctxKey);
    const snapshotAutoFilters = { ...af };
    let activatedFilter = null;
    if (regimeName === "Caótica" && !af.atrGuard) {
      af.atrGuard = true;
      activatedFilter = "ATR Guard";
    } else if (regimeName === "Calmada" && !af.squeezeGuard) {
      af.squeezeGuard = true;
      activatedFilter = "Bollinger Squeeze";
    } else if (!af.wickRatio) {
      af.wickRatio = true;
      activatedFilter = "Wick Ratio";
    }
    if (activatedFilter || req < 5) {
      norm.autoFilters = af;
      norm.baselineRate = currentRate;
      norm.trial = {
        snapshotEnabled: { ...enabledStrategies },
        snapshotConsensus: req,
        snapshotAutoFilters,
        wins: 0,
        losses: 0,
        target: MIN_TRIALS_FOR_NORM
      };
      norm.status = "trial";
      const nextReq = req < 5 ? Math.min(6, req + 1) : req;
      const sel = document.getElementById("consensusSelect");
      if (sel) sel.value = String(nextReq);
      localStorage.setItem("signal_consensus", String(nextReq));
      const fTxt = activatedFilter ? ` + filtro ${activatedFilter} ACTIVADO` : "";
      pushQActivityLog("explore", `AUTO-AJUSTE en ${ctxKey}: consenso ${req}→${nextReq}/7${fTxt} en prueba (${MIN_TRIALS_FOR_NORM} señales).`);
      saveQNorms();
      return;
    }
  }
  if (sug.mode === "remove") {
    const weakName = sug.badge.replace(/^Sugerencia:\s*Quitar\s*/i, "").trim();
    const activeNames = getActiveStrategyNames();
    if (activeNames.includes(weakName) && activeNames.length >= 3) {
      norm.baselineRate = currentRate;
      norm.trial = {
        snapshotEnabled: { ...enabledStrategies },
        snapshotConsensus: getRequiredConsensus(),
        wins: 0,
        losses: 0,
        target: MIN_TRIALS_FOR_NORM
      };
      norm.status = "trial";
      enabledStrategies[weakName] = false;
      localStorage.setItem(ENABLED_STRATEGIES_KEY, JSON.stringify(enabledStrategies));
      renderStrategySelector();
      pushQActivityLog("explore", `PRUEBA (${MIN_TRIALS_FOR_NORM} señales) en ${ctxKey}: pausando ${weakName} para validar sobre ${(currentRate * 100).toFixed(0)}%.`);
      saveQNorms();
    }
  }
}
function unlockNormForContext(ctxKey) {
  const targetKey = ctxKey || lastContextKey || `${document.getElementById("symbolSelect").value}|${document.getElementById("intervalSelect").value}|Normal`;
  const norm = ensureNorm(targetKey);
  norm.status = "learning";
  norm.trial = null;
  norm.cooldownUntil = 0;
  saveQNorms();
  pushQActivityLog("explore", `Norma desbloqueada en ${targetKey} para re-evaluación.`);
  saveQMemory();
  updateQLearningUI(targetKey);
}

function updateQFromOutcome(item, won) {
  const ctxKey = getContextKey(item.symbol, item.interval, item.regime || "Normal");
  ensureQContext(ctxKey);
  const reward = won ? 1.0 : -1.5; // castigo mayor en fallos para corregir rápido
  const nextCtxKey = lastContextKey || ctxKey;
  ensureQContext(nextCtxKey);
  const maxNextQ = Math.max(...STRATEGY_NAMES.map(n => qMemory.tables[nextCtxKey][n] || 0));

  const aligned = Array.isArray(item.alignedStrategies) && item.alignedStrategies.length
    ? item.alignedStrategies
    : STRATEGY_NAMES;

  const changes = [];
  aligned.forEach(name => {
    const oldQ = qMemory.tables[ctxKey][name] || 0;
    const oldW = qToWeight(oldQ);
    const target = reward + Q_GAMMA * maxNextQ;
    const newQ = Math.max(-3.0, Math.min(3.0, oldQ + Q_ALPHA * (target - oldQ)));
    const newW = qToWeight(newQ);
    qMemory.tables[ctxKey][name] = newQ;
    qMemory.counts[ctxKey][name] = (qMemory.counts[ctxKey][name] || 0) + 1;
    changes.push(`${name} ×${oldW.toFixed(2)}→×${newW.toFixed(2)}`);
  });

  if (won) qMemory.regimeStats[ctxKey].wins += 1;
  else qMemory.regimeStats[ctxKey].losses += 1;

  const outcomeLbl = won ? "ACERTADA (+1.0)" : "FALLADA (-1.5)";
  pushQActivityLog(won ? "win" : "loss", `${outcomeLbl} en ${ctxKey}: ${changes.join(", ")}`);

  evaluateAutoNormLifecycle(ctxKey, won);
  saveQMemory();
  updateQLearningUI(ctxKey);
}

function toggleQLearning() {
  qLearningEnabled = document.getElementById("qLearningToggle").checked;
  localStorage.setItem(Q_LEARNING_ENABLED_KEY, String(qLearningEnabled));
  updateQLearningUI(lastContextKey);
}

function exportQMemory() {
  const blob = new Blob([JSON.stringify({ qMemory, qNorms }, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `signal-ia-v4.13-qmemory-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function triggerImportQMemory() {
  document.getElementById("qImportInput").click();
}

function importQMemory(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      const mem = parsed.qMemory || parsed;
      if (!mem || typeof mem.tables !== "object") throw new Error("Formato inválido");
      qMemory = {
        version: "v4.13",
        updatedAt: new Date().toISOString(),
        tables: mem.tables || {},
        counts: mem.counts || {},
        regimeStats: mem.regimeStats || {},
        activityLog: Array.isArray(mem.activityLog) ? mem.activityLog.slice(0, 12) : []
      };
      if (parsed.qNorms && typeof parsed.qNorms === "object") { qNorms = parsed.qNorms; saveQNorms(); }
      saveQMemory();
      updateQLearningUI(lastContextKey);
      updatePWAStatus("Memoria Q importada.");
    } catch (e) {
      updatePWAStatus("Error al importar JSON de memoria Q.");
    }
    event.target.value = "";
  };
  reader.readAsText(file);
}

function resetQMemory() {
  qMemory = createDefaultQMemory();
  qNorms = {};
  saveQNorms();
  saveQMemory();
  updateQLearningUI(lastContextKey);
  updatePWAStatus("Memoria Q reiniciada.");
}



// v4.5: Filtros auxiliares ya programados (evaluados en sombra / modo prueba)
function computeShadowFilters(candles) {
  const closes = candles.map(c => parseFloat(c.close));
  const opens = candles.map(c => parseFloat(c.open));
  const highs = candles.map(c => parseFloat(c.high));
  const lows = candles.map(c => parseFloat(c.low));
  const lastC = closes[closes.length - 1];
  const lastO = opens[opens.length - 1];
  const lastH = highs[highs.length - 1];
  const lastL = lows[lows.length - 1];
  const body = Math.max(1e-9, Math.abs(lastC - lastO));
  const upperWick = Math.max(0, lastH - Math.max(lastC, lastO));
  const lowerWick = Math.max(0, Math.min(lastC, lastO) - lastL);
  const wickRatioPass = (lastC > lastO && lowerWick >= body * 1.1) || (lastC < lastO && upperWick >= body * 1.1);

  const trs = [];
  for (let i = 1; i < candles.length; i++) {
    const h = highs[i], l = lows[i], pc = closes[i - 1];
    trs.push(Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc)));
  }
  const atrRecent = trs.slice(-6).reduce((a, b) => a + b, 0) / Math.max(1, trs.slice(-6).length);
  const atrBase = trs.slice(-20).reduce((a, b) => a + b, 0) / Math.max(1, trs.slice(-20).length);
  const atrSpike = atrBase > 0 ? atrRecent / atrBase >= 1.45 : false;

  const slice20 = closes.slice(-20);
  const mean20 = slice20.reduce((a, b) => a + b, 0) / Math.max(1, slice20.length);
  const std20 = Math.sqrt(slice20.reduce((acc, v) => acc + Math.pow(v - mean20, 2), 0) / Math.max(1, slice20.length));
  const squeezeActive = mean20 > 0 ? (std20 / mean20) < 0.0008 : false;

  return { wickRatioPass, atrSpike, squeezeActive };
}

function evaluateEngine(candles, meta = {}) {
  const closes = candles.map(c => parseFloat(c.close));
  const opens = candles.map(c => parseFloat(c.open));
  const highs = candles.map(c => parseFloat(c.high));
  const lows = candles.map(c => parseFloat(c.low));
  const lastC = closes[closes.length - 1];
  const lastO = opens[opens.length - 1];

  const ema5 = calcEMA(closes, 5);
  const ema9 = calcEMA(closes, 9);
  const ema21 = calcEMA(closes, 21);
  const sma20 = calcSMA(closes, 20);
  const prevEma9 = calcEMA(closes.slice(0, -1), 9);
  const tChecks = [ema5 > ema9, ema9 > ema21, lastC > ema21, lastC > sma20, ema9 > prevEma9, ema5 > ema21];
  const tUp = tChecks.filter(Boolean).length;
  const tVote = voteFromScore(tUp, tChecks.length - tUp, 6);

  const rsi7 = calcRSI(closes, 7);
  const rsi14 = calcRSI(closes, 14);
  const low14 = Math.min(...lows.slice(-14));
  const high14 = Math.max(...highs.slice(-14));
  const stoch = ((lastC - low14) / (high14 - low14 || 1)) * 100;
  const rVotes = [
    rsi7 <= 30 ? 1 : (rsi7 >= 70 ? -1 : 0),
    rsi14 <= 35 ? 1 : (rsi14 >= 65 ? -1 : 0),
    stoch <= 25 ? 1 : (stoch >= 75 ? -1 : 0),
    lastC < sma20 && rsi7 < 50 ? 1 : (lastC > sma20 && rsi7 > 50 ? -1 : 0),
    (lastC - lastO) < 0 && rsi7 < 45 ? 1 : ((lastC - lastO) > 0 && rsi7 > 55 ? -1 : 0),
    rsi7 < rsi14 ? 1 : -1
  ];
  const rVote = voteFromScore(rVotes.filter(v => v > 0).length, rVotes.filter(v => v < 0).length, 6);

  const max15 = Math.max(...highs.slice(-15));
  const min15 = Math.min(...lows.slice(-15));
  const pos = (lastC - min15) / (max15 - min15 || 1);
  const cVotes = [
    pos < 0.3 ? 1 : (pos > 0.7 ? -1 : 0),
    lastC <= min15 * 1.001 ? 1 : (lastC >= max15 * 0.999 ? -1 : 0),
    pos < 0.5 ? 1 : -1,
    closes[closes.length - 1] > closes[closes.length - 2] && pos < 0.45 ? 1 : (closes[closes.length - 1] < closes[closes.length - 2] && pos > 0.55 ? -1 : 0),
    (max15 - lastC) > (lastC - min15) ? 1 : -1
  ];
  const cVote = voteFromScore(cVotes.filter(v => v > 0).length, cVotes.filter(v => v < 0).length, 5);

  const mChecks = [
    closes[closes.length - 1] > closes[closes.length - 2],
    closes[closes.length - 2] > closes[closes.length - 3],
    closes[closes.length - 3] > closes[closes.length - 4],
    lastC > closes[closes.length - 4],
    lastC > closes[closes.length - 6],
    lastC > lastO,
    Math.abs(lastC - lastO) >= Math.abs(closes[closes.length - 2] - opens[opens.length - 2]) * 0.5
  ];
  const mUp = mChecks.filter(Boolean).length;
  const mVote = voteFromScore(mUp, mChecks.length - mUp, 7);

  const prevOpen = opens[opens.length - 2];
  const prevHigh = highs[highs.length - 2];
  const prevLow = lows[lows.length - 2];
  const eChecks = [
    lastC > prevOpen,
    lastC > prevHigh,
    lastC > prevLow,
    highs[highs.length - 1] >= prevHigh,
    lows[lows.length - 1] >= prevLow
  ];
  const eUp = eChecks.filter(Boolean).length;
  const eVote = voteFromScore(eUp, eChecks.length - eUp, 5);

  const ema50 = calcEMA(closes, 50);
  const prevEma50 = calcEMA(closes.slice(0, -1), 50);
  const mtChecks = [
    lastC > ema50,
    ema21 > ema50,
    ema50 > prevEma50,
    (lastC > ema50 && rsi14 >= 52) || (lastC < ema50 && rsi14 <= 48)
  ];
  const mtUp = mtChecks.filter(Boolean).length;
  const mtVote = voteFromScore(mtUp, mtChecks.length - mtUp, 4);

  // 7. Velas Japonesas (6 patrones clásicos)
  const c0O = opens[opens.length - 1], c0C = closes[closes.length - 1], c0H = highs[highs.length - 1], c0L = lows[lows.length - 1];
  const c1O = opens[opens.length - 2], c1C = closes[closes.length - 2], c1H = highs[highs.length - 2], c1L = lows[lows.length - 2];
  const c2O = opens[opens.length - 3], c2C = closes[closes.length - 3];
  const b0 = Math.abs(c0C - c0O), b1 = Math.abs(c1C - c1O), b2 = Math.abs(c2C - c2O);
  const r0 = Math.max(1e-9, c0H - c0L);
  const uW0 = Math.max(0, c0H - Math.max(c0C, c0O));
  const lW0 = Math.max(0, Math.min(c0C, c0O) - c0L);
  const bull0 = c0C > c0O, bear0 = c0C < c0O;
  const bull1 = c1C > c1O, bear1 = c1C < c1O;
  const bull2 = c2C > c2O, bear2 = c2C < c2O;

  const isHammer = lW0 >= Math.max(b0 * 1.8, r0 * 0.45) && uW0 <= r0 * 0.25;
  const isShootingStar = uW0 >= Math.max(b0 * 1.8, r0 * 0.45) && lW0 <= r0 * 0.25;
  const isBullEngulf = bull0 && bear1 && c0C >= c1O && c0O <= c1C && b0 > b1;
  const isBearEngulf = bear0 && bull1 && c0O >= c1C && c0C <= c1O && b0 > b1;
  const isDoji = b0 <= r0 * 0.12;
  const isBullHarami = bull0 && bear1 && c0C <= c1O && c0O >= c1C && b0 < b1;
  const isBearHarami = bear0 && bull1 && c0O <= c1C && c0C >= c1O && b0 < b1;
  const isMorningStar = bear2 && b1 <= b2 * 0.5 && bull0 && c0C >= (c2O + c2C) / 2;
  const isEveningStar = bull2 && b1 <= b2 * 0.5 && bear0 && c0C <= (c2O + c2C) / 2;
  const is3Soldiers = bull2 && bull1 && bull0 && c0C > c1C && c1C > c2C;
  const is3Crows = bear2 && bear1 && bear0 && c0C < c1C && c1C < c2C;

  const jpVotes = [
    isHammer ? 1 : (isShootingStar ? -1 : 0),
    isBullEngulf ? 1 : (isBearEngulf ? -1 : 0),
    isDoji ? (c0C < c1C ? 1 : (c0C > c1C ? -1 : 0)) : 0,
    isBullHarami ? 1 : (isBearHarami ? -1 : 0),
    isMorningStar ? 1 : (isEveningStar ? -1 : 0),
    is3Soldiers ? 1 : (is3Crows ? -1 : 0)
  ];
  const jpUp = jpVotes.filter(v => v > 0).length;
  const jpDown = jpVotes.filter(v => v < 0).length;
  const jpVote = (jpUp > jpDown && jpUp >= 1) ? { dir: "Alza", count: jpUp } : ((jpDown > jpUp && jpDown >= 1) ? { dir: "Caída", count: jpDown } : { dir: "sin señal", count: Math.max(jpUp, jpDown) });
  const jpTags = [];
  if (isHammer) jpTags.push("Martillo");
  if (isShootingStar) jpTags.push("Estrella Fugaz");
  if (isBullEngulf) jpTags.push("Envolvente ↑");
  if (isBearEngulf) jpTags.push("Envolvente ↓");
  if (isDoji) jpTags.push("Doji");
  if (isBullHarami) jpTags.push("Harami ↑");
  if (isBearHarami) jpTags.push("Harami ↓");
  if (isMorningStar) jpTags.push("Estrella Mañana");
  if (isEveningStar) jpTags.push("Estrella Tarde");
  if (is3Soldiers) jpTags.push("3 Soldados");
  if (is3Crows) jpTags.push("3 Cuervos");
  const jpDetail = jpTags.length ? `Patrón: ${jpTags.join(" · ")}` : "Sin patrón clásico en las últimas 3 velas";

  const strategies = [
    { name: "Tendencia", total: 6, vote: tVote, detail: `EMA9 ${ema9 > ema21 ? ">" : "<"} EMA21 · SMA20` },
    { name: "Reversión", total: 6, vote: rVote, detail: `RSI7 ${rsi7.toFixed(0)} (30/70) · RSI14 ${rsi14.toFixed(0)} · Stoch ${stoch.toFixed(0)}` },
    { name: "Canales", total: 5, vote: cVote, detail: `Rango 15 velas · Posición ${(pos * 100).toFixed(0)}%` },
    { name: "Momentum", total: 7, vote: mVote, detail: `Impulso 3-5 velas · Cuerpo ${lastC >= lastO ? "alcista" : "bajista"}` },
    { name: "Estructura", total: 5, vote: eVote, detail: `Cierre vs apertura previa · Max/Min` },
    { name: "Confluencia MT", total: 4, vote: mtVote, detail: `EMA50 ${lastC >= ema50 ? "↑" : "↓"} · RSI14 ${rsi14.toFixed(0)}` },
    { name: "Velas Japonesas", total: 6, vote: jpVote, detail: jpDetail }
  ];

  const regime = meta.regime || { name: "Normal", label: "Normal", ratio: 1.0 };
  const shadow = computeShadowFilters(candles);
  const ctxKey = getContextKey(meta.symbol || "EUR/USD", meta.interval || "1min", regime.name);
  ensureQContext(ctxKey);

  const exploredNames = [];
  let weightedUp = 0;
  let weightedDown = 0;
  strategies.forEach(s => {
    s.enabled = isStrategyEnabled(s.name);
    const qVal = qMemory.tables[ctxKey][s.name] || 0;
    let weight = qLearningEnabled ? qToWeight(qVal) : 1.0;
    if (s.enabled && qLearningEnabled && weight <= 0.72 && Math.random() < Q_EPSILON) {
      weight = 1.0;
      exploredNames.push(s.name);
      pushQActivityLog("explore", `Exploración ε=8% en ${ctxKey}: probando ${s.name} temporalmente con peso ×1.00.`);
    }
    s.qWeight = weight;
    if (!s.enabled) return;
    if (s.vote.dir === "Alza") weightedUp += weight;
    else if (s.vote.dir === "Caída") weightedDown += weight;
  });

  const activeStrategies = strategies.filter(s => s.enabled);
  const activeTotal = activeStrategies.length || 5;
  const reqConsensus = Math.min(getRequiredConsensus(), activeTotal);
  const upStrats = activeStrategies.filter(s => s.vote.dir === "Alza").length;
  const downStrats = activeStrategies.filter(s => s.vote.dir === "Caída").length;
  const autoFilters = getActiveAutoFilters(ctxKey);
  let blockedBy = [];
  let finalDir = "NEUTRAL";
  if (upStrats >= reqConsensus && weightedUp > weightedDown) finalDir = "ALZA";
  else if (downStrats >= reqConsensus && weightedDown > weightedUp) finalDir = "CAÍDA";

  if (finalDir !== "NEUTRAL") {
    if (autoFilters.atrGuard && shadow.atrSpike) blockedBy.push("ATR Guard");
    if (autoFilters.squeezeGuard && shadow.squeezeActive) blockedBy.push("Squeeze");
    if (autoFilters.wickRatio && !shadow.wickRatioPass) blockedBy.push("Wick Ratio");
    if (blockedBy.length) finalDir = "NEUTRAL";
  }

  const consensusLabel = finalDir === "ALZA"
    ? `CONSENSO ${upStrats}/${activeTotal} ALZA`
    : (finalDir === "CAÍDA"
      ? `CONSENSO ${downStrats}/${activeTotal} CAÍDA`
      : `SIN CONSENSO · META ${reqConsensus}/${activeTotal}`);

  const shadowTag = `Wick:${shadow.wickRatioPass ? 'OK' : 'NO'}/ATR:${shadow.atrSpike ? 'ALTO' : 'OK'}/Sqz:${shadow.squeezeActive ? 'SI' : 'NO'}`;
  const blockTag = blockedBy.length ? ` · Bloqueada por [${blockedBy.join(", ")}]` : "";
  const activeF = getAutoFilterLabels(autoFilters);
  const afTag = activeF.length ? ` · Filtros:[${activeF.join(", ")}]` : "";
  const justification = `${consensusLabel}${blockTag}${afTag} · Régimen ${regime.name} (${regime.ratio.toFixed(2)}x) · Peso Q ${weightedUp.toFixed(2)}↑/${weightedDown.toFixed(2)}↓ · RSI(7)=${rsi7.toFixed(1)} · Sombra[${shadowTag}].`;

  return { strategies, upStrats, downStrats, activeTotal, weightedUp, weightedDown, finalDir, reqConsensus, consensusLabel, justification, lastC, regime, ctxKey, exploredNames };
}

// Auto-chequeo de señales pendientes del mismo par/temporalidad usando la vela nueva
function autoVerifyPending(symbol, interval, candles) {
  let changed = false;
  historyData = historyData.map(item => {
    if (item.status !== "pending" || item.symbol !== symbol || item.interval !== interval) return item;
    const idx = candles.findIndex(c => c.datetime === item.candleTime);
    if (idx !== -1 && idx + 1 < candles.length) {
      const nextClose = parseFloat(candles[idx + 1].close);
      const entry = parseFloat(item.rawPrice);
      if (!Number.isNaN(nextClose) && !Number.isNaN(entry) && nextClose !== entry) {
        const won = (item.dir === "ALZA" && nextClose > entry) || (item.dir === "CAÍDA" && nextClose < entry);
        changed = true;
        const updated = { ...item, status: won ? "win" : "loss", resolvedPrice: formatPrice(symbol, nextClose), autoVerified: true };
        updateQFromOutcome(updated, won);
        return updated;
      }
    }
    return item;
  });
  if (changed) persistHistory();
}

function persistHistory() {
  historyData = historyData.slice(0, MAX_HISTORY);
  localStorage.setItem("signal_history", JSON.stringify(historyData));
}

async function runAnalysis() {
  const apiKey = localStorage.getItem("td_api_key");
  if (!apiKey) {
    setApiStatus("err", "Falta API Key");
    document.getElementById("signalSub").textContent = "Toca '⚙ API' arriba para configurar";
    return;
  }

  const symbol = document.getElementById("symbolSelect").value;
  const interval = document.getElementById("intervalSelect").value;
  const btn = document.getElementById("analyzeBtn");
  btn.disabled = true;
  btn.textContent = "⏳ Analizando...";
  const qDot = document.getElementById("qLiveDot");
  const qTxt = document.getElementById("qLiveStateText");
  if (qDot && qLearningEnabled) qDot.className = "q-dot analyzing";
  if (qTxt && qLearningEnabled) qTxt.textContent = "Analizando velas, régimen y pesos Q...";

  try {
    const url = `https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(symbol)}&interval=${interval}&outputsize=60&apikey=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url);
    const data = await res.json();
    if (data.status === "error" || !data.values) {
      setApiStatus("err", data.message ? data.message.slice(0, 32) : "Error API");
      throw new Error(data.message || "Error al obtener velas");
    }

    setApiStatus("ok", "API Conectada");
    const candles = data.values.slice().reverse();
    const lastCandle = candles[candles.length - 1];

    // 1. Auto-verificar señales anteriores de este par/plazo
    autoVerifyPending(symbol, interval, candles);

    // 2. Detectar régimen y evaluar señal actual con Q-learning
    const regime = detectMarketRegime(candles);
    updateRegimeBadge(regime);
    const preCtxKey = getContextKey(symbol, interval, regime.name);
    applySavedNormIfAny(preCtxKey);
    const engine = evaluateEngine(candles, { symbol, interval, regime });
    lastContextKey = engine.ctxKey;
    updateQLearningUI(engine.ctxKey, engine.exploredNames);
    const formattedPrice = formatPrice(symbol, engine.lastC);

    const trendStrat = engine.strategies.find(s => s.name === "Tendencia");
    const trendDir = trendStrat ? trendStrat.vote.dir : "sin señal";
    const trendTag = trendDir === "Alza" ? "Tendencia ↑" : (trendDir === "Caída" ? "Tendencia ↓" : "Tendencia —");

    const syncKey = `${engine.finalDir}|${trendDir}`;
    if (engine.finalDir !== "NEUTRAL" && syncKey !== lastDirection) {
      playAlertTone(engine.finalDir);
      lastDirection = syncKey;
    } else if (engine.finalDir === "NEUTRAL") {
      lastDirection = null;
    }

    const card = document.getElementById("signalCard");
    const arrow = document.getElementById("heroArrow");
    const dirTxt = document.getElementById("signalText");
    const subTxt = document.getElementById("signalSub");

    const banner = document.getElementById("consensusBanner");

    if (engine.finalDir === "ALZA") {
      card.className = "hero-card up strong-up pulse-up";
      arrow.className = "hero-arrow up"; arrow.textContent = "↑";
      dirTxt.textContent = "Alza"; subTxt.textContent = `Consenso ${engine.upStrats}/${engine.activeTotal || 6} · ${trendTag} · Espera la próxima vela`;
      banner.className = "consensus-banner up";
      banner.textContent = `▲ ${engine.consensusLabel}`;
    } else if (engine.finalDir === "CAÍDA") {
      card.className = "hero-card down strong-down pulse-down";
      arrow.className = "hero-arrow down"; arrow.textContent = "↓";
      dirTxt.textContent = "Caída"; subTxt.textContent = `Consenso ${engine.downStrats}/${engine.activeTotal || 6} · ${trendTag} · Espera la próxima vela`;
      banner.className = "consensus-banner down";
      banner.textContent = `▼ ${engine.consensusLabel}`;
    } else {
      card.className = "hero-card";
      arrow.className = "hero-arrow neutral"; arrow.textContent = "—";
      dirTxt.textContent = "Espera"; subTxt.textContent = `No alcanzó el consenso · ${trendTag}`;
      banner.className = "consensus-banner neutral";
      banner.textContent = `◆ ${engine.consensusLabel}`;
    }

        document.getElementById("resTime").textContent = interval;
    document.getElementById("resPrice").textContent = formattedPrice;
    const topStrats = Math.max(engine.upStrats, engine.downStrats);
    document.getElementById("resConsensus").textContent = `${topStrats}/${engine.activeTotal || 6}`;

    renderStrategySelector();
    document.getElementById("strategiesList").innerHTML = engine.strategies.map(s => {
      const active = s.enabled !== false;
      const pct = Math.round((s.vote.count / s.total) * 100);
      const cls = !active ? "disabled-pill" : (s.vote.dir === "Alza" ? "up" : (s.vote.dir === "Caída" ? "down" : "neutral"));
      const icon = !active ? "deshabilitada" : (s.vote.dir === "Alza" ? "Alza ↑" : (s.vote.dir === "Caída" ? "Caída ↓" : "sin señal"));
      const qTag = typeof s.qWeight === "number" ? ` · Q×${s.qWeight.toFixed(2)}` : "";
      return `
        <div class="strat-item ${active ? "" : "disabled"}">
          <div class="strat-row-top">
            <div class="strat-left">
              <input type="checkbox" class="strat-check-left" ${active ? "checked" : ""} onchange="toggleStrategyEnabled('${s.name}', this.checked)" title="Habilitar o deshabilitar ${s.name}" />
              <div><span class="strat-name">${s.name}</span> <span class="strat-ratio">${s.vote.count}/${s.total} · ${pct}%${qTag}</span></div>
            </div>
            <span class="pill ${cls}">${icon}</span>
          </div>
          <div class="strat-detail">${s.detail}</div>
        </div>
      `;
    }).join("");

    document.getElementById("justificationText").textContent = engine.justification;
    startCountdown(interval);

    const candleKey = `${symbol}|${interval}|${lastCandle.datetime || ""}`;
    if (engine.finalDir !== "NEUTRAL" && !historyData.some(i => i.candleKey === candleKey)) {
      historyData.unshift({
        id: Date.now(),
        candleKey,
        candleTime: lastCandle.datetime || "",
        symbol,
        interval,
        dir: engine.finalDir,
        rawPrice: engine.lastC,
        price: formattedPrice,
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        regime: engine.regime.name,
        alignedStrategies: engine.strategies
          .filter(s => s.enabled && ((engine.finalDir === "ALZA" && s.vote.dir === "Alza") || (engine.finalDir === "CAÍDA" && s.vote.dir === "Caída")))
          .map(s => s.name),
        status: "pending",
        autoVerified: false
      });
      persistHistory();
    }
    renderHistory();
  updateQLearningUI();
  updatePWAStatus();
  } catch (err) {
    document.getElementById("signalSub").textContent = err.message;
  } finally {
    if (!document.getElementById("autoToggle").checked) btn.disabled = false;
    btn.textContent = "▶ Analizar";
  }
}

function switchTab(tabName, el) {
  document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
  el.classList.add("active");
  ["analisis", "activos", "historial"].forEach(id => {
    document.getElementById("tab-" + id).classList.toggle("hidden", id !== tabName);
  });
}

function filterAssets(mode, el) {
  document.querySelectorAll(".filter-chip").forEach(c => c.classList.remove("active"));
  el.classList.add("active");
  renderAssetsGrid(mode);
}

function renderAssetsGrid(filterMode) {
  const grid = document.getElementById("quickAssets");
  grid.innerHTML = "";
  CATALOG.forEach(item => {
    const open = isAssetOpen(item);
    if (filterMode === "open" && !open) return;
    if (filterMode === "otc" && open) return;
    const btn = document.createElement("button");
    btn.className = "asset-card-btn";
    btn.innerHTML = `
      <span class="asset-sym">${item.symbol} <span class="muted-small">· ${item.mode}</span></span>
      <span class="muted-small">${item.name}</span>
      <div class="asset-meta">
        <span class="${open ? "up-text" : "down-text"}">${open ? "● Abierta" : "● OTC"}</span>
        <span class="muted-small">${item.region.split("/")[0]}</span>
      </div>
    `;
    btn.onclick = () => {
      document.getElementById("symbolSelect").value = item.symbol;
      switchTab("analisis", document.querySelectorAll(".tab")[0]);
      onAssetOrIntervalChange();
    };
    grid.appendChild(btn);
  });
}

function clearHistory() {
  historyData = [];
  localStorage.removeItem("signal_history");
  renderHistory();
  updateQLearningUI();
  updatePWAStatus();
}

function renderHistory() {
  const wins = historyData.filter(i => i.status === "win").length;
  const losses = historyData.filter(i => i.status === "loss").length;
  const total = wins + losses;
  const rate = total ? Math.round((wins / total) * 100) + "%" : "0%";

  // Cuadros auto-chequeados en Análisis (antes de Justificación)
  document.getElementById("autoWinCount").textContent = wins;
  document.getElementById("autoLossCount").textContent = losses;
  document.getElementById("autoWinRate").textContent = rate;

  // Cuadros en pestaña Historial
  document.getElementById("winCount").textContent = wins;
  document.getElementById("lossCount").textContent = losses;
  document.getElementById("winRate").textContent = rate;

  const container = document.getElementById("historyList");
  if (!historyData.length) {
    container.innerHTML = `<p class="empty-msg">Aún no hay señales registradas.</p>`;
    return;
  }
  container.innerHTML = historyData.map(item => `
    <div class="strat-item">
      <div class="strat-row-top">
        <div>
          <strong>${item.symbol}</strong> (${item.interval}) <span class="muted-small">${item.time || ""}</span><br/>
          <span class="${item.dir === "ALZA" ? "up-text" : "down-text"}" style="font-size:0.84rem;font-weight:800;">${item.dir} @ ${item.price}</span>
          ${item.resolvedPrice ? `<span class="muted-small"> → ${item.resolvedPrice}</span>` : ""}
        </div>
        <div>
          ${item.status === "pending"
            ? `<span class="pill neutral">Pendiente</span>`
            : `<span class="pill ${item.status === "win" ? "up" : "down"}">${item.status === "win" ? "ACERTADA" : "FALLADA"}</span>`}
        </div>
      </div>
    </div>
  `).join("");
}

function isStandaloneMode() {
  return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
}
function updatePWAStatus(extraMsg) {
  const el = document.getElementById("pwaStatusText");
  if (!el) return;
  const mode = isStandaloneMode() ? "Instalada (PWA)" : "Navegador";
  el.textContent = extraMsg ? `${mode} · ${extraMsg}` : `Versión ${APP_VERSION} · Modo: ${mode}`;
}
async function installPWA() {
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    const res = await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    updatePWAStatus(res.outcome === "accepted" ? "Instalación iniciada." : "Instalación cancelada.");
  } else if (isStandaloneMode()) {
    updatePWAStatus("Ya está instalada en tu pantalla de inicio.");
  } else {
    updatePWAStatus("En el navegador: menú ⋮ → 'Instalar aplicación' (o ícono de instalar en la barra).");
  }
}
async function uninstallPWA() {
  try {
    if ("serviceWorker" in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      for (const r of regs) await r.unregister();
    }
    if ("caches" in window) {
      const keys = await caches.keys();
      for (const k of keys) await caches.delete(k);
    }
    updatePWAStatus("Caché y SW limpiados. Para quitar el ícono: mantén pulsada la app → Desinstalar.");
  } catch (e) {
    updatePWAStatus("Quita la app desde Ajustes de Android.");
  }
}
function withTimeout(promise, ms = 4500) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms))
  ]);
}

async function checkAppVersion() {
  const el = document.getElementById("pwaStatusText");
  const btn = document.getElementById("checkVersionBtn");
  if (!el) return;
  if (btn) btn.disabled = true;
  el.textContent = "Verificando y buscando actualización...";

  const watchdog = setTimeout(() => {
    if (el.textContent.startsWith("Verificando")) {
      el.textContent = `Local: Signal IA ${APP_VERSION} · Tiempo de espera agotado (reintenta).`;
    }
    if (btn) btn.disabled = false;
  }, 6000);

  try {
    const res = await withTimeout(fetch(`./manifest.webmanifest?t=${Date.now()}`, { cache: "no-store" }), 4500);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const manifest = await withTimeout(res.json(), 2500);
    const serverName = (manifest && (manifest.name || manifest.short_name)) || APP_VERSION;

    if ("serviceWorker" in navigator) {
      try {
        const reg = await withTimeout(navigator.serviceWorker.getRegistration(), 2500);
        if (reg) {
          await withTimeout(reg.update(), 3000).catch(() => {});
          if (reg.waiting) {
            reg.waiting.postMessage({ type: "SKIP_WAITING" });
            el.textContent = `Actualizando a ${serverName}...`;
            let reloaded = false;
            const onCtrl = () => {
              if (reloaded) return;
              reloaded = true;
              clearTimeout(watchdog);
              window.location.reload();
            };
            navigator.serviceWorker.addEventListener("controllerchange", onCtrl, { once: true });
            setTimeout(onCtrl, 1400);
            return;
          }
        }
      } catch (_) {}
    }

    if (!serverName.includes(APP_VERSION) && "caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map(k => caches.delete(k)));
      el.textContent = `Nueva versión detectada (${serverName}). Recargando...`;
      clearTimeout(watchdog);
      setTimeout(() => window.location.reload(), 700);
      return;
    }

    el.textContent = `Al día · Local: Signal IA ${APP_VERSION} · Servidor: ${serverName}`;
    if (btn) btn.classList.remove("update-ready");
  } catch (e) {
    const reason = e && e.message === "timeout" ? "sin respuesta del servidor" : "sin conexión o caché local";
    el.textContent = `Local: Signal IA ${APP_VERSION} · ${reason}.`;
  } finally {
    clearTimeout(watchdog);
    if (btn) btn.disabled = false;
  }
}
