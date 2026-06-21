// Better YouTube Lyrics - Storage Wrapper

const ExtensionStorage = {
  // Key prefixes
  PROFILE_PREFIX: "syncProfile:",
  LYRICS_CACHE_PREFIX: "lyricsCache:",
  SETTINGS_KEY: "lyricsSettings",

  /**
   * Get the sync profile for a specific YouTube video ID.
   * @param {string} videoId 
   * @returns {Promise<Object>}
   */
  getVideoSyncProfile(videoId) {
    return new Promise((resolve) => {
      if (!chrome.storage || !chrome.storage.local) {
        resolve(this.getDefaultProfile(videoId));
        return;
      }

      const key = this.PROFILE_PREFIX + videoId;
      chrome.storage.local.get([key], (result) => {
        if (result && result[key]) {
          resolve(result[key]);
        } else {
          resolve(this.getDefaultProfile(videoId));
        }
      });
    });
  },

  /**
   * Save a sync profile.
   * @param {Object} profile 
   * @returns {Promise<void>}
   */
  saveVideoSyncProfile(profile) {
    return new Promise((resolve) => {
      if (!chrome.storage || !chrome.storage.local) {
        resolve();
        return;
      }

      const key = this.PROFILE_PREFIX + profile.videoId;
      profile.lastUpdated = Date.now();
      
      // Keep anchors sorted by videoTime
      if (profile.anchors) {
        profile.anchors.sort((a, b) => a.videoTime - b.videoTime);
      }

      chrome.storage.local.set({ [key]: profile }, () => {
        resolve();
      });
    });
  },

  /**
   * Clear sync profile for a specific video.
   * @param {string} videoId 
   * @returns {Promise<void>}
   */
  clearVideoSyncProfile(videoId) {
    return new Promise((resolve) => {
      if (!chrome.storage || !chrome.storage.local) {
        resolve();
        return;
      }
      const key = this.PROFILE_PREFIX + videoId;
      chrome.storage.local.remove([key], () => {
        resolve();
      });
    });
  },

  /**
   * Retrieve all saved sync profiles.
   * @returns {Promise<Array<Object>>}
   */
  getAllSyncProfiles() {
    return new Promise((resolve) => {
      if (!chrome.storage || !chrome.storage.local) {
        resolve([]);
        return;
      }

      chrome.storage.local.get(null, (items) => {
        const profiles = [];
        for (const [key, value] of Object.entries(items)) {
          if (key.startsWith(this.PROFILE_PREFIX)) {
            profiles.push(value);
          }
        }
        resolve(profiles);
      });
    });
  },

  /**
   * Get the global extension settings.
   * @returns {Promise<Object>}
   */
  getSettings() {
    return new Promise((resolve) => {
      const defaultSettings = {
        fontSize: 20,
        opacity: 0.9,
        backgroundBlur: 12,
        panelPosition: null, // { x, y } offset from default position
        panelWidth: 380,     // default width in px
        panelHeight: 450,    // default height in px
        overlayEnabled: true,
        theme: 'glass'       // 'dark', 'light', 'glass'
      };

      if (!chrome.storage || !chrome.storage.local) {
        resolve(defaultSettings);
        return;
      }

      chrome.storage.local.get([this.SETTINGS_KEY], (result) => {
        if (result && result[this.SETTINGS_KEY]) {
          resolve({ ...defaultSettings, ...result[this.SETTINGS_KEY] });
        } else {
          resolve(defaultSettings);
        }
      });
    });
  },

  /**
   * Save global extension settings.
   * @param {Object} settings 
   * @returns {Promise<void>}
   */
  saveSettings(settings) {
    return new Promise((resolve) => {
      if (!chrome.storage || !chrome.storage.local) {
        resolve();
        return;
      }
      chrome.storage.local.set({ [this.SETTINGS_KEY]: settings }, () => {
        resolve();
      });
    });
  },

  /**
   * Clear all stored data.
   * @returns {Promise<void>}
   */
  clearAllData() {
    return new Promise((resolve) => {
      if (!chrome.storage || !chrome.storage.local) {
        resolve();
        return;
      }
      chrome.storage.local.clear(() => {
        resolve();
      });
    });
  },

  /**
   * Helper to generate a default profile for a video.
   * @param {string} videoId 
   * @returns {Object}
   */
  getDefaultProfile(videoId) {
    return {
      videoId: videoId,
      lrclibId: null,
      globalOffsetSeconds: 0,
      anchors: [],
      lastUpdated: Date.now()
    };
  }
};

// Expose to window namespace if in extension, or module.exports if testing in Node
if (typeof window !== 'undefined') {
  window.ExtensionStorage = ExtensionStorage;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = ExtensionStorage;
}
