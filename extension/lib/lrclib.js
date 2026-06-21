// Better YouTube Lyrics - LRCLIB API Wrapper

const LrcLib = {
  API_BASE: "https://lrclib.net/api",

  /**
   * Parses standard LRC text format into an array of LyricLine objects.
   * @param {string} lrcText 
   * @returns {Array<{time: number, text: string}>}
   */
  parseLrc(lrcText) {
    if (!lrcText) return [];
    
    const lines = lrcText.split(/\r?\n/);
    const lyricLines = [];
    
    // Regex matches tags like [00:12.34] or [01:05.4] or [00:12]
    // Group 1: minutes, Group 2: seconds (including decimals)
    const timeRegex = /\[(\d+):(\d+(?:\.\d+)?)\]/g;

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;

      // Extract all timestamps from the line (LRC can have multiple timestamps in one line)
      let match;
      const timestamps = [];
      
      // Reset regex index
      timeRegex.lastIndex = 0;
      while ((match = timeRegex.exec(trimmed)) !== null) {
        const minutes = parseInt(match[1], 10);
        const seconds = parseFloat(match[2]);
        const timeInSeconds = minutes * 60 + seconds;
        timestamps.push(timeInSeconds);
      }

      if (timestamps.length > 0) {
        // Strip all timestamps from the line to get the raw lyrics text
        const text = trimmed.replace(timeRegex, "").trim();
        
        for (const time of timestamps) {
          lyricLines.push({
            time: parseFloat(time.toFixed(3)),
            text: text
          });
        }
      }
    }

    // Sort lyrics by time (essential if there were multiple timestamps per line or out of order)
    return lyricLines.sort((a, b) => a.time - b.time);
  },

  /**
   * Search LRCLIB for a track and return the best matching synced lyrics.
   * @param {{artistName: string, trackName: string}} query 
   * @param {number} [duration] - YouTube video duration in seconds (optional sanity filter)
   * @returns {Promise<Object|null>} A SyncedTrack object or null
   */
  async searchLrcLib({ artistName, trackName }, duration) {
    if (!trackName) return null;

    // We try specific track/artist query params first
    let url = `${this.API_BASE}/search?track_name=${encodeURIComponent(trackName)}`;
    if (artistName && artistName !== "Unknown Artist") {
      url += `&artist_name=${encodeURIComponent(artistName)}`;
    }

    try {
      console.log(`Fetching LRCLIB URL: ${url}`);
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'BetterYouTubeLyricsChromeExtension/1.0.0 (https://github.com/better-youtube-lyrics)'
        }
      });

      if (!response.ok) {
        throw new Error(`LRCLIB returned status ${response.status}`);
      }

      const results = await response.json();
      if (!results || results.length === 0) {
        // Fallback: If no results, try a broader search using general query parameter q
        const broaderUrl = `${this.API_BASE}/search?q=${encodeURIComponent(`${artistName || ""} ${trackName}`.trim())}`;
        console.log(`Broad fallback fetch: ${broaderUrl}`);
        const fallbackRes = await fetch(broaderUrl, {
          headers: {
            'User-Agent': 'BetterYouTubeLyricsChromeExtension/1.0.0 (https://github.com/better-youtube-lyrics)'
          }
        });
        if (fallbackRes.ok) {
          const fallbackResults = await fallbackRes.json();
          if (fallbackResults && fallbackResults.length > 0) {
            return this.selectBestResult(fallbackResults, duration);
          }
        }
        return null;
      }

      return this.selectBestResult(results, duration);
    } catch (error) {
      console.error("Error searching LRCLIB:", error);
      throw error;
    }
  },

  /**
   * Selects the best result from the list of candidates, prioritizing:
   * 1. Has synced lyrics
   * 2. Closest duration match (if video duration is provided)
   * @param {Array<Object>} results 
   * @param {number} [videoDuration] 
   * @returns {Object|null}
   */
  selectBestResult(results, videoDuration) {
    // Filter candidates that have synced lyrics
    const syncedCandidates = results.filter(r => r.syncedLyrics && r.syncedLyrics.trim().length > 0);
    
    const pool = syncedCandidates.length > 0 ? syncedCandidates : results;

    if (pool.length === 0) return null;

    if (!videoDuration) {
      // If no video duration to filter by, return the first one (usually the most relevant from LRCLIB)
      return this.formatTrackResult(pool[0]);
    }

    // Find the one closest to the video duration
    let best = pool[0];
    let minDiff = Math.abs(best.duration - videoDuration);

    for (let i = 1; i < pool.length; i++) {
      const diff = Math.abs(pool[i].duration - videoDuration);
      if (diff < minDiff) {
        minDiff = diff;
        best = pool[i];
      }
    }

    // If the closest duration differs by more than 120 seconds, and we have a result that matches better,
    // we should be careful, but we still return it since it's our best guess.
    return this.formatTrackResult(best);
  },

  /**
   * Formats the LRCLIB response item into the standard SyncedTrack structure.
   * @param {Object} item 
   * @returns {Object}
   */
  formatTrackResult(item) {
    return {
      lrclibId: item.id,
      trackName: item.trackName,
      artistName: item.artistName,
      albumName: item.albumName || "",
      duration: item.duration,
      lines: this.parseLrc(item.syncedLyrics || item.plainLyrics || "")
    };
  }
};

// Expose to window namespace if in extension, or module.exports if testing in Node
if (typeof window !== 'undefined') {
  window.LrcLib = LrcLib;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = LrcLib;
}
// For background script importScripts compatibility
if (typeof searchLrcLib === 'undefined' && typeof self !== 'undefined') {
  self.searchLrcLib = (query, duration) => LrcLib.searchLrcLib(query, duration);
}
