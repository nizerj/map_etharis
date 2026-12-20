// --- STORAGE & INDEXEDDB ---
const DB_NAME = 'GrimMapDB';
const STORE_NAME = 'images';

function openDB() {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = (e) => {
            e.target.result.createObjectStore(STORE_NAME);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
}

async function saveImageToDB(base64) {
    try {
        const db = await openDB();
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(base64, 'currentMapImage');
        return new Promise((resolve) => {
            tx.oncomplete = () => resolve();
        });
    } catch (e) {
        console.error("DB Save Failed", e);
        showToast("Error saving huge image!");
    }
}

async function getImageFromDB() {
    try {
        const db = await openDB();
        return new Promise((resolve) => {
            const tx = db.transaction(STORE_NAME, 'readonly');
            const req = tx.objectStore(STORE_NAME).get('currentMapImage');
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => resolve(null);
        });
    } catch (e) {
        return null;
    }
}

// Save State (splits large map image into IndexedDB)
function saveState() {
    const stateToSave = {
        ...appState,
        mapImage: null
    };

    localStorage.setItem('grim_map_data', JSON.stringify(stateToSave));

    if (appState.mapImage) {
        saveImageToDB(appState.mapImage);
    }
}

// --- FILE HANDLING ---
function handleFileLoad(file, isJSON) {
    if (!file) return;
    const reader = new FileReader();
    document.body.style.cursor = 'wait';

    reader.onload = function (evt) {
        document.body.style.cursor = 'default';
        if (isJSON) {
            try {
                const data = JSON.parse(evt.target.result);
                appState = { ...appState, ...data };

                saveState();
                initMapInterface();
                showToast("Backup Loaded");
            } catch (err) {
                console.error(err);
                alert("Error reading JSON.");
            }
        } else {
            appState.mapImage = evt.target.result;

            if (appState.pins.length > 0) {
                const keepPins = confirm("Keep existing locations aligned to this new map?\n\nOK = Keep Pins\nCancel = Clear All Pins");
                if (!keepPins) {
                    appState.pins = [];
                }
            } else {
                appState.pins = [];
            }

            saveState();
            initMapInterface();
            showToast("Map Image Updated");
        }
    };

    if (isJSON) reader.readAsText(file);
    else reader.readAsDataURL(file);
}

// --- EXPORT & RESET ---
function downloadJson(data, filename) {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(data));
    const node = document.createElement('a');
    node.setAttribute("href", dataStr);
    node.setAttribute("download", filename);
    document.body.appendChild(node);
    node.click();
    node.remove();
}

function exportData() {
    downloadJson(appState, "grim_map_backup.json");
}

function exportPlayerData() {
    const stateCopy = JSON.parse(JSON.stringify(appState));
    stateCopy.pins = stateCopy.pins.filter(pin => pin.size !== 'quest');
    downloadJson(stateCopy, "etharis_map_players.json");
}

async function resetData() {
    if (confirm("Delete EVERYTHING? This cannot be undone.")) {
        localStorage.removeItem('grim_map_data');

        try {
            const db = await openDB();
            const tx = db.transaction(STORE_NAME, 'readwrite');
            tx.objectStore(STORE_NAME).clear();
            tx.oncomplete = () => {
                location.reload();
            };
        } catch (e) {
            console.error("Error clearing DB:", e);
            location.reload();
        }
    }
}
