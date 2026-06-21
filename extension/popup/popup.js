// Better YouTube Lyrics - Popup Controller

document.addEventListener('DOMContentLoaded', async () => {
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

  const btnResetPos = document.getElementById('btn-reset-pos');
  const btnClearCurrent = document.getElementById('btn-clear-current');
  const linkOptions = document.getElementById('link-options');

  // Load settings
  let settings = await ExtensionStorage.getSettings();

  // Populate UI
  toggleOverlay.checked = settings.overlayEnabled;
  
  sliderFontSize.value = settings.fontSize;
  valFontSize.textContent = `${settings.fontSize}px`;
  
  sliderOpacity.value = Math.round(settings.opacity * 100);
  valOpacity.textContent = `${sliderOpacity.value}%`;
  
  sliderBlur.value = settings.backgroundBlur;
  valBlur.textContent = `${settings.backgroundBlur}px`;

  setActiveThemeBtn(settings.theme);

  // Settings update helper
  function updateSettings(updates) {
    settings = { ...settings, ...updates };
    ExtensionStorage.saveSettings(settings).then(() => {
      notifyActiveTab({ action: "updateSettings", settings });
    });
  }

  // Event handlers
  toggleOverlay.addEventListener('change', (e) => {
    updateSettings({ overlayEnabled: e.target.checked });
  });

  sliderFontSize.addEventListener('input', (e) => {
    const val = parseInt(e.target.value, 10);
    valFontSize.textContent = `${val}px`;
    updateSettings({ fontSize: val });
  });

  sliderOpacity.addEventListener('input', (e) => {
    const val = parseInt(e.target.value, 10) / 100;
    valOpacity.textContent = `${e.target.value}%`;
    updateSettings({ opacity: val });
  });

  sliderBlur.addEventListener('input', (e) => {
    const val = parseInt(e.target.value, 10);
    valBlur.textContent = `${val}px`;
    updateSettings({ backgroundBlur: val });
  });

  Object.entries(themeBtns).forEach(([theme, btn]) => {
    btn.addEventListener('click', () => {
      setActiveThemeBtn(theme);
      updateSettings({ theme });
    });
  });

  btnResetPos.addEventListener('click', () => {
    updateSettings({ panelPosition: null });
  });

  btnClearCurrent.addEventListener('click', async () => {
    const activeTab = await getActiveTab();
    if (activeTab && activeTab.url && activeTab.url.includes("youtube.com/watch")) {
      const url = new URL(activeTab.url);
      const videoId = url.searchParams.get('v');
      if (videoId) {
        await ExtensionStorage.clearVideoSyncProfile(videoId);
        notifyActiveTab({ action: "resetSync" });
        alert("Cleared sync corrections for this video.");
      }
    } else {
      alert("No active YouTube music video detected.");
    }
  });

  linkOptions.addEventListener('click', (e) => {
    e.preventDefault();
    chrome.runtime.openOptionsPage();
  });

  // Helpers
  function setActiveThemeBtn(activeTheme) {
    Object.entries(themeBtns).forEach(([theme, btn]) => {
      if (theme === activeTheme) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });
  }

  async function getActiveTab() {
    return new Promise((resolve) => {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        resolve(tabs && tabs[0] ? tabs[0] : null);
      });
    });
  }

  function notifyActiveTab(message) {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs && tabs[0]) {
        chrome.tabs.sendMessage(tabs[0].id, message, (response) => {
          // Ignore error responses (e.g. extension loaded but page not YouTube)
          if (chrome.runtime.lastError) {
            // Silence log
          }
        });
      }
    });
  }
});
