// Better YouTube Lyrics - Lyrics Overlay UI Component

class LyricsOverlay {
  constructor() {
    this.host = null;
    this.shadow = null;
    this.panel = null;
    
    this.scrollContainer = null;
    this.trackTitleEl = null;
    this.trackArtistEl = null;
    this.statusEl = null;
    this.syncBtnEl = null;
    
    // Fullscreen elements
    this.fsContainer = null;
    this.fsLeft = null;
    this.fsTitle = null;
    this.fsArtist = null;
    this.bgImg = null;
    this.coverImg = null;
    this.ambientBg = null;
    
    this.lines = [];
    this.activeLineIndex = -1;
    this.isMinimized = false;
    this.isVisible = true;
    
    this.isSyncMode = false;
    this.selectedAnchorLineIndex = -1;
    
    // New States
    this.isRomajiMode = false;
    this.isFullscreenMode = false;
    this.coverArtUrl = "";
    this.googleLines = null;
    
    // Callbacks
    this.onLineClick = null;
    this.onNudgeOffset = null;
    this.onToggleVisibility = null;
    this.onSettingsChange = null;
    this.onAnchorTrigger = null;
    this.onSelectAnchorLine = null;
    
    this.onManualSearch = null; // triggers a manual search (track, artist)
    this.onToggleFullscreen = null; // callback when fullscreen toggles
    
    // Loaded settings
    this.settings = {
      fontSize: 20,
      opacity: 0.9,
      backgroundBlur: 12,
      panelWidth: 380,
      panelHeight: 450,
      panelPosition: null,
      overlayEnabled: true,
      theme: 'glass',
      fullscreenLayout: 'split',    // 'split' or 'center'
      fullscreenBackground: 'cover'  // 'cover' or 'video'
    };
  }

