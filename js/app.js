const STORAGE_KEY = "brick-data-v1";

const MONTHS = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

const els = {
  monthTitle: document.getElementById("monthTitle"),
  totalSales: document.getElementById("totalSales"),
  totalCost: document.getElementById("totalCost"),
  totalProfit: document.getElementById("totalProfit"),
  saleCount: document.getElementById("saleCount"),
  saleList: document.getElementById("saleList"),
  openForm: document.getElementById("openForm"),
  formSheet: document.getElementById("formSheet"),
  saleForm: document.getElementById("saleForm"),
  cancelForm: document.getElementById("cancelForm"),
  product: document.getElementById("product"),
  cost: document.getElementById("cost"),
  price: document.getElementById("price"),
  date: document.getElementById("date"),
  profitPreview: document.getElementById("profitPreview"),
  openReports: document.getElementById("openReports"),
  reportsSheet: document.getElementById("reportsSheet"),
  reportList: document.getElementById("reportList"),
  closeReports: document.getElementById("closeReports"),
  monthEndSheet: document.getElementById("monthEndSheet"),
  closedMonthTitle: document.getElementById("closedMonthTitle"),
  closedSales: document.getElementById("closedSales"),
  closedProfit: document.getElementById("closedProfit"),
  dismissReport: document.getElementById("dismissReport"),
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { sales: [], seenReports: [] };
    const parsed = JSON.parse(raw);
    return {
      sales: Array.isArray(parsed.sales) ? parsed.sales : [],
      seenReports: Array.isArray(parsed.seenReports) ? parsed.seenReports : [],
    };
  } catch {
    return { sales: [], seenReports: [] };
  }
}

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function money(value) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function parseMoney(text) {
  const normalized = String(text).trim().replace(/\s/g, "").replace("R$", "").replace(/\./g, "").replace(",", ".");
  const value = Number(normalized);
  return Number.isFinite(value) ? value : NaN;
}

function monthKeyFromDate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function parseMonthKey(key) {
  const [year, month] = key.split("-").map(Number);
  return { year, month };
}

function previousMonthKey(key) {
  const { year, month } = parseMonthKey(key);
  const date = new Date(year, month - 2, 1);
  return monthKeyFromDate(date);
}

function monthLabel(key) {
  const { year, month } = parseMonthKey(key);
  return `${MONTHS[month - 1]} de ${year}`;
}

function todayInputValue() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function summarize(sales) {
  const revenue = sales.reduce((sum, sale) => sum + sale.price, 0);
  const cost = sales.reduce((sum, sale) => sum + sale.cost, 0);
  return { revenue, cost, profit: revenue - cost };
}

function salesInMonth(state, key) {
  return state.sales.filter((sale) => monthKeyFromDate(new Date(sale.date)) === key);
}

function allMonthKeys(state, currentKey) {
  const keys = new Set(state.sales.map((sale) => monthKeyFromDate(new Date(sale.date))));
  keys.add(currentKey);
  return [...keys].sort().reverse();
}

let state = loadState();
const currentMonth = monthKeyFromDate(new Date());
let pendingReport = null;

function renderHome() {
  const monthSales = salesInMonth(state, currentMonth);
  const totals = summarize(monthSales);
  const { year, month } = parseMonthKey(currentMonth);

  els.monthTitle.textContent = `${MONTHS[month - 1]} ${year}`;
  els.totalSales.textContent = money(totals.revenue);
  els.totalCost.textContent = money(totals.cost);
  els.totalProfit.textContent = money(totals.profit);
  els.saleCount.textContent =
    monthSales.length === 0
      ? "Nenhuma venda ainda"
      : `${monthSales.length} venda${monthSales.length > 1 ? "s" : ""}`;

  if (monthSales.length === 0) {
    els.saleList.innerHTML = `<li class="empty">Anote o que você vendeu. O BRICK guarda aqui, neste aparelho.</li>`;
    return;
  }

  els.saleList.innerHTML = monthSales
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((sale) => {
      const profit = sale.price - sale.cost;
      const tone = profit >= 0 ? "good" : "bad";
      const day = new Date(sale.date).toLocaleDateString("pt-BR");
      return `
        <li>
          <div>
            <div class="sale-name">${escapeHtml(sale.name)}</div>
            <div class="sale-meta">${day} · paguei ${money(sale.cost)}</div>
          </div>
          <div style="text-align:right">
            <div>${money(sale.price)}</div>
            <div class="sale-profit ${tone}">${money(profit)}</div>
            <button class="delete" data-id="${sale.id}" type="button">apagar</button>
          </div>
        </li>
      `;
    })
    .join("");
}

