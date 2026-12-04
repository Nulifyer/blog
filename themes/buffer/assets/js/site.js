// Buffer theme behaviour. Loaded with `defer`; the theme is chosen earlier by an inline head script.

const root = document.documentElement;

// ---------- theme toggle + browser toolbar colour ----------
const darkQuery = matchMedia("(prefers-color-scheme: dark)");
const effectiveTheme = () => root.dataset.theme || (darkQuery.matches ? "dark" : "light");

function syncTheme() {
  const dark = effectiveTheme() === "dark";
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) meta.content = dark ? "#2a2827" : "#e8e7e6";
  for (const b of document.querySelectorAll(".theme-toggle")) {
    const label = dark ? "Switch to light theme" : "Switch to dark theme";
    b.setAttribute("aria-label", label);
    b.title = label;
  }
}

document.addEventListener("click", (e) => {
  if (!e.target.closest(".theme-toggle")) return;
  const next = effectiveTheme() === "dark" ? "light" : "dark";
  root.dataset.theme = next;
  try { localStorage.setItem("pref-theme", next); } catch {}
  syncTheme();
});
darkQuery.addEventListener("change", () => {
  let stored = null;
  try { stored = localStorage.getItem("pref-theme"); } catch {}
  if (!stored) root.dataset.theme = darkQuery.matches ? "dark" : "light";
  syncTheme();
});
syncTheme();

// ---------- contribution graph: open on the latest weeks ----------
for (const el of document.querySelectorAll(".cal-scroll")) el.scrollLeft = el.scrollWidth;

// ---------- copy buttons on code blocks ----------
document.addEventListener("click", async (e) => {
  const btn = e.target.closest(".copy");
  if (!btn) return;
  const code = btn.closest(".code")?.querySelector("pre code");
  if (!code) return;
  const label = btn.querySelector("span");
  try {
    await navigator.clipboard.writeText(code.textContent.replace(/\n$/, ""));
    label.textContent = "Copied";
  } catch {
    label.textContent = "Copy failed";
  }
  setTimeout(() => { label.textContent = "Copy"; }, 1600);
});

// ---------- sortable tables ----------
for (const table of document.querySelectorAll("[data-sort-table]")) {
  const body = table.tBodies[0];
  for (const btn of table.querySelectorAll("th button[data-key]")) {
    btn.addEventListener("click", () => {
      const key = btn.dataset.key;
      const th = btn.parentElement;
      const current = th.getAttribute("aria-sort");
      const asc = current === "descending" ? true : current === "ascending" ? false : key === "name" || key === "lang";
      for (const h of table.querySelectorAll("th")) h.removeAttribute("aria-sort");
      th.setAttribute("aria-sort", asc ? "ascending" : "descending");
      const rows = [...body.rows].sort((x, y) => {
        const a = x.dataset[key], b = y.dataset[key];
        const r = key === "stars" ? a - b : a.localeCompare(b, undefined, { sensitivity: "base" });
        return asc ? r : -r;
      });
      for (const r of rows) body.append(r);
    });
  }
}

// ---------- search with suggestions ----------
const box = document.querySelector("[data-search]");
if (box) initSearch(box);

