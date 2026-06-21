// Better YouTube Lyrics - Unit Tests

// (describe, it, expect are injected globally by Vitest because globals: true is set)

// Load the modules under test
const TitleParser = require('../extension/lib/titleParser.js');
const SyncEngine = require('../extension/lib/syncEngine.js');
const LrcLib = require('../extension/lib/lrclib.js');
const Romanizer = require('../extension/lib/romanizer.js');

describe('TitleParser', () => {
  it('should clean channel names correctly', () => {
    expect(TitleParser.cleanChannel('Ed Sheeran - Topic')).toBe('Ed Sheeran');
    expect(TitleParser.cleanChannel('ColdplayVEVO')).toBe('Coldplay');
    expect(TitleParser.cleanChannel('Taylor Swift VEVO')).toBe('Taylor Swift');
    expect(TitleParser.cleanChannel('Alan Walker Official')).toBe('Alan Walker');
  });

  it('should clean titles of common video tags', () => {
    expect(TitleParser.cleanTitle('Song Name (Official Music Video)')).toBe('Song Name');
    expect(TitleParser.cleanTitle('Song Name [Lyric Video]')).toBe('Song Name');
    expect(TitleParser.cleanTitle('Song Name (Lyrics)')).toBe('Song Name');
    expect(TitleParser.cleanTitle('Song Name (Official Video 4K HD)')).toBe('Song Name');
    expect(TitleParser.cleanTitle('"Song Name"')).toBe('Song Name');
    expect(TitleParser.cleanTitle('千鳥（OFFICIAL VIDEO）')).toBe('千鳥');
    expect(TitleParser.cleanTitle('千鳥 ［Lyric Video］')).toBe('千鳥');
  });

  it('should parse standard Artist - Title formats', () => {
    const result = TitleParser.parse('Imagine Dragons - Believer (Official Music Video)', 'Imagine Dragons');
    expect(result.artistName).toBe('Imagine Dragons');
    expect(result.trackName).toBe('Believer');
  });

  it('should handle reversed Track - Artist split format using channel matching', () => {
    // When the title is Song - Artist but the channel name tells us the artist is Coldplay
    const result = TitleParser.parse('Yellow - Coldplay', 'Coldplay - Topic');
    expect(result.artistName).toBe('Coldplay');
    expect(result.trackName).toBe('Yellow');
  });

  it('should handle Japanese brackets and spaces in titles like sakanaction', () => {
    // Test case from user report: sakanaction / Kaiju -Music Video-
    const result = TitleParser.parse('sakanaction / Kaiju　-Music Video-', 'sakanaction');
    expect(result.artistName).toBe('sakanaction');
    expect(result.trackName).toBe('Kaiju');

    // Test case with Japanese brackets and full-width characters
    const result2 = TitleParser.parse('サカナクション / 怪獣 【Music Video】', 'sakanaction');
    expect(result2.artistName).toBe('サカナクション');
    expect(result2.trackName).toBe('怪獣');
    
    // Reversed with full-width characters and cross-lingual channel
    const result3 = TitleParser.parse('怪獣 － サカナクション', 'sakanaction');
    expect(result3.artistName).toBe('サカナクション');
    expect(result3.trackName).toBe('怪獣');
  });

  it('should fall back to Channel as Artist and Title as Track when no split is present', () => {
    const result = TitleParser.parse('Thriller', 'Michael Jackson');
    expect(result.artistName).toBe('Michael Jackson');
    expect(result.trackName).toBe('Thriller');
  });
});

