// Better YouTube Lyrics - Content Orchestrator

let overlay = null;
let videoEl = null;
let currentVideoId = '';
let lyricsData = null;
let syncProfile = null;

// Initialize the overlay when the content script runs
function initOverlay() {
  if (overlay) return;
  
  const tempOverlay = new LyricsOverlay();
  
  // Load settings
  ExtensionStorage.getSettings().then((settings) => {
    tempOverlay.init(settings);
    
    // Wire up overlay callbacks
    tempOverlay.onLineClick = (lyricTime) => {
      if (videoEl && syncProfile) {
        const targetVideoTime = SyncEngine.getVideoTime(
          lyricTime,
          syncProfile.anchors,
          syncProfile.globalOffsetSeconds
        );
        videoEl.currentTime = Math.max(0, targetVideoTime);
      }
    };
    
    tempOverlay.onNudgeOffset = (delta) => {
      nudgeGlobalOffset(delta);
    };
    
    tempOverlay.onToggleVisibility = (visible) => {
      toggleOverlayVisibility(visible);
    };
    
    tempOverlay.onSettingsChange = (newSettings) => {
      ExtensionStorage.saveSettings(newSettings);
    };

    tempOverlay.onAnchorTrigger = () => {
      triggerAnchorHotkey();
    };

    tempOverlay.onManualSearch = ({ trackName, artistName }) => {
      performManualLyricsSearch(trackName, artistName);
    };

    // Assign to global variable once fully initialized
    overlay = tempOverlay;

    // Run first navigation check
    handleNavigation();
  });
}

// Check if we are on a YouTube watch page
function isWatchPage() {
  return window.location.pathname === '/watch';
}

// Extract video ID from URL
function getVideoId() {
  const params = new URLSearchParams(window.location.search);
  return params.get('v');
}

// Extract title and channel from YouTube DOM
function getTitleAndChannel() {
  // Selectors for YouTube desktop watch page
  const titleEl = document.querySelector('ytd-watch-metadata h1.ytd-watch-metadata') || 
                  document.querySelector('h1.title.ytd-video-primary-info-renderer') ||
                  document.querySelector('ytd-video-primary-info-renderer h1.title') ||
                  document.title;
                  
  const channelEl = document.querySelector('ytd-watch-metadata #owner-name a') ||
                    document.querySelector('ytd-video-owner-renderer #owner-name a') ||
                    document.querySelector('ytd-video-owner-renderer #channel-name a') ||
                    document.querySelector('#upload-info #owner-name a') ||
                    document.querySelector('#owner-name a') ||
                    document.querySelector('#channel-name a');

  const title = (typeof titleEl === 'string') ? titleEl : (titleEl ? titleEl.textContent : "");
  const channel = channelEl ? channelEl.textContent : "";

  return {
    title: title.trim(),
    channel: channel.trim()
  };
}

// Core navigation handler for YouTube SPA
function handleNavigation() {
  if (!isWatchPage()) {
    if (overlay) {
      overlay.setVisible(false);
      if (overlay.isFullscreenMode) {
        overlay.toggleFullscreen(false); // Reset fullscreen on navigation away
      }
    }
    return;
  }

  const videoId = getVideoId();
  if (!videoId) return;

  // If we already loaded this video, just make sure overlay is visible
  if (videoId === currentVideoId) {
    if (overlay && overlay.settings.overlayEnabled) {
      overlay.setVisible(true);
    }
    return;
  }

  currentVideoId = videoId;
  lyricsData = null;
  syncProfile = null;

  if (overlay) {
    if (overlay.settings.overlayEnabled) {
      overlay.setVisible(true);
    }
    overlay.showLoading();
    overlay.updateTrackInfo("Detecting track...", "Waiting for page elements");
    overlay.setCoverArt(""); // Clear previous cover art
  }

  // Poll until video element and metadata are loaded
  let attempts = 0;
  const maxAttempts = 40; // 20 seconds
  const pollInterval = setInterval(() => {
    attempts++;
    videoEl = document.querySelector('video');
    const { title, channel } = getTitleAndChannel();

    // Check if player is ready and title metadata is non-empty
    if (videoEl && videoEl.duration && title) {
      clearInterval(pollInterval);
      initializeVideoLyrics(videoEl, videoId, title, channel || "Unknown Channel");
    } else if (attempts >= maxAttempts) {
      clearInterval(pollInterval);
      if (videoEl) {
        // Fallback with document title if full channel meta is missing
        initializeVideoLyrics(videoEl, videoId, title || document.title, channel || "Unknown Channel");
      } else {
        console.error("Better YouTube Lyrics: Video element not found.");
        if (overlay) overlay.showMessage("Player error", "Could not bind to YouTube video element.");
      }
    }
  }, 500);
}