function initSearch(box) {
  const input = box.querySelector("input");
  const panel = box.querySelector(".search-panel");
  const list = panel.querySelector("[role=listbox]");
  const msg = panel.querySelector(".search-msg");
  const status = box.querySelector("[aria-live]");
  const MAX = 8;
  let items = null, loading = null, hits = [], active = -1;

  box.hidden = false; // the box only works with JavaScript

  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const mark = (text, words) => {
    let out = esc(text);
    for (const w of words) {
      const i = out.toLowerCase().indexOf(esc(w));
      if (i >= 0) { out = out.slice(0, i) + "<mark>" + out.slice(i, i + esc(w).length) + "</mark>" + out.slice(i + esc(w).length); break; }
    }
    return out;
  };

  function load() {
    if (items) return Promise.resolve(items);
    loading ??= fetch(box.dataset.index)
      .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then((data) => (items = data.map((d) => ({ ...d, t: d.title.toLowerCase(), m: `${d.kind} ${d.description} ${d.keywords}`.toLowerCase(), b: (d.body || "").toLowerCase() }))))
      .finally(() => { loading = null; });
    return loading;
  }

  function score(item, words) {
    let total = 0;
    for (const w of words) {
      let s = 0;
      if (item.t.startsWith(w) || item.t.includes(" " + w) || item.t.includes("-" + w)) s = 10;
      else if (item.t.includes(w)) s = 6;
      else if (item.m.includes(w)) s = 3;
      else if (item.b.includes(w)) s = 1;
      if (!s) return 0; // every word must match somewhere, in any order
      total += s;
    }
    return total;
  }

  function open(show) {
    panel.hidden = !show;
    input.setAttribute("aria-expanded", String(show && hits.length > 0));
    if (!show) input.removeAttribute("aria-activedescendant");
  }

  function setActive(i) {
    active = i;
    [...list.children].forEach((li, n) => li.setAttribute("aria-selected", String(n === i)));
    const li = list.children[i];
    if (li) { input.setAttribute("aria-activedescendant", li.id); li.scrollIntoView({ block: "nearest" }); }
    else input.removeAttribute("aria-activedescendant");
  }

  function render(words, query) {
    list.innerHTML = hits.map((h, i) =>
      `<li role="option" id="q-opt-${i}" aria-selected="false"><span class="o-k">${h.kind.toLowerCase()}</span>` +
      `<span class="o-t">${mark(h.title, words)}</span><span class="o-d">${esc(h.description || "")}</span></li>`).join("");
    msg.hidden = hits.length > 0;
    msg.textContent = hits.length ? "" : `Nothing matches “${query}”. Try fewer or shorter words.`;
    status.textContent = hits.length ? `${hits.length} ${hits.length === 1 ? "result" : "results"}` : "No results";
    open(true);
    setActive(hits.length ? 0 : -1);
  }

  function update() {
    const query = input.value.trim();
    if (!query) { hits = []; list.innerHTML = ""; status.textContent = ""; open(false); return; }
    if (!items) { list.innerHTML = ""; msg.hidden = false; msg.textContent = "Loading…"; open(true); }
    load().then(() => {
      if (input.value.trim() !== query) return; // a newer query is running
      const words = query.toLowerCase().split(/\s+/);
      hits = items.map((it) => ({ it, s: score(it, words) })).filter((r) => r.s > 0)
        .sort((a, b) => b.s - a.s).slice(0, MAX).map((r) => r.it);
      render(words, query);
    }).catch(() => {
      if (input.value.trim() !== query) return;
      hits = []; list.innerHTML = "";
      msg.hidden = false; msg.textContent = "Search couldn’t load. Keep typing to try again.";
      status.textContent = "Search couldn’t load";
      open(true);
    });
  }

  const go = (i) => { if (hits[i]) location.href = hits[i].url; };

  input.addEventListener("input", update);
  input.addEventListener("focus", () => { load().catch(() => {}); if (input.value.trim()) update(); });
  input.addEventListener("keydown", (e) => {
    const n = hits.length;
    if (e.key === "ArrowDown" && n) { e.preventDefault(); if (panel.hidden) update(); else setActive((active + 1) % n); }
    else if (e.key === "ArrowUp" && n) { e.preventDefault(); setActive((active - 1 + n) % n); }
    else if (e.key === "Enter") { e.preventDefault(); go(active >= 0 ? active : 0); }
    else if (e.key === "Escape") {
      if (!panel.hidden) { e.preventDefault(); open(false); }
      else if (input.value) { input.value = ""; update(); }
      else input.blur();
    }
  });
  list.addEventListener("mousedown", (e) => e.preventDefault()); // keep focus in the input
  list.addEventListener("click", (e) => { const li = e.target.closest("[role=option]"); if (li) go([...list.children].indexOf(li)); });
  list.addEventListener("mousemove", (e) => { const li = e.target.closest("[role=option]"); if (li) { const i = [...list.children].indexOf(li); if (i !== active) setActive(i); } });
  document.addEventListener("click", (e) => { if (!box.contains(e.target)) open(false); });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    if (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    e.preventDefault();
    input.focus();
  });
}

