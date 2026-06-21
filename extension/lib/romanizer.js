// Better YouTube Lyrics - Romanizer Helper

const Romanizer = {
  // Hiragana lookup map (with digraph combinations)
  hiraganaMap: {
    'あ':'a', 'い':'i', 'う':'u', 'え':'e', 'お':'o',
    'か':'ka', 'き':'ki', 'く':'ku', 'け':'ke', 'こ':'ko',
    'さ':'sa', 'し':'shi', 'す':'su', 'せ':'se', 'そ':'so',
    'た':'ta', 'ち':'chi', 'つ':'tsu', 'て':'te', 'と':'to',
    'な':'na', 'に':'ni', 'ぬ':'nu', 'ね':'ne', 'の':'no',
    'は':'ha', 'ひ':'hi', 'ふ':'fu', 'へ':'he', 'ほ':'ho',
    'ま':'ma', 'み':'mi', 'む':'mu', 'め':'me', 'も':'mo',
    'や':'ya', 'ゆ':'yu', 'よ':'yo',
    'ら':'ra', 'り':'ri', 'る':'ru', 'れ':'re', 'ろ':'ro',
    'わ':'wa', 'を':'wo', 'ん':'n',
    'が':'ga', 'ぎ':'gi', 'ぐ':'gu', 'げ':'ge', 'ご':'go',
    'ざ':'za', 'じ':'ji', 'ず':'zu', 'ぜ':'ze', 'ぞ':'zo',
    'だ':'da', 'ぢ':'ji', 'づ':'zu', 'で':'de', 'ど':'do',
    'ば':'ba', 'び':'bi', 'ぶ':'bu', 'べ':'be', 'ぼ':'bo',
    'ぱ':'pa', 'ぴ':'pi', 'ぷ':'pu', 'ぺ':'pe', 'ぽ':'po',
    'きゃ':'kya', 'きゅ':'kyu', 'きょ':'kyo',
    'しゃ':'sha', 'しゅ':'shu', 'しょ':'sho',
    'ちゃ':'cha', 'ちゅ':'chu', 'ちょ':'cho',
    'にゃ':'nya', 'にゅ':'nyu', 'にょ':'nyo',
    'ひゃ':'hya', 'ひゅ':'hyu', 'ひょ':'hyo',
    'みゃ':'mya', 'みゅ':'myu', 'みょ':'myo',
    'りゃ':'rya', 'りゅ':'ryu', 'りょ':'ryo',
    'ぎゃ':'gya', 'ぎゅ':'gyu', 'ぎょ':'gyo',
    'じゃ':'ja', 'じゅ':'ju', 'じょ':'jo',
    'びゃ':'bya', 'びゅ':'byu', 'びょ':'byo',
    'ぴゃ':'pya', 'ぴゅ':'pyu', 'ぴょ':'pyo',
    // Additional katakana/foreign combinations mapped
    'ふぁ':'fa', 'ふぃ':'fi', 'ふぇ':'fe', 'ふぉ':'fo',
    'てぃ':'ti', 'でぃ':'di', 'でゅ':'dyu',
    'うぁ':'wa', 'うぃ':'wi', 'うぇ':'we', 'うぉ':'wo',
    'ヴぁ':'va', 'ヴぃ':'vi', 'ヴ':'vu', 'ヴぇ':'ve', 'ヴぉ':'vo'
  },

  /**
   * Transliterates a Hangeul character to Revised Romanization.
   * @param {string} char 
   * @returns {string}
   */
  romanizeHangeul(char) {
    const choseongTable = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'];
    const jungseongTable = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'];
    const jongseongTable = ['', 'k', 'k', 'ks', 'n', 'nj', 'nh', 't', 'l', 'lg', 'lm', 'lb', 'ls', 'lt', 'lp', 'lh', 'm', 'p', 'bs', 't', 't', 'ng', 't', 'ch', 'k', 't', 'p', 'h'];

    const code = char.charCodeAt(0);
    if (code >= 0xAC00 && code <= 0xD7A3) {
      const offset = code - 0xAC00;
      const jong = offset % 28;
      const jung = Math.floor((offset % (21 * 28)) / 28);
      const cho = Math.floor(offset / (21 * 28));
      
      return choseongTable[cho] + jungseongTable[jung] + jongseongTable[jong];
    }
    return char;
  },

  /**
   * Main entry to romanize a string (contains both Korean Hangeul and Japanese Kana).
   * @param {string} text 
   * @returns {string} Romanized output text
   */
  romanize(text) {
    if (!text) return "";
    
    let result = "";
    let i = 0;
    
    while (i < text.length) {
      const char = text[i];
      const code = char.charCodeAt(0);
      
      // 1. Check Korean Hangeul block
      if (code >= 0xAC00 && code <= 0xD7A3) {
        result += this.romanizeHangeul(char);
        i++;
        continue;
      }
      
      // 2. Check Japanese Hiragana/Katakana block
      let isKana = (code >= 0x3040 && code <= 0x309F) || (code >= 0x30A0 && code <= 0x30FF);
      
      if (isKana) {
        // Convert Katakana to Hiragana (Katakana block starts at 0x30A1, Hiragana at 0x3041)
        let hiraganaChar = char;
        if (code >= 0x30A1 && code <= 0x30F6) {
          hiraganaChar = String.fromCharCode(code - 0x60);
        }
        
        // Peek next character for combination (digraphs)
        let nextChar = text[i + 1];
        if (nextChar) {
          const nextCode = nextChar.charCodeAt(0);
          let nextHiragana = nextChar;
          if (nextCode >= 0x30A1 && nextCode <= 0x30F6) {
            nextHiragana = String.fromCharCode(nextCode - 0x60);
          }
          
          const combo = hiraganaChar + nextHiragana;
          if (this.hiraganaMap[combo]) {
            result += this.hiraganaMap[combo];
            i += 2;
            continue;
          }
        }
        
        // Handle small っ (sokuon) - double the consonant of the next syllable
        if (hiraganaChar === 'っ' || hiraganaChar === 'ヶ' || hiraganaChar === 'ッ') {
          let peekIndex = i + 1;
          while (peekIndex < text.length && text[peekIndex] === ' ') {
            peekIndex++;
          }
          if (peekIndex < text.length) {
            let nextVal = text[peekIndex];
            let nextValCode = nextVal.charCodeAt(0);
            if (nextValCode >= 0x30A1 && nextValCode <= 0x30F6) {
              nextVal = String.fromCharCode(nextValCode - 0x60);
            }
            
            // Check combo with next-next
            let nextNext = text[peekIndex + 1];
            let nextValCombo = nextVal;
            if (nextNext) {
              let nextNextCode = nextNext.charCodeAt(0);
              if (nextNextCode >= 0x30A1 && nextNextCode <= 0x30F6) {
                nextNext = String.fromCharCode(nextNextCode - 0x60);
              }
              if (this.hiraganaMap[nextVal + nextNext]) {
                nextValCombo = nextVal + nextNext;
              }
            }
            
            const nextRomaji = this.hiraganaMap[nextValCombo] || this.hiraganaMap[nextVal] || "";
            if (nextRomaji && nextRomaji[0] && nextRomaji[0].match(/[a-z]/i)) {
              result += nextRomaji[0];
              i++;
              continue;
            }
          }
          result += "'"; // Fallback glottal stop character
          i++;
          continue;
        }
        
        // Extended long vowel mark "ー"
        if (hiraganaChar === 'ー') {
          if (result.length > 0) {
            const last = result[result.length - 1];
            if (['a', 'e', 'i', 'o', 'u'].includes(last)) {
              result += last;
              i++;
              continue;
            }
          }
          result += "-";
          i++;
          continue;
        }
        
        // Look up standard single kana character
        if (this.hiraganaMap[hiraganaChar]) {
          result += this.hiraganaMap[hiraganaChar];
        } else {
          result += char; // Keep original if not mapped
        }
        i++;
      } else {
        // Fallback for English, Kanji, spaces, punctuation
        result += char;
        i++;
      }
    }
    
    return result;
  }
};

// Expose to window/module exports
if (typeof window !== 'undefined') {
  window.Romanizer = Romanizer;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = Romanizer;
}
