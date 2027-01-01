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
    if (!raw) return { sales: [], vehicles: [], seenReports: [] };
    const parsed = JSON.parse(raw);
    return {
      sales: Array.isArray(parsed.sales) ? parsed.sales : [],
      vehicles: Array.isArray(parsed.vehicles) ? parsed.vehicles : [],
      seenReports: Array.isArray(parsed.seenReports) ? parsed.seenReports : [],
    };
  } catch {
    return { sales: [], vehicles: [], seenReports: [] };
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
  const cost = sales.reduce((sum, sale) => sum + sale.cost + (sale.tax || 0) + (sale.parts || 0), 0);
  return { revenue, cost, profit: revenue - cost };
}

function salesInMonth(state, key) {
  return state[tab].filter((sale) => monthKeyFromDate(new Date(sale.date)) === key);
}

function allMonthKeys(state, currentKey) {
  const keys = new Set(state[tab].map((sale) => monthKeyFromDate(new Date(sale.date))));
  keys.add(currentKey);
  return [...keys].sort().reverse();
}

let state = loadState();
const currentMonth = monthKeyFromDate(new Date());
let pendingReport = null;

let tab = "sales";
let editing = null;
let kept = [];
let added = [];
const $ = (id) => document.getElementById(id);
const isCar = () => tab === "vehicles";

const db = new Promise((ok, fail) => {
  const r = indexedDB.open("brick-photos", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("p");
  r.onsuccess = () => ok(r.result);
  r.onerror = () => fail(r.error);
});
async function photoOp(mode, run) {
  const tx = (await db).transaction("p", mode);
  const req = run(tx.objectStore("p"));
  return new Promise((ok, fail) => {
    tx.oncomplete = () => ok(req.result);
    tx.onerror = tx.onabort = () => fail(tx.error);
  });
}
const getPhoto = (id) => photoOp("readonly", (s) => s.get(id));
const delPhoto = (id) => photoOp("readwrite", (s) => s.delete(id));
async function shrink(file) {
  const img = new Image();
  img.src = URL.createObjectURL(file);
  await img.decode();
  const k = Math.min(1, 1280 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = img.width * k;
  c.height = img.height * k;
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(img.src);
  return c.toDataURL("image/jpeg", 0.75);
}
async function storePhotos(files) {
  const ids = [];
  for (const file of files) {
    const data = await shrink(file);
    const id = crypto.randomUUID();
    await photoOp("readwrite", (s) => s.put(data, id));
    ids.push(id);
  }
  return ids;
}
function fillPhotos(root) {
  root.querySelectorAll("img[data-p]").forEach(async (img) => (img.src = await getPhoto(img.dataset.p)));
}

function item(sale) {
  const { cost, profit } = summarize([sale]);
  const day = new Date(sale.date).toLocaleDateString("pt-BR");
  const pics = (sale.photos || []).map((id) => `<img data-p="${id}" alt="Foto">`).join("");
  const car = isCar()
    ? `<div class="sale-meta">compra ${money(sale.cost)} · impostos ${money(sale.tax)} · peças ${money(sale.parts)}</div><div class="notes">${escapeHtml(sale.notes)}</div>`
    : "";
  return `<li><div>
      <div class="sale-name">${escapeHtml(sale.name)}</div>
      <div class="sale-meta">${day} · ${isCar() ? "custo total" : "paguei"} ${money(cost)}</div>${car}
      <div class="thumbs">${pics}</div>
    </div><div style="text-align:right">
      <div>${money(sale.price)}</div>
      <div class="sale-profit ${profit >= 0 ? "good" : "bad"}">${money(profit)}</div>
      <button class="delete" data-act="${isCar() ? "edit" : "photo"}" data-id="${sale.id}" type="button">${isCar() ? "editar" : "+ foto"}</button><br>
      <button class="delete" data-act="del" data-id="${sale.id}" type="button">apagar</button>
    </div></li>`;
}

function renderHome() {
  const list = salesInMonth(state, currentMonth);
  const totals = summarize(list);
  const { year, month } = parseMonthKey(currentMonth);
  els.monthTitle.textContent = `${MONTHS[month - 1]} ${year}`;
  els.totalSales.textContent = money(totals.revenue);
  els.totalCost.textContent = money(totals.cost);
  els.totalProfit.textContent = money(totals.profit);
  $("listTitle").textContent = isCar() ? "Veículos deste mês" : "Vendas deste mês";
  els.saleCount.textContent = list.length ? `${list.length} venda${list.length > 1 ? "s" : ""}` : "Nenhuma venda ainda";
  const byDate = (a, b) => b.date.localeCompare(a.date);
  els.saleList.innerHTML = list.length ? list.sort(byDate).map(item).join("") : `<li class="empty">Nenhuma venda neste mês.</li>`;
  const older = isCar() ? state.vehicles.filter((v) => !list.includes(v)).sort(byDate) : [];
  $("older").hidden = !older.length;
  $("olderList").innerHTML = older.map(item).join("");
  fillPhotos(document.querySelector(".app"));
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
  els.profitPreview.textContent = money(price - cost - (isCar() ? (parseMoney($("tax").value) || 0) + (parseMoney($("parts").value) || 0) : 0));
}

function openSheet(el) {
  el.classList.remove("hidden");
  el.hidden = false;
}

function closeSheet(el) {
  el.classList.add("hidden");
  el.hidden = true;
}

const reportKey = (m) => (tab === "sales" ? m : `${tab}:${m}`);

function maybeShowMonthReport() {
  const previous = previousMonthKey(currentMonth);
  const previousSales = salesInMonth(state, previous);
  if (previousSales.length === 0) return;
  if (state.seenReports.includes(reportKey(previous))) return;

  const totals = summarize(previousSales);
  pendingReport = reportKey(previous);
  els.closedMonthTitle.textContent = `${monthLabel(previous).split(" de ")[0]} passou`;
  els.closedSales.textContent = money(totals.revenue);
  els.closedProfit.textContent = money(totals.profit);
  openSheet(els.monthEndSheet);
}

function renderThumbs() {
  $("thumbs").innerHTML = kept.map((id) => `<span><img data-p="${id}" alt="Foto"><button class="delete" type="button" data-rm="${id}">remover</button></span>`).join("");
  fillPhotos($("thumbs"));
}
const plain = (n) => (n || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 });

function openForm(sale) {
  els.saleForm.reset();
  editing = sale || null;
  kept = [...(sale?.photos || [])];
  els.saleForm.classList.toggle("is-car", isCar());
  $("formTitle").textContent = sale ? "Editar venda" : "Anotar venda";
  $("nameLabel").textContent = isCar() ? "Nome do veículo" : "Produto";
  $("costLabel").textContent = isCar() ? "Preço de compra" : "Quanto paguei";
  els.product.placeholder = isCar() ? "Ex: Gol 1.6 2018" : "Ex: camiseta preta";
  els.date.value = sale ? sale.date.slice(0, 10) : todayInputValue();
  if (sale) {
    els.product.value = sale.name;
    for (const k of ["cost", "price", "tax", "parts"]) $(k).value = plain(sale[k]);
    $("notes").value = sale.notes || "";
  }
  renderThumbs();
  updatePreview();
  openSheet(els.formSheet);
}
els.openForm.addEventListener("click", () => openForm());
$("thumbs").addEventListener("click", (e) => {
  if (!e.target.dataset.rm) return;
  kept = kept.filter((id) => id !== e.target.dataset.rm);
  renderThumbs();
});

els.cancelForm.addEventListener("click", () => closeSheet(els.formSheet));
els.formSheet.addEventListener("click", (event) => {
  if (event.target === els.formSheet) closeSheet(els.formSheet);
});

for (const id of ["cost", "price", "tax", "parts"]) $(id).addEventListener("input", updatePreview);

let saving = false;
els.saleForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (saving) return;
  const name = els.product.value.trim();
  const cost = parseMoney(els.cost.value);
  const price = parseMoney(els.price.value);
  const tax = isCar() ? parseMoney($("tax").value) : 0;
  const parts = isCar() ? parseMoney($("parts").value) : 0;
  const date = els.date.value;
  if (!name || !date || [cost, price, tax, parts].some(Number.isNaN)) return alert("Confira o nome, a data e os valores.");
  saving = true;
  try {
    added = await storePhotos($("photos").files);
    const sale = { id: editing?.id || crypto.randomUUID(), name, cost, price, photos: [...kept, ...added], date: new Date(`${date}T12:00:00`).toISOString() };
    if (isCar()) Object.assign(sale, { tax, parts, notes: $("notes").value.trim() });
    const before = state[tab];
    state[tab] = editing ? before.map((s) => (s.id === sale.id ? sale : s)) : [...before, sale];
    try { saveState(state); } catch (e) { state[tab] = before; throw e; }
    for (const id of editing?.photos || []) if (!kept.includes(id)) delPhoto(id);
    closeSheet(els.formSheet);
    renderHome();
  } catch {
    alert("Não consegui salvar. Confira o espaço do aparelho e tente de novo.");
  } finally {
    saving = false;
  }
});