// ---------- image viewer: enlarge images in posts and READMEs without leaving the page ----------
// Opens for links to image files (README screenshots link to themselves) and for images shown
// noticeably smaller than their real size. Without JavaScript the links still open the file.
const IMAGE_PATH = /\.(png|jpe?g|gif|webp|avif|svg)$/i;
const abs = (url) => new URL(url, location.href).href;

function imageURL(href) {
  let u;
  try { u = new URL(href, location.href); } catch { return null; }
  if (!IMAGE_PATH.test(u.pathname)) return null;
  // github.com/<owner>/<repo>/blob/<ref>/<path> is a page about the file, not the file.
  const m = u.hostname === "github.com" && u.pathname.match(/^\/([^/]+\/[^/]+)\/(?:blob|raw)\/(.+)$/);
  return m ? `https://raw.githubusercontent.com/${m[1]}/${m[2]}` : u.href;
}

for (const prose of document.querySelectorAll(".prose")) {
  for (const a of prose.querySelectorAll("a[href]")) {
    // Off-site links open in a new tab. Markdown links get this at build time; this covers raw HTML (README badges).
    if (/^https?:$/.test(a.protocol) && a.host !== location.host && !a.target) { a.target = "_blank"; a.rel = "noopener"; }
    const img = a.querySelector("img");
    let full = imageURL(a.href);
    if (img && (a.href === img.dataset.orig || a.href === img.src)) full ??= a.href;
    // The build made a large self-hosted copy of this same image: show that instead of the original.
    if (full && img?.dataset.full && a.href === img.dataset.orig) full = abs(img.dataset.full);
    if (full) a.dataset.lb = full;
  }
  for (const img of prose.querySelectorAll("img")) {
    if (img.closest("a")) continue;
    const check = () => {
      const real = +img.dataset.fullW || img.naturalWidth;
      if (img.clientWidth < 120 || real < img.clientWidth * 1.15) return;
      img.dataset.lb = abs(img.dataset.full || img.currentSrc || img.src);
      img.tabIndex = 0;
      img.setAttribute("role", "button");
      img.setAttribute("aria-haspopup", "dialog");
      img.setAttribute("aria-label", img.alt ? `Enlarge image: ${img.alt}` : "Enlarge image");
    };
    if (img.complete) check(); else img.addEventListener("load", check, { once: true });
  }
}

let viewer = null;

