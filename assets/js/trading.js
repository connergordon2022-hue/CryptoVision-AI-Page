const CV_API_BASE = "https://api.coingecko.com/api/v3";
const CV_MARKETS = [
  { id: "bitcoin", symbol: "BTC", pair: "BTC / USD" },
  { id: "ethereum", symbol: "ETH", pair: "ETH / USD" },
  { id: "solana", symbol: "SOL", pair: "SOL / USD" },
  { id: "ripple", symbol: "XRP", pair: "XRP / USD" },
  { id: "dogecoin", symbol: "DOGE", pair: "DOGE / USD" },
];

let btcChart;
let ethChart;

async function cvFetchJson(url) {
  const res = await fetch(url, { headers: { accept: "application/json" } });
  if (!res.ok) {
    throw new Error("Request failed: " + res.status);
  }
  return res.json();
}

function cvFormatPrice(value) {
  if (value === undefined || value === null || Number.isNaN(value)) return "--";
  if (value >= 1000) return value.toLocaleString(undefined, { maximumFractionDigits: 0 });
  if (value >= 1) return value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return value.toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 6 });
}

function cvFormatPct(value) {
  if (value === undefined || value === null || Number.isNaN(value)) return "--";
  return (value >= 0 ? "+" : "") + value.toFixed(2) + "%";
}

function cvBiasTag(pct) {
  if (pct === null || pct === undefined || Number.isNaN(pct)) return "Neutral";
  if (pct > 4) return "Strong long";
  if (pct > 1) return "Long";
  if (pct < -4) return "Strong short";
  if (pct < -1) return "Short";
  return "Neutral";
}

function cvBiasClass(pct) {
  if (pct === null || pct === undefined || Number.isNaN(pct)) return "cv-tag--neutral";
  if (pct > 1) return "cv-tag--bullish";
  if (pct < -1) return "cv-tag--watch";
  return "cv-tag--neutral";
}

function cvPctClass(pct) {
  if (pct === null || pct === undefined || Number.isNaN(pct)) return "cv-pct--neutral";
  if (pct > 0.1) return "cv-pct--up";
  if (pct < -0.1) return "cv-pct--down";
  return "cv-pct--neutral";
}

function cvCreateLineChart(ctx, label, labels, values, borderColor, backgroundColor) {
  return new Chart(ctx, {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          label,
          data: values,
          borderColor,
          backgroundColor,
          tension: 0.32,
          fill: true,
          borderWidth: 1.6,
          pointRadius: 0,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => " " + cvFormatPrice(ctx.parsed.y),
          },
        },
      },
      scales: {
        x: {
          display: false,
        },
        y: {
          display: false,
        },
      },
    },
  });
}

async function cvLoadCharts() {
  const btcCtx = document.getElementById("btc-chart");
  const ethCtx = document.getElementById("eth-chart");
  if (!btcCtx || !ethCtx || !window.Chart) return;

  try {
    const [btcData, ethData] = await Promise.all([
      cvFetchJson(`${CV_API_BASE}/coins/bitcoin/market_chart?vs_currency=usd&days=1&interval=hourly`),
      cvFetchJson(`${CV_API_BASE}/coins/ethereum/market_chart?vs_currency=usd&days=1&interval=hourly`),
    ]);

    const btcPrices = btcData.prices || [];
    const ethPrices = ethData.prices || [];

    const btcLabels = btcPrices.map((p) => new Date(p[0]).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
    const ethLabels = ethPrices.map((p) => new Date(p[0]).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));

    const btcValues = btcPrices.map((p) => p[1]);
    const ethValues = ethPrices.map((p) => p[1]);

    if (btcChart) btcChart.destroy();
    if (ethChart) ethChart.destroy();

    btcChart = cvCreateLineChart(
      btcCtx,
      "BTC / USD",
      btcLabels,
      btcValues,
      "#22d3ee",
      "rgba(34, 211, 238, 0.22)"
    );

    ethChart = cvCreateLineChart(
      ethCtx,
      "ETH / USD",
      ethLabels,
      ethValues,
      "#22c55e",
      "rgba(34, 197, 94, 0.22)"
    );
  } catch (err) {
    console.error("Error loading charts", err);
  }
}

