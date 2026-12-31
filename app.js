const ASSETS = ["EUR/USD", "AUD/USD", "GBP/USD", "USD/JPY", "USD/CAD", "CAD/CHF", "EUR/JPY", "BTC/USD"];
let historyData = JSON.parse(localStorage.getItem("signal_history") || "[]");
let countdownTimer = null;

window.onload = () => {
  const savedKey = localStorage.getItem("td_api_key");
  if (savedKey) {
    document.getElementById("apiKeyInput").value = savedKey;
  } else {
    document.getElementById("configPanel").classList.remove("hidden");
  }

  const qa = document.getElementById("quickAssets");
  ASSETS.forEach(sym => {
    const b = document.createElement("button");
    b.className = "btn-icon";
    b.textContent = sym;
    b.onclick = () => {
      document.getElementById("symbolSelect").value = sym;
      switchTab("analisis", document.querySelectorAll(".tab")[0]);
      runAnalysis();
    };
    qa.appendChild(b);
  });
  renderHistory();
};

function toggleConfig() {
  document.getElementById("configPanel").classList.toggle("hidden");
}

function saveKey() {
  const val = document.getElementById("apiKeyInput").value.trim();
  if (!val) return alert("Ingresa una API Key válida.");
  localStorage.setItem("td_api_key", val);
  toggleConfig();
  alert("Clave guardada correctamente.");
}

function switchTab(tabName, el) {
  document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
  el.classList.add("active");
  ["analisis", "activos", "historial"].forEach(id => {
    document.getElementById("tab-" + id).classList.toggle("hidden", id !== tabName);
  });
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
  const banner = document.getElementById("timerBanner");
  banner.innerHTML = `Ventana de entrada abierta: <strong id="countdownText">${left}s</strong>`;

  countdownTimer = setInterval(() => {
    left--;
    const el = document.getElementById("countdownText");
    if (left > 0 && el) {
      el.textContent = left + "s";
    } else {
      clearInterval(countdownTimer);
      banner.textContent = "La ventana de entrada se cerró";
    }
  }, 1000);
}

async function runAnalysis() {
  const apiKey = localStorage.getItem("td_api_key");
  if (!apiKey) {
    toggleConfig();
    return alert("Primero guarda tu API Key de Twelve Data.");
  }

  const symbol = document.getElementById("symbolSelect").value;
  const interval = document.getElementById("intervalSelect").value;
  const btn = document.getElementById("analyzeBtn");
  btn.disabled = true;
  btn.textContent = "Analizando mercado...";

  try {
    const url = `https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(symbol)}&interval=${interval}&outputsize=30&apikey=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url);
    const data = await res.json();

    if (data.status === "error" || !data.values) {
      throw new Error(data.message || "Error al obtener velas de Twelve Data");
    }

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
    alert("Error: " + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = "Iniciar análisis";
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
