// --- 全域設定變數 ---
let debounceDelay = 150; 
let menuWaitTimeout = 3000; 

let savedNativeLangKey = 'en';

// [NEW] 新增儲存語言偏好設定的物件 (紀錄各語言的所有選項與選取的 Index)
let langPreferences = {};

// --- 載入使用者設定 ---
function loadSettings() {
    if (chrome && chrome.storage && chrome.storage.sync) {
        chrome.storage.sync.get({
            debounceDelay: 150, 
            menuClickDelay: 50, 
            savedNativeLangKey: 'en',
            langPreferences: {} // [NEW] 載入選項紀錄
        }, (items) => {
            if (chrome.runtime.lastError) return;
            debounceDelay = items.debounceDelay;
            savedNativeLangKey = items.savedNativeLangKey;
            langPreferences = items.langPreferences;
        });
    }
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type === "SETTINGS_UPDATED") {
        debounceDelay = request.settings.debounceDelay;
        sendResponse({ status: "設定已收到" });
    } else if (request.type === "PREFS_UPDATED") {
        // [NEW] 接收來自 popup 的偏好設定更新
        langPreferences = request.langPreferences;
        sendResponse({ status: "偏好已收到" });
    }
    return true;
});

loadSettings();

// --- I18N 關鍵字資料庫 ---
const i18nKeywords = {
    "en": ["Most relevant"],
    "es": ["Más relevantes", "Más pertinentes"],
    "fr": ["Plus pertinents"],
    "de": ["Relevanteste", "Relevanteste zuerst"],
    "it": ["Più rilevanti", "Più pertinenti"],
    "pt": ["Mais relevantes"],
    "ru": ["Самые актуальные"],
    "pl": ["Najbardziej istotne", "Najtrafniejsze"],
    "cs": ["Nejrelevantnější"],
    "sk": ["Najrelevantnejšie"],
    "sl": ["Najustreznejši"],
    "hr": ["Najrelevantniji"],
    "sr": ["Најрелевантнији"],
    "bg": ["Най-подходящи"],
    "uk": ["Найактуальніші"],
    "sv": ["Mest relevant", "Mest relevanta"],
    "da": ["Mest relevant", "Mest relevante"],
    "no": ["Mest relevant"],
    "fi": ["Olennaisimmat", "Osuvimmat"],
    "zh-Hans": ["最相关"],
    "zh-Hant": ["最相關"],
    "ja": ["関連度の高い順"],
    "ko": ["관련성 높은 댓글"],
    "th": ["เกี่ยวข้องมากที่สุด"],
    "vi": ["Có liên quan nhất", "Phù hợp nhất"],
    "id": ["Paling relevan"],
    "ms": ["Paling berkaitan", "Paling relevan"],
    "fil": ["Pinaka may kaugnayan", "Pinakanauugnay"],
    "bn": ["সবচেয়ে প্রাসঙ্গিক"],
    "ar": ["الأكثر صلة", "الأكثر ملاءمة"],
    "he": ["הכי רלוНטי", "הרלוונטיות ביותר"],
    "hi": ["सबसे प्रासंगिक"],
    "tr": ["En ilgili", "En alakalı"],
    "nl": ["Meest relevant"],
    "hu": ["A legrelevánsabbak"],
    "el": ["Τα πιο σχετικά"],
    "ro": ["Cele mai relevante"]
};

const langDisplayNames = {
    "en": "English", "es": "Español", "fr": "Français", "de": "Deutsch",
    "it": "Italiano", "pt": "Português", "ru": "Русский", "pl": "Polski",
    "cs": "Čeština", "sk": "Slovenčina", "sl": "Slovenščina", "hr": "Hrvatski",
    "sr": "Српски", "bg": "Български", "uk": "Українська", "sv": "Svenska",
    "da": "Dansk", "no": "Norsk", "fi": "Suomi", "zh-Hans": "简体中文",
    "zh-Hant": "繁體中文", "ja": "日本語", "ko": "한국어", "th": "ภาษาไทย",
    "vi": "Tiếng Việt", "id": "Bahasa Indonesia", "ms": "Bahasa Melayu",
    "fil": "Filipino", "bn": "বাংলা", "ar": "العربية", "he": "עברית",
    "hi": "हिन्दी", "tr": "Türkçe", "nl": "Nederlands", "hu": "Magyar",
    "el": "Ελληνικά", "ro": "Română"
};

let currentDetectedLangKey = null;

