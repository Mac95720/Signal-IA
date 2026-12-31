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

window.onload = () => {
  const savedKey = localStorage.getItem("td_api_key");
  if (savedKey) {
    document.getElementById("apiKeyInput").value = savedKey;
    setApiStatus("warn", "Clave cargada (verificando...)");
    testConnection(true);
  }
  updateMarketBadge();
  renderAssetsGrid("all");
  renderHistory();
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("service-worker.js").catch(() => {});
  }
};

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
  setApiStatus("warn", "Clave guardada. Verificando...");
  testConnection();
}

async function testConnection() {
  const apiKey = localStorage.getItem("td_api_key");
  if (!apiKey) {
    setApiStatus("err", "Falta API Key");
    return;
  }
  setApiStatus("warn", "Conectando a Twelve Data...");
  try {
    const res = await fetch(`https://api.twelvedata.com/price?symbol=EUR/USD&apikey=${encodeURIComponent(apiKey)}`);
    const data = await res.json();
    if (data.price) {
      setApiStatus("ok", "Conectado a Twelve Data");
    } else {
      setApiStatus("err", data.message ? "Error: " + data.message.slice(0, 38) : "Clave inválida");
    }
  } catch (e) {
    setApiStatus("err", "Sin conexión de red");
  }
}

function isAssetOpen(asset) {
  if (asset.type === "crypto") return true;
  const now = new Date();
  const day = now.getUTCDay(); // 0 = Dom, 6 = Sab
  const hour = now.getUTCHours();

  // Fin de semana cerrado para Forex, Acciones y Metales
  if (day === 6) return false;
  if (day === 0 && hour < 22) return false;
  if (day === 5 && hour >= 22) return false;

  // Acciones EE. UU. (NYSE/NASDAQ: 14:30 - 21:00 UTC)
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
  const badge = document.getElementById("marketStatusBadge");
  const region = document.getElementById("marketRegionText");

  badge.className = "market-tag " + (open ? "open" : "otc");
  badge.textContent = open ? "● Banca Abierta" : "● Mercado Cerrado (OTC)";
  region.textContent = asset.region;
}

function resetStrategiesUI() {
  const sym = document.getElementById("symbolSelect").value;
  const interval = document.getElementById("intervalSelect").value;
  document.getElementById("resSymbol").textContent = sym;
  document.getElementById("resTime").textContent = interval;
  document.getElementById("resPrice").textContent = "--";
  document.getElementById("resConsensus").textContent = "0/5";

  const box = document.getElementById("signalBox");
  const txt = document.getElementById("signalText");
  box.className = "signal-box";
  txt.className = "signal-dir";
  txt.textContent = "⏳ ANALIZANDO...";
  document.getElementById("signalSub").textContent = "Reiniciando lectura de mercado";

  document.getElementById("strategiesList").innerHTML = `
    <div class="strategy-row"><span>1. Tendencia (EMA 9/21)</span><span class="pill neutral">Calculando...</span></div>
    <div class="strategy-row"><span>2. Reversión (RSI 7 Wilder)</span><span class="pill neutral">Calculando...</span></div>
    <div class="strategy-row"><span>3. Canales (Rango 15)</span><span class="pill neutral">Calculando...</span></div>
    <div class="strategy-row"><span>4. Momentum (3 velas)</span><span class="pill neutral">Calculando...</span></div>
    <div class="strategy-row"><span>5. Estructura (Precio)</span><span class="pill neutral">Calculando...</span></div>
  `;
}

function onAssetOrIntervalChange() {
  lastDirection = null;
  updateMarketBadge();
  resetStrategiesUI();
  if (localStorage.getItem("td_api_key")) {
    runAnalysis();
  }
}

