// --- STATE MANAGEMENT ---
let appState = {
    mapImage: null,
    pins: [],
    folders: [],
    lastPinSize: 'big',
    lastShowLabel: true,
    grid: {
        cols: 20,
        type: 'none' // 'hex', 'square', or 'none'
    },
    travelScale: {
        distance: 24,
        unit: 'mi',
        pace: 'normal'
    }
};

let filterConfig = {
    capitals: true,
    places: true,
    regions: true,
    quests: true,
    grid: true
};

// --- NAVIGATION ---
function switchTab(tabId) {
    document.querySelectorAll('.section').forEach(el => {
        el.style.display = 'none';
        el.classList.remove('active');
    });
    const targetId = (tabId === 'setup') ? 'map' : tabId;
    const target = document.getElementById(targetId + '-section');
    if (target) {
        target.style.display = 'block';
        target.classList.add('active');
    }
    document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
    const navItem = document.getElementById('nav-' + targetId);
    if (navItem) navItem.classList.add('active');

    if (tabId === 'locations') renderLocationsList();

    // Auto-close sidebar on mobile after switching tabs
    if (window.innerWidth <= 768) {
        document.getElementById('sidebar').classList.remove('mobile-open');
        document.getElementById('mobile-overlay').classList.remove('active');
    }
}

function closeSetup() {
    const setupModal = document.getElementById('setup-section');
    if (setupModal) {
        setupModal.style.display = 'none';
        setupModal.classList.remove('active');
    }
}

function toggleSidebar() {
    document.body.classList.toggle('collapsed');

    setTimeout(() => {
        window.dispatchEvent(new Event('resize'));
    }, 300);
}

function toggleMobileSidebar() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('mobile-overlay');

    sidebar.classList.toggle('mobile-open');
    overlay.classList.toggle('active', sidebar.classList.contains('mobile-open'));
}

// --- MODALS & TOAST ---
function closeModals() {
    document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active'));
}

function showToast(msg) {
    const t = document.getElementById('toaster');
    if (t) {
        t.innerText = msg;
        t.style.opacity = '1';
        setTimeout(() => { t.style.opacity = '0'; }, 2000);
    }
}

// --- TEXT FORMATTING ---
function applyTag(el, startTag, endTag) {
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const text = el.value;
    const selected = text.substring(start, end);
    const replacement = startTag + selected + endTag;
    el.value = text.substring(0, start) + replacement + text.substring(end);
    const newCursorPos = selected.length > 0 ? start + replacement.length : start + startTag.length;
    el.selectionStart = el.selectionEnd = newCursorPos;
}

function formatField(fieldId, startTag, endTag) {
    const el = document.getElementById(fieldId);
    if (!el) return;
    el.focus();
    applyTag(el, startTag, endTag);
}

function formatText(text) {
    if (!text) return '<em>No description added.</em>';
    return text
        .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        .replace(/\*\*(.*?)\*\*/g, '<b>$1</b>')
        .replace(/&lt;r&gt;(.*?)&lt;\/r&gt;/g, '<span class="fmt-red">$1</span>')
        .replace(/\n/g, '<br>');
}

// --- INITIALIZATION ---
document.addEventListener('DOMContentLoaded', async () => {
    // 1. Load Settings & Pins (LocalStorage)
    const savedData = localStorage.getItem('grim_map_data');
    if (savedData) {
        try {
            const parsed = JSON.parse(savedData);
            appState = { ...appState, ...parsed };
        } catch (e) {
            console.error("Save data corrupted", e);
        }
    }

    // 2. Load Map Image (IndexedDB)
    const savedImage = await getImageFromDB();
    if (savedImage) {
        appState.mapImage = savedImage;
    }

    // Ensure folders and travelScale exist if loading old data
    if (!appState.folders) {
        appState.folders = [];
    }
    if (!appState.travelScale) {
        appState.travelScale = { distance: 24, unit: 'mi', pace: 'normal' };
    }

    // Modal & Quick Search Close Logic (Esc Key & Outside Click)
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeModals();
            closeMapSearch();
        }
        // Quick search hotkey "/" when not typing in an input
        if (e.key === '/' && e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA') {
            const mapSection = document.getElementById('map-section');
            if (mapSection && mapSection.classList.contains('active')) {
                e.preventDefault();
                openMapSearch();
            }
        }
    });

    window.addEventListener('click', (e) => {
        if (e.target.classList.contains('modal-overlay')) {
            closeModals();
        }
    });

    // 3. Setup Inputs
    const mapInput = document.getElementById('map-upload');
    const jsonInput = document.getElementById('json-upload');

    if (mapInput) mapInput.addEventListener('change', (e) => handleFileLoad(e.target.files[0], false));
    if (jsonInput) jsonInput.addEventListener('change', (e) => handleFileLoad(e.target.files[0], true));

    // 4. Initialize Map Interactions
    initMapInteractions();

    // 5. Initialize View
    if (appState.mapImage) {
        initMapInterface();
    } else {
        const setupModal = document.getElementById('setup-section');
        if (setupModal) {
            setupModal.style.display = 'flex';
            setupModal.classList.add('active');
        }
    }
});

// --- TEXT FORMATTING SHORTCUTS ---
document.addEventListener('keydown', function (e) {
    if (e.target.tagName !== 'TEXTAREA' && e.target.type !== 'text') return;

    // Ctrl+B for Bold (**text**)
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        applyTag(e.target, '**', '**');
    }

    // Ctrl+; for Red Color (<r>text</r>)
    if ((e.ctrlKey || e.metaKey) && e.key === ';') {
        e.preventDefault();
        applyTag(e.target, '<r>', '</r>');
    }
});
