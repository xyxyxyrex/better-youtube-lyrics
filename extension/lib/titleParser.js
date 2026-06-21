// Better YouTube Lyrics - Title & Channel Parser

// Helper function to find the Longest Common Substring length
function getLCSLength(s1, s2) {
  const m = s1.length;
  const n = s2.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  let max = 0;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (s1[i - 1] === s2[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
        max = Math.max(max, dp[i][j]);
      } else {
        dp[i][j] = 0;
      }
    }
  }
  return max;
}

// Helper function to check if channel name matches a candidate artist name
function areSimilar(a, b) {
  if (!a || !b) return false;
  const aClean = a.toLowerCase().trim();
  const bClean = b.toLowerCase().trim();
  
  if (aClean === bClean || aClean.includes(bClean) || bClean.includes(aClean)) {
    return true;
  }

  // Try to load Romanizer for cross-lingual comparisons
  let rom = null;
  if (typeof window !== 'undefined' && window.Romanizer) {
    rom = window.Romanizer;
  } else if (typeof require !== 'undefined') {
    try {
      rom = require('./romanizer.js');
    } catch (e) {
      // Ignore
    }
  }

  if (rom) {
    try {
      const aRom = rom.romanize(aClean).toLowerCase().replace(/[^a-z0-9]/g, "");
      const bRom = rom.romanize(bClean).toLowerCase().replace(/[^a-z0-9]/g, "");
      
      if (aRom && bRom) {
        if (aRom === bRom || aRom.includes(bRom) || bRom.includes(aRom)) {
          return true;
        }

        // Check LCS length for partial/phonetic matching (e.g. sakanaction vs sakanakushon)
        const lcs = getLCSLength(aRom, bRom);
        const minLen = Math.min(aRom.length, bRom.length);
        if (minLen >= 4 && lcs >= Math.max(4, minLen * 0.5)) {
          return true;
        }
      }
    } catch (e) {
      // Ignore any errors in Romanizer execution
    }
  }

  // Word-level fallback
  const aWords = aClean.split(/[^a-z0-9]/).filter(w => w.length > 3);
  const bWords = bClean.split(/[^a-z0-9]/).filter(w => w.length > 3);
  for (const wA of aWords) {
    for (const wB of bWords) {
      if (wA === wB || wA.includes(wB) || wB.includes(wA)) {
        return true;
      }
    }
  }

  return false;
}

