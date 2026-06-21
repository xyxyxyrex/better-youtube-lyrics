// Better YouTube Lyrics - Sync Engine

const SyncEngine = {
  /**
   * Translates the current video time to song time based on manual sync anchors and a global offset.
   * Uses a step-function model (anchors represent discrete sync correction points).
   * 
   * @param {number} videoTime - Current video.currentTime in seconds
   * @param {Array<{videoTime: number, lyricTime: number}>} anchors - Sorted list of sync anchors
   * @param {number} globalOffsetSeconds - Coarse offset (starts late delay) in seconds
   * @returns {number} The calculated song time in seconds
   */
  getSongTime(videoTime, anchors, globalOffsetSeconds) {
    if (!anchors || anchors.length === 0) {
      return videoTime - globalOffsetSeconds;
    }

    // Find the latest anchor whose videoTime has already passed
    let applicable = null;
    for (const a of anchors) {
      if (a.videoTime <= videoTime) {
        applicable = a;
      } else {
        break; // Anchors are sorted by videoTime
      }
    }

    if (!applicable) {
      // Before any anchor: fall back to the coarse global offset
      return videoTime - globalOffsetSeconds;
    }

    const offset = applicable.videoTime - applicable.lyricTime;
    return videoTime - offset;
  },

  /**
   * Find the active lyric line index for a given song time.
   * 
   * @param {number} songTime - Current song time in seconds
   * @param {Array<{time: number, text: string}>} lines - Synced lyric lines sorted by time
   * @returns {number} Index of the active lyric line, or -1 if before the first line
   */
  getActiveLineIndex(songTime, lines) {
    if (!lines || lines.length === 0) return -1;
    
    let idx = -1;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].time <= songTime) {
        idx = i;
      } else {
        break; // lines are sorted by time
      }
    }
    return idx;
  },

  /**
   * Inverse of getSongTime: translates a song time (lyric time) back to video time.
   * Used for seeking to a line when clicked.
   * 
   * @param {number} lyricTime - The lyric timestamp to seek to
   * @param {Array<{videoTime: number, lyricTime: number}>} anchors - Sorted list of sync anchors
   * @param {number} globalOffsetSeconds - Coarse offset in seconds
   * @returns {number} The calculated video time in seconds
   */
  getVideoTime(lyricTime, anchors, globalOffsetSeconds) {
    if (!anchors || anchors.length === 0) {
      return lyricTime + globalOffsetSeconds;
    }

    // Find the latest anchor whose lyricTime is <= lyricTime
    let applicable = null;
    for (const a of anchors) {
      if (a.lyricTime <= lyricTime) {
        applicable = a;
      } else {
        break;
      }
    }

    if (!applicable) {
      // Before any anchor: fall back to global offset
      return lyricTime + globalOffsetSeconds;
    }

    const offset = applicable.videoTime - applicable.lyricTime;
    return lyricTime + offset;
  }
};

// Expose to window namespace if in extension, or module.exports if testing in Node
if (typeof window !== 'undefined') {
  window.SyncEngine = SyncEngine;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = SyncEngine;
}
