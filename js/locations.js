// --- POPUPS & EDITORS ---
function openNoteModal(id) {
    const pin = appState.pins.find(p => p.id === id);
    if (!pin) return;

    document.getElementById('view-pin-title').innerText = pin.name;
    document.getElementById('edit-pin-id').value = pin.id;

    const rawText = pin.description || "";
    document.getElementById('edit-pin-desc').value = rawText;

    const displayBox = document.getElementById('view-pin-display');
    displayBox.innerHTML = formatText(rawText);

    displayBox.style.display = 'block';
    document.getElementById('edit-pin-desc').style.display = 'none';
    const fmtBar = document.getElementById('view-pin-format-bar');
    if (fmtBar) fmtBar.style.display = 'none';

    document.getElementById('modal-view-pin').classList.add('active');
}

function enableEditMode() {
    document.getElementById('view-pin-display').style.display = 'none';
    const fmtBar = document.getElementById('view-pin-format-bar');
    if (fmtBar) fmtBar.style.display = 'flex';
    const textArea = document.getElementById('edit-pin-desc');
    textArea.style.display = 'block';
    textArea.focus();
}

function savePinDetails() {
    const id = parseInt(document.getElementById('edit-pin-id').value);
    const desc = document.getElementById('edit-pin-desc').value;

    updatePinData(id, null, desc, null, null, null);

    document.getElementById('view-pin-display').innerHTML = formatText(desc);
    document.getElementById('edit-pin-desc').style.display = 'none';
    const fmtBar = document.getElementById('view-pin-format-bar');
    if (fmtBar) fmtBar.style.display = 'none';
    document.getElementById('view-pin-display').style.display = 'block';

    showToast("Note Saved");
}

function deletePin() {
    const id = parseInt(document.getElementById('edit-pin-id').value);
    if (confirm("Delete Location?")) {
        appState.pins = appState.pins.filter(p => p.id !== id);
        saveState();
        renderPins();
        closeModals();
    }
}

function openListEditModal(id) {
    const pin = appState.pins.find(p => p.id === id);
    if (!pin) return;
    document.getElementById('list-edit-id').value = pin.id;
    document.getElementById('list-edit-name').value = pin.name;
    document.getElementById('list-edit-desc').value = pin.description || "";
    document.getElementById('list-edit-capital').checked = pin.isCapital || false;
    document.getElementById('list-edit-visible').checked = pin.showLabel !== false;

    const currentSize = pin.size || 'big';
    const radios = document.getElementsByName('edit-pin-size');
    for (const r of radios) {
        if (r.value === currentSize) r.checked = true;
    }

    document.getElementById('modal-list-edit').classList.add('active');
}

function saveListDetails() {
    const id = parseInt(document.getElementById('list-edit-id').value);
    const name = document.getElementById('list-edit-name').value;
    const desc = document.getElementById('list-edit-desc').value;
    const isCap = document.getElementById('list-edit-capital').checked;
    const showLabel = document.getElementById('list-edit-visible').checked;
    const size = document.querySelector('input[name="edit-pin-size"]:checked').value;

    updatePinData(id, name, desc, isCap, size, showLabel);
    renderLocationsList();
    renderPins();
    closeModals();
    showToast("Saved");
}

function deletePinFromList() {
    const id = parseInt(document.getElementById('list-edit-id').value);
    if (confirm("Delete this location?")) {
        appState.pins = appState.pins.filter(p => p.id !== id);
        saveState();
        renderPins();
        renderLocationsList();
        closeModals();
    }
}

function updatePinData(id, name, desc, isCap, size, showLabel) {
    const pinIndex = appState.pins.findIndex(p => p.id === id);
    if (pinIndex > -1) {
        if (name) appState.pins[pinIndex].name = name;
        if (desc !== null) appState.pins[pinIndex].description = desc;
        if (isCap !== null) appState.pins[pinIndex].isCapital = isCap;
        if (size) appState.pins[pinIndex].size = size;
        if (showLabel !== null && showLabel !== undefined) appState.pins[pinIndex].showLabel = showLabel;
        saveState();
    }
}

// --- LOCATIONS LIST & FOLDERS ---
function renderLocationsList() {
    const grid = document.getElementById('locations-grid');
    if (!grid) return;
    grid.innerHTML = '';

    const searchInput = document.getElementById('locations-search');
    const query = searchInput ? searchInput.value.trim().toLowerCase() : '';
    const filteredPins = appState.pins.filter(pin => {
        if (!query) return true;
        return pin.name.toLowerCase().includes(query) ||
            (pin.description && pin.description.toLowerCase().includes(query));
    });

    if (query && filteredPins.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'locations-empty';
        empty.innerText = `No locations match "${searchInput.value.trim()}".`;
        grid.appendChild(empty);
        return;
    }

    // 1. Render Folders
    appState.folders.forEach(folder => {
        const hasMatches = filteredPins.some(p => p.folderId === folder.id);
        if (query && !hasMatches) return;

        const folderEl = document.createElement('div');
        folderEl.className = 'folder-container';

        folderEl.ondragover = (e) => handleDragOver(e, folderEl);
        folderEl.ondragleave = (e) => handleDragLeave(e, folderEl);
        folderEl.ondrop = (e) => handleFolderDrop(e, folder.id);

        const isCollapsed = query ? false : folder.isCollapsed;
        const arrowClass = isCollapsed ? 'closed' : '';
        const contentClass = isCollapsed ? 'collapsed' : '';

        folderEl.innerHTML = `
            <div class="folder-header" onclick="toggleFolder(${folder.id})">
                <div style="display:flex; align-items:center;">
                    <i class="ph-fill ph-caret-down folder-toggle ${arrowClass}"></i>
                    <span><i class="ph-fill ph-folder"></i> ${folder.name}</span>
                </div>
                <i class="ph ph-trash" style="color: #666; cursor: pointer;" onclick="deleteFolder(${folder.id}, event)" title="Delete Folder"></i>
            </div>
            <div class="folder-items ${contentClass}" id="folder-${folder.id}"></div>
        `;
        grid.appendChild(folderEl);
    });

    // 2. Render Unassigned Area
    const rootEl = document.createElement('div');
    rootEl.className = 'card-grid';
    rootEl.style.marginTop = '20px';
    rootEl.style.minHeight = '100px';
    rootEl.style.borderTop = '1px solid #333';
    rootEl.style.paddingTop = '10px';

    rootEl.ondragover = (e) => handleDragOver(e, rootEl);
    rootEl.ondragleave = (e) => handleDragLeave(e, rootEl);
    rootEl.ondrop = (e) => handleFolderDrop(e, null);

    grid.appendChild(rootEl);

    // 3. Render Pins
    filteredPins.forEach(pin => {
        const card = createPinCard(pin);

        if (pin.folderId && appState.folders.find(f => f.id === pin.folderId)) {
            const container = document.getElementById(`folder-${pin.folderId}`);
            if (container) container.appendChild(card);
        } else {
            rootEl.appendChild(card);
        }
    });
}