document.addEventListener("click", (e) => {
  const el = e.target.closest?.(".prose [data-lb]");
  if (!el || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; // new tab etc. stay native
  e.preventDefault();
  (viewer ??= createViewer()).open(el);
});
document.addEventListener("keydown", (e) => {
  if ((e.key !== "Enter" && e.key !== " ") || e.target.tagName !== "IMG" || !e.target.matches(".prose [data-lb]")) return;
  e.preventDefault();
  (viewer ??= createViewer()).open(e.target);
});

function createViewer() {
  const icon = (n) => `<svg class="ic" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`;
  const d = document.createElement("dialog");
  d.className = "lb";
  d.setAttribute("aria-label", "Image viewer");
  d.innerHTML =
    `<div class="lb-bar"><span class="lb-count"></span>` +
    `<a class="lb-btn lb-orig" target="_blank" rel="noopener" aria-label="Open original in a new tab" title="Open original in a new tab">${icon("external")}<span>Open original</span></a>` +
    `<button class="lb-btn lb-close" type="button" aria-label="Close" title="Close (Esc)" autofocus>${icon("x")}</button></div>` +
    `<div class="lb-stage"><img class="lb-img" alt="" decoding="async"></div>` +
    `<p class="lb-cap"></p>` +
    `<button class="lb-btn lb-nav lb-prev" type="button" aria-label="Previous image" title="Previous (←)">${icon("arrow-left")}</button>` +
    `<button class="lb-btn lb-nav lb-next" type="button" aria-label="Next image" title="Next (→)">${icon("arrow-right")}</button>` +
    `<span class="lb-load" aria-hidden="true"></span>`;
  document.body.append(d);
  const $ = (s) => d.querySelector(s);
  const stage = $(".lb-stage"), img = $(".lb-img"), cap = $(".lb-cap"), count = $(".lb-count");
  const orig = $(".lb-orig"), prev = $(".lb-prev"), next = $(".lb-next");

  let list = [], idx = 0, dims = null, zoomed = false, canZoom = false, token = 0, pushed = false;
  let drag = null, moved = false, touch = null;

  // Fit the image in the stage without upscaling; zoomed shows it at its real size.
  function layout() {
    if (!dims) { img.style.width = img.style.height = ""; canZoom = false; img.classList.remove("can-zoom"); return; }
    const cs = getComputedStyle(stage);
    const aw = stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const ah = stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const fit = Math.min(1, aw / dims[0], ah / dims[1]);
    canZoom = fit < 0.95;
    if (!canZoom && zoomed) { zoomed = false; d.classList.remove("zoomed"); }
    const s = zoomed ? 1 : fit;
    img.style.width = `${Math.round(dims[0] * s)}px`;
    img.style.height = `${Math.round(dims[1] * s)}px`;
    img.classList.toggle("can-zoom", canZoom);
  }

  // Zoom around the pointer, so the spot you clicked stays under it.
  function setZoom(on, x, y) {
    if (on === zoomed || (on && !canZoom)) return;
    const r = img.getBoundingClientRect(), sr = stage.getBoundingClientRect();
    x ??= sr.left + sr.width / 2; y ??= sr.top + sr.height / 2;
    const fx = Math.min(1, Math.max(0, (x - r.left) / r.width)), fy = Math.min(1, Math.max(0, (y - r.top) / r.height));
    zoomed = on;
    d.classList.toggle("zoomed", on);
    layout();
    if (on) {
      stage.scrollLeft = img.offsetLeft + fx * img.offsetWidth - (x - sr.left);
      stage.scrollTop = img.offsetTop + fy * img.offsetHeight - (y - sr.top);
    }
  }

  function show(i) {
    idx = (i + list.length) % list.length;
    const el = list[idx];
    const thumb = el.tagName === "IMG" ? el : el.querySelector("img");
    const full = el.dataset.lb;
    setZoom(false);
    dims = null;
    if (thumb?.dataset.full && abs(thumb.dataset.full) === full) dims = [+thumb.dataset.fullW, +thumb.dataset.fullH];
    else if (thumb?.naturalWidth && (thumb.currentSrc || thumb.src) === full) dims = [thumb.naturalWidth, thumb.naturalHeight];
    // Start with what the page already loaded, then swap in the full-size file.
    img.src = thumb?.currentSrc || thumb?.src || full;
    img.alt = thumb ? thumb.alt : el.textContent.trim();
    cap.textContent = img.alt;
    orig.href = el.tagName === "A" ? el.href : abs(thumb.dataset.orig || full);
    count.textContent = list.length > 1 ? `${idx + 1} / ${list.length}` : "";
    prev.hidden = next.hidden = list.length < 2;
    d.classList.toggle("multi", list.length > 1);
    layout();
    const t = ++token;
    const done = () => {
      if (t !== token) return;
      d.classList.remove("loading");
      for (const n of [list[idx + 1], list[idx - 1]]) if (n) new Image().src = n.dataset.lb; // warm the neighbours
    };
    if (img.src === full) { if (img.complete) done(); else { d.classList.add("loading"); img.addEventListener("load", done, { once: true }); } return; }
    d.classList.add("loading");
    const pre = new Image();
    pre.onload = () => { if (t !== token) return; dims = [pre.naturalWidth, pre.naturalHeight]; img.src = pre.src; layout(); done(); };
    pre.onerror = done; // keep the preview; "Open original" still works
    pre.src = full;
  }

  img.addEventListener("load", () => { if (!dims && img.naturalWidth) { dims = [img.naturalWidth, img.naturalHeight]; layout(); } });

  function open(el) {
    list = [...el.closest(".prose").querySelectorAll("[data-lb]")];
    show(list.indexOf(el));
    if (d.open) return;
    d.showModal();
    layout();
    // Back (or the phone's back gesture) closes the viewer instead of leaving the page.
    try { history.pushState({ lb: true }, ""); pushed = true; } catch {}
  }

  d.addEventListener("close", () => {
    token++;
    setZoom(false);
    d.classList.remove("loading");
    img.removeAttribute("src");
    const el = list[idx];
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: "nearest" });
    if (pushed) { pushed = false; history.back(); }
  });
  addEventListener("popstate", () => { if (d.open) { pushed = false; d.close(); } });
  d.addEventListener("cancel", (e) => { if (zoomed) { e.preventDefault(); setZoom(false); } }); // Esc: unzoom first
  addEventListener("resize", () => { if (d.open) layout(); });

  $(".lb-close").addEventListener("click", () => d.close());
  prev.addEventListener("click", () => show(idx - 1));
  next.addEventListener("click", () => show(idx + 1));
  d.addEventListener("click", (e) => { if (e.target === d || e.target === $(".lb-bar") || e.target === cap) d.close(); });
  d.addEventListener("keydown", (e) => {
    if (!e.key.startsWith("Arrow") || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    if (zoomed) {
      const step = 120;
      stage.scrollBy({ left: e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0, top: e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0 });
    } else if (list.length > 1 && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      show(idx + (e.key === "ArrowRight" ? 1 : -1));
    }
  });

  // Click the image to zoom in or out; click around it to close.
  stage.addEventListener("click", (e) => {
    if (moved) { moved = false; return; }
    if (e.target === img) { if (canZoom) setZoom(!zoomed, e.clientX, e.clientY); }
    else d.close();
  });

  // Mouse: drag to pan when zoomed. Touch: swipe sideways to change image, down to close.
  stage.addEventListener("pointerdown", (e) => {
    moved = false;
    if (zoomed && e.pointerType === "mouse" && e.button === 0 && e.target === img) {
      drag = { x: e.clientX, y: e.clientY, l: stage.scrollLeft, t: stage.scrollTop };
      img.setPointerCapture(e.pointerId);
      e.preventDefault();
    } else if (!zoomed && e.pointerType !== "mouse" && e.isPrimary) {
      touch = { x: e.clientX, y: e.clientY };
    }
  });
  stage.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) { moved = true; d.classList.add("dragging"); }
    stage.scrollLeft = drag.l - dx;
    stage.scrollTop = drag.t - dy;
  });
  stage.addEventListener("pointerup", (e) => {
    if (drag) { drag = null; d.classList.remove("dragging"); return; }
    if (!touch) return;
    const dx = e.clientX - touch.x, dy = e.clientY - touch.y;
    touch = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5 && list.length > 1) { moved = true; show(idx + (dx < 0 ? 1 : -1)); }
    else if (dy > 80 && dy > Math.abs(dx) * 1.5) { moved = true; d.close(); }
  });
  stage.addEventListener("pointercancel", () => { drag = touch = null; d.classList.remove("dragging"); });

  return { open };
}
