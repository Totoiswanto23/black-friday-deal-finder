// DealHound — renders the deal board, search, filters, sorting and the per-deal
// detail page (hash routes: #/ , #/true , #/under50 , #/deal/<id>).
// No network requests: all data comes from data.js, bundled with the site.

import { deals, discountOf, savingsOf, VERDICTS, CATEGORIES, STORES, CHECKED_LABEL } from "./data.js";

const grid = document.getElementById("grid");
const emptyNote = document.getElementById("empty");
const resultLine = document.getElementById("result-line");
const detailBox = document.getElementById("detail");
const searchInput = document.getElementById("search");
const categorySelect = document.getElementById("category");
const storeSelect = document.getElementById("store");
const discountSelect = document.getElementById("discount");
const sortSelect = document.getElementById("sort");
const statsBox = document.getElementById("stats");

const money = (n) =>
  "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function esc(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function fillSelect(select, values) {
  for (const value of values) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = value;
    select.append(option);
  }
}

fillSelect(categorySelect, CATEGORIES);
fillSelect(storeSelect, STORES);

function renderStats(list) {
  const totalSaved = list.reduce((sum, d) => sum + savingsOf(d), 0);
  const biggest = list.reduce((best, d) => Math.max(best, discountOf(d)), 0);
  const trueCount = list.filter((d) => d.verdict === "true").length;
  statsBox.innerHTML =
    `<div class="stat"><b>${list.length}</b><span>Deals checked</span></div>` +
    `<div class="stat"><b>${money(totalSaved)}</b><span>Total savings</span></div>` +
    `<div class="stat"><b>${biggest}%</b><span>Biggest discount</span></div>` +
    `<div class="stat"><b>${trueCount}</b><span>True Deals</span></div>`;
}

function cardHtml(deal) {
  const off = discountOf(deal);
  const verdict = VERDICTS[deal.verdict];
  return `<article class="card">
    <div class="card-top">
      <span class="chip">${esc(deal.category)}</span>
      <span class="off-badge">−${off}%</span>
    </div>
    <h2><a href="#/deal/${esc(deal.id)}">${esc(deal.title)}</a></h2>
    <p class="store-line">at <b>${esc(deal.store)}</b></p>
    <div class="price-row">
      <span class="price-now">${money(deal.price)}</span>
      <span class="price-was">${money(deal.was)}</span>
    </div>
    <p class="save-line">Save ${money(savingsOf(deal))} (${off}% off)</p>
    <span class="verdict verdict-${esc(deal.verdict)}">${esc(verdict.label)}</span>
    <p class="verdict-note">${esc(deal.verdictNote)}</p>
    <p class="card-meta">Checked ${esc(CHECKED_LABEL)}<br>Source: ${esc(deal.source)}</p>
    <a class="shop-btn" href="${esc(deal.url)}" target="_blank" rel="noopener">View deal at ${esc(deal.store)} &nearr;</a>
  </article>`;
}

function currentFilters() {
  return {
    q: searchInput.value.trim().toLowerCase(),
    category: categorySelect.value,
    store: storeSelect.value,
    minDiscount: Number(discountSelect.value),
    sort: sortSelect.value,
  };
}

function applyFilters(list, f) {
  let out = list.filter((deal) => {
    if (f.category && deal.category !== f.category) return false;
    if (f.store && deal.store !== f.store) return false;
    if (discountOf(deal) < f.minDiscount) return false;
    if (f.q) {
      const hay = `${deal.title} ${deal.store} ${deal.category} ${deal.blurb}`.toLowerCase();
      if (!f.q.split(/\s+/).every((word) => hay.includes(word))) return false;
    }
    return true;
  });
  const by = {
    discount: (a, b) => discountOf(b) - discountOf(a) || savingsOf(b) - savingsOf(a),
    savings: (a, b) => savingsOf(b) - savingsOf(a),
    "price-asc": (a, b) => a.price - b.price,
    "price-desc": (a, b) => b.price - a.price,
  };
  return [...out].sort(by[f.sort] || by.discount);
}

function renderBoard() {
  detailBox.hidden = true;
  detailBox.innerHTML = "";
  grid.hidden = false;
  const f = currentFilters();
  const shown = applyFilters(deals, f);
  renderStats(deals);
  grid.innerHTML = shown.map(cardHtml).join("");
  emptyNote.hidden = shown.length > 0;
  const bits = [];
  if (f.q) bits.push(`matching “${searchInput.value.trim()}”`);
  if (f.category) bits.push(`in ${f.category}`);
  if (f.store) bits.push(`at ${f.store}`);
  if (f.minDiscount) bits.push(`${f.minDiscount}% off or more`);
  resultLine.textContent =
    shown.length === deals.length && bits.length === 0
      ? `Showing all ${deals.length} deals, sorted by biggest discount. Prices checked ${CHECKED_LABEL}.`
      : `Showing ${shown.length} of ${deals.length} deals${bits.length ? " " + bits.join(" ") : ""}.`;
}