function renderReports() {
  const keys = allMonthKeys(state, currentMonth);
  els.reportList.innerHTML = keys
    .map((key) => {
      const totals = summarize(salesInMonth(state, key));
      const tone = totals.profit >= 0 ? "good" : "bad";
      const badge = key === currentMonth ? "mês atual" : "mês fechado";
      return `
        <li>
          <div>
            <div class="report-title">${monthLabel(key)}</div>
            <div class="report-meta">${badge} · ${money(totals.revenue)} em vendas</div>
          </div>
          <div class="report-profit ${tone}">${money(totals.profit)}</div>
        </li>
      `;
    })
    .join("");
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function updatePreview() {
  const cost = parseMoney(els.cost.value);
  const price = parseMoney(els.price.value);
  if (Number.isNaN(cost) || Number.isNaN(price)) {
    els.profitPreview.textContent = money(0);
    return;
  }
  els.profitPreview.textContent = money(price - cost);
}

function openSheet(el) {
  el.classList.remove("hidden");
  el.hidden = false;
}

function closeSheet(el) {
  el.classList.add("hidden");
  el.hidden = true;
}

function maybeShowMonthReport() {
  const previous = previousMonthKey(currentMonth);
  const previousSales = salesInMonth(state, previous);
  if (previousSales.length === 0) return;
  if (state.seenReports.includes(previous)) return;

  const totals = summarize(previousSales);
  pendingReport = previous;
  els.closedMonthTitle.textContent = `${monthLabel(previous).split(" de ")[0]} passou`;
  els.closedSales.textContent = money(totals.revenue);
  els.closedProfit.textContent = money(totals.profit);
  openSheet(els.monthEndSheet);
}

els.openForm.addEventListener("click", () => {
  els.saleForm.reset();
  els.date.value = todayInputValue();
  updatePreview();
  openSheet(els.formSheet);
  els.product.focus();
});

els.cancelForm.addEventListener("click", () => closeSheet(els.formSheet));
els.formSheet.addEventListener("click", (event) => {
  if (event.target === els.formSheet) closeSheet(els.formSheet);
});

els.cost.addEventListener("input", updatePreview);
els.price.addEventListener("input", updatePreview);

els.saleForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = els.product.value.trim();
  const cost = parseMoney(els.cost.value);
  const price = parseMoney(els.price.value);
  const date = els.date.value;

  if (!name || Number.isNaN(cost) || Number.isNaN(price) || !date) return;

  state.sales.push({
    id: crypto.randomUUID(),
    name,
    cost,
    price,
    date: new Date(`${date}T12:00:00`).toISOString(),
  });
  saveState(state);
  closeSheet(els.formSheet);
  renderHome();
});

els.saleList.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-id]");
  if (!button) return;
  state.sales = state.sales.filter((sale) => sale.id !== button.dataset.id);
  saveState(state);
  renderHome();
});

els.openReports.addEventListener("click", () => {
  renderReports();
  openSheet(els.reportsSheet);
});

els.closeReports.addEventListener("click", () => closeSheet(els.reportsSheet));
els.reportsSheet.addEventListener("click", (event) => {
  if (event.target === els.reportsSheet) closeSheet(els.reportsSheet);
});

els.dismissReport.addEventListener("click", () => {
  if (pendingReport && !state.seenReports.includes(pendingReport)) {
    state.seenReports.push(pendingReport);
    saveState(state);
  }
  closeSheet(els.monthEndSheet);
});

renderHome();
maybeShowMonthReport();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js");
  });
}