function getKeywords() {
    const metaLocale = document.querySelector('meta[property="og:locale"]');
    let rawLang = '';

    if (metaLocale && metaLocale.content) {
        rawLang = metaLocale.content;
    } else {
        rawLang = document.documentElement.lang || navigator.language;
    }

    const lang = rawLang ? rawLang.toLowerCase().replace('_', '-') : 'auto';

    if (lang === 'auto') {
        if (savedNativeLangKey && i18nKeywords[savedNativeLangKey]) {
            return i18nKeywords[savedNativeLangKey];
        }
        return i18nKeywords['en'];
    }

    let detectedKey = 'en';

    if (lang.startsWith('zh')) {
        if (lang.includes('hans') ) {
            detectedKey = 'zh-Hans';
        } else {
            detectedKey = 'zh-Hant';
        }
    } else if (i18nKeywords[lang]) {
        detectedKey = lang;
    } else {
        const primaryLang = lang.split('-')[0];
        if (i18nKeywords[primaryLang]) {
            detectedKey = primaryLang;
        }
    }

    if (detectedKey !== savedNativeLangKey) {
        savedNativeLangKey = detectedKey;
        if (chrome.storage && chrome.storage.sync) {
            chrome.storage.sync.set({ savedNativeLangKey: detectedKey });
        }
    }

    if (currentDetectedLangKey !== detectedKey) {
        currentDetectedLangKey = detectedKey;
        const displayName = langDisplayNames[detectedKey] || detectedKey.toUpperCase();
        if (chrome.storage && chrome.storage.sync) {
            chrome.storage.sync.set({ detectedLang: displayName });
        }
    }

    return i18nKeywords[detectedKey];
}

const HIDE_STYLE_ID = 'fb-sorter-hide-menu-style';

function injectHidingStyle() {
    if (document.getElementById(HIDE_STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = HIDE_STYLE_ID;
    style.innerHTML = `
        div[role="menu"],
        [data-pagelet] div[role="menu"],
        #mount_0_0 div[role="menu"],
        [data-visualcompletion] div[role="menu"] {
            opacity: 0.001 !important; 
            transition: none !important;
            display: block !important;
        }
    `;
    document.head.appendChild(style);
}

function removeHidingStyle() {
    const styleElement = document.getElementById(HIDE_STYLE_ID);
    if (styleElement) {
        styleElement.remove();
    }
}

function isVisible(elem) {
    if (!(elem instanceof Element)) return false;
    const style = getComputedStyle(elem);
    if (style.display === 'none') return false;
    if (style.visibility !== 'visible') return false;
    if (style.opacity === '0') return false;
    return (elem.offsetWidth || elem.offsetHeight || elem.getClientRects().length);
}

function simulateClick(element) {
    if (!element) return;
    const opts = { bubbles: true, cancelable: true, view: window, buttons: 1 };
    element.dispatchEvent(new MouseEvent('pointerdown', opts));
    element.dispatchEvent(new MouseEvent('mousedown', opts));
    element.dispatchEvent(new MouseEvent('pointerup', opts));
    element.dispatchEvent(new MouseEvent('mouseup', opts));
    element.click();
}

// [NEW] 輔助函數：精準擷取選單的主要標題文字，避免抓到過長的描述敘述
function getPrimaryItemText(element, fallbackIndex) {
    try {
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, null, false);
        let node;
        while (node = walker.nextNode()) {
            const text = node.nodeValue.trim();
            if (text.length > 0) {
                if (text.length === 1 && !/[a-zA-Z0-9\u4e00-\u9fa5\u3040-\u30FF\uAC00-\uD7AF\u0400-\u04FF]/.test(text)) {
                    continue;
                }
                return text;
            }
        }

        const inner = element.innerText;
        if (inner) {
            const lines = inner.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);
            if (lines.length > 0) return lines[0];
        }

        const content = element.textContent.trim();
        return content ? content : `Option ${fallbackIndex + 1}`;
    } catch (e) {
        return `Option ${fallbackIndex + 1}`;
    }
}

function waitForMenuToAppear() {
    return new Promise((resolve) => {
        const startTime = Date.now();
        const check = () => {
            const menuItems = document.querySelectorAll('div[role="menuitem"]');
            if (menuItems.length > 0) {
                const menu = menuItems[0].closest('div[role="menu"]') || menuItems[0].parentElement;
                resolve(menu);
            } else if (Date.now() - startTime > menuWaitTimeout) {
                resolve(null);
            } else {
                requestAnimationFrame(check);
            }
        };
        check();
    });
}

let isProcessing = false;

