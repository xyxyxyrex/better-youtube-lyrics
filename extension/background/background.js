// Better YouTube Lyrics - Background Service Worker

console.log("Better YouTube Lyrics background worker initialized.");

// Import external API utilities
try {
  importScripts('/lib/lrclib.js', '/lib/musicbrainz.js');
} catch (e) {
  console.error("Failed to import background scripts: ", e);
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log("Background received message:", message);

  if (message.action === "ping") {
    sendResponse({ status: "ok" });
    return true;
  }

  if (message.action === "searchLyrics") {
    // Phase 3 implementation will handle this
    if (typeof searchLrcLib === "function") {
      searchLrcLib(message.query, message.duration)
        .then(data => sendResponse({ success: true, data }))
        .catch(err => sendResponse({ success: false, error: err.message }));
    } else {
      sendResponse({ success: false, error: "searchLrcLib not loaded" });
    }
    return true; // Keep message channel open for async response
  }

  if (message.action === "fetchDuration") {
    // MusicBrainz duration check
    if (typeof fetchMusicBrainzDuration === "function") {
      fetchMusicBrainzDuration(message.artist, message.track)
        .then(duration => sendResponse({ success: true, duration }))
        .catch(err => sendResponse({ success: false, error: err.message }));
    } else {
      sendResponse({ success: false, error: "fetchMusicBrainzDuration not loaded" });
    }
    return true;
  }

  if (message.action === "fetchCoverArt") {
    const { artist, track } = message;
    const term = `${artist || ""} ${track || ""}`.trim();
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=song&limit=1`;
    
    fetch(url)
      .then(res => {
        if (!res.ok) throw new Error("iTunes search failed");
        return res.json();
      })
      .then(data => {
        if (data && data.results && data.results.length > 0) {
          const trackInfo = data.results[0];
          let artworkUrl = trackInfo.artworkUrl100 || "";
          if (artworkUrl) {
            // Upgrade artwork to 800x800 resolution
            artworkUrl = artworkUrl.replace("100x100bb", "800x800bb");
          }
          sendResponse({ success: true, coverArtUrl: artworkUrl });
        } else {
          sendResponse({ success: true, coverArtUrl: null });
        }
      })
      .catch(err => {
        console.error("Error fetching cover art:", err);
        sendResponse({ success: false, error: err.message });
      });
    return true;
  }

  if (message.action === "transliterate") {
    const { text, lang } = message;
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${lang || 'auto'}&tl=en&dt=rm&q=${encodeURIComponent(text)}`;
    
    fetch(url)
      .then(res => {
        if (!res.ok) throw new Error("Google Translate request failed");
        return res.json();
      })
      .then(data => {
        if (data && data[0]) {
          const rawTranslit = data[0].map(chunk => chunk[3] || chunk[1] || "").join("");
          sendResponse({ success: true, transliteration: rawTranslit });
        } else {
          sendResponse({ success: false, error: "Invalid API response format" });
        }
      })
      .catch(err => {
        console.error("Transliteration fetch error:", err);
        sendResponse({ success: false, error: err.message });
      });
    return true;
  }
});
