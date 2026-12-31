const ASSETS_CATALOG = [
  { symbol: "USD/CLP", name: "Dólar / Peso Chileno", category: "LatAm Forex", market: "CL", hours: "Bolsa Santiago (09:00 - 14:00 CLT)" },
  { symbol: "USD/MXN", name: "Dólar / Peso Mexicano", category: "LatAm Forex", market: "MX", hours: "BMV México (08:30 - 15:00 CST)" },
  { symbol: "USD/BRL", name: "Dólar / Real Brasileño", category: "LatAm Forex", market: "BR", hours: "B3 Brasil (09:00 - 17:00 BRT)" },
  { symbol: "USD/COP", name: "Dólar / Peso Colombiano", category: "LatAm Forex", market: "CO", hours: "BVC Colombia (08:00 - 13:00 COT)" },
  { symbol: "EUR/USD", name: "Euro / Dólar EEUU", category: "Forex Major", market: "FOREX", hours: "Lun a Vie 24h (Sesión NY/Londres)" },
  { symbol: "GBP/USD", name: "Libra / Dólar EEUU", category: "Forex Major", market: "FOREX", hours: "Lun a Vie 24h (Sesión Londres)" },
  { symbol: "USD/JPY", name: "Dólar / Yen Japonés", category: "Forex Major", market: "FOREX", hours: "Lun a Vie 24h (Sesión Tokio/NY)" },
  { symbol: "AUD/USD", name: "Dólar Australiano / USD", category: "Forex Major", market: "FOREX", hours: "Lun a Vie 24h (Sesión Sídney/NY)" },
  { symbol: "USD/CAD", name: "Dólar EEUU / Canadiense", category: "Forex Major", market: "FOREX", hours: "Lun a Vie 24h (Sesión NY)" },
  { symbol: "USD/CHF", name: "Dólar EEUU / Franco Suizo", category: "Forex Major", market: "FOREX", hours: "Lun a Vie 24h (Sesión Europa)" },
  { symbol: "NZD/USD", name: "Dólar Neozelandés / USD", category: "Forex Major", market: "FOREX", hours: "Lun a Vie 24h (Sesión Oceanía)" },
  { symbol: "EUR/JPY", name: "Euro / Yen Japonés", category: "Forex Cross", market: "FOREX", hours: "Lun a Vie 24h" },
  { symbol: "GBP/JPY", name: "Libra / Yen Japonés", category: "Forex Cross", market: "FOREX", hours: "Lun a Vie 24h" },
  { symbol: "EUR/GBP", name: "Euro / Libra Esterlina", category: "Forex Cross", market: "FOREX", hours: "Lun a Vie 24h" },
  { symbol: "CAD/CHF", name: "Dólar Canadiense / Franco", category: "Forex Cross", market: "FOREX", hours: "Lun a Vie 24h" },
  { symbol: "AUD/CAD", name: "Dólar Australiano / CAD", category: "Forex Cross", market: "FOREX", hours: "Lun a Vie 24h" },
  { symbol: "AAPL", name: "Apple Inc.", category: "Acciones EEUU", market: "US", hours: "NYSE/NASDAQ (09:30 - 16:00 EST)" },
  { symbol: "TSLA", name: "Tesla Inc.", category: "Acciones EEUU", market: "US", hours: "NYSE/NASDAQ (09:30 - 16:00 EST)" },
  { symbol: "NVDA", name: "NVIDIA Corp.", category: "Acciones EEUU", market: "US", hours: "NYSE/NASDAQ (09:30 - 16:00 EST)" },
  { symbol: "AMZN", name: "Amazon.com Inc.", category: "Acciones EEUU", market: "US", hours: "NYSE/NASDAQ (09:30 - 16:00 EST)" },
  { symbol: "MSFT", name: "Microsoft Corp.", category: "Acciones EEUU", market: "US", hours: "NYSE/NASDAQ (09:30 - 16:00 EST)" },
  { symbol: "XAU/USD", name: "Oro Spot / Dólar", category: "Metales", market: "FOREX", hours: "Lun a Vie (Cierre diario 17:00 EST)" },
  { symbol: "BTC/USD", name: "Bitcoin / Dólar", category: "Cripto 24/7", market: "CRYPTO", hours: "Abierto 24/7 (Sin cierre)" },
  { symbol: "ETH/USD", name: "Ethereum / Dólar", category: "Cripto 24/7", market: "CRYPTO", hours: "Abierto 24/7 (Sin cierre)" }
];

