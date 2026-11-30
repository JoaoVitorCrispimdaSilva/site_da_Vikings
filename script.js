// ==============================
// VIKINGS — CONFIGURAÇÃO
// ==============================

// Senha de administrador (guardada só como "hash").
// Senha inicial: vikings123
// Para trocar: abra o console do navegador (F12), rode  hashSenha("nova senha")
// e cole o resultado abaixo.
const ADMIN_HASH = "2um042";

// Cards que aparecem para TODOS os visitantes.
// Depois de criar cards, clique em "Exportar dados" e cole o resultado aqui.
const DEFAULT_CARDS = [
  // { id: "1", name: "João", mode: "4x4", photo: "", matches: [ { k: 10, d: 4, a: 3, dmg: 2500, real: 2100, down: 8, heal: 0, revive: 1, hs: 45 } ] }
];

const STORAGE_KEY = "vks_cards";
// Estatísticas em que MENOS é melhor (ex.: mortes). Esvazie a lista para "maior = melhor" em tudo.
const LOWER_BETTER = ["d"];
const MEDALS = ["", "🥇", "🥈", "🥉"];
const MODES = ["Geral", "4x4", "Xtreinos", "Camps"];
const STATS = [
  ["k", "K"], ["d", "D"], ["a", "A"], ["dmg", "DMG"], ["real", "Dano real"],
  ["down", "Derrubados"], ["heal", "Cura"], ["revive", "Levantados"], ["hs", "%HS"]
];

function hashSenha(s) {
  let x = 5381;
  for (const c of s) x = ((x * 33) ^ c.charCodeAt(0)) >>> 0;
  return x.toString(36);
}

// Cards antigos (sem partidas) viram um card com 1 partida
function norm(c) {
  if (!c.matches) {
    const m = {}; STATS.forEach(([k]) => { m[k] = +c[k] || 0; delete c[k]; });
    c.matches = [m];
  }
  return c;
}
function avg(matches) {
  const r = {};
  STATS.forEach(([k]) => r[k] = matches.length ? matches.reduce((t, m) => t + (+m[k] || 0), 0) / matches.length : 0);
  return r;
}

// ---------- Estado ----------
let cards = load();
let activeMode = "Geral";
let isAdmin = sessionStorage.getItem("vks_admin") === "1";
let sortKey = null;
let editingId = null;
let photoData = "";

function load() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved).map(norm);
  } catch (e) {}
  return DEFAULT_CARDS.map(norm);
}
function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(cards)); } catch (e) {
    alert("Não foi possível salvar: o armazenamento do navegador está cheio.");
  }
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = n => Number.isInteger(n) ? n.toLocaleString("pt-BR") : n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const $ = id => document.getElementById(id);

// ---------- Média (Geral) ----------
function generalCards() {
  const byName = {};
  cards.forEach(c => (byName[c.name.trim().toLowerCase()] ||= []).push(c));
  return Object.values(byName).map(list => ({
    id: "g-" + list[0].id, name: list[0].name, mode: "Geral",
    photo: (list.find(c => c.photo) || {}).photo || "",
    matches: list.flatMap(c => c.matches)
  }));
}

// ---------- Renderização ----------
function renderTabs() {
  $("tabs").innerHTML = MODES.map(m =>
    `<button class="tab${m === activeMode ? " active" : ""}" data-mode="${m}">${m}</button>`).join("");
}

function computeRanks(list) {
  const avgs = list.filter(c => c.matches.length).map(c => ({ id: c.id, m: avg(c.matches) }));
  const ranks = {};
  STATS.forEach(([k]) => {
    const low = LOWER_BETTER.includes(k);
    const vals = avgs.map(a => a.m[k]);
    const varies = Math.min(...vals) !== Math.max(...vals);
    avgs.forEach(a => {
      const better = avgs.filter(b => low ? b.m[k] < a.m[k] : b.m[k] > a.m[k]).length;
      (ranks[a.id] ||= {})[k] = { rank: better + 1, medal: (better < 3 && varies && (low || a.m[k] > 0)) ? better + 1 : 0 };
    });
  });
  return ranks;
}

