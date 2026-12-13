/**
 * TubeVault - background.js
 * Service worker : menu contextuel clic droit + stockage direct.
 */

const STORAGE_KEY = "tubevault_videos";

function getVideoIdFromUrl(url) {
  try {
    const urlObj = new URL(url);
    if (urlObj.hostname.includes("youtu.be")) {
      return urlObj.pathname.replace(/^\//, "") || null;
    }
    if (urlObj.hostname.includes("youtube.com") && urlObj.pathname === "/watch") {
      return urlObj.searchParams.get("v") || null;
    }
  } catch (e) {
    return null;
  }
  return null;
}

function extractVideoIdFromSource(sourceUrl) {
  if (!sourceUrl) return null;
  let id = getVideoIdFromUrl(sourceUrl);
  if (id) return id;
  const m = sourceUrl.match(/(?:^|\/vi\/)([a-zA-Z0-9_-]{11})(?:\/|$|\?)/);
  if (m) return m[1];
  return null;
}

browser.contextMenus.create({
  id: "add-to-tubevault",
  title: "Ajouter à TubeVault",
  contexts: ["link", "image"],
  documentUrlPatterns: ["*://*.youtube.com/*"]
});

browser.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== "add-to-tubevault") return;

  const sourceUrl = info.linkUrl || info.srcUrl || info.pageUrl;
  const videoId = extractVideoIdFromSource(sourceUrl);

  if (!videoId) {
    browser.notifications.create({
      type: "basic",
      title: "TubeVault",
      message: "Impossible d'identifier la vidéo."
    });
    return;
  }

  let videoData = null;

  try {
    const response = await browser.tabs.sendMessage(tab.id, {
      action: "GET_VIDEO_BY_ID",
      videoId
    });
    if (response && response.success) {
      videoData = response.data;
    }
  } catch (e) {
    // Content script pas encore chargé ou erreur : on garde les infos partielles
  }

  if (!videoData) {
    videoData = {
      id: videoId,
      title: "Titre inconnu",
      channel: "Chaîne inconnue",
      url: `https://www.youtube.com/watch?v=${videoId}`,
      timestamp: 0,
      thumbnail: `https://img.youtube.com/vi/${videoId}/mqdefault.jpg`
    };
  }

  try {
    const data = await browser.storage.local.get(STORAGE_KEY);
    const videos = Array.isArray(data[STORAGE_KEY]) ? data[STORAGE_KEY] : [];

    const exists = videos.some((v) => v.id === videoData.id);
    if (exists) {
      browser.notifications.create({
        type: "basic",
        title: "TubeVault",
        message: "Déjà dans votre vault."
      });
      return;
    }

    videos.push({
      ...videoData,
      status: "to_watch",
      tags: [],
      note: "",
      createdAt: Date.now()
    });

    await browser.storage.local.set({ [STORAGE_KEY]: videos });

    browser.notifications.create({
      type: "basic",
      title: "TubeVault",
      message: "Ajouté à TubeVault ✔"
    });
  } catch (err) {
    console.error(err);
    browser.notifications.create({
      type: "basic",
      title: "TubeVault",
      message: "Erreur de stockage."
    });
  }
});