const AUTO_REFRESH_SEC = 15;

let historyData = [];
try {
  historyData = JSON.parse(localStorage.getItem("signal_history") || "[]");
} catch (e) {
  historyData = [];
}

let countdownTimer = null;
let autoTickTimer = null;
let autoSecondsLeft = AUTO_REFRESH_SEC;
let isAutoMode = false;
let soundEnabled = true;
let lastPrediction = null;
let currentAssetFilter = "ALL";

function setApiBanner(state, message) {
  const banner = document.getElementById("apiStatusBanner");
  const textEl = document.getElementById("apiStatusText");
  if (!banner || !textEl) return;
  banner.className = "api-banner " + state;
  textEl.textContent = message;
}

function getMarketStatus(asset) {
  if (asset.market === "CRYPTO") {
    return { isOpen: true, label: "ABIERTO 24/7", detail: asset.hours };
  }

  const now = new Date();
  const utcDay = now.getUTCDay();
  const utcHour = now.getUTCHours() + now.getUTCMinutes() / 60;

  if (utcDay === 6 || (utcDay === 0 && utcHour < 22) || (utcDay === 5 && utcHour >= 22)) {
    return { isOpen: false, label: "CERRADO (OTC)", detail: "Fin de semana · " + asset.hours };
  }

  if (asset.market === "FOREX") {
    return { isOpen: true, label: "MERCADO ABIERTO", detail: asset.hours };
  }

  if (asset.market === "US") {
    const open = utcHour >= 14.5 && utcHour < 21;
    return { isOpen: open, label: open ? "BOLSA ABIERTA" : "CERRADO (OTC)", detail: asset.hours };
  }
  if (asset.market === "CL") {
    const open = utcHour >= 12 && utcHour < 17;
    return { isOpen: open, label: open ? "BANCA ABIERTA" : "CERRADO (OTC)", detail: asset.hours };
  }
  if (asset.market === "MX") {
    const open = utcHour >= 14.5 && utcHour < 21;
    return { isOpen: open, label: open ? "BANCA ABIERTA" : "CERRADO (OTC)", detail: asset.hours };
  }
  if (asset.market === "BR") {
    const open = utcHour >= 12 && utcHour < 20;
    return { isOpen: open, label: open ? "BANCA ABIERTA" : "CERRADO (OTC)", detail: asset.hours };
  }
  if (asset.market === "CO") {
    const open = utcHour >= 13 && utcHour < 18;
    return { isOpen: open, label: open ? "BANCA ABIERTA" : "CERRADO (OTC)", detail: asset.hours };
  }

  return { isOpen: true, label: "MERCADO ABIERTO", detail: asset.hours };
}

function playPredictionAlert(direction) {
  if (!soundEnabled) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    if (direction === "ALZA") {
      osc.frequency.setValueAtTime(523.25, ctx.currentTime);
      osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.14);
    } else {
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.setValueAtTime(392.00, ctx.currentTime + 0.14);
    }

    gain.gain.setValueAtTime(0.25, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch (e) {
    console.warn("Audio bloqueado hasta interacción:", e);
  }
}

function toggleSound() {
  soundEnabled = !soundEnabled;
  const btn = document.getElementById("soundToggleBtn");
  btn.textContent = soundEnabled ? "🔔" : "🔕";
  if (soundEnabled) playPredictionAlert("ALZA");
}