function toggleAutoMode() {
  const isAuto = document.getElementById("autoToggle").checked;
  const manualBtn = document.getElementById("analyzeBtn");
  const autoLed = document.getElementById("autoLed");
  const progWrap = document.getElementById("autoProgressWrap");
  const progBar = document.getElementById("autoProgressBar");

  clearInterval(autoTimer);
  clearInterval(autoProgressTimer);

  if (isAuto) {
    manualBtn.disabled = true;
    autoLed.className = "led led-pulse";
    progWrap.classList.remove("hidden");

    runAnalysis();
    let elapsed = 0;
    const totalMs = 15000;
    progBar.style.width = "0%";

    autoProgressTimer = setInterval(() => {
      elapsed += 250;
      const pct = Math.min(100, (elapsed / totalMs) * 100);
      progBar.style.width = pct + "%";
    }, 250);

    autoTimer = setInterval(() => {
      elapsed = 0;
      progBar.style.width = "0%";
      runAnalysis();
    }, totalMs);
  } else {
    manualBtn.disabled = false;
    autoLed.className = "led led-off";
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
  const display = document.getElementById("countdownDisplay");

  const updateTick = () => {
    const nowSec = Math.floor(Date.now() / 1000);
    const remaining = intervalSec - (nowSec % intervalSec);
    const m = Math.floor(remaining / 60);
    const s = remaining % 60;
    display.textContent = `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;

    if (remaining <= 10) {
      display.className = "countdown-big warn";
    } else {
      display.className = "countdown-big";
    }
  };

  updateTick();
  countdownTimer = setInterval(updateTick, 1000);
}

function calcEMA(prices, period) {
  if (prices.length < period) {
    return prices.reduce((a, b) => a + b, 0) / prices.length;
  }
  const k = 2 / (period + 1);
  let ema = prices.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (let i = period; i < prices.length; i++) {
    ema = prices[i] * k + ema * (1 - k);
  }
  return ema;
}

function calcRSI(prices, period = 7) {
  if (prices.length <= period) return 50;
  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i <= period; i++) {
    const diff = prices[i] - prices[i - 1];
    if (diff >= 0) avgGain += diff;
    else avgLoss -= diff;
  }
  avgGain /= period;
  avgLoss /= period;

  for (let i = period + 1; i < prices.length; i++) {
    const diff = prices[i] - prices[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
  }

  if (avgLoss === 0) return avgGain === 0 ? 50 : 100;
  const rs = avgGain / avgLoss;
  return 100 - (100 / (1 + rs));
}

function persistHistory() {
  historyData = historyData.slice(0, MAX_HISTORY);
  localStorage.setItem("signal_history", JSON.stringify(historyData));
}

async function runAnalysis() {
  const apiKey = localStorage.getItem("td_api_key");
  if (!apiKey) {
    setApiStatus("err", "Pega y guarda tu API Key arriba");
    return;
  }

  const symbol = document.getElementById("symbolSelect").value;
  const interval = document.getElementById("intervalSelect").value;
  const btn = document.getElementById("analyzeBtn");

  btn.disabled = true;
  btn.textContent = "Analizando...";

  try {
    const url = `https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(symbol)}&interval=${interval}&outputsize=45&apikey=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url);
    const data = await res.json();

    if (data.status === "error" || !data.values) {
      setApiStatus("err", data.message ? data.message.slice(0, 38) : "Error de API");
      throw new Error(data.message || "Error al obtener velas");
    }

    setApiStatus("ok", "Conectado (Datos en vivo)");

    const candles = data.values.slice().reverse();
    const closes = candles.map(c => parseFloat(c.close));
    const highs = candles.map(c => parseFloat(c.high));
    const lows = candles.map(c => parseFloat(c.low));
    const lastCandle = candles[candles.length - 1];
    const lastClose = closes[closes.length - 1];
    const formattedPrice = formatPrice(symbol, lastClose);

    // 1. Tendencia (EMA 9 vs EMA 21)
    const ema9 = calcEMA(closes, 9);
    const ema21 = calcEMA(closes, 21);
    const sTendencia = ema9 > ema21 ? "Alza" : "Caída";

    // 2. Reversión (RSI 7 con suavizado de Wilder)
    const rsi = calcRSI(closes, 7);
    const sReversion = rsi < 35 ? "Alza" : (rsi > 65 ? "Caída" : "Sin señal");

    // 3. Canales (Rango 15 velas)
    const max15 = Math.max(...highs.slice(-15));
    const min15 = Math.min(...lows.slice(-15));
    const posCanal = (lastClose - min15) / (max15 - min15 || 1);
    const sCanales = posCanal < 0.25 ? "Alza" : (posCanal > 0.75 ? "Caída" : "Sin señal");

    // 4. Momentum (3 velas)
    const diff3 = lastClose - closes[Math.max(0, closes.length - 4)];
    const sMomentum = diff3 > 0 ? "Alza" : "Caída";

    // 5. Estructura (Precio vs apertura previa)
    const prevOpen = parseFloat(candles[Math.max(0, candles.length - 2)].open);
    const sEstructura = lastClose > prevOpen ? "Alza" : "Caída";

    const strategies = [
      { name: "1. Tendencia (EMA 9/21)", vote: sTendencia },
      { name: `2. Reversión (RSI ${rsi.toFixed(0)})`, vote: sReversion },
      { name: "3. Canales (Rango 15)", vote: sCanales },
      { name: "4. Momentum (3 velas)", vote: sMomentum },
      { name: "5. Estructura (Precio)", vote: sEstructura }
    ];

    const upVotes = strategies.filter(s => s.vote === "Alza").length;
    const downVotes = strategies.filter(s => s.vote === "Caída").length;
    const topVotes = Math.max(upVotes, downVotes);

    let finalDir = "NEUTRAL";
    if (upVotes > downVotes) finalDir = "ALZA";
    else if (downVotes > upVotes) finalDir = "CAÍDA";

    if (finalDir !== "NEUTRAL" && finalDir !== lastDirection) {
      playAlertTone(finalDir);
      lastDirection = finalDir;
    }

    document.getElementById("resSymbol").textContent = symbol;
    document.getElementById("resPrice").textContent = formattedPrice;
    document.getElementById("resTime").textContent = interval;
    document.getElementById("resConsensus").textContent = `${topVotes}/5`;

    const box = document.getElementById("signalBox");
    const txt = document.getElementById("signalText");
    box.className = "signal-box " + (finalDir === "ALZA" ? "up" : finalDir === "CAÍDA" ? "down" : "");
    txt.className = "signal-dir " + (finalDir === "ALZA" ? "up-text" : finalDir === "CAÍDA" ? "down-text" : "");
    txt.textContent = finalDir === "ALZA" ? "↑ ALZA" : finalDir === "CAÍDA" ? "↓ CAÍDA" : "⏸ ESPERAR";

    const strengthLabel = topVotes >= 4 ? "Confluencia alta" : topVotes === 3 ? "Confluencia media" : "Ruido / Sin consenso";
    document.getElementById("signalSub").textContent = `${topVotes} de 5 estrategias · ${strengthLabel}`;

    document.getElementById("strategiesList").innerHTML = strategies.map(s => {
      const cls = s.vote === "Alza" ? "up" : s.vote === "Caída" ? "down" : "neutral";
      return `<div class="strategy-row"><span>${s.name}</span><span class="pill ${cls}">${s.vote}</span></div>`;
    }).join("");

    startCountdown(interval);

    const candleKey = `${symbol}|${interval}|${lastCandle.datetime || ""}`;
    const alreadyExists = historyData.some(item => item.candleKey === candleKey);

    if (finalDir !== "NEUTRAL" && !alreadyExists) {
      historyData.unshift({
        id: Date.now(),
        candleKey,
        symbol,
        interval,
        dir: finalDir,
        price: formattedPrice,
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        status: "pending"
      });
      persistHistory();
      renderHistory();
    }
  } catch (err) {
    document.getElementById("signalSub").textContent = err.message;
  } finally {
    if (!document.getElementById("autoToggle").checked) {
      btn.disabled = false;
    }
    btn.textContent = "▶ Analizar Ahora";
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
        <span class="${open ? "up-text" : "down-text"}">${open ? "● Abierto" : "● OTC"}</span>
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

function markTrade(id, status) {
  historyData = historyData.map(item => item.id === id ? { ...item, status } : item);
  persistHistory();
  renderHistory();
}

function clearHistory() {
  historyData = [];
  localStorage.removeItem("signal_history");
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
    container.innerHTML = `<p class="empty-msg">Aún no hay señales registradas.</p>`;
    return;
  }

  container.innerHTML = historyData.map(item => `
    <div class="strategy-row">
      <div>
        <strong>${item.symbol}</strong> (${item.interval}) <span class="muted-small">${item.time || ""}</span><br/>
        <span class="${item.dir === "ALZA" ? "up-text" : "down-text"}" style="font-size:0.8rem; font-weight:700;">${item.dir} @ ${item.price}</span>
      </div>
      <div>
        ${item.status === "pending" ? `
          <button class="pill up" style="border:none; cursor:pointer;" onclick="markTrade(${item.id}, 'win')">✔</button>
          <button class="pill down" style="border:none; cursor:pointer;" onclick="markTrade(${item.id}, 'loss')">✖</button>
        ` : `<span class="pill ${item.status === "win" ? "up" : "down"}">${item.status === "win" ? "GANADA" : "PERDIDA"}</span>`}
      </div>
    </div>
  `).join("");
}