async function cvLoadMarkets() {
  const table = document.getElementById("markets-table");
  const lastUpdated = document.getElementById("trading-last-updated");
  const tickerStrip = document.getElementById("ticker-strip");

  if (!table || !table.tBodies[0]) return;

  const tbody = table.tBodies[0];

  try {
    const ids = CV_MARKETS.map((m) => m.id).join(",");
    const url = `${CV_API_BASE}/coins/markets?vs_currency=usd&ids=${encodeURIComponent(ids)}&order=market_cap_desc&sparkline=false&price_change_percentage=24h`;

    const data = await cvFetchJson(url);

    tbody.innerHTML = "";

    data.forEach((asset) => {
      const marketMeta = CV_MARKETS.find((m) => m.id === asset.id) || { symbol: asset.symbol.toUpperCase() };
      const tr = document.createElement("tr");

      const pct = asset.price_change_percentage_24h;
      const pctClass = cvPctClass(pct);
      const bias = cvBiasTag(pct);
      const biasClass = cvBiasClass(pct);

      tr.innerHTML = `
        <td>${marketMeta.symbol} / USD</td>
        <td>$${cvFormatPrice(asset.current_price)}</td>
        <td><span class="${pctClass}">${cvFormatPct(pct)}</span></td>
        <td>$${asset.total_volume ? asset.total_volume.toLocaleString(undefined, { maximumFractionDigits: 0 }) : "--"}</td>
        <td><span class="cv-tag ${biasClass}">${bias}</span></td>
      `;

      tbody.appendChild(tr);

      if (asset.id === "bitcoin") {
        const btcMeta = document.getElementById("btc-meta");
        if (btcMeta) {
          const priceEl = btcMeta.querySelector(".cv-price");
          const pctEl = btcMeta.querySelector(".cv-pct");
          if (priceEl) priceEl.textContent = "$" + cvFormatPrice(asset.current_price);
          if (pctEl) {
            pctEl.textContent = cvFormatPct(pct);
            pctEl.className = "cv-pct " + pctClass;
          }
        }
      }

      if (asset.id === "ethereum") {
        const ethMeta = document.getElementById("eth-meta");
        if (ethMeta) {
          const priceEl = ethMeta.querySelector(".cv-price");
          const pctEl = ethMeta.querySelector(".cv-pct");
          if (priceEl) priceEl.textContent = "$" + cvFormatPrice(asset.current_price);
          if (pctEl) {
            pctEl.textContent = cvFormatPct(pct);
            pctEl.className = "cv-pct " + pctClass;
          }
        }
      }
    });

    if (tickerStrip) {
      tickerStrip.innerHTML = "";
      data.forEach((asset) => {
        const marketMeta = CV_MARKETS.find((m) => m.id === asset.id) || { symbol: asset.symbol.toUpperCase() };
        const item = document.createElement("span");
        const pct = asset.price_change_percentage_24h;
        const className = pct > 0 ? "cv-ticker-change cv-ticker-change--up" : pct < 0 ? "cv-ticker-change cv-ticker-change--down" : "cv-ticker-change";
        item.className = "cv-ticker-item";
        item.innerHTML = `
          <span class="cv-ticker-sym">${marketMeta.symbol}</span>
          <span class="cv-ticker-price">$${cvFormatPrice(asset.current_price)}</span>
          <span class="${className}">${cvFormatPct(pct)}</span>
        `;
        tickerStrip.appendChild(item);
      });
    }

    if (lastUpdated) {
      const now = new Date();
      lastUpdated.textContent = `Updated · ${now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
    }
  } catch (err) {
    console.error("Error loading markets", err);
    tbody.innerHTML = `<tr><td colspan="5">Unable to load live markets right now. Please try again shortly.</td></tr>`;
    if (lastUpdated) {
      lastUpdated.textContent = "Updating · Error";
    }
  }
}

function cvInitTrading() {
  const tradingSection = document.querySelector(".cv-section--trading");
  if (!tradingSection) return;

  cvLoadCharts();
  cvLoadMarkets();

  const refreshButton = document.getElementById("refresh-markets");
  if (refreshButton) {
    refreshButton.addEventListener("click", () => {
      cvLoadMarkets();
    });
  }

  setInterval(() => {
    cvLoadMarkets();
  }, 60000);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", cvInitTrading);
} else {
  cvInitTrading();
}