function initApp() {
  populateSymbolSelect();
  updateSelectedMarketBadge();
  renderAssetsTab();
  renderHistory();

  const savedKey = (localStorage.getItem("td_api_key") || "").trim();
  if (savedKey) {
    document.getElementById("apiKeyInput").value = savedKey;
    testApiConnection(false);
  } else {
    document.getElementById("configPanel").classList.remove("hidden");
    setApiBanner("error", "API: Sin clave configurada");
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initApp);
} else {
  initApp();
}

async function testApiConnection(showAlert) {
  const apiKey = (localStorage.getItem("td_api_key") || "").trim();
  if (!apiKey) {
    setApiBanner("error", "API: Falta ingresar API Key");
    return false;
  }

  setApiBanner("pending", "API: Probando conexión con Twelve Data...");
  try {
    const url = `https://api.twelvedata.com/price?symbol=EUR/USD&apikey=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url);
    const data = await res.json();

    if (data.price) {
      setApiBanner("connected", `API Conectada · EUR/USD: ${data.price}`);
      if (showAlert) alert("¡Conexión exitosa con Twelve Data!");
      return true;
    } else {
      const msg = data.message || "Clave inválida o límite alcanzado";
      setApiBanner("error", "API Error: " + msg.slice(0, 42));
      if (showAlert) alert("Twelve Data respondió con error:
" + msg);
      return false;
    }
  } catch (err) {
    setApiBanner("error", "Sin red / Bloqueo de conexión");
    if (showAlert) alert("Error de red al conectar con Twelve Data: " + err.message);
    return false;
  }
}

function populateSymbolSelect() {
  const sel = document.getElementById("symbolSelect");
  if (!sel) return;
  const currentVal = sel.value || "EUR/USD";

  const groups = {};
  ASSETS_CATALOG.forEach(item => {
    if (!groups[item.category]) groups[item.category] = [];
    groups[item.category].push(item);
  });

  sel.innerHTML = Object.keys(groups).map(cat => `
    <optgroup label="${cat}">
      ${groups[cat].map(a => {
        const st = getMarketStatus(a);
        const tag = st.isOpen ? "🟢" : "🟠 OTC";
        return `<option value="${a.symbol}">${a.symbol} (${tag})</option>`;
      }).join("")}
    </optgroup>
  `).join("");
  sel.value = currentVal;
}

function updateSelectedMarketBadge() {
  const sym = document.getElementById("symbolSelect").value;
  const asset = ASSETS_CATALOG.find(a => a.symbol === sym) || ASSETS_CATALOG[0];
  const st = getMarketStatus(asset);
  const badge = document.getElementById("currentMarketBadge");
  const region = document.getElementById("currentMarketRegion");

  badge.textContent = st.label;
  badge.className = "market-pill " + (st.isOpen ? "open" : "otc");
  region.textContent = asset.category;
}

function handleAssetOrIntervalChange() {
  updateSelectedMarketBadge();

  if (countdownTimer) clearInterval(countdownTimer);
  lastPrediction = null;

  document.getElementById("strategiesList").innerHTML = "";
  document.getElementById("signalText").textContent = "--";
  document.getElementById("signalSub").textContent = "Reiniciando análisis...";
  document.getElementById("resConsensus").textContent = "0/5";
  document.getElementById("resultCard").classList.add("hidden");

  if (isAutoMode) {
    startAutoLoop();
  }

  runAnalysis();
}

function toggleAutoAnalysis() {
  const autoBtn = document.getElementById("autoAnalyzeBtn");
  const manualBtn = document.getElementById("analyzeBtn");
  const subText = document.getElementById("autoSubText");
  const progWrap = document.getElementById("autoProgressWrap");

  isAutoMode = !isAutoMode;

  if (isAutoMode) {
    manualBtn.disabled = true;
    autoBtn.classList.add("active");
    subText.textContent = "Activo · 15s";
    progWrap.classList.remove("hidden");
    runAnalysis();
    startAutoLoop();
  } else {
    clearInterval(autoTickTimer);
    autoTickTimer = null;
    manualBtn.disabled = false;
    autoBtn.classList.remove("active");
    subText.textContent = "Apagado";
    progWrap.classList.add("hidden");
  }
}

function startAutoLoop() {
  if (autoTickTimer) clearInterval(autoTickTimer);
  autoSecondsLeft = AUTO_REFRESH_SEC;
  updateAutoProgressUI();

  autoTickTimer = setInterval(() => {
    if (!isAutoMode) return;
    autoSecondsLeft--;
    if (autoSecondsLeft <= 0) {
      autoSecondsLeft = AUTO_REFRESH_SEC;
      runAnalysis();
    }
    updateAutoProgressUI();
  }, 1000);
}

function updateAutoProgressUI() {
  const secEl = document.getElementById("nextScanSec");
  const barEl = document.getElementById("autoProgressBar");
  if (secEl) secEl.textContent = autoSecondsLeft + "s";
  if (barEl) barEl.style.width = ((autoSecondsLeft / AUTO_REFRESH_SEC) * 100) + "%";
}

function toggleConfig() {
  document.getElementById("configPanel").classList.toggle("hidden");
}

async function saveKey() {
  const val = document.getElementById("apiKeyInput").value.trim();
  if (!val) return alert("Ingresa una API Key válida.");
  localStorage.setItem("td_api_key", val);
  const ok = await testApiConnection(true);
  if (ok) {
    document.getElementById("configPanel").classList.add("hidden");
  }
}

function switchTab(tabName, el) {
  document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
  el.classList.add("active");
  ["analisis", "activos", "historial"].forEach(id => {
    document.getElementById("tab-" + id).classList.toggle("hidden", id !== tabName);
  });
  if (tabName === "activos") renderAssetsTab();
}

function filterAssets(filterType, btnEl) {
  currentAssetFilter = filterType;
  document.querySelectorAll(".f-pill").forEach(b => b.classList.remove("active"));
  btnEl.classList.add("active");
  renderAssetsTab();
}

function renderAssetsTab() {
  const container = document.getElementById("assetsDirectory");
  if (!container) return;

  const filtered = ASSETS_CATALOG.filter(asset => {
    const st = getMarketStatus(asset);
    if (currentAssetFilter === "OPEN") return st.isOpen;
    if (currentAssetFilter === "OTC") return !st.isOpen;
    return true;
  });

  if (!filtered.length) {
    container.innerHTML = '<p class="empty-msg">No hay activos en esta categoría ahora mismo.</p>';
    return;
  }

  container.innerHTML = filtered.map(asset => {
    const st = getMarketStatus(asset);
    return `
      <div class="asset-card" onclick="selectAssetFromDirectory('${asset.symbol}')">
        <div>
          <div class="asset-name">${asset.symbol} · <span style="font-weight:500; color:var(--muted); font-size:0.8rem;">${asset.name}</span></div>
          <div class="asset-desc">${st.detail}</div>
        </div>
        <span class="market-pill ${st.isOpen ? 'open' : 'otc'}">${st.label}</span>
      </div>
    `;
  }).join("");
}

function selectAssetFromDirectory(symbol) {
  document.getElementById("symbolSelect").value = symbol;
  switchTab("analisis", document.querySelectorAll(".tab")[0]);
  handleAssetOrIntervalChange();
}

function calcEMA(prices, period) {
  const k = 2 / (period + 1);
  let ema = prices[0];
  for (let i = 1; i < prices.length; i++) {
    ema = prices[i] * k + ema * (1 - k);
  }
  return ema;
}

function calcRSI(prices, period = 7) {
  let gains = 0;
  let losses = 0;
  for (let i = prices.length - period; i < prices.length; i++) {
    const diff = prices[i] - prices[i - 1];
    if (diff >= 0) gains += diff;
    else losses -= diff;
  }
  if (losses === 0) return 100;
  const rs = (gains / period) / (losses / period);
  return 100 - (100 / (1 + rs));
}

function startCountdown(seconds) {
  if (countdownTimer) clearInterval(countdownTimer);
  let left = seconds;

  const box = document.getElementById("timerBox");
  const bigEl = document.getElementById("countdownBig");
  const statusEl = document.getElementById("timerStatusText");

  box.className = "timer-box";
  bigEl.textContent = left + "s";
  statusEl.textContent = "Ventana de entrada abierta";

  countdownTimer = setInterval(() => {
    left--;
    if (left > 0) {
      bigEl.textContent = left + "s";
      if (left <= 10) {
        box.className = "timer-box warning";
        statusEl.textContent = "¡Últimos segundos para entrar!";
      }
    } else {
      clearInterval(countdownTimer);
      box.className = "timer-box closed";
      bigEl.textContent = "CERRADA";
      statusEl.textContent = "La ventana de entrada se cerró";
    }
  }, 1000);
}

async function runAnalysis() {
  const apiKey = (localStorage.getItem("td_api_key") || "").trim();
  if (!apiKey) {
    if (isAutoMode) toggleAutoAnalysis();
    document.getElementById("configPanel").classList.remove("hidden");
    setApiBanner("error", "API: Ingresa tu clave primero");
    return alert("Primero guarda tu API Key de Twelve Data.");
  }

  const symbol = document.getElementById("symbolSelect").value;
  const interval = document.getElementById("intervalSelect").value;
  const btn = document.getElementById("analyzeBtn");

  if (!isAutoMode) {
    btn.disabled = true;
    btn.textContent = "Analizando...";
  }

  try {
    const url = `https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(symbol)}&interval=${interval}&outputsize=30&apikey=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url);
    const data = await res.json();

    if (data.status === "error" || !data.values) {
      const errMsg = data.message || "Error al obtener velas de Twelve Data";
      setApiBanner("error", "API Error: " + errMsg.slice(0, 42));
      throw new Error(errMsg);
    }

    const nowStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    setApiBanner("connected", `API Conectada · Último dato ${nowStr}`);

    const candles = data.values.reverse();
    const closes = candles.map(c => parseFloat(c.close));
    const highs = candles.map(c => parseFloat(c.high));
    const lows = candles.map(c => parseFloat(c.low));
    const lastClose = closes[closes.length - 1];

    // 1. Tendencia (EMA 9 vs EMA 21)
    const ema9 = calcEMA(closes, 9);
    const ema21 = calcEMA(closes, 21);
    const sTendencia = ema9 > ema21 ? "Alza" : "Caída";

    // 2. Reversión (RSI 7)
    const rsi = calcRSI(closes, 7);
    const sReversion = rsi < 32 ? "Alza" : (rsi > 68 ? "Caída" : "Sin señal");

    // 3. Canales (Rango de 15 velas)
    const max15 = Math.max(...highs.slice(-15));
    const min15 = Math.min(...lows.slice(-15));
    const posCanal = (lastClose - min15) / (max15 - min15 || 1);
    const sCanales = posCanal < 0.25 ? "Alza" : (posCanal > 0.75 ? "Caída" : "Sin señal");

    // 4. Momentum (3 velas)
    const diff3 = lastClose - closes[closes.length - 4];
    const sMomentum = diff3 > 0 ? "Alza" : "Caída";

    // 5. Estructura (Cierre actual vs apertura anterior)
    const prevOpen = parseFloat(candles[candles.length - 2].open);
    const sEstructura = lastClose > prevOpen ? "Alza" : "Caída";

    const strategies = [
      { name: "Tendencia (EMA 9/21)", vote: sTendencia },
      { name: `Reversión (RSI ${rsi.toFixed(0)})`, vote: sReversion },
      { name: "Canales (Rango 15)", vote: sCanales },
      { name: "Momentum (3 velas)", vote: sMomentum },
      { name: "Estructura (Precio)", vote: sEstructura }
    ];

    const upVotes = strategies.filter(s => s.vote === "Alza").length;
    const downVotes = strategies.filter(s => s.vote === "Caída").length;

    let finalDir = "NEUTRAL";
    if (upVotes > downVotes) finalDir = "ALZA";
    else if (downVotes > upVotes) finalDir = "CAÍDA";

    if (finalDir !== "NEUTRAL" && finalDir !== lastPrediction) {
      playPredictionAlert(finalDir);
    }
    lastPrediction = finalDir;

    document.getElementById("resultCard").classList.remove("hidden");
    document.getElementById("resSymbol").textContent = symbol;
    document.getElementById("resPrice").textContent = lastClose;
    document.getElementById("resTime").textContent = interval;
    document.getElementById("resConsensus").textContent = `${Math.max(upVotes, downVotes)}/5`;

    const box = document.getElementById("signalBox");
    const txt = document.getElementById("signalText");
    box.className = "signal-box " + (finalDir === "ALZA" ? "up" : finalDir === "CAÍDA" ? "down" : "");
    txt.className = "signal-dir " + (finalDir === "ALZA" ? "up-text" : finalDir === "CAÍDA" ? "down-text" : "");
    txt.textContent = finalDir === "ALZA" ? "↑ Alza" : finalDir === "CAÍDA" ? "↓ Caída" : "⏸ Esperar";
    document.getElementById("signalSub").textContent = `${Math.max(upVotes, downVotes)} de 5 estrategias coinciden`;

    const list = document.getElementById("strategiesList");
    list.innerHTML = strategies.map(s => {
      const cls = s.vote === "Alza" ? "up" : s.vote === "Caída" ? "down" : "neutral";
      return `<div class="strategy-row"><span>${s.name}</span><span class="pill ${cls}">${s.vote}</span></div>`;
    }).join("");

    startCountdown(45);

    if (finalDir !== "NEUTRAL") {
      historyData.unshift({
        id: Date.now(),
        symbol,
        interval,
        dir: finalDir,
        price: lastClose,
        status: "pending"
      });
      localStorage.setItem("signal_history", JSON.stringify(historyData.slice(0, 30)));
      renderHistory();
    }
  } catch (err) {
    if (!isAutoMode) alert("Error: " + err.message);
    else console.error("Error en auto-análisis:", err.message);
  } finally {
    if (!isAutoMode) {
      btn.disabled = false;
      btn.textContent = "▶ Analizar Ahora";
    }
  }
}

