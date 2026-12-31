const APP_VERSION = "v3.0";
let deferredInstallPrompt = null;
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferredInstallPrompt = e; updatePWAStatus("Lista para instalar en Android."); });
const CATALOG = [
  { symbol: "USD/CLP", name: "Peso Chileno", type: "forex", region: "Chile / Latam" },
  { symbol: "USD/MXN", name: "Peso Mexicano", type: "forex", region: "México / Latam" },
  { symbol: "USD/BRL", name: "Real Brasileño", type: "forex", region: "Brasil / Latam" },
  { symbol: "USD/COP", name: "Peso Colombiano", type: "forex", region: "Colombia / Latam" },
  { symbol: "EUR/USD", name: "Euro / Dólar", type: "forex", region: "Europa / EE. UU." },
  { symbol: "GBP/USD", name: "Libra / Dólar", type: "forex", region: "Reino Unido / EE. UU." },
  { symbol: "AUD/USD", name: "Dólar Australiano", type: "forex", region: "Australia / EE. UU." },
  { symbol: "USD/JPY", name: "Dólar / Yen", type: "forex", region: "EE. UU. / Japón" },
  { symbol: "USD/CAD", name: "Dólar Canadiense", type: "forex", region: "EE. UU. / Canadá" },
  { symbol: "USD/CHF", name: "Franco Suizo", type: "forex", region: "EE. UU. / Suiza" },
  { symbol: "EUR/JPY", name: "Euro / Yen", type: "forex", region: "Europa / Japón" },
  { symbol: "GBP/JPY", name: "Libra / Yen", type: "forex", region: "Reino Unido / Japón" },
  { symbol: "EUR/GBP", name: "Euro / Libra", type: "forex", region: "Europa / R. Unido" },
  { symbol: "NZD/USD", name: "Dólar Neozelandés", type: "forex", region: "N. Zelanda / EE. UU." },
  { symbol: "AAPL", name: "Apple Inc.", type: "stock", region: "NASDAQ (EE. UU.)" },
  { symbol: "TSLA", name: "Tesla Inc.", type: "stock", region: "NASDAQ (EE. UU.)" },
  { symbol: "NVDA", name: "NVIDIA Corp.", type: "stock", region: "NASDAQ (EE. UU.)" },
  { symbol: "AMZN", name: "Amazon.com", type: "stock", region: "NASDAQ (EE. UU.)" },
  { symbol: "MSFT", name: "Microsoft Corp.", type: "stock", region: "NASDAQ (EE. UU.)" },
  { symbol: "XAU/USD", name: "Oro Spot", type: "commodity", region: "Metales Global" },
  { symbol: "BTC/USD", name: "Bitcoin", type: "crypto", region: "Cripto 24/7" },
  { symbol: "ETH/USD", name: "Ethereum", type: "crypto", region: "Cripto 24/7" },
  { symbol: "SOL/USD", name: "Solana", type: "crypto", region: "Cripto 24/7" },
  { symbol: "XRP/USD", name: "Ripple", type: "crypto", region: "Cripto 24/7" }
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
  const savedKey = localStorage.getItem("td_api_key");
  if (savedKey) {
    document.getElementById("apiKeyInput").value = savedKey;
    setApiStatus("warn", "API guardada");
  }
  updateMarketBadge();
  renderPlaceholderStrategies();
  startCountdown(document.getElementById("intervalSelect").value);
  renderAssetsGrid("all");
  renderHistory();
  updatePWAStatus();
  setTimeout(() => { isInitialBoot = false; }, 300);

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("service-worker.js").catch(() => {});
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

function renderPlaceholderStrategies() {
  const defs = [
    ["Tendencia", "0/6", "EMA 5/9/21 · SMA 20 · Pendiente EMA 9 · Cruce"],
    ["Reversión", "0/6", "RSI 7 (30/70) · RSI 14 · Estocástico · Bandas"],
    ["Canales", "0/5", "Rango 15 · Posición % · Extremos · Rebote"],
    ["Momentum", "0/7", "Velas 1/2/3/5 · Aceleración · Cuerpo · Cierre"],
    ["Estructura", "0/5", "Apertura previa · Max/Min · Ruptura · Sesgo"],
    ["Patrones de Velas", "0/5", "Envolvente · Martillo/Estrella · Mechas · Rechazo"],
    ["Volatilidad y Filtro", "0/4", "ATR/Rango medio · Evitar Doji · Confluencia RSI"]
  ];
  document.getElementById("strategiesList").innerHTML = defs.map(([name, ratio, detail]) => `
    <div class="strat-item">
      <div class="strat-row-top">
        <div><span class="strat-name">${name}</span> <span class="strat-ratio">${ratio}</span></div>
        <span class="pill neutral">sin señal</span>
      </div>
      <div class="strat-detail">${detail}</div>
    </div>
  `).join("");
}

function onAssetOrIntervalChange() {
  if (isInitialBoot) return;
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
  renderPlaceholderStrategies();
}

function toggleAutoMode() {
  const isAuto = document.getElementById("autoToggle").checked;
  const manualBtn = document.getElementById("analyzeBtn");
  const progWrap = document.getElementById("autoProgressWrap");
  const progBar = document.getElementById("autoProgressBar");

  clearInterval(autoTimer);
  clearInterval(autoProgressTimer);

  if (isAuto) {
    manualBtn.disabled = true;
    progWrap.classList.remove("hidden");
    runAnalysis();
    let elapsed = 0;
    const totalMs = 15000;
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
      statusTxt.innerHTML = `Vela por cerrar · <strong id="countdownDisplay" style="color:#fcd34d">${formatted}</strong>`;
    } else {
      statusTxt.innerHTML = `Vela activa · Cierre en <strong id="countdownDisplay">${formatted}</strong>`;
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

function evaluateEngine(candles) {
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

  // 6. Patrones de Velas (5 checks)
  const prevC = closes[closes.length - 2];
  const prevO = opens[opens.length - 2];
  const body = Math.abs(lastC - lastO);
  const prevBody = Math.abs(prevC - prevO);
  const range = Math.max(highs[highs.length - 1] - lows[lows.length - 1], 1e-9);
  const upperWick = highs[highs.length - 1] - Math.max(lastO, lastC);
  const lowerWick = Math.min(lastO, lastC) - lows[lows.length - 1];
  const bullishEngulf = lastC > lastO && prevC < prevO && lastC >= prevO && lastO <= prevC;
  const bearishEngulf = lastC < lastO && prevC > prevO && lastO >= prevC && lastC <= prevO;
  const hammer = lowerWick > body * 2 && upperWick < body * 0.6;
  const shootingStar = upperWick > body * 2 && lowerWick < body * 0.6;
  const pVotes = [
    bullishEngulf ? 1 : (bearishEngulf ? -1 : 0),
    hammer ? 1 : (shootingStar ? -1 : 0),
    lowerWick > upperWick * 1.4 ? 1 : (upperWick > lowerWick * 1.4 ? -1 : 0),
    body > range * 0.55 ? (lastC > lastO ? 1 : -1) : 0,
    lastC > prevHigh ? 1 : (lastC < prevLow ? -1 : 0)
  ];
  const pVote = voteFromScore(pVotes.filter(v => v > 0).length, pVotes.filter(v => v < 0).length, 5);

  // 7. Volatilidad y Filtro Anti-Ruido (4 checks)
  const ranges14 = [];
  for (let i = Math.max(1, highs.length - 14); i < highs.length; i++) {
    ranges14.push(highs[i] - lows[i]);
  }
  const atr14 = ranges14.reduce((a, b) => a + b, 0) / (ranges14.length || 1);
  const isDoji = body <= range * 0.15;
  const fVotes = [
    !isDoji ? (lastC > lastO ? 1 : -1) : 0,
    range >= atr14 * 0.75 ? (lastC > lastO ? 1 : -1) : 0,
    rsi7 > 22 && rsi7 < 78 ? (rsi7 < 50 ? 1 : -1) : 0,
    ema5 > ema9 && lastC > ema9 ? 1 : (ema5 < ema9 && lastC < ema9 ? -1 : 0)
  ];
  const fVote = voteFromScore(fVotes.filter(v => v > 0).length, fVotes.filter(v => v < 0).length, 4);

  const strategies = [
    { name: "Tendencia", total: 6, vote: tVote, detail: `EMA9 ${ema9 > ema21 ? ">" : "<"} EMA21 · SMA20` },
    { name: "Reversión", total: 6, vote: rVote, detail: `RSI7 ${rsi7.toFixed(0)} (30/70) · RSI14 ${rsi14.toFixed(0)} · Stoch ${stoch.toFixed(0)}` },
    { name: "Canales", total: 5, vote: cVote, detail: `Rango 15 velas · Posición ${(pos * 100).toFixed(0)}%` },
    { name: "Momentum", total: 7, vote: mVote, detail: `Impulso 3-5 velas · Cuerpo ${lastC >= lastO ? "alcista" : "bajista"}` },
    { name: "Estructura", total: 5, vote: eVote, detail: `Cierre vs apertura previa · Max/Min` },
    { name: "Patrones de Velas", total: 5, vote: pVote, detail: bullishEngulf ? "Envolvente alcista" : (bearishEngulf ? "Envolvente bajista" : (hammer ? "Martillo" : (shootingStar ? "Estrella fugaz" : `Mechas · Cuerpo ${(body/range*100).toFixed(0)}%`))) },
    { name: "Volatilidad y Filtro", total: 4, vote: fVote, detail: isDoji ? "Doji (evitar entrada)" : `Rango ${(range/(atr14||1)).toFixed(2)}x ATR · RSI filtro` }
  ];

  const upStrats = strategies.filter(s => s.vote.dir === "Alza").length;
  const downStrats = strategies.filter(s => s.vote.dir === "Caída").length;
  const spread = Math.abs(upStrats - downStrats);
  let finalDir = "NEUTRAL";
  // Filtro de mayor precisión: requiere >= 4/7 y ventaja mínima de 2 estrategias (sin Doji extremo)
  if (!isDoji && upStrats >= 4 && spread >= 2) finalDir = "ALZA";
  else if (!isDoji && downStrats >= 4 && spread >= 2) finalDir = "CAÍDA";

  const consensusLabel = finalDir === "ALZA"
    ? `CONSENSO FUERTE · ${upStrats}/7 ALZA`
    : (finalDir === "CAÍDA"
      ? `CONSENSO FUERTE · ${downStrats}/7 CAÍDA`
      : `SIN CONSENSO · ${Math.max(upStrats, downStrats)}/7`);

  const justification = `${consensusLabel}. ${upStrats} Alza, ${downStrats} Caída, ${strategies.filter(s => s.vote.dir === "sin señal").length} sin señal · RSI(7)=${rsi7.toFixed(1)} · ${isDoji ? "Vela Doji filtrada" : "Filtro ATR OK"}.`;

  return { strategies, upStrats, downStrats, finalDir, consensusLabel, justification, lastC };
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
        return { ...item, status: won ? "win" : "loss", resolvedPrice: formatPrice(symbol, nextClose), autoVerified: true };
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

  try {
    const url = `https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(symbol)}&interval=${interval}&outputsize=45&apikey=${encodeURIComponent(apiKey)}`;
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

    // 2. Evaluar señal actual
    const engine = evaluateEngine(candles);
    const formattedPrice = formatPrice(symbol, engine.lastC);

    if (engine.finalDir !== "NEUTRAL" && engine.finalDir !== lastDirection) {
      playAlertTone(engine.finalDir);
      lastDirection = engine.finalDir;
    }

    const card = document.getElementById("signalCard");
    const arrow = document.getElementById("heroArrow");
    const dirTxt = document.getElementById("signalText");
    const subTxt = document.getElementById("signalSub");

    const banner = document.getElementById("consensusBanner");
    if (engine.finalDir === "ALZA") {
      card.className = "hero-card up strong-up";
      arrow.className = "hero-arrow up"; arrow.textContent = "↑";
      dirTxt.textContent = "Alza"; subTxt.textContent = `Consenso fuerte (${engine.upStrats}/7)`;
      banner.className = "consensus-banner up";
      banner.textContent = `▲ ${engine.consensusLabel}`;
    } else if (engine.finalDir === "CAÍDA") {
      card.className = "hero-card down strong-down";
      arrow.className = "hero-arrow down"; arrow.textContent = "↓";
      dirTxt.textContent = "Caída"; subTxt.textContent = `Consenso fuerte (${engine.downStrats}/7)`;
      banner.className = "consensus-banner down";
      banner.textContent = `▼ ${engine.consensusLabel}`;
    } else {
      card.className = "hero-card";
      arrow.className = "hero-arrow neutral"; arrow.textContent = "—";
      dirTxt.textContent = "Espera"; subTxt.textContent = "Filtro estricto: sin consenso fuerte";
      banner.className = "consensus-banner neutral";
      banner.textContent = `◆ ${engine.consensusLabel}`;
    }

    document.getElementById("resTime").textContent = interval;
    document.getElementById("resPrice").textContent = formattedPrice;
    const topStrats = Math.max(engine.upStrats, engine.downStrats);
    document.getElementById("resConsensus").textContent = `${topStrats}/7`;

    document.getElementById("strategiesList").innerHTML = engine.strategies.map(s => {
      const pct = Math.round((s.vote.count / s.total) * 100);
      const cls = s.vote.dir === "Alza" ? "up" : (s.vote.dir === "Caída" ? "down" : "neutral");
      const icon = s.vote.dir === "Alza" ? "Alza ↑" : (s.vote.dir === "Caída" ? "Caída ↓" : "sin señal");
      return `
        <div class="strat-item">
          <div class="strat-row-top">
            <div><span class="strat-name">${s.name}</span> <span class="strat-ratio">${s.vote.count}/${s.total} · ${pct}%</span></div>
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
        status: "pending",
        autoVerified: false
      });
      persistHistory();
    }
    renderHistory();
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
      <span class="asset-sym">${item.symbol}</span>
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
    updatePWAStatus("En Chrome Android: menú ⋮ → 'Instalar aplicación'.");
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
async function checkAppVersion() {
  const el = document.getElementById("pwaStatusText");
  el.textContent = "Verificando versión...";
  try {
    const res = await fetch(`./manifest.webmanifest?t=${Date.now()}`, { cache: "no-store" });
    const manifest = await res.json();
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) await reg.update();
    }
    el.textContent = `Local: Signal IA ${APP_VERSION} · Servidor: ${manifest.name || APP_VERSION}`;
  } catch (e) {
    el.textContent = `Local: Signal IA ${APP_VERSION} · Sin conexión.`;
  }
}