describe('SyncEngine', () => {
  const sampleAnchors = [
    { videoTime: 10, lyricTime: 0 },
    { videoTime: 30, lyricTime: 15 } // represents a 5s pause in the video between vTime 25 and 30
  ];
  
  const sampleLines = [
    { time: 0, text: "Line 1" },
    { time: 5, text: "Line 2" },
    { time: 15, text: "Line 3" },
    { time: 25, text: "Line 4" }
  ];

  describe('getSongTime', () => {
    it('should use global offset before any anchors are reached', () => {
      // With globalOffset = 10s, at videoTime = 5s, songTime should be -5s (before song start)
      expect(SyncEngine.getSongTime(5, sampleAnchors, 10)).toBe(-5);
      
      // Without anchors, simple offset works
      expect(SyncEngine.getSongTime(15, [], 10)).toBe(5);
    });

    it('should use the closest preceding anchor and apply its specific offset', () => {
      // First anchor: videoTime 10 maps to lyricTime 0 (offset = 10)
      // At videoTime 15, songTime should be 15 - 10 = 5
      expect(SyncEngine.getSongTime(15, sampleAnchors, 10)).toBe(5);

      // Second anchor: videoTime 30 maps to lyricTime 15 (offset = 15)
      // At videoTime 40, songTime should be 40 - 15 = 25
      expect(SyncEngine.getSongTime(40, sampleAnchors, 10)).toBe(25);
    });
  });

  describe('getActiveLineIndex', () => {
    it('should find the correct line index', () => {
      expect(SyncEngine.getActiveLineIndex(-2, sampleLines)).toBe(-1);
      expect(SyncEngine.getActiveLineIndex(0, sampleLines)).toBe(0);
      expect(SyncEngine.getActiveLineIndex(3, sampleLines)).toBe(0);
      expect(SyncEngine.getActiveLineIndex(5, sampleLines)).toBe(1);
      expect(SyncEngine.getActiveLineIndex(10, sampleLines)).toBe(1);
      expect(SyncEngine.getActiveLineIndex(20, sampleLines)).toBe(2);
      expect(SyncEngine.getActiveLineIndex(30, sampleLines)).toBe(3);
    });
  });

  describe('getVideoTime (seeking logic)', () => {
    it('should compute the correct videoTime for a target lyricTime', () => {
      // Before first anchor: fallback to globalOffset (10)
      // LyricTime = -5 -> videoTime = -5 + 10 = 5
      expect(SyncEngine.getVideoTime(-5, sampleAnchors, 10)).toBe(5);

      // Matches first anchor: lyricTime = 5 -> videoTime = 5 + (10 - 0) = 15
      expect(SyncEngine.getVideoTime(5, sampleAnchors, 10)).toBe(15);

      // Matches second anchor: lyricTime = 20 -> videoTime = 20 + (30 - 15) = 35
      expect(SyncEngine.getVideoTime(20, sampleAnchors, 10)).toBe(35);
    });
  });
});

describe('LrcLib Parser', () => {
  it('should parse simple LRC strings correctly', () => {
    const lrc = `
      [ti: Song Title]
      [ar: Artist Name]
      [00:05.50]Line 1 text
      [00:12]Line 2 text
      [01:02.125]Line 3 text
    `;
    const lines = LrcLib.parseLrc(lrc);
    expect(lines).toHaveLength(3);
    expect(lines[0]).toEqual({ time: 5.5, text: 'Line 1 text' });
    expect(lines[1]).toEqual({ time: 12, text: 'Line 2 text' });
    expect(lines[2]).toEqual({ time: 62.125, text: 'Line 3 text' });
  });

  it('should handle multiple timestamps on a single line and sort by time', () => {
    const lrc = `
      [00:20.00][00:10.00]This is repeated
    `;
    const lines = LrcLib.parseLrc(lrc);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toEqual({ time: 10, text: 'This is repeated' });
    expect(lines[1]).toEqual({ time: 20, text: 'This is repeated' });
  });
});

describe('Romanizer', () => {
  it('should romanize Japanese Hiragana and Katakana', () => {
    expect(Romanizer.romanize('すし')).toBe('sushi');
    expect(Romanizer.romanize('トウキョウ')).toBe('toukyou'); // Katakana to Hiragana + digraph combo
    expect(Romanizer.romanize('きゃらめる')).toBe('kyarameru'); // digraph combination
    expect(Romanizer.romanize('ぱっぱ')).toBe('pappa'); // sokuon double consonant
    expect(Romanizer.romanize('ラーメン')).toBe('raamen'); // prolonged mark
  });

  it('should romanize Korean Hangeul', () => {
    expect(Romanizer.romanize('행복')).toBe('haengbok');
    expect(Romanizer.romanize('안녕하세요')).toBe('annyeonghaseyo');
  });

  it('should preserve non-Hangeul and non-Kana characters', () => {
    expect(Romanizer.romanize('Hello! 123')).toBe('Hello! 123');
    expect(Romanizer.romanize('千鳥 (Chidori)')).toBe('千鳥 (Chidori)'); // Kanji remains, others romanize
  });
});