// Binds listeners and fetches lyrics
async function initializeVideoLyrics(video, videoId, rawTitle, rawChannel) {
  // Parse artist and track name
  const parsed = TitleParser.parse(rawTitle, rawChannel);
  console.log("Parsed YouTube video:", parsed);

  if (overlay) {
    overlay.updateTrackInfo(parsed.trackName, parsed.artistName);
  }

  // Load sync profile from storage
  syncProfile = await ExtensionStorage.getVideoSyncProfile(videoId);
  
  // Save track metadata to the profile so the options page can display the song name and artist
  syncProfile.trackName = parsed.trackName;
  syncProfile.artistName = parsed.artistName;
  ExtensionStorage.saveVideoSyncProfile(syncProfile);
  
  if (overlay) {
    overlay.updateSyncStatus(syncProfile.globalOffsetSeconds, syncProfile.anchors.length);
  }

  // Pre-fetch cover art based on guessed track
  fetchAndApplyCoverArt(parsed.artistName, parsed.trackName);

  // Request background worker to fetch lyrics
  chrome.runtime.sendMessage(
    {
      action: "searchLyrics",
      query: { artistName: parsed.artistName, trackName: parsed.trackName },
      duration: video.duration
    },
    (response) => {
      if (chrome.runtime.lastError) {
        console.error("Messaging error:", chrome.runtime.lastError);
        if (overlay) overlay.showMessage("Connection error", "Failed to communicate with extension background worker.");
        return;
      }

      if (response && response.success && response.data) {
        lyricsData = response.data;
        console.log("Loaded synced lyrics:", lyricsData);
        
        // Save the LRCLIB match ID and canonical names in our sync profile
        syncProfile.lrclibId = lyricsData.lrclibId;
        syncProfile.trackName = lyricsData.trackName;
        syncProfile.artistName = lyricsData.artistName;
        ExtensionStorage.saveVideoSyncProfile(syncProfile);

        if (overlay) {
          overlay.updateLyrics(lyricsData.lines);
          overlay.updateTrackInfo(lyricsData.trackName, lyricsData.artistName);
          
          // Re-fetch cover art using exact canonical matching fields
          fetchAndApplyCoverArt(lyricsData.artistName, lyricsData.trackName);
          
          // Run immediate highlighting update
          updateHighlight();
        }
      } else {
        console.log("No lyrics found in database.");
        if (overlay) {
          overlay.showMessage(
            "Lyrics not found", 
            `Could not find synced lyrics for "${parsed.trackName}" by "${parsed.artistName}".`,
            true // Enable manual search button
          );
        }
      }
    }
  );

  // Bind video element timeupdate event
  video.removeEventListener('timeupdate', updateHighlight);
  video.addEventListener('timeupdate', updateHighlight);
}

// Fetch cover art via background script iTunes search
function fetchAndApplyCoverArt(artist, track) {
  if (!overlay) return;
  
  chrome.runtime.sendMessage(
    { action: "fetchCoverArt", artist, track },
    (response) => {
      if (chrome.runtime.lastError) {
        console.warn("Cover art messaging error:", chrome.runtime.lastError);
        return;
      }
      
      if (response && response.success && response.coverArtUrl) {
        if (overlay) overlay.setCoverArt(response.coverArtUrl);
      } else {
        // Fallback to default icon
        if (overlay) overlay.setCoverArt(chrome.runtime.getURL('icons/icon128.png'));
      }
    }
  );
}

// Executes manual search
function performManualLyricsSearch(trackName, artistName) {
  if (!videoEl || !currentVideoId || !overlay) return;
  
  overlay.showLoading();
  overlay.updateTrackInfo(trackName, artistName);
  
  fetchAndApplyCoverArt(artistName, trackName);

  chrome.runtime.sendMessage(
    {
      action: "searchLyrics",
      query: { artistName, trackName },
      duration: videoEl.duration
    },
    (response) => {
      if (chrome.runtime.lastError) {
        console.error("Manual search messaging error:", chrome.runtime.lastError);
        overlay.showMessage("Connection error", "Failed to communicate with background worker.");
        return;
      }

      if (response && response.success && response.data) {
        lyricsData = response.data;
        
        // Link this manual match in our per-video sync profile
        syncProfile.lrclibId = lyricsData.lrclibId;
        syncProfile.trackName = lyricsData.trackName;
        syncProfile.artistName = lyricsData.artistName;
        ExtensionStorage.saveVideoSyncProfile(syncProfile);

        overlay.updateLyrics(lyricsData.lines);
        overlay.updateTrackInfo(lyricsData.trackName, lyricsData.artistName);
        
        // Fetch artwork for the correct match
        fetchAndApplyCoverArt(lyricsData.artistName, lyricsData.trackName);
        
        updateHighlight();
      } else {
        overlay.showMessage(
          "Lyrics not found",
          `Could not find lyrics for "${trackName}" by "${artistName}".`,
          true
        );
      }
    }
  );
}