  /**
   * Initializes the overlay elements and appends to document body.
   * @param {Object} initialSettings 
   */
  init(initialSettings) {
    if (document.getElementById('byl-overlay-host')) {
      this.host = document.getElementById('byl-overlay-host');
      this.shadow = this.host.shadowRoot;
      this.panel = this.shadow.querySelector('.byl-panel');
      this.scrollContainer = this.shadow.querySelector('#byl-scroll');
      this.trackTitleEl = this.shadow.querySelector('.byl-track-title');
      this.trackArtistEl = this.shadow.querySelector('.byl-track-artist');
      this.statusEl = this.shadow.querySelector('#byl-status');
      this.syncBtnEl = this.shadow.querySelector('#byl-btn-sync');
      this.fsContainer = this.shadow.querySelector('#byl-fs-container');
      this.fsLeft = this.shadow.querySelector('#byl-fs-left');
      this.fsTitle = this.shadow.querySelector('#byl-fs-title');
      this.fsArtist = this.shadow.querySelector('#byl-fs-artist');
      this.bgImg = this.shadow.querySelector('#byl-bg-img');
      this.coverImg = this.shadow.querySelector('#byl-cover-img');
      this.ambientBg = this.shadow.querySelector('#byl-ambient-bg');
      
      if (initialSettings) {
        this.updateSettings(initialSettings);
      }
      return;
    }

    if (initialSettings) {
      this.settings = { ...this.settings, ...initialSettings };
    }

    // Create host element
    this.host = document.createElement('div');
    this.host.id = 'byl-overlay-host';
    this.host.style.position = 'fixed';
    this.host.style.zIndex = '999999';
    this.host.style.top = '0';
    this.host.style.left = '0';
    
    this.shadow = this.host.attachShadow({ mode: 'open' });

    // Inject stylesheet link
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = chrome.runtime.getURL('content/styles.css');
    this.shadow.appendChild(link);

    // Build the Panel DOM
    this.panel = document.createElement('div');
    this.panel.className = 'byl-panel';
    this.panel.id = 'byl-panel';
    
    this.panel.innerHTML = `
      <div class="byl-ambient-bg" id="byl-ambient-bg" style="display: none;">
        <img id="byl-bg-img" src="" />
      </div>
      
      <div class="byl-header" id="byl-header">
        <div class="byl-drag-handle">
          <span class="byl-music-icon">🎵</span>
          <div class="byl-track-info">
            <span class="byl-track-title">Detecting track...</span>
            <span class="byl-track-artist">Waiting for video</span>
          </div>
        </div>
        
        <div class="byl-header-actions">
          <button class="byl-action-btn" id="byl-btn-romaji" title="Toggle Romanized Lyrics (Alt+Shift+R)" style="font-weight: 700; font-size: 11px; width: auto; padding: 2px 6px; letter-spacing: 0.5px;">A/あ</button>
          
          <button class="byl-action-btn" id="byl-btn-fs-bg" title="Toggle Cover Art / Video Background" style="display: none;">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
              <circle cx="8.5" cy="8.5" r="1.5"></circle>
              <polyline points="21 15 16 10 5 21"></polyline>
            </svg>
          </button>
          
          <button class="byl-action-btn" id="byl-btn-fs-layout" title="Toggle Split / Center Layout" style="display: none;">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="21" y1="6" x2="3" y2="6"></line>
              <line x1="15" y1="12" x2="3" y2="12"></line>
              <line x1="17" y1="18" x2="3" y2="18"></line>
            </svg>
          </button>
          
          <button class="byl-action-btn" id="byl-btn-fullscreen" title="Toggle Ambient/Fullscreen Mode (Alt+Shift+F)">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect>
              <line x1="8" y1="21" x2="16" y2="21"></line>
              <line x1="12" y1="17" x2="12" y2="21"></line>
            </svg>
          </button>
          
          <button class="byl-action-btn" id="byl-btn-sync" title="Sync Mode / Drop Anchor (Alt+Shift+A)">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="10"></circle>
              <circle cx="12" cy="12" r="3"></circle>
              <line x1="12" y1="2" x2="12" y2="4"></line>
              <line x1="12" y1="20" x2="12" y2="22"></line>
              <line x1="2" y1="12" x2="4" y2="12"></line>
              <line x1="20" y1="12" x2="22" y2="12"></line>
            </svg>
          </button>
          
          <button class="byl-action-btn" id="byl-btn-minimize" title="Minimize / Expand">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="5" y1="12" x2="19" y2="12"></line>
            </svg>
          </button>
          
          <button class="byl-action-btn" id="byl-btn-close" title="Hide Overlay (Alt+Shift+H)">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>
      </div>
      
      <div class="byl-body" id="byl-body">
        <div class="byl-fullscreen-container" id="byl-fs-container">
          <div class="byl-fullscreen-left" id="byl-fs-left" style="display: none;">
            <div class="byl-cover-art-box">
              <img id="byl-cover-img" src="" />
            </div>
            <div class="byl-fullscreen-meta">
              <div class="byl-fullscreen-meta-title" id="byl-fs-title">Detecting Title</div>
              <div class="byl-fullscreen-meta-artist" id="byl-fs-artist">Detecting Artist</div>
            </div>
          </div>
          <div class="byl-fullscreen-right">
            <div class="byl-scroll-container" id="byl-scroll">
              <div class="byl-message-container">
                <div class="byl-spinner"></div>
                <div class="byl-message-title">Initializing</div>
                <div class="byl-message-desc">Connecting to background worker...</div>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      <div class="byl-footer" id="byl-footer">
        <div class="byl-sync-status" id="byl-status">Offset: 0.00s</div>
        <div class="byl-sync-controls">
          <button class="byl-footer-btn" id="byl-btn-nudge-down" title="Nudge -0.25s (Alt+Shift+Down)">-0.25s</button>
          <button class="byl-footer-btn" id="byl-btn-nudge-up" title="Nudge +0.25s (Alt+Shift+Up)">+0.25s</button>
        </div>
      </div>
    `;

    this.shadow.appendChild(this.panel);
    document.body.appendChild(this.host);

    // Cache elements
    this.scrollContainer = this.shadow.querySelector('#byl-scroll');
    this.trackTitleEl = this.shadow.querySelector('.byl-track-title');
    this.trackArtistEl = this.shadow.querySelector('.byl-track-artist');
    this.statusEl = this.shadow.querySelector('#byl-status');
    this.syncBtnEl = this.shadow.querySelector('#byl-btn-sync');
    
    this.fsContainer = this.shadow.querySelector('#byl-fs-container');
    this.fsLeft = this.shadow.querySelector('#byl-fs-left');
    this.fsTitle = this.shadow.querySelector('#byl-fs-title');
    this.fsArtist = this.shadow.querySelector('#byl-fs-artist');
    this.bgImg = this.shadow.querySelector('#byl-bg-img');
    this.coverImg = this.shadow.querySelector('#byl-cover-img');
    this.ambientBg = this.shadow.querySelector('#byl-ambient-bg');

    // Make panel draggable
    const header = this.shadow.querySelector('#byl-header');
    this.setupDragging(this.panel, header);

    // Set size and positions
    this.applySettingsStyles();

    // Attach listeners
    this.setupListeners();
  }

