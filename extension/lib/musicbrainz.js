// Better YouTube Lyrics - MusicBrainz API Wrapper

const MusicBrainz = {
  API_BASE: "https://musicbrainz.org/ws/2",

  /**
   * Search MusicBrainz for a recording and return its canonical duration in seconds.
   * @param {string} artist - The artist name
   * @param {string} track - The song/track name
   * @returns {Promise<number|null>} Duration in seconds, or null if not found
   */
  async fetchMusicBrainzDuration(artist, track) {
    if (!track) return null;
    
    // Construct search query
    // E.g., recording:"shape of you" AND artist:"ed sheeran"
    let query = `recording:"${track.replace(/"/g, '')}"`;
    if (artist && artist !== "Unknown Artist") {
      query += ` AND artist:"${artist.replace(/"/g, '')}"`;
    }

    const url = `${this.API_BASE}/recording?query=${encodeURIComponent(query)}&fmt=json`;

    try {
      console.log(`Fetching MusicBrainz: ${url}`);
      const response = await fetch(url, {
        headers: {
          // MusicBrainz requires a descriptive User-Agent
          'User-Agent': 'BetterYouTubeLyricsChromeExtension/1.0.0 (https://github.com/better-youtube-lyrics)'
        }
      });

      if (!response.ok) {
        throw new Error(`MusicBrainz API returned status ${response.status}`);
      }

      const data = await response.json();
      if (data && data.recordings && data.recordings.length > 0) {
        // Find the first recording that has a valid length
        for (const recording of data.recordings) {
          if (recording.length) {
            // length is in milliseconds, convert to seconds
            return recording.length / 1000;
          }
        }
      }
      return null;
    } catch (error) {
      console.error("Error fetching from MusicBrainz:", error);
      return null;
    }
  }
};

// Expose to window namespace if in extension, or module.exports if testing in Node
if (typeof window !== 'undefined') {
  window.MusicBrainz = MusicBrainz;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = MusicBrainz;
}
// For background script importScripts compatibility
if (typeof fetchMusicBrainzDuration === 'undefined' && typeof self !== 'undefined') {
  self.fetchMusicBrainzDuration = (artist, track) => MusicBrainz.fetchMusicBrainzDuration(artist, track);
}
