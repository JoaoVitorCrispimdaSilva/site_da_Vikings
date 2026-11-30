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
  // { id: "1", name: "João", mode: "4x4", photo: "", k: 10, d: 4, a: 3, dmg: 2500, real: 2100, down: 8, heal: 0, revive: 1, hs: 45 }
];

const STORAGE_KEY = "vks_cards";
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

// ---------- Estado ----------
let cards = load();
let activeMode = "Geral";
let isAdmin = sessionStorage.getItem("vks_admin") === "1";
let editingId = null;
let photoData = "";

function load() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved);
  } catch (e) {}
  return DEFAULT_CARDS.slice();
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
  return Object.values(byName).map(list => {
    const avg = { id: "g-" + list[0].id, name: list[0].name, mode: "Geral", count: list.length,
      photo: (list.find(c => c.photo) || {}).photo || "" };
    STATS.forEach(([key]) => avg[key] = list.reduce((t, c) => t + (+c[key] || 0), 0) / list.length);
    return avg;
  });
}

// ---------- Renderização ----------
function renderTabs() {
  $("tabs").innerHTML = MODES.map(m =>
    `<button class="tab${m === activeMode ? " active" : ""}" data-mode="${m}">${m}</button>`).join("");
}

function cardHTML(c) {
  const general = c.mode === "Geral";
  const photo = c.photo
    ? `<img src="${c.photo}" alt="Foto de ${esc(c.name)}">`
    : `<div class="no-photo">${esc(c.name.charAt(0).toUpperCase())}</div>`;
  const stats = STATS.map(([key, label]) =>
    `<div><span>${label}</span><strong>${fmt(+c[key] || 0)}</strong></div>`).join("");
  const kd = (+c.d) ? (c.k / c.d) : c.k;
  return `
    <article class="player-card">
      <div class="player-photo">${photo}<span class="mode-tag">${c.mode}</span></div>
      <div class="player-body">
        <h4>${esc(c.name)}</h4>
        <small>${general ? `Média de ${c.count} ${c.count === 1 ? "card" : "cards"} · ` : ""}K/D ${fmt(Math.round(kd * 100) / 100)}</small>
        <div class="stat-grid">${stats}</div>
        ${isAdmin && !general ? `<div class="card-admin">
          <button class="btn-sm ghost" data-edit="${c.id}">Editar</button>
          <button class="btn-sm danger" data-del="${c.id}">Excluir</button></div>` : ""}
      </div>
    </article>`;
}

function renderCards() {
  const list = activeMode === "Geral" ? generalCards() : cards.filter(c => c.mode === activeMode);
  $("cardList").innerHTML = list.length
    ? list.map(cardHTML).join("")
    : `<p class="empty">Nenhum card em ${activeMode} ainda.${isAdmin ? " Use “Novo card” para adicionar." : ""}</p>`;
}

function renderAdminUI() {
  $("btnAdd").hidden = !isAdmin;
  $("btnExport").hidden = !isAdmin;
  $("btnLogin").textContent = isAdmin ? "Sair do modo admin" : "Entrar como admin";
}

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
  STATS.forEach(([key]) => f[key].value = card ? card[key] : 0);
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
  STATS.forEach(([key]) => data[key] = Math.max(0, parseFloat(f[key].value) || 0));
  if (editingId) {
    cards = cards.map(c => c.id === editingId ? { ...c, ...data } : c);
  } else {
    cards.push({ id: Date.now().toString(36), ...data });
  }
  save();
  activeMode = data.mode;
  $("cardDialog").close();
  render();
});

$("cardList").addEventListener("click", e => {
  if (!isAdmin) return;
  const ed = e.target.closest("[data-edit]"), del = e.target.closest("[data-del]");
  if (ed) openForm(cards.find(c => c.id === ed.dataset.edit));
  if (del && confirm("Excluir este card?")) {
    cards = cards.filter(c => c.id !== del.dataset.del); save(); render();
  }
});

$("btnExport").onclick = () => {
  const text = "const DEFAULT_CARDS = " + JSON.stringify(cards, null, 2) + ";";
  const done = () => alert("Dados copiados! Cole no lugar de DEFAULT_CARDS no script.js para todos verem os cards.");
  if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, () => prompt("Copie:", text));
  else prompt("Copie:", text);
};

render();