async function processCommentSections() {
    if (isProcessing) return;

    const potentialButtons = document.querySelectorAll('div[role="button"][aria-haspopup="menu"]:not([data-fb-sorter-status="done"])');
    if (!chrome.runtime?.id) return;

    const keywords = getKeywords();
    const escapedKeywords = keywords.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const sortRegex = new RegExp(escapedKeywords.join('|'));

    for (const button of potentialButtons) {
        if (!button.isConnected || !isVisible(button)) continue;

        const retries = parseInt(button.getAttribute('data-fb-sorter-retries') || '0', 10);
        if (retries > 3) {
            button.setAttribute('data-fb-sorter-status', 'done');
            continue;
        }

        const buttonText = button.textContent.trim();
        if (!buttonText || !sortRegex.test(buttonText)) continue;

        isProcessing = true;
        button.setAttribute('data-fb-sorter-status', 'processing');
        
        const isAlreadyExpanded = button.getAttribute('aria-expanded') === 'true';

        injectHidingStyle();
        if (!isAlreadyExpanded) {
            simulateClick(button);
        }

        const menu = await waitForMenuToAppear();

        if (menu) {
            const menuItems = document.querySelectorAll('div[role="menuitem"]');
            if (menuItems.length > 0) {
                
                const itemTexts = Array.from(menuItems).map((item, idx) => {
                    return getPrimaryItemText(item, idx);
                });

                let prefs = langPreferences[currentDetectedLangKey];

                // [FIXED LOGIC] 更新儲存選項字串，但絕不隨意降級使用者的 selectedIndex
                if (!prefs || JSON.stringify(prefs.options) !== JSON.stringify(itemTexts)) {
                    // 保留使用者先前的選擇，若無則預設為 2 (第3個)
                    const savedIndex = (prefs && prefs.selectedIndex !== undefined) ? prefs.selectedIndex : 2;
                    
                    prefs = {
                        options: itemTexts,
                        selectedIndex: savedIndex 
                    };
                    langPreferences[currentDetectedLangKey] = prefs;
                    
                    if (chrome.storage && chrome.storage.sync) {
                        chrome.storage.sync.set({ langPreferences: langPreferences });
                    }
                }

                // 決定本次要點擊的 Index
                let targetIndex = prefs.selectedIndex;

                // [FIXED LOGIC] 防呆：如果使用者設定的 index 大於「這篇貼文」的選項總數，
                // 僅在這次操作中退回點擊最後一個選項，但「不會」改寫 storage 裡的全域設定。
                if (targetIndex >= menuItems.length || targetIndex < 0) {
                    targetIndex = menuItems.length - 1;
                }

                const targetItem = menuItems[targetIndex];
                simulateClick(targetItem);
                button.setAttribute('data-fb-sorter-status', 'done');
            } else {
                const currentRetries = parseInt(button.getAttribute('data-fb-sorter-retries') || '0', 10);
                button.setAttribute('data-fb-sorter-retries', (currentRetries + 1).toString());
                button.removeAttribute('data-fb-sorter-status');
            }
        } else {
            const currentRetries = parseInt(button.getAttribute('data-fb-sorter-retries') || '0', 10);
            button.setAttribute('data-fb-sorter-retries', (currentRetries + 1).toString());
            button.removeAttribute('data-fb-sorter-status');
        }
        
        setTimeout(() => {
            removeHidingStyle();
            isProcessing = false;
        }, 400);

        break; 
    }
    
    if (potentialButtons.length === 0) {
        isProcessing = false;
    }
}

const htmlObserver = new MutationObserver((mutations) => {
    let shouldReset = false;
    for (const mutation of mutations) {
        if (mutation.attributeName === 'lang' || mutation.attributeName === 'class') {
            shouldReset = true;
            break;
        }
    }

    if (shouldReset) {
        currentDetectedLangKey = null;
        setTimeout(() => {
            const processedButtons = document.querySelectorAll('[data-fb-sorter-status], [data-fb-sorter-retries]');
            processedButtons.forEach(btn => {
                btn.removeAttribute('data-fb-sorter-status');
                btn.removeAttribute('data-fb-sorter-retries');
            });
            clearTimeout(window.fbSorterDebounce);
            processCommentSections();
        }, 200); 
    }
});

htmlObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['lang', 'class']
});

const bodyObserver = new MutationObserver(() => {
    clearTimeout(window.fbSorterDebounce);
    window.fbSorterDebounce = setTimeout(processCommentSections, debounceDelay);
});

bodyObserver.observe(document.body, {
    childList: true,
    subtree: true
});

setInterval(() => {
    if (!isProcessing) {
        processCommentSections();
    }
}, 2000);

processCommentSections();