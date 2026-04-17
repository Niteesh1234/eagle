const API_BASE = "http://127.0.0.1:8000/api/v1";

const healthBadge = document.getElementById("healthBadge");
const kpiGrid = document.getElementById("kpiGrid");
const collectionCards = document.getElementById("collectionCards");
const metricsBars = document.getElementById("metricsBars");
const claimsStatusChart = document.getElementById("claimsStatusChart");
const policyTypeChart = document.getElementById("policyTypeChart");
const ticketCategoryChart = document.getElementById("ticketCategoryChart");
const claimsPieChart = document.getElementById("claimsPieChart");
const lastUpdated = document.getElementById("lastUpdated");
const topbarSubtitle = document.getElementById("topbarSubtitle");
const refreshBtn = document.getElementById("refreshBtn");

const collectionSelect = document.getElementById("collectionSelect");
const limitInput = document.getElementById("limitInput");
const searchInput = document.getElementById("searchInput");
const loadBtn = document.getElementById("loadBtn");
const exportBtn = document.getElementById("exportBtn");
const resultInfo = document.getElementById("resultInfo");
const recordsHead = document.getElementById("recordsHead");
const recordsBody = document.getElementById("recordsBody");
const jsonPreview = document.getElementById("jsonPreview");
const prevPageBtn = document.getElementById("prevPageBtn");
const nextPageBtn = document.getElementById("nextPageBtn");
const pageInfo = document.getElementById("pageInfo");

const navButtons = Array.from(document.querySelectorAll(".nav-btn"));
const views = Array.from(document.querySelectorAll(".view"));
const tabButtons = Array.from(document.querySelectorAll(".tab-btn"));
const tabContents = Array.from(document.querySelectorAll(".tab-content"));

const numberFmt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