let photoTarget = null;
document.querySelector(".app").addEventListener("click", async (event) => {
  const el = event.target;
  if (el.matches("img[data-p]")) {
    $("viewer").innerHTML = `<img src="${el.src}" alt="Foto">`;
    $("viewer").hidden = false;
    return;
  }
  const { act, id } = el.dataset;
  const sale = act && state[tab].find((s) => s.id === id);
  if (!sale) return;
  if (act === "edit") openForm(sale);
  if (act === "photo") { photoTarget = sale; $("addPhotos").click(); }
  if (act === "del") {
    if (isCar() && !confirm(`Apagar ${sale.name}?`)) return;
    state[tab] = state[tab].filter((s) => s !== sale);
    saveState(state);
    (sale.photos || []).forEach(delPhoto);
    renderHome();
  }
});
$("viewer").addEventListener("click", () => ($("viewer").hidden = true));
$("addPhotos").addEventListener("change", async (e) => {
  try {
    const ids = await storePhotos(e.target.files);
    photoTarget.photos = [...(photoTarget.photos || []), ...ids];
    saveState(state);
    renderHome();
  } catch {
    alert("Não consegui salvar a foto.");
  }
  e.target.value = "";
});
document.querySelector(".tabs").addEventListener("click", (e) => {
  if (!e.target.dataset.tab) return;
  tab = e.target.dataset.tab;
  document.querySelectorAll(".tabs button").forEach((b) => b.classList.toggle("on", b === e.target));
  renderHome();
  maybeShowMonthReport();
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