// Highlight calculation based on sync algorithm
function updateHighlight() {
  if (!videoEl || !lyricsData || !syncProfile || !overlay || overlay.isSyncMode) return;

  const videoTime = videoEl.currentTime;
  const songTime = SyncEngine.getSongTime(
    videoTime,
    syncProfile.anchors,
    syncProfile.globalOffsetSeconds
  );

  const activeIndex = SyncEngine.getActiveLineIndex(songTime, lyricsData.lines);
  overlay.updateActiveLine(activeIndex);
}

// Nudges the global offset
function nudgeGlobalOffset(delta) {
  if (!syncProfile) return;

  syncProfile.globalOffsetSeconds = parseFloat((syncProfile.globalOffsetSeconds + delta).toFixed(2));
  
  if (overlay) {
    overlay.updateSyncStatus(syncProfile.globalOffsetSeconds, syncProfile.anchors.length);
  }

  ExtensionStorage.saveVideoSyncProfile(syncProfile).then(() => {
    // Force immediate highlight recalculation
    updateHighlight();
  });
}

// Toggles overlay visibility
function toggleOverlayVisibility(visible) {
  const newVisibility = (visible !== undefined) ? visible : (overlay ? !overlay.isVisible : true);
  
  if (overlay) {
    overlay.setVisible(newVisibility);
    overlay.settings.overlayEnabled = newVisibility;
    ExtensionStorage.saveSettings(overlay.settings);
  }
}

// Handles Alt+Shift+A fine synchronization anchor hotkey
function triggerAnchorHotkey() {
  if (!overlay || !videoEl || !lyricsData || !syncProfile) return;

  if (!overlay.isSyncMode) {
    // Enter Sync Mode
    overlay.setSyncMode(true);
  } else {
    // Confirm and drop anchor!
    const selectedIndex = overlay.selectedAnchorLineIndex;
    if (selectedIndex >= 0 && selectedIndex < lyricsData.lines.length) {
      const selectedLine = lyricsData.lines[selectedIndex];
      
      const newAnchor = {
        videoTime: parseFloat(videoEl.currentTime.toFixed(3)),
        lyricTime: selectedLine.time
      };

      // Add new anchor and sort them
      syncProfile.anchors.push(newAnchor);
      syncProfile.anchors.sort((a, b) => a.videoTime - b.videoTime);

      // Save sync profile
      ExtensionStorage.saveVideoSyncProfile(syncProfile).then(() => {
        if (overlay) {
          overlay.updateSyncStatus(syncProfile.globalOffsetSeconds, syncProfile.anchors.length);
          overlay.setSyncMode(false);
        }
        updateHighlight();
      });
    } else {
      overlay.setSyncMode(false);
    }
  }
}

// Global hotkey listener
window.addEventListener('keydown', (e) => {
  // Alt+Shift hotkeys
  if (e.altKey && e.shiftKey) {
    switch (e.key) {
      case 'ArrowUp':
      case 'I': // Alternative for OS conflicts
        e.preventDefault();
        nudgeGlobalOffset(0.25);
        break;
      case 'ArrowDown':
      case 'K': // Alternative for OS conflicts
        e.preventDefault();
        nudgeGlobalOffset(-0.25);
        break;
      case 'A': // Drop anchor / Toggle Sync mode
        e.preventDefault();
        triggerAnchorHotkey();
        break;
      case 'H': // Toggle overlay visibility
        e.preventDefault();
        toggleOverlayVisibility();
        break;
      case 'F': // Toggle Fullscreen/Ambient mode
        e.preventDefault();
        if (overlay) overlay.toggleFullscreen();
        break;
      case 'R': // Toggle Romaji transliteration mode
        e.preventDefault();
        if (overlay) overlay.toggleRomaji();
        break;
    }
  }

  // Trap keyboard inputs when in Sync Mode
  if (overlay && overlay.isSyncMode) {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      e.stopPropagation();
      overlay.nudgeAnchorSelection(-1);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      e.stopPropagation();
      overlay.nudgeAnchorSelection(1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      triggerAnchorHotkey();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      overlay.setSyncMode(false); // cancel
    }
  }
}, true); // useCapture to intercept before YouTube listeners

// Handle YouTube's navigation events (Single Page Application)
window.addEventListener('yt-navigate-finish', () => {
  handleNavigation();
});

// Listen to messages from popup or options
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "updateSettings") {
    if (overlay) {
      overlay.updateSettings(message.settings);
    }
    sendResponse({ success: true });
  } else if (message.action === "resetSync") {
    if (videoEl && currentVideoId) {
      const { title, channel } = getTitleAndChannel();
      initializeVideoLyrics(videoEl, currentVideoId, title, channel);
    }
    sendResponse({ success: true });
  }
  return true;
});

// Run initializer
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => initOverlay());
} else {
  initOverlay();
}