function renderDetail(id) {
  const deal = deals.find((d) => d.id === id);
  grid.hidden = true;
  resultLine.textContent = "";
  emptyNote.hidden = true;
  detailBox.hidden = false;
  renderStats(deals);
  if (!deal) {
    detailBox.innerHTML = `<a class="back" href="#/">&larr; Back to all deals</a><h1>Deal not found</h1><p>That deal is not on this board. Go back and pick another one.</p>`;
    return;
  }
  const off = discountOf(deal);
  const verdict = VERDICTS[deal.verdict];
  const sameProduct = deals.filter(
    (d) => d.id !== deal.id && d.title === deal.title,
  );
  const alsoHtml = sameProduct.length
    ? `<p class="also">Same product, another store: ${sameProduct
        .map(
          (d) =>
            `<a href="#/deal/${esc(d.id)}">${esc(d.store)} — ${money(d.price)}</a>`,
        )
        .join(" &middot; ")} Compare before you buy.</p>`
    : "";
  detailBox.innerHTML = `<a class="back" href="#/">&larr; Back to all deals</a>
    <h1>${esc(deal.title)}</h1>
    <p class="store-line">at <b>${esc(deal.store)}</b> &middot; ${esc(deal.category)}</p>
    <div class="price-row">
      <span class="price-now">${money(deal.price)}</span>
      <span class="price-was">${money(deal.was)}</span>
      <span class="off-badge">−${off}%</span>
    </div>
    <p class="save-line">You save ${money(savingsOf(deal))} — ${off}% off the usual price.</p>
    <p><span class="verdict verdict-${esc(deal.verdict)}">${esc(verdict.label)}</span></p>
    <p>${esc(deal.verdictNote)} ${esc(verdict.hint)}</p>
    <p>${esc(deal.blurb)}</p>
    <dl>
      <dt>Store</dt><dd>${esc(deal.store)}</dd>
      <dt>Category</dt><dd>${esc(deal.category)}</dd>
      <dt>Sale price</dt><dd>${money(deal.price)}</dd>
      <dt>Usual price</dt><dd>${money(deal.was)}</dd>
      <dt>Discount</dt><dd>${off}% off (save ${money(savingsOf(deal))})</dd>
      <dt>Price checked</dt><dd>${esc(CHECKED_LABEL)} (07:07 UTC)</dd>
      <dt>Source</dt><dd>${esc(deal.source)}</dd>
    </dl>
    ${alsoHtml}
    <a class="shop-btn" href="${esc(deal.url)}" target="_blank" rel="noopener">View deal at ${esc(deal.store)} &nearr;</a>
    <p class="card-meta">Prices move during Black Friday — confirm the price at checkout before you buy.</p>`;
  window.scrollTo(0, 0);
}

function route() {
  const hash = window.location.hash || "#/";
  document.querySelectorAll(".topnav a").forEach((a) => a.classList.remove("active"));
  if (hash.startsWith("#/deal/")) {
    renderDetail(hash.slice("#/deal/".length));
    return;
  }
  if (hash === "#/true") {
    document.querySelector('[data-nav="true"]').classList.add("active");
    renderBoardFiltered((d) => d.verdict === "true");
    return;
  }
  if (hash === "#/under50") {
    document.querySelector('[data-nav="under50"]').classList.add("active");
    renderBoardFiltered((d) => d.price < 50);
    return;
  }
  document.querySelector('[data-nav="all"]').classList.add("active");
  renderBoard();
}

function renderBoardFiltered(predicate) {
  detailBox.hidden = true;
  detailBox.innerHTML = "";
  grid.hidden = false;
  renderStats(deals);
  const shown = applyFilters(deals.filter(predicate), currentFilters());
  grid.innerHTML = shown.map(cardHtml).join("");
  emptyNote.hidden = shown.length > 0;
  resultLine.textContent = `Showing ${shown.length} deals in this view.`;
}

for (const el of [searchInput, categorySelect, storeSelect, discountSelect, sortSelect]) {
  el.addEventListener("input", () => {
    if (!detailBox.hidden) {
      window.location.hash = "#/";
      return;
    }
    renderBoard();
  });
}

window.addEventListener("hashchange", route);
route();