const state = {
  health: null,
  kpis: {},
  collections: {},
  currentCollection: "",
  rawItems: [],
  filteredItems: [],
  page: 1,
  pageSize: 20,
};

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Request failed (${response.status})`);
  }
  return response.json();
}

function formatValue(value) {
  if (typeof value === "number") return numberFmt.format(value);
  if (typeof value === "boolean") return value ? "true" : "false";
  if (value === null || value === undefined) return "";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function setHealthBadge(connected) {
  healthBadge.classList.remove("ok", "bad");
  if (connected) {
    healthBadge.classList.add("ok");
    healthBadge.textContent = "Connected";
  } else {
    healthBadge.classList.add("bad");
    healthBadge.textContent = "Disconnected";
  }
}

function updateLastUpdated() {
  lastUpdated.textContent = `Last update: ${new Date().toLocaleString()}`;
}

function renderKpis(kpis) {
  const entries = Object.entries(kpis).filter(([key]) => key !== "database");
  kpiGrid.innerHTML = "";

  for (const [key, value] of entries) {
    const card = document.createElement("article");
    card.className = "kpi-card";

    const label = document.createElement("div");
    label.className = "kpi-label";
    label.textContent = key.replaceAll("_", " ");

    const amount = document.createElement("div");
    amount.className = "kpi-value";
    amount.textContent = formatValue(value);

    card.append(label, amount);
    kpiGrid.appendChild(card);
  }
}

function renderCollectionCards(counts) {
  collectionCards.innerHTML = "";
  const names = Object.keys(counts).sort();

  for (const name of names) {
    const card = document.createElement("article");
    card.className = "collection-card";

    const title = document.createElement("div");
    title.className = "collection-name";
    title.textContent = name;

    const count = document.createElement("div");
    count.className = "collection-count";
    count.textContent = numberFmt.format(counts[name]);

    card.append(title, count);
    collectionCards.appendChild(card);
  }
}

function renderMetricBars(metricsRows) {
  metricsBars.innerHTML = "";
  if (!metricsRows?.length) {
    metricsBars.textContent = "No trend data available";
    return;
  }

  const lastRows = metricsRows.slice(-12);
  const values = lastRows
    .map((row) => Number(row.total_premium_collected || 0))
    .filter((v) => Number.isFinite(v));
  const max = Math.max(...values, 1);

  for (const row of lastRows) {
    const premium = Number(row.total_premium_collected || 0);
    const pct = Math.max(2, Math.round((premium / max) * 100));

    const wrapper = document.createElement("div");
    wrapper.className = "metric-row";

    const label = document.createElement("div");
    label.className = "metric-label";
    const dt = row.date ? new Date(row.date) : null;
    const dateText = dt && !Number.isNaN(dt.getTime()) ? dt.toLocaleDateString() : "--";
    label.textContent = `${dateText} — ${numberFmt.format(premium)}`;

    const barWrap = document.createElement("div");
    barWrap.className = "metric-bar-wrap";
    const bar = document.createElement("div");
    bar.className = "metric-bar";
    bar.style.width = `${pct}%`;
    barWrap.appendChild(bar);

    wrapper.append(label, barWrap);
    metricsBars.appendChild(wrapper);
  }
}

function aggregateByCategory(items, field) {
  const output = {};
  for (const item of items || []) {
    const raw = item?.[field];
    const key = raw === null || raw === undefined || raw === "" ? "Unknown" : String(raw);
    output[key] = (output[key] || 0) + 1;
  }
  return output;
}

function renderCategoryChart(targetEl, categoryMap) {
  targetEl.innerHTML = "";
  const entries = Object.entries(categoryMap || {}).sort((a, b) => b[1] - a[1]).slice(0, 8);

  if (!entries.length) {
    targetEl.textContent = "No categorical data available";
    return;
  }

  const max = Math.max(...entries.map(([, count]) => count), 1);

  for (const [label, count] of entries) {
    const row = document.createElement("div");
    row.className = "category-item";

    const labelEl = document.createElement("div");
    labelEl.className = "category-label";
    labelEl.textContent = label;

    const barWrap = document.createElement("div");
    barWrap.className = "category-bar-wrap";

    const bar = document.createElement("div");
    bar.className = "category-bar";
    bar.style.width = `${Math.max(4, Math.round((count / max) * 100))}%`;
    barWrap.appendChild(bar);

    const valueEl = document.createElement("div");
    valueEl.className = "category-value";
    valueEl.textContent = numberFmt.format(count);

    row.append(labelEl, barWrap, valueEl);
    targetEl.appendChild(row);
  }
}

function renderPieChart(targetEl, categoryMap) {
  targetEl.innerHTML = "";
  const entries = Object.entries(categoryMap || {}).sort((a, b) => b[1] - a[1]).slice(0, 6);

  if (!entries.length) {
    targetEl.textContent = "No pie chart data available";
    return;
  }

  const total = entries.reduce((sum, [, value]) => sum + value, 0) || 1;
  const colors = ["#2563eb", "#0ea5e9", "#14b8a6", "#f59e0b", "#ef4444", "#8b5cf6"];

  let currentAngle = 0;
  const stops = [];

  entries.forEach(([, value], index) => {
    const percent = (value / total) * 100;
    const color = colors[index % colors.length];
    stops.push(`${color} ${currentAngle}% ${currentAngle + percent}%`);
    currentAngle += percent;
  });

  const pie = document.createElement("div");
  pie.className = "pie-chart";
  pie.style.background = `conic-gradient(${stops.join(", ")})`;

  const legend = document.createElement("div");
  legend.className = "pie-legend";

  entries.forEach(([label, value], index) => {
    const item = document.createElement("div");
    item.className = "pie-legend-item";

    const swatch = document.createElement("div");
    swatch.className = "pie-swatch";
    swatch.style.background = colors[index % colors.length];

    const labelEl = document.createElement("div");
    labelEl.className = "pie-label";
    labelEl.textContent = label;

    const valueEl = document.createElement("div");
    valueEl.className = "pie-value";
    valueEl.textContent = `${Math.round((value / total) * 100)}%`;

    item.append(swatch, labelEl, valueEl);
    legend.appendChild(item);
  });

  targetEl.append(pie, legend);
}

async function loadCategoryCharts() {
  const [claimsRes, policiesRes, ticketsRes] = await Promise.all([
    fetchJson(`${API_BASE}/records/claims?limit=500`),
    fetchJson(`${API_BASE}/records/policies?limit=500`),
    fetchJson(`${API_BASE}/records/support_tickets?limit=500`),
  ]);

  const claimsMap = aggregateByCategory(claimsRes.items || [], "claim_status");
  const policiesMap = aggregateByCategory(policiesRes.items || [], "policy_type");
  const ticketsMap = aggregateByCategory(ticketsRes.items || [], "category");

  renderCategoryChart(claimsStatusChart, claimsMap);
  renderCategoryChart(policyTypeChart, policiesMap);
  renderCategoryChart(ticketCategoryChart, ticketsMap);
  renderPieChart(claimsPieChart, claimsMap);
}

function renderCollectionOptions(collections) {
  collectionSelect.innerHTML = "";
  for (const name of collections) {
    const opt = document.createElement("option");
    opt.value = name;
    opt.textContent = name;
    collectionSelect.appendChild(opt);
  }
  if (collections.length && !state.currentCollection) {
    state.currentCollection = collections[0];
    collectionSelect.value = state.currentCollection;
  }
}

function getFilteredItems(items, query) {
  if (!query) return items;
  const q = query.toLowerCase();
  return items.filter((item) => JSON.stringify(item).toLowerCase().includes(q));
}

function renderTable(items) {
  recordsHead.innerHTML = "";
  recordsBody.innerHTML = "";
  if (!items.length) {
    pageInfo.textContent = "Page 0 of 0";
    return;
  }

  const columns = Object.keys(items[0]);
  const headRow = document.createElement("tr");
  for (const col of columns) {
    const th = document.createElement("th");
    th.textContent = col;
    headRow.appendChild(th);
  }
  recordsHead.appendChild(headRow);

  for (const row of items) {
    const tr = document.createElement("tr");
    for (const col of columns) {
      const td = document.createElement("td");
      td.textContent = formatValue(row[col]);
      tr.appendChild(td);
    }
    recordsBody.appendChild(tr);
  }
}

function renderExplorer() {
  const totalItems = state.filteredItems.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / state.pageSize));
  state.page = Math.min(state.page, totalPages);
  state.page = Math.max(1, state.page);

  const start = (state.page - 1) * state.pageSize;
  const end = start + state.pageSize;
  const pageItems = state.filteredItems.slice(start, end);

  renderTable(pageItems);
  jsonPreview.textContent = JSON.stringify(pageItems, null, 2);
  pageInfo.textContent = `Page ${state.page} of ${totalPages}`;
  resultInfo.textContent = `Collection: ${state.currentCollection} | Showing ${pageItems.length} of ${totalItems} records`;

  prevPageBtn.disabled = state.page <= 1;
  nextPageBtn.disabled = state.page >= totalPages;
}

function applySearch() {
  const query = searchInput.value.trim();
  state.filteredItems = getFilteredItems(state.rawItems, query);
  state.page = 1;
  renderExplorer();
}

function toCsv(items) {
  if (!items.length) return "";
  const columns = Object.keys(items[0]);
  const esc = (value) => {
    const text = formatValue(value).replaceAll('"', '""');
    return `"${text}"`;
  };
  const lines = [columns.join(",")];
  for (const row of items) {
    lines.push(columns.map((col) => esc(row[col])).join(","));
  }
  return lines.join("\n");
}

function exportCsv() {
  const csv = toCsv(state.filteredItems);
  if (!csv) {
    resultInfo.textContent = "No data to export";
    return;
  }
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${state.currentCollection || "dataset"}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

async function loadCollectionData() {
  const collectionName = collectionSelect.value;
  const limit = Number(limitInput.value || 200);

  if (!collectionName) {
    resultInfo.textContent = "Select a collection first";
    return;
  }

  state.currentCollection = collectionName;
  resultInfo.textContent = "Loading collection data...";
  const data = await fetchJson(
    `${API_BASE}/records/${encodeURIComponent(collectionName)}?limit=${Math.max(1, Math.min(limit, 500))}`
  );

  state.rawItems = data.items || [];
  state.filteredItems = [...state.rawItems];
  state.page = 1;
  applySearch();
}

function setView(viewName) {
  navButtons.forEach((btn) => btn.classList.toggle("active", btn.dataset.view === viewName));
  views.forEach((view) => view.classList.toggle("active", view.id === `view-${viewName}`));
  topbarSubtitle.textContent =
    viewName === "overview"
      ? "Analytics dashboard"
      : "Interactive record analysis";
}

function setTab(tabName) {
  tabButtons.forEach((btn) => btn.classList.toggle("active", btn.dataset.tab === tabName));
  tabContents.forEach((panel) => panel.classList.toggle("active", panel.id === `tab-${tabName}`));
}

async function refreshAll() {
  resultInfo.textContent = "Refreshing data...";
  try {
    const [health, kpis, collections, overview] = await Promise.all([
      fetchJson(`${API_BASE}/health`),
      fetchJson(`${API_BASE}/records/dashboard/kpis`),
      fetchJson(`${API_BASE}/records/collections`),
      fetchJson(`${API_BASE}/records/dashboard/overview?limit_per_collection=12`),
    ]);

    state.health = health;
    state.kpis = kpis;
    state.collections = collections.counts || {};

    setHealthBadge(Boolean(health.database_connected));
    updateLastUpdated();

    renderKpis(kpis);
    renderCollectionCards(state.collections);
    renderCollectionOptions(collections.collections || []);
    renderMetricBars(overview?.sample_data?.ui_metrics_daily || []);
    await loadCategoryCharts();

    if (collectionSelect.value) {
      await loadCollectionData();
    }
  } catch (error) {
    setHealthBadge(false);
    resultInfo.textContent = `Failed to refresh data: ${error.message}`;
  }
}

function attachEvents() {
  refreshBtn.addEventListener("click", () => {
    refreshAll();
  });

  loadBtn.addEventListener("click", () => {
    loadCollectionData().catch((error) => {
      resultInfo.textContent = `Failed to load collection: ${error.message}`;
    });
  });

  exportBtn.addEventListener("click", exportCsv);
  searchInput.addEventListener("input", applySearch);

  prevPageBtn.addEventListener("click", () => {
    state.page -= 1;
    renderExplorer();
  });

  nextPageBtn.addEventListener("click", () => {
    state.page += 1;
    renderExplorer();
  });

  collectionSelect.addEventListener("change", () => {
    loadCollectionData().catch((error) => {
      resultInfo.textContent = `Failed to load collection: ${error.message}`;
    });
  });

  navButtons.forEach((btn) => {
    btn.addEventListener("click", () => setView(btn.dataset.view));
  });

  tabButtons.forEach((btn) => {
    btn.addEventListener("click", () => setTab(btn.dataset.tab));
  });
}

function bootstrap() {
  setView("overview");
  setTab("table");
  attachEvents();
  refreshAll();
}

bootstrap();
