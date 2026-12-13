/**
 * TubeVault - dashboard.js
 * Tableau de bord des vidéos sauvegardées.
 */

const STORAGE_KEY = "tubevault_videos";

const els = {
  grid: document.getElementById("grid"),
  empty: document.getElementById("empty"),
  search: document.getElementById("search"),
  filterStatus: document.getElementById("filter-status"),
  closeDashboard: document.getElementById("close-dashboard")
};

let videos = [];

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function formatDate(ts) {
  return new Date(ts).toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function statusLabel(status) {
  return status === "to_rewatch" ? "À revoir / Référence" : "À voir";
}

function escapeHtml(text) {
  if (!text) return "";
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

async function load() {
  const data = await browser.storage.local.get(STORAGE_KEY);
  videos = Array.isArray(data[STORAGE_KEY]) ? data[STORAGE_KEY] : [];
  videos.sort((a, b) => b.createdAt - a.createdAt);
  render();
}

function render() {
  const q = els.search.value.toLowerCase();
  const status = els.filterStatus.value;

  const filtered = videos.filter((v) => {
    const matchText =
      v.title.toLowerCase().includes(q) ||
      v.channel.toLowerCase().includes(q) ||
      v.tags.some((t) => t.toLowerCase().includes(q)) ||
      v.note.toLowerCase().includes(q);
    const matchStatus = status === "all" || v.status === status;
    return matchText && matchStatus;
  });

  els.grid.innerHTML = "";

  if (filtered.length === 0) {
    els.grid.style.display = "none";
    els.empty.style.display = "block";
    return;
  }

  els.grid.style.display = "grid";
  els.empty.style.display = "none";

  filtered.forEach((v) => {
    const card = document.createElement("article");
    card.className = "card";

    const tagsHtml = v.tags.map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join("");
    const noteHtml = v.note ? `<p class="note">${escapeHtml(v.note)}</p>` : "";

    card.innerHTML = `
      <div class="thumb-wrap">
        <img
          src="${escapeHtml(v.thumbnail)}"
          class="thumb"
          alt=""
          loading="lazy"
          onerror="this.src='https://via.placeholder.com/320x180?text=IMG'"
        >
        <div class="time-badge">${formatTime(v.timestamp)}</div>
        <a href="${escapeHtml(v.url)}" class="open-link" target="_blank" rel="noopener" title="Ouvrir sur YouTube">Ouvrir</a>
      </div>
      <div class="card-body">
        <div class="status-chip status-${v.status}">${statusLabel(v.status)}</div>
        <h3 class="title" title="${escapeHtml(v.title)}">${escapeHtml(v.title)}</h3>
        <p class="channel">${escapeHtml(v.channel)}</p>
        <div class="tags">${tagsHtml}</div>
        ${noteHtml}
        <div class="card-meta">
          <span class="date">${formatDate(v.createdAt)}</span>
          <button class="btn-delete" data-id="${escapeHtml(v.id)}" data-ts="${escapeHtml(v.timestamp)}" title="Supprimer">×</button>
        </div>
      </div>
    `;

    const btnDelete = card.querySelector(".btn-delete");
    btnDelete.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      removeVideo(v.id, v.timestamp);
    });

    els.grid.appendChild(card);
  });
}

async function removeVideo(id, timestamp) {
  if (!confirm("Supprimer cette vidéo de TubeVault ?")) {
    return;
  }

  videos = videos.filter((v) => !(v.id === id && v.timestamp === timestamp));
  await browser.storage.local.set({ [STORAGE_KEY]: videos });
  render();
}

els.search.addEventListener("input", render);
els.filterStatus.addEventListener("change", render);
els.closeDashboard.addEventListener("click", () => {
  window.close();
});

load();