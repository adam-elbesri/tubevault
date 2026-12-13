/**
 * TubeVault - content.js
 * Script injecté sur les pages YouTube.
 * Extrait les informations de la vidéo en cours et répond au popup via runtime.onMessage.
 */

(function () {
  const YOUTUBE_THUMBNAIL_BASE = "https://img.youtube.com/vi/";

  /**
   * Extrait l'ID YouTube depuis une URL (watch?v= ou youtu.be/).
   */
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

  function getVideoId() {
    return getVideoIdFromUrl(window.location.href);
  }

  /**
   * Attend l'apparition d'un sélecteur dans le DOM (utile pour le SPA YouTube).
   */
  function waitForSelector(selector, timeout = 2500) {
    return new Promise((resolve) => {
      const el = document.querySelector(selector);
      if (el) {
        resolve(el);
        return;
      }

      const observer = new MutationObserver(() => {
        const found = document.querySelector(selector);
        if (found) {
          observer.disconnect();
          resolve(found);
        }
      });

      observer.observe(document.documentElement, {
        childList: true,
        subtree: true
      });

      setTimeout(() => {
        observer.disconnect();
        resolve(null);
      }, timeout);
    });
  }

  /**
   * Récupère le titre de la vidéo avec gestion du chargement dynamique SPA.
   */
  async function extractTitle() {
    const selectors = [
      "h1.ytd-video-primary-info-renderer yt-formatted-string",
      "h1 yt-formatted-string",
      "yt-formatted-string[class*='style-scope ytd-video-primary-info-renderer']"
    ];

    for (const sel of selectors) {
      const el = await waitForSelector(sel, 800);
      if (el && el.innerText.trim()) {
        return el.innerText.trim();
      }
    }

    // Fallback sur document.title
    const fallback = document.title.replace(/- YouTube$/, "").trim();
    return fallback || "Titre inconnu";
  }

  /**
   * Récupère le nom de la chaîne.
   */
  function extractChannel() {
    const selectors = [
      "#channel-name yt-formatted-string",
      "yt-formatted-string.channel-name",
      "a.yt-simple-endpoint.yt-formatted-string[href*='/channel/']",
      "a.yt-simple-endpoint.yt-formatted-string[href*='/@']"
    ];

    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el && el.innerText.trim()) {
        return el.innerText.trim();
      }
    }
    return "Chaîne inconnue";
  }

  /**
   * Récupère le temps de lecture actuel arrondi (secondes).
   */
  function extractCurrentTime() {
    const video = document.querySelector("video");
    if (video && typeof video.currentTime === "number") {
      return Math.round(video.currentTime);
    }
    return 0;
  }

  /**
   * Recherche une vidéo spécifique par son ID dans le DOM de la page YouTube.
   * Utile pour le clic droit sur une miniature (page d'accueil, résultats, etc.).
   */
  async function findVideoInfoById(videoId) {
    const link = document.querySelector(
      `a[href*="/watch?v=${videoId}"], a[href*="youtu.be/${videoId}"]`
    );
    if (!link) {
      return { success: false, reason: "not_found_on_page" };
    }

    let title =
      link.getAttribute("title") || link.innerText.trim() || "Titre inconnu";
    if (title === videoId || title.includes("youtube.com")) {
      title = "Titre inconnu";
    }

    let channel = "Chaîne inconnue";
    const container = link.closest(
      "ytd-video-renderer, ytd-grid-video-renderer, ytd-compact-video-renderer, ytd-reel-shelf-renderer"
    );
    if (container) {
      const chEl = container.querySelector(
        "#channel-name yt-formatted-string, .ytd-channel-name, yt-formatted-string[class*='channel']"
      );
      if (chEl && chEl.innerText.trim()) {
        channel = chEl.innerText.trim();
      }
    }

    return {
      success: true,
      data: {
        id: videoId,
        title,
        channel,
        url: `https://www.youtube.com/watch?v=${videoId}`,
        timestamp: 0,
        thumbnail: `https://img.youtube.com/vi/${videoId}/mqdefault.jpg`
      }
    };
  }

  /**
   * Point d'entrée d'extraction.
   */
  async function extractVideoInfo() {
    if (window.location.pathname !== "/watch") {
      return { success: false, reason: "not_watch_page" };
    }

    const videoId = getVideoId();
    if (!videoId) {
      return { success: false, reason: "no_video_id" };
    }

    const title = await extractTitle();
    const channel = extractChannel();
    const timestamp = extractCurrentTime();
    const url = window.location.href;

    return {
      success: true,
      data: {
        id: videoId,
        title,
        channel,
        url,
        timestamp,
        thumbnail: `${YOUTUBE_THUMBNAIL_BASE}${videoId}/mqdefault.jpg`
      }
    };
  }

  browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === "GET_VIDEO_BY_ID") {
      (async () => {
        try {
          const result = await findVideoInfoById(message.videoId);
          sendResponse(result);
        } catch (err) {
          sendResponse({
            success: false,
            reason: err.message || "unknown_error"
          });
        }
      })();
      return true;
    }

    if (message.action !== "GET_VIDEO_INFO") {
      return;
    }

    (async () => {
      try {
        const result = await extractVideoInfo();
        sendResponse(result);
      } catch (err) {
        sendResponse({
          success: false,
          reason: err.message || "unknown_error"
        });
      }
    })();

    return true; // garde le canal ouvert pour l'envoi asynchrone
  });
})();