function createPinCard(pin) {
    const card = document.createElement('div');
    card.className = 'location-card';
    card.draggable = true;

    card.onclick = (e) => {
        e.stopPropagation();
        openListEditModal(pin.id);
    };

    card.ondragstart = (e) => {
        e.dataTransfer.setData("text/pin-id", pin.id);
        e.dataTransfer.effectAllowed = "move";
        card.style.opacity = "0.5";
        e.stopPropagation();
    };

    card.ondragend = () => {
        card.style.opacity = "1";
        document.querySelectorAll('.drag-target-active').forEach(el => el.classList.remove('drag-target-active'));
        document.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
    };

    card.ondragover = (e) => {
        e.preventDefault();
        e.stopPropagation();
        card.classList.add('drag-target-active');
    };

    card.ondragleave = () => {
        card.classList.remove('drag-target-active');
    };

    card.ondrop = (e) => {
        e.preventDefault();
        e.stopPropagation();
        card.classList.remove('drag-target-active');
        const sourceId = parseInt(e.dataTransfer.getData("text/pin-id"));
        handleCardReorderDrop(sourceId, pin.id);
    };

    const titleHTML = pin.isCapital
        ? `<i class="ph-fill ph-star" style="color:var(--accent-gold)"></i> ${pin.name}`
        : pin.name;

    card.innerHTML = `
        <div class="loc-card-header">
            <div class="loc-title">${titleHTML}</div>
            <button type="button" class="btn-icon-sm loc-jump-btn" title="Jump to pin on map"
                onclick="event.stopPropagation(); jumpToPin(${pin.id})">
                <i class="ph ph-crosshair"></i>
            </button>
        </div>
        <div class="loc-coords">X: ${Math.round(pin.x)}% | Y: ${Math.round(pin.y)}%</div>
        <div class="loc-desc">${formatText(pin.description)}</div>
    `;
    return card;
}

function createNewFolder() {
    const name = prompt("Enter Folder Name:");
    if (name) {
        if (!appState.folders) appState.folders = [];
        appState.folders.push({ id: Date.now(), name: name });
        saveState();
        renderLocationsList();
    }
}

function toggleFolder(id) {
    const folder = appState.folders.find(f => f.id === id);
    if (folder) {
        folder.isCollapsed = !folder.isCollapsed;
        saveState();
        renderLocationsList();
    }
}

function deleteFolder(folderId, event) {
    event.stopPropagation();
    if (confirm("Delete folder? Pins inside will be moved to the main list.")) {
        appState.pins.forEach(p => {
            if (p.folderId === folderId) p.folderId = null;
        });
        appState.folders = appState.folders.filter(f => f.id !== folderId);
        saveState();
        renderLocationsList();
    }
}

// --- DRAG AND DROP HANDLERS ---
function handleDragOver(e, el) {
    e.preventDefault();
    el.classList.add('drag-over');
}

function handleDragLeave(e, el) {
    el.classList.remove('drag-over');
}

function handleFolderDrop(e, targetFolderId) {
    e.preventDefault();
    e.stopPropagation();
    document.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));

    const pinId = parseInt(e.dataTransfer.getData("text/pin-id"));
    if (!pinId) return;

    const pinIndex = appState.pins.findIndex(p => p.id === pinId);
    if (pinIndex > -1) {
        const pin = appState.pins[pinIndex];
        pin.folderId = targetFolderId;

        appState.pins.splice(pinIndex, 1);
        appState.pins.push(pin);

        saveState();
        renderLocationsList();
    }
}

function handleCardReorderDrop(sourceId, targetId) {
    if (sourceId === targetId) return;

    const sourceIndex = appState.pins.findIndex(p => p.id === sourceId);
    const targetIndex = appState.pins.findIndex(p => p.id === targetId);

    if (sourceIndex > -1 && targetIndex > -1) {
        const sourcePin = appState.pins[sourceIndex];
        const targetPin = appState.pins[targetIndex];

        sourcePin.folderId = targetPin.folderId;
        appState.pins.splice(sourceIndex, 1);

        const newTargetIndex = appState.pins.findIndex(p => p.id === targetId);
        appState.pins.splice(newTargetIndex, 0, sourcePin);

        saveState();
        renderLocationsList();
    }
}