  setupDragging(elmnt, dragHandle) {
    let pos1 = 0, pos2 = 0, pos3 = 0, pos4 = 0;
    const self = this;

    dragHandle.onmousedown = dragMouseDown;

    function dragMouseDown(e) {
      if (self.isFullscreenMode) return; // Disallow dragging in fullscreen
      if (e.target.closest('button')) return;
      e.preventDefault();
      
      pos3 = e.clientX;
      pos4 = e.clientY;
      
      document.onmouseup = closeDragElement;
      document.onmousemove = elementDrag;
    }

    function elementDrag(e) {
      e.preventDefault();
      pos1 = pos3 - e.clientX;
      pos2 = pos4 - e.clientY;
      pos3 = e.clientX;
      pos4 = e.clientY;

      let newTop = elmnt.offsetTop - pos2;
      let newLeft = elmnt.offsetLeft - pos1;

      newTop = Math.max(0, Math.min(window.innerHeight - elmnt.offsetHeight, newTop));
      newLeft = Math.max(0, Math.min(window.innerWidth - elmnt.offsetWidth, newLeft));

      elmnt.style.top = `${newTop}px`;
      elmnt.style.left = `${newLeft}px`;
      elmnt.style.bottom = 'auto';
      elmnt.style.right = 'auto';
    }

    function closeDragElement() {
      document.onmouseup = null;
      document.onmousemove = null;

      self.settings.panelPosition = {
        x: elmnt.offsetLeft,
        y: elmnt.offsetTop
      };
      
      if (self.onSettingsChange) {
        self.onSettingsChange(self.settings);
      }
    }
  }

  setupListeners() {
    this.panel.addEventListener('mouseup', () => {
      if (this.isMinimized || this.isFullscreenMode) return;
      const width = this.panel.clientWidth;
      const height = this.panel.clientHeight;

      if (width !== this.settings.panelWidth || height !== this.settings.panelHeight) {
        this.settings.panelWidth = width;
        this.settings.panelHeight = height;
        if (this.onSettingsChange) {
          this.onSettingsChange(this.settings);
        }
      }
    });

    // Actions
    this.shadow.querySelector('#byl-btn-close').addEventListener('click', () => {
      if (this.onToggleVisibility) this.onToggleVisibility(false);
    });

    this.shadow.querySelector('#byl-btn-minimize').addEventListener('click', () => {
      this.toggleMinimize();
    });

    this.syncBtnEl.addEventListener('click', () => {
      if (this.onAnchorTrigger) this.onAnchorTrigger();
    });

    this.shadow.querySelector('#byl-btn-nudge-down').addEventListener('click', () => {
      if (this.onNudgeOffset) this.onNudgeOffset(-0.25);
    });

    this.shadow.querySelector('#byl-btn-nudge-up').addEventListener('click', () => {
      if (this.onNudgeOffset) this.onNudgeOffset(0.25);
    });

    // Romaji Toggle
    this.shadow.querySelector('#byl-btn-romaji').addEventListener('click', () => {
      this.toggleRomaji();
    });

    // Fullscreen Toggle
    this.shadow.querySelector('#byl-btn-fullscreen').addEventListener('click', () => {
      this.toggleFullscreen();
    });

    // Fullscreen Controls
    this.shadow.querySelector('#byl-btn-fs-bg').addEventListener('click', () => {
      const currentBg = this.settings.fullscreenBackground === 'cover' ? 'video' : 'cover';
      this.updateSettings({ fullscreenBackground: currentBg });
      if (this.onSettingsChange) this.onSettingsChange(this.settings);
    });

    this.shadow.querySelector('#byl-btn-fs-layout').addEventListener('click', () => {
      const currentLayout = this.settings.fullscreenLayout === 'split' ? 'center' : 'split';
      this.updateSettings({ fullscreenLayout: currentLayout });
      if (this.onSettingsChange) this.onSettingsChange(this.settings);
    });
  }