const TitleParser = {
  /**
   * Cleans the YouTube channel name to get a cleaner Artist name.
   * @param {string} channelName 
   * @returns {string} Cleaned artist name
   */
  cleanChannel(channelName) {
    if (!channelName) return "";
    let artist = channelName.trim();
    
    // Remove " - Topic" (YouTube auto-generated music channels)
    artist = artist.replace(/\s*-\s*Topic$/i, "");
    
    // Remove "VEVO" suffixes (e.g. "EdSheeranVEVO" or "Ed Sheeran VEVO")
    artist = artist.replace(/\s*VEVO$/i, "");
    artist = artist.replace(/VEVO$/i, "");
    
    // Remove "Official" suffix if it's there
    artist = artist.replace(/\s+Official$/i, "");

    return artist.trim();
  },

  /**
   * Cleans the YouTube video title by removing brackets, official tags, etc.
   * @param {string} title 
   * @returns {string} Cleaned title
   */
  cleanTitle(title) {
    if (!title) return "";
    let clean = title.trim();

    // Replace full-width/ideographic space with standard space
    clean = clean.replace(/\u3000/g, " ");

    // Normalize full-width Japanese/Chinese brackets to half-width standard brackets
    clean = clean.replace(/（/g, '(').replace(/）/g, ')')
                 .replace(/[［【〔]/g, '[')
                 .replace(/[］】〕]/g, ']');

    // Remove any brackets/parentheses containing noise keywords (like video, audio, lyrics, hd, 4k, mv, etc.)
    const bracketPattern = /[([][^)\]]*(?:video|audio|lyric|hd|1080p|4k|official|mv|remastered|live|visualizer)[^)\]]*[)\]]/gi;
    clean = clean.replace(bracketPattern, "");

    // Remove standalone noise terms (not in brackets)
    clean = clean.replace(/(?:\s+|^)official\s*(?:music\s*)?video\b/gi, "");
    clean = clean.replace(/(?:\s+|^)lyric\s*video\b/gi, "");
    clean = clean.replace(/(?:\s+|^)official\s*audio\b/gi, "");

    // Strip common trailing noise suffixes (e.g. " - Music Video", " - MV", " - Lyrics")
    // Supporting standard and full-width dashes/tildes: - | – — ― 〜 〰 － ～ ~
    const trailingNoise = [
      /\s*[-|–—―〜〰－～~]?\s*(?:official\s*)?(?:music\s*)?video\s*[-|–—―〜〰－～~]?\s*$/gi,
      /\s*[-|–—―〜〰－～~]?\s*(?:official\s*)?audio\s*[-|–—―〜〰－～~]?\s*$/gi,
      /\s*[-|–—―〜〰－～~]?\s*mv\s*[-|–—―〜〰－～~]?\s*$/gi,
      /\s*[-|–—―〜〰－～~]?\s*pv\s*[-|–—―〜〰－～~]?\s*$/gi,
      /\s*[-|–—―〜〰－～~]?\s*visualizer\s*[-|–—―〜〰－～~]?\s*$/gi,
      /\s*[-|–—―〜〰－～~]?\s*lyrics?\s*[-|–—―〜〰－～~]?\s*$/gi
    ];
    for (const pattern of trailingNoise) {
      clean = clean.replace(pattern, "");
    }

    // Clean up empty parentheses/brackets that might remain
    clean = clean.replace(/\(\s*\)/g, "");
    clean = clean.replace(/\[\s*\]/g, "");

    // Clean up double quotes
    clean = clean.replace(/^"|"$/g, "");
    clean = clean.replace(/^'|'$/g, "");
    
    return clean.replace(/\s+/g, " ").trim();
  },

  /**
   * Parses the title and channel name into an artist and track guess.
   * @param {string} title - The video title
   * @param {string} channelName - The channel name
   * @returns {{artistName: string, trackName: string}}
   */
  parse(title, channelName) {
    const rawTitle = title || "";
    const cleanChannel = this.cleanChannel(channelName || "");
    const cleanTitle = this.cleanTitle(rawTitle);

    // Common splitters: " - ", " | ", " ~ ", " – " (en dash), " —" (em dash), " / ", " \ "
    // Supporting standard and full-width/Japanese dividers
    const splitters = [
      /\s*-\s*/,
      /\s*\|\s*/,
      /\s*~\s*/,
      /\s*–\s*/,
      /\s*—\s*/,
      /\s*－\s*/,
      /\s*～\s*/,
      /\s*〜\s*/,
      /\s*\/\s*/,
      /\s*\\\s*/,
      /\s*／\s*/
    ];

    let parts = null;
    for (const splitter of splitters) {
      if (splitter.test(cleanTitle)) {
        // Split by the first occurrence of the splitter
        const idx = cleanTitle.search(splitter);
        const match = cleanTitle.match(splitter);
        const part1 = cleanTitle.substring(0, idx).trim();
        const part2 = cleanTitle.substring(idx + match[0].length).trim();
        parts = [part1, part2];
        break;
      }
    }

    if (parts) {
      let partA = parts[0];
      let partB = parts[1];

      // Standard split is usually: Artist - Track
      // But sometimes it is: Track - Artist. 
      // We can use the cleanChannel name to resolve this!
      if (areSimilar(cleanChannel, partB)) {
        return {
          artistName: this.cleanTitle(partB), // clean any remaining noise
          trackName: this.cleanTitle(partA)
        };
      }

      // Default: Part A is Artist, Part B is Track
      return {
        artistName: this.cleanTitle(partA),
        trackName: this.cleanTitle(partB)
      };
    }

    // No separator split found in the title (e.g. Title is just "Shape of You")
    // We assume the clean channel name is the Artist, and the clean title is the Track.
    return {
      artistName: cleanChannel || "Unknown Artist",
      trackName: cleanTitle || "Unknown Track"
    };
  }
};

// Expose to window namespace if in extension, or module.exports if testing in Node
if (typeof window !== 'undefined') {
  window.TitleParser = TitleParser;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = TitleParser;
}

