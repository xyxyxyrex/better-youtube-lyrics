// Better YouTube Lyrics - Options Controller

document.addEventListener('DOMContentLoaded', () => {
  const toggleOverlay = document.getElementById('overlay-toggle');
  const sliderFontSize = document.getElementById('font-size');
  const valFontSize = document.getElementById('font-size-val');
  const sliderOpacity = document.getElementById('opacity');
  const valOpacity = document.getElementById('opacity-val');
  const sliderBlur = document.getElementById('blur');
  const valBlur = document.getElementById('blur-val');
  
  const themeBtns = {
    glass: document.getElementById('theme-glass'),
    dark: document.getElementById('theme-dark'),
    light: document.getElementById('theme-light')
  };

  const btnClearAll = document.getElementById('btn-clear-all');
  const searchInput = document.getElementById('search-input');
  const profilesListEl = document.getElementById('profiles-list');

  let settings = null;
  let allProfiles = [];

  // Load and apply settings
  ExtensionStorage.getSettings().then((loadedSettings) => {
    settings = loadedSettings;
    applySettingsToUI();
  });

  // Load and render saved profiles
  loadProfiles();

  function applySettingsToUI() {
    if (!settings) return;
    toggleOverlay.checked = settings.overlayEnabled;
    
    sliderFontSize.value = settings.fontSize;
    valFontSize.textContent = `${settings.fontSize}px`;
    
    sliderOpacity.value = Math.round(settings.opacity * 100);
    valOpacity.textContent = `${sliderOpacity.value}%`;
    
    sliderBlur.value = settings.backgroundBlur;
    valBlur.textContent = `${settings.backgroundBlur}px`;

    setActiveThemeBtn(settings.theme);
  }

  function updateSetting(key, val) {
    if (!settings) return;
    settings[key] = val;
    ExtensionStorage.saveSettings(settings).then(() => {
      // Notify active tabs of changes
      notifyAllTabs({ action: "updateSettings", settings });
    });
  }

  // Listeners for Settings
  toggleOverlay.addEventListener('change', (e) => {
    updateSetting('overlayEnabled', e.target.checked);
  });

  sliderFontSize.addEventListener('input', (e) => {
    const val = parseInt(e.target.value, 10);
    valFontSize.textContent = `${val}px`;
    updateSetting('fontSize', val);
  });

  sliderOpacity.addEventListener('input', (e) => {
    const val = parseFloat((parseInt(e.target.value, 10) / 100).toFixed(2));
    valOpacity.textContent = `${e.target.value}%`;
    updateSetting('opacity', val);
  });

  sliderBlur.addEventListener('input', (e) => {
    const val = parseInt(e.target.value, 10);
    valBlur.textContent = `${val}px`;
    updateSetting('backgroundBlur', val);
  });

  Object.entries(themeBtns).forEach(([theme, btn]) => {
    btn.addEventListener('click', () => {
      setActiveThemeBtn(theme);
      updateSetting('theme', theme);
    });
  });

  function setActiveThemeBtn(activeTheme) {
    Object.entries(themeBtns).forEach(([theme, btn]) => {
      if (theme === activeTheme) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });
  }

  // Sync profiles logic
  async function loadProfiles() {
    allProfiles = await ExtensionStorage.getAllSyncProfiles();
    // Sort profiles by last updated date
    allProfiles.sort((a, b) => b.lastUpdated - a.lastUpdated);
    renderProfilesList();
  }

  function renderProfilesList() {
    const filter = searchInput.value.toLowerCase().trim();
    profilesListEl.innerHTML = '';

    const filtered = allProfiles.filter(p => {
      const title = (p.trackName || '').toLowerCase();
      const artist = (p.artistName || '').toLowerCase();
      const videoId = (p.videoId || '').toLowerCase();
      return title.includes(filter) || artist.includes(filter) || videoId.includes(filter);
    });

    if (filtered.length === 0) {
      profilesListEl.innerHTML = `
        <div class="no-profiles">
          <div class="no-profiles-title">No Profiles Found</div>
          <div>${filter ? 'No search results match your criteria.' : 'Sync profiles will appear here when created.'}</div>
        </div>
      `;
      return;
    }

    filtered.forEach(profile => {
      const card = document.createElement('div');
      card.className = 'profile-card';
      card.dataset.videoid = profile.videoId;

      const dateStr = new Date(profile.lastUpdated).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });

      card.innerHTML = `
        <div class="profile-header">
          <div style="overflow:hidden; flex-grow: 1;">
            <h3 class="song-title">${profile.trackName || 'Unknown Title'}</h3>
            <div class="artist-name">${profile.artistName || 'Unknown Artist'}</div>
            <div class="meta-tags">
              <span class="tag">Video ID: <strong><a class="link-yt" href="https://www.youtube.com/watch?v=${profile.videoId}" target="_blank">${profile.videoId}</a></strong></span>
              <span class="tag">Last Updated: <strong>${dateStr}</strong></span>
              <span class="tag">Global Offset: <strong>${profile.globalOffsetSeconds >= 0 ? '+' : ''}${profile.globalOffsetSeconds.toFixed(2)}s</strong></span>
              <span class="tag">Anchors: <strong class="anchor-count">${profile.anchors.length}</strong></span>
            </div>
          </div>
          <button class="btn btn-danger card-btn btn-delete-profile" style="flex-shrink:0;">Delete Sync</button>
        </div>

        <div class="profile-actions">
          <button class="btn card-btn btn-toggle-anchors" style="padding: 4px 10px;">
            ${profile.anchors.length > 0 ? 'Edit Anchors' : 'No Anchors Set'}
          </button>
        </div>

        <div class="anchors-section" id="anchors-${profile.videoId}">
          <div class="anchors-header">Anchor Adjustments</div>
          <div class="anchors-list">
            ${profile.anchors.map((anchor, idx) => `
              <div class="anchor-item" data-index="${idx}">
                <div class="anchor-times">
                  Video: <strong>${formatTime(anchor.videoTime)}</strong> ➔ 
                  Lyrics: <strong>${formatTime(anchor.lyricTime)}</strong>
                  <span style="color:var(--text-muted); font-size:10px; margin-left:8px;">
                    (Offset: ${(anchor.videoTime - anchor.lyricTime).toFixed(2)}s)
                  </span>
                </div>
                <button class="btn-delete-anchor" data-video-id="${profile.videoId}" data-anchor-index="${idx}">Delete</button>
              </div>
            `).join('')}
          </div>
        </div>
      `;

      // Event: Delete sync profile
      card.querySelector('.btn-delete-profile').addEventListener('click', async () => {
        if (confirm(`Delete sync profile for "${profile.trackName || profile.videoId}"?`)) {
          await ExtensionStorage.clearVideoSyncProfile(profile.videoId);
          notifyAllTabs({ action: "resetSync" });
          loadProfiles();
        }
      });

      // Event: Toggle anchors list
      const toggleBtn = card.querySelector('.btn-toggle-anchors');
      const anchorsSec = card.querySelector('.anchors-section');
      if (profile.anchors.length > 0) {
        toggleBtn.addEventListener('click', () => {
          const isActive = anchorsSec.classList.toggle('active');
          toggleBtn.textContent = isActive ? 'Hide Anchors' : 'Edit Anchors';
        });
      } else {
        toggleBtn.disabled = true;
      }

      // Event: Delete individual anchor
      card.querySelectorAll('.btn-delete-anchor').forEach(btn => {
        btn.addEventListener('click', async (e) => {
          const vId = e.target.dataset.videoId;
          const aIndex = parseInt(e.target.dataset.anchorIndex, 10);
          
          const profIndex = allProfiles.findIndex(p => p.videoId === vId);
          if (profIndex >= 0) {
            const prof = allProfiles[profIndex];
            prof.anchors.splice(aIndex, 1);
            prof.lastUpdated = Date.now();
            await ExtensionStorage.saveVideoSyncProfile(prof);
            notifyAllTabs({ action: "resetSync" });
            loadProfiles();
          }
        });
      });

      profilesListEl.appendChild(card);
    });
  }

  // Reset all settings and syncs
  btnClearAll.addEventListener('click', async () => {
    if (confirm("Are you sure you want to clear ALL sync corrections and reset settings to default? This cannot be undone.")) {
      await ExtensionStorage.clearAllData();
      notifyAllTabs({ action: "resetSync" });
      
      // Reload settings & profiles list
      settings = await ExtensionStorage.getSettings();
      applySettingsToUI();
      loadProfiles();
      
      alert("All data cleared successfully.");
    }
  });

  // Search input filter
  searchInput.addEventListener('input', () => {
    renderProfilesList();
  });

  // Time format helper (e.g. 75.25 -> 01:15.25)
  function formatTime(secs) {
    if (secs === undefined || isNaN(secs)) return "00:00";
    const minutes = Math.floor(secs / 60);
    const seconds = Math.floor(secs % 60);
    const ms = Math.floor((secs % 1) * 100);
    
    const minStr = String(minutes).padStart(2, '0');
    const secStr = String(seconds).padStart(2, '0');
    const msStr = String(ms).padStart(2, '0');
    
    return `${minStr}:${secStr}.${msStr}`;
  }

  // Notifies all open browser tabs
  function notifyAllTabs(message) {
    chrome.tabs.query({}, (tabs) => {
      if (tabs) {
        tabs.forEach(tab => {
          chrome.tabs.sendMessage(tab.id, message, () => {
            // Ignore error logs for inactive tabs
            if (chrome.runtime.lastError) {}
          });
        });
      }
    });
  }
});