  toggleMinimize() {
    if (this.isFullscreenMode) return;
    this.isMinimized = !this.isMinimized;
    if (this.isMinimized) {
      this.panel.classList.add('byl-minimized');
      this.panel.style.height = '52px';
      this.shadow.querySelector('#byl-btn-minimize svg').innerHTML = `
        <polygon points="12,5 5,12 19,12" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
      `;
    } else {
      this.panel.classList.remove('byl-minimized');
      this.panel.style.height = `${this.settings.panelHeight}px`;
      this.shadow.querySelector('#byl-btn-minimize svg').innerHTML = `
        <line x1="5" y1="12" x2="19" y2="12"></line>
      `;
    }
  }

  // Toggle Romaji Transliteration
  toggleRomaji(forcedState) {
    this.isRomajiMode = (forcedState !== undefined) ? forcedState : !this.isRomajiMode;
    const romajiBtn = this.shadow.querySelector('#byl-btn-romaji');
    
    if (this.isRomajiMode) {
      romajiBtn.classList.add('byl-btn-active');
      
      // If we don't have Google transliterated lines yet, fetch them
      if (!this.googleLines && this.lines.length > 0) {
        this.fetchGoogleTransliteration();
        return;
      }
    } else {
      romajiBtn.classList.remove('byl-btn-active');
    }

    // Force re-render of current lyric lines
    this.updateLyrics(this.lines, true);
  }

