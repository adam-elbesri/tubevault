/**
 * TubeVault - popup.js
 * Logique du popup d'extension Firefox.
 */

const STORAGE_KEY = "tubevault_videos";

const els = {
  currentVideo: document.getElementById("current-video"),
  emptyState: document.getElementById("empty-state"),
  thumb: document.getElementById("thumb"),
  timestampBadge: document.getElementById("timestamp-badge"),
  videoTitle: document.getElementById("video-title"),
  videoChannel: document.getElementById("video-channel"),
  videoUrl: document.getElementById("video-url"),
  status: document.getElementById("status"),
  tagInput: document.getElementById("tag-input"),
  addTag: document.getElementById("add-tag"),
  tagsList: document.getElementById("tags-list"),
  note: document.getElementById("note"),
  saveBtn: document.getElementById("save-btn"),
  saveStatus: document.getElementById("save-status"),
  dashboardBtn: document.getElementById("dashboard-btn"),
  openDashboardBtn: document.getElementById("open-dashboard-btn")
};

let currentTags = [];
let currentVideoInfo = null;

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function renderTags() {
  els.tagsList.innerHTML = "";
  currentTags.forEach((tag, index) => {
    const span = document.createElement("span");
    span.className = "tag";
    span.textContent = tag;

    const remove = document.createElement("button");
    remove.className = "tag-remove";
    remove.textContent = "×";
    remove.title = "Supprimer ce tag";
    remove.onclick = (e) => {
      e.stopPropagation();
      currentTags.splice(index, 1);
      renderTags();
    };

    span.appendChild(remove);
    els.tagsList.appendChild(span);
  });
}

els.addTag.addEventListener("click", () => {
  const raw = els.tagInput.value.trim();
  if (!raw) return;
  const tags = raw.split(/[,;]/).map((t) => t.trim()).filter(Boolean);
  tags.forEach((t) => {
    if (!currentTags.includes(t)) {
      currentTags.push(t);
    }
  });
  els.tagInput.value = "";
  renderTags();
});

els.tagInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    els.addTag.click();
  }
});

function sendMessageToTab(tabId, message) {
  return new Promise((resolve) => {
    browser.tabs.sendMessage(tabId, message, (response) => {
      if (browser.runtime.lastError) {
        resolve({
          success: false,
          reason: "content_script_not_loaded"
        });
        return;
      }
      resolve(response);
    });
  });
}

async function findYouTubeTab() {
  const tabs = await browser.tabs.query({ active: true, lastFocusedWindow: true });
  let tab = tabs[0];

  if (!tab || !tab.url || !tab.url.includes("youtube.com")) {
    const allTabs = await browser.tabs.query({});
    tab = allTabs.find((t) => t.url && t.url.includes("youtube.com")) || null;
  }

  return tab;
}

function showEmpty(message) {
  els.currentVideo.style.display = "none";
  els.emptyState.style.display = "block";
  els.emptyState.querySelector("p").textContent = message;
}

function showVideo(info) {
  els.emptyState.style.display = "none";
  els.currentVideo.style.display = "flex";

  els.thumb.src = info.thumbnail;
  els.thumb.onerror = () => {
    els.thumb.src =
      "https://via.placeholder.com/320x180?text=Pas+de+miniature";
  };
  els.timestampBadge.textContent = formatTime(info.timestamp);
  els.videoTitle.textContent = info.title;
  els.videoChannel.textContent = info.channel;
  els.videoUrl.textContent = info.url;
  els.videoUrl.title = info.url;

  currentTags = [];
  renderTags();
  els.note.value = "";
  els.status.value = "to_watch";
  els.saveStatus.textContent = "";
}

async function init() {
  try {
    const tab = await findYouTubeTab();

    if (!tab || !tab.url || !tab.url.includes("youtube.com")) {
      showEmpty(
        "Cette extension fonctionne uniquement sur les pages YouTube."
      );
      return;
    }

    const response = await sendMessageToTab(tab.id, {
      action: "GET_VIDEO_INFO"
    });

    if (!response || !response.success) {
      showEmpty(
        response && response.reason === "not_watch_page"
          ? "Rendez-vous sur une page de lecture YouTube (/watch) pour sauvegarder une vidéo."
          : response && response.reason === "content_script_not_loaded"
          ? "Le script de l'extension n'est pas chargé sur cet onglet. Rechargez la page YouTube."
          : "Impossible de lire les informations de la vidéo."
      );
      return;
    }

    currentVideoInfo = response.data;
    showVideo(currentVideoInfo);

    // Vérifier si la vidéo est déjà sauvegardée (comparaison sur l'ID YouTube uniquement)
    const data = await browser.storage.local.get(STORAGE_KEY);
    const videos = Array.isArray(data[STORAGE_KEY]) ? data[STORAGE_KEY] : [];
    const alreadySaved = videos.some((v) => v.id === currentVideoInfo.id);
    if (alreadySaved) {
      els.saveBtn.disabled = true;
      els.saveBtn.textContent = "Déjà sauvegardé";
      els.saveBtn.classList.add("disabled");
      els.saveStatus.textContent = "Cette vidéo est déjà dans votre TubeVault.";
      els.saveStatus.className = "save-status warn";
    }
  } catch (err) {
    console.error(err);
    showEmpty("Erreur lors de la récupération de la vidéo.");
  }
}

els.saveBtn.addEventListener("click", async () => {
  if (!currentVideoInfo || els.saveBtn.disabled) return;

  const video = {
    id: currentVideoInfo.id,
    title: currentVideoInfo.title,
    channel: currentVideoInfo.channel,
    url: currentVideoInfo.url,
    timestamp: currentVideoInfo.timestamp,
    thumbnail: currentVideoInfo.thumbnail,
    status: els.status.value,
    tags: [...currentTags],
    note: els.note.value.trim(),
    createdAt: Date.now()
  };

  try {
    const data = await browser.storage.local.get(STORAGE_KEY);
    const videos = Array.isArray(data[STORAGE_KEY]) ? data[STORAGE_KEY] : [];

    const exists = videos.some((v) => v.id === video.id);
    if (exists) {
      els.saveStatus.textContent =
        "Cette vidéo (à ce timestamp) est déjà sauvegardée.";
      els.saveStatus.className = "save-status warn";
      return;
    }

    videos.push(video);
    await browser.storage.local.set({ [STORAGE_KEY]: videos });

    els.saveStatus.textContent = "Vidéo sauvegardée !";
    els.saveStatus.className = "save-status success";
    setTimeout(() => {
      els.saveStatus.textContent = "";
    }, 2000);
  } catch (err) {
    console.error(err);
    els.saveStatus.textContent = "Erreur de stockage.";
    els.saveStatus.className = "save-status error";
  }
});

function openDashboard() {
  browser.tabs.create({ url: browser.runtime.getURL("dashboard.html") });
}

els.dashboardBtn.addEventListener("click", openDashboard);
els.openDashboardBtn.addEventListener("click", openDashboard);

init();