function cardHTML(c, ranks) {
  const general = c.mode === "Geral";
  const n = c.matches.length, m = avg(c.matches);
  const r = ranks[c.id] || {};
  const photo = c.photo
    ? `<img src="${c.photo}" alt="Foto de ${esc(c.name)}">`
    : `<div class="no-photo">${esc(c.name.charAt(0).toUpperCase())}</div>`;
  const stats = STATS.map(([key, label]) => {
    const md = r[key] ? r[key].medal : 0;
    return `<div class="${md ? "top" + md : ""}"><span>${label}${md ? " " + MEDALS[md] : ""}</span><strong>${fmt(Math.round(m[key] * 10) / 10)}</strong></div>`;
  }).join("");
  const counts = [1, 2, 3].map(p => STATS.filter(([k]) => r[k] && r[k].medal === p).length);
  const medals = counts.some(x => x)
    ? `<div class="medals">${counts.map((x, i) => x ? `<span>${MEDALS[i + 1]} ${x}</span>` : "").join("")}</div>` : "";
  const pos = sortKey && n && r[sortKey] ? r[sortKey].rank : 0;
  const kd = m.d ? m.k / m.d : m.k;
  return `
    <article class="player-card${pos && pos <= 3 ? " podium" + pos : ""}">
      <div class="player-photo">${photo}<span class="mode-tag">${c.mode}</span>${pos ? `<span class="rank-badge r${Math.min(pos, 4)}">#${pos}</span>` : ""}<span class="match-count">${n} ${n === 1 ? "partida" : "partidas"}</span></div>
      <div class="player-body">
        <h4>${esc(c.name)}</h4>
        <small>Médias por partida · K/D ${fmt(Math.round(kd * 100) / 100)}</small>
        ${medals}
        <div class="stat-grid">${stats}</div>
        ${isAdmin && !general ? `<div class="card-admin">
          <button class="btn-sm" data-match="${c.id}">+ Partida</button>
          <button class="btn-sm ghost" data-undo="${c.id}" ${n ? "" : "disabled"}>Desfazer última</button></div>
          <div class="card-admin">
          <button class="btn-sm ghost" data-edit="${c.id}">Editar</button>
          <button class="btn-sm danger" data-del="${c.id}">Excluir</button></div>` : ""}
      </div>
    </article>`;
}

function renderLeaders(list, ranks) {
  $("leaders").innerHTML = STATS.map(([k, label]) => {
    const low = LOWER_BETTER.includes(k);
    const top = list.filter(c => ranks[c.id] && ranks[c.id][k].medal)
      .sort((a, b) => ranks[a.id][k].rank - ranks[b.id][k].rank);
    const rows = top.length ? top.map(c => `<li><span>${MEDALS[ranks[c.id][k].medal]}</span> ${esc(c.name)}<b>${fmt(Math.round(avg(c.matches)[k] * 10) / 10)}</b></li>`).join("")
      : `<li class="none">Sem dados</li>`;
    return `<div class="leader"><button data-sort="${k}" class="${sortKey === k ? "on" : ""}">${label}${low ? " (menor)" : ""}</button><ul>${rows}</ul></div>`;
  }).join("");
}

function renderCards() {
  let list = activeMode === "Geral" ? generalCards() : cards.filter(c => c.mode === activeMode);
  const ranks = computeRanks(list);
  renderLeaders(list, ranks);
  if (sortKey) {
    const low = LOWER_BETTER.includes(sortKey);
    list = list.slice().sort((a, b) => {
      if (!a.matches.length || !b.matches.length) return (b.matches.length ? 1 : 0) - (a.matches.length ? 1 : 0);
      const d = avg(a.matches)[sortKey] - avg(b.matches)[sortKey];
      return low ? d : -d;
    });
  }
  $("cardList").innerHTML = list.length
    ? list.map(c => cardHTML(c, ranks)).join("")
    : `<p class="empty">Nenhum card em ${activeMode} ainda.${isAdmin ? " Use “Novo card” para adicionar." : ""}</p>`;
}

function renderAdminUI() {
  $("btnAdd").hidden = !isAdmin;
  $("btnExport").hidden = !isAdmin;
  $("btnLogin").textContent = isAdmin ? "Sair do modo admin" : "Entrar como admin";
}

$("sortBy").innerHTML = `<option value="">Padrão</option>` +
  STATS.map(([k, l]) => `<option value="${k}">${l}${LOWER_BETTER.includes(k) ? " (menor é melhor)" : ""}</option>`).join("");
$("sortBy").onchange = e => { sortKey = e.target.value || null; render(); };
$("leaders").addEventListener("click", e => {
  const b = e.target.closest("[data-sort]");
  if (!b) return;
  sortKey = sortKey === b.dataset.sort ? null : b.dataset.sort;
  $("sortBy").value = sortKey || "";
  render();
});

function render() { renderTabs(); renderCards(); renderAdminUI(); }

// ---------- Eventos ----------
$("tabs").addEventListener("click", e => {
  const b = e.target.closest("[data-mode]");
  if (b) { activeMode = b.dataset.mode; render(); }
});

$("btnLogin").onclick = () => {
  if (isAdmin) { isAdmin = false; sessionStorage.removeItem("vks_admin"); render(); return; }
  $("pass").value = ""; $("loginErr").hidden = true; $("loginDialog").showModal();
};
$("loginForm").addEventListener("submit", e => {
  if (e.submitter && e.submitter.value !== "ok") return;
  if (hashSenha($("pass").value) === ADMIN_HASH) {
    isAdmin = true; sessionStorage.setItem("vks_admin", "1"); render();
  } else {
    e.preventDefault(); $("loginErr").hidden = false; $("pass").select();
  }
});
document.querySelectorAll("[data-close]").forEach(b => b.onclick = () => b.closest("dialog").close());

function openForm(card) {
  editingId = card ? card.id : null;
  photoData = card ? card.photo || "" : "";
  const f = $("cardForm");
  f.reset();
  $("cardFormTitle").textContent = card ? "Editar card" : "Novo card";
  f.mode.value = card ? card.mode : (activeMode === "Geral" ? "4x4" : activeMode);
  f.name.value = card ? card.name : "";
  $("cardDialog").showModal();
}
$("btnAdd").onclick = () => openForm(null);

// Foto: redimensiona para caber no armazenamento
$("photo").addEventListener("change", e => {
  const file = e.target.files[0];
  if (!file) return;
  const img = new Image();
  img.onload = () => {
    const size = 400, s = Math.min(1, size / Math.max(img.width, img.height));
    const cv = document.createElement("canvas");
    cv.width = img.width * s; cv.height = img.height * s;
    cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
    photoData = cv.toDataURL("image/jpeg", 0.8);
    URL.revokeObjectURL(img.src);
  };
  img.src = URL.createObjectURL(file);
});

$("cardForm").addEventListener("submit", e => {
  e.preventDefault();
  if (!isAdmin) return;
  const f = e.target;
  const data = { name: f.name.value.trim(), mode: f.mode.value, photo: photoData };
  if (editingId) {
    cards = cards.map(c => c.id === editingId ? { ...c, ...data } : c);
  } else {
    cards.push({ id: Date.now().toString(36), ...data, matches: [] });
  }
  save();
  activeMode = data.mode;
  $("cardDialog").close();
  render();
});

$("cardList").addEventListener("click", e => {
  if (!isAdmin) return;
  const ed = e.target.closest("[data-edit]"), del = e.target.closest("[data-del]");
  const mt = e.target.closest("[data-match]"), un = e.target.closest("[data-undo]");
  if (mt) openMatch(cards.find(c => c.id === mt.dataset.match));
  if (un) {
    const c = cards.find(c => c.id === un.dataset.undo);
    if (c && c.matches.length && confirm("Remover a última partida de " + c.name + "?")) { c.matches.pop(); save(); render(); }
  }
  if (ed) openForm(cards.find(c => c.id === ed.dataset.edit));
  if (del && confirm("Excluir este card?")) {
    cards = cards.filter(c => c.id !== del.dataset.del); save(); render();
  }
});

// ---------- Partidas ----------
let matchCardId = null;
$("matchFields").innerHTML = STATS.map(([k, l]) =>
  `<label>${l}<input type="number" name="${k}" min="0" ${k === "hs" ? 'max="100"' : ""} step="any" value="0"></label>`).join("");
function openMatch(card) {
  matchCardId = card.id;
  $("matchForm").reset();
  $("matchTitle").textContent = "Nova partida — " + card.name + " (" + card.mode + ")";
  $("matchDialog").showModal();
}
$("matchForm").addEventListener("submit", e => {
  e.preventDefault();
  if (!isAdmin) return;
  const c = cards.find(c => c.id === matchCardId);
  const m = {};
  STATS.forEach(([k]) => m[k] = Math.max(0, parseFloat(e.target[k].value) || 0));
  c.matches.push(m);
  save();
  $("matchDialog").close();
  render();
});

$("btnExport").onclick = () => {
  const text = "const DEFAULT_CARDS = " + JSON.stringify(cards, null, 2) + ";";
  const done = () => alert("Dados copiados! Cole no lugar de DEFAULT_CARDS no script.js para todos verem os cards.");
  if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, () => prompt("Copie:", text));
  else prompt("Copie:", text);
};

render();