  fetchGoogleTransliteration() {
    if (this.lines.length === 0) return;
    
    const linesText = this.lines.map(l => l.text).join(" ### ");
    
    chrome.runtime.sendMessage(
      { action: "transliterate", text: linesText },
      (res) => {
        if (chrome.runtime.lastError) {
          console.warn("Transliteration messaging error:", chrome.runtime.lastError);
          this.googleLines = this.lines.map(line => ({
            time: line.time,
            text: typeof Romanizer !== 'undefined' ? Romanizer.romanize(line.text) : line.text
          }));
          this.updateLyrics(this.lines, true);
          return;
        }
        
        if (res && res.success && res.transliteration) {
          const splitLines = res.transliteration.split(/\s*###\s*/);
          
          if (splitLines.length === this.lines.length) {
            this.googleLines = this.lines.map((line, idx) => ({
              time: line.time,
              text: splitLines[idx].trim()
            }));
            console.log("Loaded Google Transliteration:", this.googleLines);
          } else {
            console.warn("Transliteration line count mismatch. Expected:", this.lines.length, "Got:", splitLines.length, "Falling back to local Romanizer.");
            this.googleLines = this.lines.map(line => ({
              time: line.time,
              text: typeof Romanizer !== 'undefined' ? Romanizer.romanize(line.text) : line.text
            }));
          }
        } else {
          this.googleLines = this.lines.map(line => ({
            time: line.time,
            text: typeof Romanizer !== 'undefined' ? Romanizer.romanize(line.text) : line.text
          }));
        }
        
        this.updateLyrics(this.lines, true);
      }
    );
  }

  // Toggle Fullscreen / Ambient Mode
  toggleFullscreen(forcedState) {
    this.isFullscreenMode = (forcedState !== undefined) ? forcedState : !this.isFullscreenMode;
    
    const fsBtn = this.shadow.querySelector('#byl-btn-fullscreen');
    
    if (this.isFullscreenMode) {
      this.isMinimized = false;
      this.panel.classList.remove('byl-minimized');
      this.host.classList.add('byl-host-fullscreen');
      this.panel.classList.add('byl-fullscreen');
      
      fsBtn.classList.add('byl-btn-active');
      this.shadow.querySelector('#byl-btn-minimize').style.display = 'none';
      
      // Update fullscreen icon to exit fullscreen
      fsBtn.querySelector('svg').innerHTML = `
        <path d="M4 14h6v6M20 10h-6V4M14 10l7-7M10 14l-7 7" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      `;
    } else {
      this.host.classList.remove('byl-host-fullscreen');
      this.panel.classList.remove('byl-fullscreen');
      
      fsBtn.classList.remove('byl-btn-active');
      this.shadow.querySelector('#byl-btn-minimize').style.display = 'flex';
      
      fsBtn.querySelector('svg').innerHTML = `
        <rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect>
        <line x1="8" y1="21" x2="16" y2="21"></line>
        <line x1="12" y1="17" x2="12" y2="21"></line>
      `;
    }

    this.applySettingsStyles();
    
    if (this.onToggleFullscreen) {
      this.onToggleFullscreen(this.isFullscreenMode);
    }
  }

  setCoverArt(url) {
    this.coverArtUrl = url || "";
    if (this.coverImg) this.coverImg.src = this.coverArtUrl;
    if (this.bgImg) this.bgImg.src = this.coverArtUrl;
  }

  updateTrackInfo(title, artist) {
    if (this.trackTitleEl) this.trackTitleEl.textContent = title || "Detecting track...";
    if (this.trackArtistEl) this.trackArtistEl.textContent = artist || "Searching database";
    
    if (this.fsTitle) this.fsTitle.textContent = title || "Unknown Title";
    if (this.fsArtist) this.fsArtist.textContent = artist || "Unknown Artist";
  }

  showLoading() {
    this.scrollContainer.innerHTML = `
      <div class="byl-message-container">
        <div class="byl-spinner"></div>
        <div class="byl-message-title">Fetching Lyrics</div>
        <div class="byl-message-desc">Checking LRCLIB database...</div>
      </div>
    `;
    this.lines = [];
    this.activeLineIndex = -1;
  }

  showMessage(title, desc, showSearchButton = false) {
    this.scrollContainer.innerHTML = `
      <div class="byl-message-container" id="byl-msg-box">
        <div class="byl-message-title">${title}</div>
        <div class="byl-message-desc">${desc}</div>
        ${showSearchButton ? `<button class="byl-footer-btn" id="byl-btn-manual-search" style="margin-top: 10px; padding: 6px 12px; font-size: 11px;">Search Manually</button>` : ''}
      </div>
    `;
    this.lines = [];
    this.activeLineIndex = -1;

    if (showSearchButton) {
      const searchBtn = this.scrollContainer.querySelector('#byl-btn-manual-search');
      if (searchBtn) {
        searchBtn.addEventListener('click', () => {
          this.showManualSearchForm();
        });
      }
    }
  }

  showManualSearchForm() {
    const rawTitle = this.trackTitleEl ? this.trackTitleEl.textContent : "";
    const rawArtist = this.trackArtistEl ? this.trackArtistEl.textContent : "";

    this.scrollContainer.innerHTML = `
      <div class="byl-message-container" style="gap: 12px; max-width: 320px; width: 100%; margin: 0 auto;">
        <div class="byl-message-title">Search Lyrics Manually</div>
        <div style="display:flex; flex-direction:column; width:100%; gap:8px; text-align:left;">
          <label style="font-size:11px; font-weight:600; color:rgba(255,255,255,0.6)">Song Title</label>
          <input type="text" id="byl-input-track" class="byl-input" value="${rawTitle.replace(/"/g, '&quot;')}" placeholder="Song Title (e.g. Chidori)" />
          <label style="font-size:11px; font-weight:600; color:rgba(255,255,255,0.6)">Artist Name</label>
          <input type="text" id="byl-input-artist" class="byl-input" value="${rawArtist.replace(/"/g, '&quot;')}" placeholder="Artist Name (e.g. Yorushika)" />
          <div style="display:flex; gap:8px; margin-top:8px;">
            <button id="byl-btn-submit-manual" class="byl-footer-btn" style="flex:1;">Search</button>
            <button id="byl-btn-cancel-manual" class="byl-footer-btn" style="flex:1; background:rgba(255,255,255,0.05);">Cancel</button>
          </div>
        </div>
      </div>
    `;

    const submitBtn = this.scrollContainer.querySelector('#byl-btn-submit-manual');
    const cancelBtn = this.scrollContainer.querySelector('#byl-btn-cancel-manual');

    submitBtn.addEventListener('click', () => {
      const trackVal = this.scrollContainer.querySelector('#byl-input-track').value.trim();
      const artistVal = this.scrollContainer.querySelector('#byl-input-artist').value.trim();
      
      if (!trackVal) {
        this.scrollContainer.querySelector('#byl-input-track').style.borderColor = '#ff4a5a';
        return;
      }
      
      if (this.onManualSearch) {
        this.onManualSearch({ trackName: trackVal, artistName: artistVal });
      }
    });

    cancelBtn.addEventListener('click', () => {
      // Re-trigger standard error message screen
      this.showMessage(
        "Lyrics not found", 
        `Could not find synced lyrics.`, 
        true
      );
    });
  }

  /**
   * Render synced lyrics list.
   * @param {Array<{time: number, text: string}>} lines 
   * @param {boolean} forceRender - Skip lines difference check and redraw
   */
  updateLyrics(lines, forceRender = false) {
    if (!forceRender) {
      this.lines = lines || [];
      this.googleLines = null; // Reset google transliterations
      this.activeLineIndex = -1;
      this.selectedAnchorLineIndex = -1;
      
      if (this.isRomajiMode && this.lines.length > 0) {
        this.fetchGoogleTransliteration();
      }
    }

    if (this.lines.length === 0) {
      this.showMessage("No lyrics", "No lyrics available for this song.", true);
      return;
    }

    this.scrollContainer.innerHTML = '';
    
    this.lines.forEach((line, index) => {
      const lineEl = document.createElement('div');
      lineEl.className = 'byl-lyric-line byl-future';
      lineEl.dataset.index = index;
      
      // Romanize text if romaji mode is enabled
      let textToDisplay = line.text;
      if (this.isRomajiMode) {
        if (this.googleLines && this.googleLines[index]) {
          textToDisplay = this.googleLines[index].text;
        } else if (typeof Romanizer !== 'undefined') {
          textToDisplay = Romanizer.romanize(line.text);
        }
      }

      lineEl.textContent = textToDisplay || "♪";
      
      lineEl.addEventListener('click', () => {
        if (this.isSyncMode) {
          this.setAnchorLineSelection(index);
        } else if (this.onLineClick) {
          this.onLineClick(line.time);
        }
      });

      this.scrollContainer.appendChild(lineEl);
    });

    // Restore highlighting state
    if (this.activeLineIndex >= 0) {
      const tempIdx = this.activeLineIndex;
      this.activeLineIndex = -1;
      this.updateActiveLine(tempIdx);
    } else {
      this.scrollContainer.scrollTop = 0;
    }
  }

  /**
   * Highlight active lyric line and scroll to keep it centered.
   * @param {number} index 
   */
  updateActiveLine(index) {
    if (this.lines.length === 0 || index === this.activeLineIndex || this.isSyncMode) return;

    const lineEls = this.scrollContainer.querySelectorAll('.byl-lyric-line');
    
    lineEls.forEach((el, idx) => {
      el.classList.remove('byl-active', 'byl-past', 'byl-future');
      if (idx === index) {
        el.classList.add('byl-active');
      } else if (idx < index) {
        el.classList.add('byl-past');
      } else {
        el.classList.add('byl-future');
      }
    });

    this.activeLineIndex = index;

    const activeEl = this.scrollContainer.querySelector('.byl-active');
    if (activeEl) {
      const containerHeight = this.scrollContainer.clientHeight;
      const elementTop = activeEl.offsetTop;
      const elementHeight = activeEl.clientHeight;
      
      const targetScrollTop = elementTop - (containerHeight / 2) + (elementHeight / 2);
      this.scrollContainer.scrollTo({
        top: targetScrollTop,
        behavior: 'smooth'
      });
    }
  }

  /**
   * Set sync mode state and manage anchor selection.
   * @param {boolean} enabled 
   */
  setSyncMode(enabled) {
    this.isSyncMode = enabled;
    if (enabled) {
      this.syncBtnEl.classList.add('byl-btn-active');
      const initialIdx = this.activeLineIndex >= 0 ? this.activeLineIndex : 0;
      this.setAnchorLineSelection(initialIdx);
    } else {
      this.syncBtnEl.classList.remove('byl-btn-active');
      this.selectedAnchorLineIndex = -1;
      const tempIdx = this.activeLineIndex;
      this.activeLineIndex = -1;
      this.updateActiveLine(tempIdx);
    }
  }

  /**
   * Sets current line selection for anchor linking.
   * @param {number} index 
   */
  setAnchorLineSelection(index) {
    if (index < 0 || index >= this.lines.length) return;
    this.selectedAnchorLineIndex = index;
    
    const lineEls = this.scrollContainer.querySelectorAll('.byl-lyric-line');
    lineEls.forEach((el, idx) => {
      el.classList.remove('byl-active', 'byl-past', 'byl-future');
      if (idx === index) {
        el.classList.add('byl-active');
        el.style.borderLeft = "4px solid #ff4e50";
      } else {
        el.style.borderLeft = "none";
        el.classList.add('byl-future');
      }
    });

    const activeEl = lineEls[index];
    if (activeEl) {
      const containerHeight = this.scrollContainer.clientHeight;
      const targetScrollTop = activeEl.offsetTop - (containerHeight / 2) + (activeEl.clientHeight / 2);
      this.scrollContainer.scrollTo({ top: targetScrollTop, behavior: 'smooth' });
    }

    if (this.onSelectAnchorLine) {
      this.onSelectAnchorLine(index);
    }
  }

  /**
   * Nudge anchor selection index up or down by 1.
   * @param {number} direction -1 for up, 1 for down
   */
  nudgeAnchorSelection(direction) {
    if (!this.isSyncMode) return;
    const newIdx = this.selectedAnchorLineIndex + direction;
    this.setAnchorLineSelection(newIdx);
  }

  /**
   * Update the sync status display inside the footer.
   * @param {number} globalOffset 
   * @param {number} anchorCount 
   */
  updateSyncStatus(globalOffset, anchorCount) {
    if (!this.statusEl) return;
    
    let text = `Offset: ${globalOffset >= 0 ? '+' : ''}${globalOffset.toFixed(2)}s`;
    if (anchorCount > 0) {
      text += ` (${anchorCount} anchor${anchorCount > 1 ? 's' : ''})`;
    }
    this.statusEl.textContent = text;
  }

  /**
   * Update visibility of the overlay wrapper.
   * @param {boolean} visible 
   */
  setVisible(visible) {
    this.isVisible = visible;
    if (this.host) {
      this.host.style.display = visible ? 'block' : 'none';
    }
  }

  /**
   * Update settings and re-apply styles.
   * @param {Object} newSettings 
   */
  updateSettings(newSettings) {
    this.settings = { ...this.settings, ...newSettings };
    this.applySettingsStyles();
  }

  /**
   * Applies the configuration settings to CSS custom properties and panel structure.
   */
  applySettingsStyles() {
    if (!this.panel) return;

    // Apply fullscreen toggling configurations
    const fsBgBtn = this.shadow.querySelector('#byl-btn-fs-bg');
    const fsLayoutBtn = this.shadow.querySelector('#byl-btn-fs-layout');
    
    if (this.isFullscreenMode) {
      if (fsBgBtn) fsBgBtn.style.display = 'flex';
      if (fsLayoutBtn) fsLayoutBtn.style.display = 'flex';
      
      // Update fullscreen buttons highlight
      if (this.settings.fullscreenBackground === 'video') {
        this.panel.classList.add('byl-video-bg');
        if (fsBgBtn) fsBgBtn.classList.add('byl-btn-active');
        if (this.ambientBg) this.ambientBg.style.display = 'none';
      } else {
        this.panel.classList.remove('byl-video-bg');
        if (fsBgBtn) fsBgBtn.classList.remove('byl-btn-active');
        if (this.ambientBg) this.ambientBg.style.display = 'block';
      }
      
      if (this.settings.fullscreenLayout === 'center') {
        this.fsContainer.classList.add('byl-layout-center');
        if (this.fsLeft) this.fsLeft.style.display = 'none';
        if (fsLayoutBtn) fsLayoutBtn.classList.add('byl-btn-active');
      } else {
        this.fsContainer.classList.remove('byl-layout-center');
        if (this.fsLeft) this.fsLeft.style.display = 'flex';
        if (fsLayoutBtn) fsLayoutBtn.classList.remove('byl-btn-active');
      }
    } else {
      if (fsBgBtn) fsBgBtn.style.display = 'none';
      if (fsLayoutBtn) fsLayoutBtn.style.display = 'none';
      if (this.ambientBg) this.ambientBg.style.display = 'none';
      if (this.fsLeft) this.fsLeft.style.display = 'none';
      this.panel.classList.remove('byl-video-bg');
    }

    // Set font sizes and glass filters
    this.panel.style.setProperty('--byl-blur', `${this.settings.backgroundBlur}px`);
    this.panel.style.setProperty('--byl-font-size', `${this.settings.fontSize}px`);
    
    if (this.settings.theme === 'dark') {
      this.panel.style.background = this.isFullscreenMode ? 'rgba(10, 10, 10, 0.95)' : 'rgba(20, 20, 20, 0.96)';
    } else if (this.settings.theme === 'light') {
      this.panel.style.background = this.isFullscreenMode ? 'rgba(245, 245, 245, 0.95)' : 'rgba(250, 250, 250, 0.96)';
      this.panel.style.borderColor = 'rgba(0, 0, 0, 0.12)';
      
      const styleNode = this.shadow.querySelector('#byl-theme-custom') || document.createElement('style');
      styleNode.id = 'byl-theme-custom';
      styleNode.textContent = `
        .byl-panel { color: #111111; }
        .byl-track-title { color: #111111; }
        .byl-track-artist { color: rgba(0, 0, 0, 0.6); }
        .byl-lyric-line { color: rgba(0, 0, 0, 0.5); }
        .byl-lyric-line:hover { color: #000; background: rgba(0, 0, 0, 0.05); }
        .byl-lyric-line.byl-future { color: rgba(0, 0, 0, 0.7); }
        .byl-lyric-line.byl-past { color: rgba(0, 0, 0, 0.3); }
        .byl-action-btn { color: rgba(0, 0, 0, 0.6); }
        .byl-action-btn:hover { background: rgba(0, 0, 0, 0.06); color: #000000; }
        .byl-footer { color: rgba(0, 0, 0, 0.6); background: rgba(0, 0, 0, 0.03); }
        .byl-footer-btn { background: rgba(0, 0, 0, 0.04); border-color: rgba(0, 0, 0, 0.08); color: #222; }
        .byl-footer-btn:hover { background: rgba(0, 0, 0, 0.08); color: #000; }
        .byl-fullscreen-meta-title { color: #111; }
        .byl-fullscreen-meta-artist { color: rgba(0,0,0,0.6); }
      `;
      if (!styleNode.parentNode) this.shadow.appendChild(styleNode);
    } else {
      // glass theme (default)
      this.panel.style.background = this.isFullscreenMode 
        ? `rgba(15, 15, 15, 0.85)` 
        : `rgba(15, 15, 15, ${this.settings.opacity})`;
      this.panel.style.borderColor = 'rgba(255, 255, 255, 0.12)';
      const styleNode = this.shadow.querySelector('#byl-theme-custom');
      if (styleNode) styleNode.remove();
    }

    // Set panel size styles
    if (!this.isMinimized && !this.isFullscreenMode) {
      this.panel.style.width = `${this.settings.panelWidth}px`;
      this.panel.style.height = `${this.settings.panelHeight}px`;
    }

    // Position panel
    if (this.isFullscreenMode) {
      this.panel.style.top = '0';
      this.panel.style.left = '0';
      this.panel.style.bottom = 'auto';
      this.panel.style.right = 'auto';
    } else if (this.settings.panelPosition) {
      this.panel.style.top = `${this.settings.panelPosition.y}px`;
      this.panel.style.left = `${this.settings.panelPosition.x}px`;
      this.panel.style.bottom = 'auto';
      this.panel.style.right = 'auto';
    } else {
      this.panel.style.top = '100px';
      this.panel.style.right = '40px';
      this.panel.style.left = 'auto';
      this.panel.style.bottom = 'auto';
    }

    this.setVisible(this.settings.overlayEnabled);
  }
}

// Expose globally
if (typeof window !== 'undefined') {
  window.LyricsOverlay = LyricsOverlay;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = LyricsOverlay;
}
