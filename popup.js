document.addEventListener('DOMContentLoaded', () => {
    function localizeHtmlPage() {
        const objects = document.querySelectorAll('[data-i18n]');
        for (let i = 0; i < objects.length; i++) {
            const obj = objects[i];
            const msgKey = obj.getAttribute('data-i18n');
            const msg = chrome.i18n.getMessage(msgKey);
            if (msg) obj.textContent = msg;
        }

        document.querySelectorAll('[data-i18n-title]').forEach(element => {
            const key = element.getAttribute('data-i18n-title');
            const message = chrome.i18n.getMessage(key);
            if (message) {
                element.setAttribute('title', message); 
                element.setAttribute('aria-label', message); 
            }
        });
    }

    localizeHtmlPage();

    const debounceSlider = document.getElementById('debounceDelay');
    const menuClickSlider = document.getElementById('menuClickDelay');
    const debounceValueDisplay = document.getElementById('debounceValue');
    const menuClickValueDisplay = document.getElementById('menuClickValue');
    const detectedLangDisplay = document.getElementById('detectedLangDisplay');
    
    // [NEW] 下拉選單元素
    const filterOptionSelect = document.getElementById('filterOptionSelect');
    
    const websiteBtn = document.getElementById('websiteBtn');
    const coffeeBtn = document.getElementById('coffeeBtn');
    const emailBtn = document.getElementById('emailBtn');

    const LINKS = {
        website: 'https://nonescapes.com',
        coffee: 'https://buymeacoffee.com/none.scapes',
        email: 'nonescapeshadows@gmail.com'
    };

    // [NEW] 記憶內部狀態，用於渲染下拉選單
    let currentPrefs = {};
    let currentLangKey = 'en';

    // [NEW] 渲染下拉式選單函數
    function renderDropdown() {
        const prefsForLang = currentPrefs[currentLangKey];
        
        // 如果這個語言有被記錄過，且有選項，就顯示出來
        if (prefsForLang && prefsForLang.options && prefsForLang.options.length > 0) {
            filterOptionSelect.innerHTML = ''; // 清空現有選項
            
            prefsForLang.options.forEach((optText, idx) => {
                const option = document.createElement('option');
                option.value = idx;
                option.textContent = optText;
                filterOptionSelect.appendChild(option);
            });
            
            // 設定當前選擇的值，如果沒有則預設為 2
            filterOptionSelect.value = prefsForLang.selectedIndex !== undefined ? prefsForLang.selectedIndex : 2;
            filterOptionSelect.style.display = 'block';
        } else {
            filterOptionSelect.style.display = 'none'; // 無資料時隱藏
        }
    }

    chrome.storage.sync.get({
        debounceDelay: 150,
        menuClickDelay: 50,
        detectedLang: null,
        savedNativeLangKey: 'en', // 取得目前被偵測到的原生語言 Key
        langPreferences: {}       // 取得選項紀錄資料
    }, (items) => {
        debounceSlider.value = items.debounceDelay;
        menuClickSlider.value = items.menuClickDelay;
        debounceValueDisplay.textContent = items.debounceDelay;
        menuClickValueDisplay.textContent = items.menuClickDelay;
        
        currentLangKey = items.savedNativeLangKey;
        currentPrefs = items.langPreferences;

        if (items.detectedLang) {
            detectedLangDisplay.textContent = items.detectedLang.toUpperCase();
        }

        renderDropdown(); // 初始化時渲染下拉選單
    });

    function saveSettings() {
        const settings = {
            debounceDelay: parseInt(debounceSlider.value, 10),
            menuClickDelay: parseInt(menuClickSlider.value, 10)
        };
        
        chrome.storage.sync.set(settings, () => {
            chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
                const currentTab = tabs[0];
                if (currentTab && currentTab.url && currentTab.url.includes("facebook.com")) {
                    chrome.tabs.sendMessage(currentTab.id, {
                        type: "SETTINGS_UPDATED",
                        settings: settings
                    }).catch(() => {});
                }
            });
        });
    }
    
    debounceSlider.addEventListener('input', () => {
        debounceValueDisplay.textContent = debounceSlider.value;
        saveSettings();
    });
    
    menuClickSlider.addEventListener('input', () => {
        menuClickValueDisplay.textContent = menuClickSlider.value;
        saveSettings();
    });

    // [NEW] 監聽下拉式選單的更改
    filterOptionSelect.addEventListener('change', (e) => {
        const newIndex = parseInt(e.target.value, 10);
        
        if (!currentPrefs[currentLangKey]) {
            currentPrefs[currentLangKey] = { options: [], selectedIndex: 2 };
        }
        
        // 更新該語言所選擇的 Index
        currentPrefs[currentLangKey].selectedIndex = newIndex;
        
        // 寫入 Storage 並通知 Content Script 更新
        chrome.storage.sync.set({ langPreferences: currentPrefs }, () => {
            chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
                const currentTab = tabs[0];
                if (currentTab && currentTab.url && currentTab.url.includes("facebook.com")) {
                    chrome.tabs.sendMessage(currentTab.id, {
                        type: "PREFS_UPDATED",
                        langPreferences: currentPrefs
                    }).catch(() => {});
                }
            });
        });
    });

    // 即時同步 UI 顯示 (當在 FB 頁面上首次抓到選單選項時，立刻反映在 popup 上)
    chrome.storage.onChanged.addListener((changes, namespace) => {
        if (namespace === 'sync') {
            if (changes.detectedLang) {
                detectedLangDisplay.textContent = changes.detectedLang.newValue.toUpperCase();
            }
            if (changes.savedNativeLangKey) {
                currentLangKey = changes.savedNativeLangKey.newValue;
                renderDropdown();
            }
            if (changes.langPreferences) {
                currentPrefs = changes.langPreferences.newValue;
                renderDropdown();
            }
        }
    });

    // --- Footer Buttons Event Listeners ---
    if (websiteBtn) {
        websiteBtn.addEventListener('click', () => {
            chrome.tabs.create({ url: LINKS.website });
        });
    }

    if (coffeeBtn) {
        coffeeBtn.addEventListener('click', () => {
            chrome.tabs.create({ url: LINKS.coffee });
        });
    }

    if (emailBtn) {
        emailBtn.addEventListener('click', () => {
            const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${LINKS.email}`;
            chrome.tabs.create({ url: gmailUrl });
        });
    }
});