function markTrade(id, status) {
  historyData = historyData.map(item => item.id === id ? { ...item, status } : item);
  localStorage.setItem("signal_history", JSON.stringify(historyData));
  renderHistory();
}

function renderHistory() {
  const wins = historyData.filter(i => i.status === "win").length;
  const losses = historyData.filter(i => i.status === "loss").length;
  const total = wins + losses;
  document.getElementById("winCount").textContent = wins;
  document.getElementById("lossCount").textContent = losses;
  document.getElementById("winRate").textContent = total ? Math.round((wins / total) * 100) + "%" : "0%";

  const container = document.getElementById("historyList");
  if (!historyData.length) {
    container.innerHTML = '<p class="empty-msg">Aún no hay señales registradas.</p>';
    return;
  }

  container.innerHTML = historyData.map(item => `
    <div class="strategy-row">
      <div>
        <strong>${item.symbol}</strong> (${item.interval})<br/>
        <span class="${item.dir === 'ALZA' ? 'up-text' : 'down-text'}" style="font-size:0.8rem; font-weight:700;">
          ${item.dir} @ ${item.price}
        </span>
      </div>
      <div class="trade-actions">
        ${item.status === 'pending'
          ? `<button class="btn-win" onclick="markTrade(${item.id}, 'win')">✔ Ganada</button>
             <button class="btn-loss" onclick="markTrade(${item.id}, 'loss')">✖ Perdida</button>`
          : `<span class="pill ${item.status === 'win' ? 'up' : 'down'}">${item.status === 'win' ? 'GANADA' : 'PERDIDA'}</span>`
        }
      </div>
    </div>
  `).join("");
}
