// --- MAP INTERACTION STATE ---
let tempPinData = {};
let isPlacingPin = false;

let isMeasureMode = false;
let isDraggingMeasure = false;
let isDraggingHexMeasure = false;
let measureStartX = 0;
let measureStartY = 0;
let hasMovedDuringMeasure = false;
let measurePathCells = [];
let lastProcessedHexId = null;

let isMapPanning = false;
let panStartX = 0;
let panStartY = 0;
let scrollStartLeft = 0;
let scrollStartTop = 0;

// --- MAP INITIALIZATION ---
function initMapInterface() {
    const mapImg = document.getElementById('world-map');
    if (mapImg) {
        mapImg.src = appState.mapImage;
        mapImg.onload = () => renderGrid();
    }

    renderPins();

    const slider = document.getElementById('zoom-slider');
    if (slider) {
        updateMapZoom(slider.value);
    }

    if (appState.grid) {
        document.getElementById('grid-cols').value = appState.grid.cols || 20;

        const radios = document.getElementsByName('grid-type');
        const type = appState.grid.type || 'none';
        for (const r of radios) {
            if (r.value === type) r.checked = true;
        }

        renderGrid();
    }

    const closeBtn = document.getElementById('setup-close-btn');
    if (closeBtn) closeBtn.style.display = 'block';
    closeSetup();
    switchTab('map');
}

function initMapInteractions() {
    const pinsLayer = document.getElementById('pins-layer');
    if (pinsLayer) {
        pinsLayer.addEventListener('click', function (e) {
            if (isPlacingPin) {
                const rect = this.getBoundingClientRect();
                const x = ((e.clientX - rect.left) / rect.width) * 100;
                const y = ((e.clientY - rect.top) / rect.height) * 100;

                const newPin = {
                    id: Date.now(),
                    x: x,
                    y: y,
                    name: tempPinData.name,
                    description: "",
                    showLabel: tempPinData.showLabel,
                    isCapital: tempPinData.isCapital,
                    size: tempPinData.size || 'big'
                };

                appState.pins.push(newPin);
                saveState();
                renderPins();
                isPlacingPin = false;
                document.getElementById('map-section').classList.remove('crosshair-mode');
            } else if (!isMeasureMode && !isDraggingMeasure && !isDraggingHexMeasure) {
                clearMeasure();
            }
        });

        pinsLayer.addEventListener('mousedown', function (e) {
            if (!isMeasureMode) return;
            e.preventDefault();

            if (e.button === 0) {
                isDraggingMeasure = true;
                hasMovedDuringMeasure = false;
                clearMeasure();

                const rect = this.getBoundingClientRect();
                measureStartX = e.clientX - rect.left;
                measureStartY = e.clientY - rect.top;

                const line = document.getElementById('measure-line');
                const tooltip = document.getElementById('measure-tooltip');

                line.setAttribute('x1', measureStartX);
                line.setAttribute('y1', measureStartY);
                line.setAttribute('x2', measureStartX);
                line.setAttribute('y2', measureStartY);
                line.style.display = 'block';

                tooltip.style.display = 'block';
                tooltip.style.left = (measureStartX + 15) + 'px';
                tooltip.style.top = (measureStartY + 15) + 'px';
                tooltip.innerText = "0 Days";
            } else if (e.button === 1) {
                isDraggingHexMeasure = true;
                hasMovedDuringMeasure = false;
                lastProcessedHexId = null;

                const line = document.getElementById('measure-line');
                if (line) line.style.display = 'none';

                addCellToMeasure(e);
            }
        });

        window.addEventListener('mousemove', function (e) {
            if (!isMeasureMode) return;

            if (isDraggingMeasure) {
                hasMovedDuringMeasure = true;
                const rect = pinsLayer.getBoundingClientRect();
                let currentX = e.clientX - rect.left;
                let currentY = e.clientY - rect.top;

                currentX = Math.max(0, Math.min(currentX, rect.width));
                currentY = Math.max(0, Math.min(currentY, rect.height));

                const line = document.getElementById('measure-line');
                const tooltip = document.getElementById('measure-tooltip');

                line.setAttribute('x2', currentX);
                line.setAttribute('y2', currentY);

                const dx = currentX - measureStartX;
                const dy = currentY - measureStartY;
                const pixelDistance = Math.sqrt(dx * dx + dy * dy);

                const cols = appState.grid.cols || 20;
                const hexWidth = rect.width / cols;
                const days = Math.round(pixelDistance / hexWidth);

                tooltip.style.left = (currentX + 15) + 'px';
                tooltip.style.top = (currentY + 15) + 'px';
                tooltip.innerText = days + (days === 1 ? " Day" : " Days");
            } else if (isDraggingHexMeasure) {
                hasMovedDuringMeasure = true;
                addCellToMeasure(e);
            }
        });

        window.addEventListener('mouseup', function (e) {
            if (isDraggingMeasure && e.button === 0) {
                isDraggingMeasure = false;
                if (!hasMovedDuringMeasure) clearMeasure();
            }

            if (isDraggingHexMeasure && e.button === 1) {
                isDraggingHexMeasure = false;
                lastProcessedHexId = null;
            }
        });
    }

    // Middle-click panning
    const mapScrollContainer = document.getElementById('map-section');
    if (mapScrollContainer) {
        mapScrollContainer.addEventListener('mousedown', function (e) {
            if (e.button === 1) {
                if (isMeasureMode) return;
                e.preventDefault();
                isMapPanning = true;

                panStartX = e.clientX;
                panStartY = e.clientY;
                scrollStartLeft = mapScrollContainer.scrollLeft;
                scrollStartTop = mapScrollContainer.scrollTop;
                mapScrollContainer.style.cursor = 'grabbing';
            }
        });

        window.addEventListener('mousemove', function (e) {
            if (!isMapPanning) return;
            e.preventDefault();

            const dx = e.clientX - panStartX;
            const dy = e.clientY - panStartY;

            mapScrollContainer.scrollLeft = scrollStartLeft - dx;
            mapScrollContainer.scrollTop = scrollStartTop - dy;
        });

        window.addEventListener('mouseup', function (e) {
            if (e.button === 1 && isMapPanning) {
                isMapPanning = false;
                mapScrollContainer.style.cursor = '';
            }
        });
    }
}

// --- MEASURE TOOL ---
function toggleMeasureMode() {
    isMeasureMode = !isMeasureMode;
    const btn = document.getElementById('btn-measure');
    const container = document.getElementById('map-section');

    if (isMeasureMode) {
        btn.classList.add('active-tool');
        container.classList.add('measure-mode');

        if (isPlacingPin) {
            isPlacingPin = false;
            container.classList.remove('crosshair-mode');
        }
        showToast("Measure Tool: L-Click for Line, Middle-Click for Hexes");
    } else {
        btn.classList.remove('active-tool');
        container.classList.remove('measure-mode');
        clearMeasure();
    }
}

function clearMeasure() {
    const line = document.getElementById('measure-line');
    const tooltip = document.getElementById('measure-tooltip');
    const hexOverlay = document.getElementById('measure-hex-overlay');

    if (line) line.style.display = 'none';
    if (tooltip) tooltip.style.display = 'none';
    if (hexOverlay) hexOverlay.innerHTML = '';

    measurePathCells = [];
    lastProcessedHexId = null;
}

function addCellToMeasure(e) {
    const rect = document.getElementById('pins-layer').getBoundingClientRect();
    const mapImg = document.getElementById('world-map');
    const hexOverlay = document.getElementById('measure-hex-overlay');
    if (!mapImg || !mapImg.naturalWidth || !hexOverlay) return;

    if (!hexOverlay.getAttribute('viewBox')) {
        hexOverlay.setAttribute('viewBox', `0 0 ${mapImg.naturalWidth} ${mapImg.naturalHeight}`);
    }

    const scaleX = mapImg.naturalWidth / rect.width;
    const scaleY = mapImg.naturalHeight / rect.height;
    const mapX = (e.clientX - rect.left) * scaleX;
    const mapY = (e.clientY - rect.top) * scaleY;

    const w = mapImg.naturalWidth;
    const cols = appState.grid.cols || 20;
    const type = appState.grid.type || 'none';
    let targetCell = null;

    if (type === 'square') {
        const size = w / cols;
        const c = Math.floor(mapX / size);
        const r = Math.floor(mapY / size);
        targetCell = {
            id: `sq-${r}-${c}`,
            pathStr: `M${c * size},${r * size} h${size} v${size} h-${size} Z`
        };
    } else {
        const hexW = w / cols;
        const radius = hexW / Math.sqrt(3);
        const hexH = 2 * radius;
        const vertDist = hexH * 0.75;

        const estR = Math.floor(mapY / vertDist);
        const estC = Math.floor(mapX / hexW);

        let minD = Infinity;
        let bestHex = null;

        for (let r = estR - 2; r <= estR + 2; r++) {
            for (let c = estC - 2; c <= estC + 2; c++) {
                const xOffset = (Math.abs(r) % 2 === 1) ? (hexW / 2) : 0;
                const cx = (c * hexW) + xOffset - (hexW / 4);
                const cy = (r * vertDist) + radius;

                const d = Math.pow(mapX - cx, 2) + Math.pow(mapY - cy, 2);
                if (d < minD) {
                    minD = d;
                    bestHex = {
                        id: `hex-${r}-${c}`,
                        pathStr: `M${cx},${cy - radius} L${cx + (hexW / 2)},${cy - (radius / 2)} L${cx + (hexW / 2)},${cy + (radius / 2)} L${cx},${cy + radius} L${cx - (hexW / 2)},${cy + (radius / 2)} L${cx - (hexW / 2)},${cy - (radius / 2)} Z`
                    };
                }
            }
        }
        targetCell = bestHex;
    }

    if (targetCell && targetCell.id !== lastProcessedHexId) {
        lastProcessedHexId = targetCell.id;

        const cellIndex = measurePathCells.indexOf(targetCell.id);
        if (cellIndex > -1) {
            measurePathCells.splice(cellIndex, 1);
            const existingPath = document.getElementById(`path-${targetCell.id}`);
            if (existingPath) existingPath.remove();
        } else {
            measurePathCells.push(targetCell.id);

            const pathEl = document.createElementNS("http://www.w3.org/2000/svg", "path");
            pathEl.setAttribute("id", `path-${targetCell.id}`);
            pathEl.setAttribute("d", targetCell.pathStr);
            pathEl.setAttribute("fill", "rgba(139, 0, 0, 0.4)");
            pathEl.setAttribute("stroke", "var(--accent-red)");
            pathEl.setAttribute("stroke-width", Math.max(3, w / cols / 10));
            hexOverlay.appendChild(pathEl);
        }
    }

    const currentX = e.clientX - rect.left;
    const currentY = e.clientY - rect.top;
    const tooltip = document.getElementById('measure-tooltip');
    tooltip.style.display = 'block';
    tooltip.style.left = (currentX + 15) + 'px';
    tooltip.style.top = (currentY + 15) + 'px';

    const days = measurePathCells.length;
    tooltip.innerText = days + (days === 1 ? " Day" : " Days");
}

// --- FILTER TOGGLES ---
function toggleFilter(type) {
    filterConfig[type] = !filterConfig[type];

    const btns = document.querySelectorAll('.filter-btn');
    const typeMap = ['capitals', 'places', 'regions', 'quests', 'grid'];
    const idx = typeMap.indexOf(type);

    if (btns[idx]) {
        btns[idx].classList.toggle('active', filterConfig[type]);
    }

    if (type === 'grid') {
        renderGrid();
    } else {
        renderPins();
    }
}

// --- ZOOM CONTROLS ---
function getFitToScreenZoom() {
    const container = document.getElementById('map-section');
    const mapImg = document.getElementById('world-map');
    if (!container || !mapImg || !mapImg.naturalWidth) return 20;

    const cWidth = container.clientWidth;
    const cHeight = container.clientHeight;
    const iWidth = mapImg.naturalWidth;
    const iHeight = mapImg.naturalHeight;

    let targetPct = (cHeight * iWidth * 100) / (cWidth * iHeight);
    targetPct = Math.min(100, targetPct);

    return Math.floor(targetPct);
}

function adjustZoom(delta) {
    const slider = document.getElementById('zoom-slider');
    if (!slider) return;

    const minZoom = getFitToScreenZoom();
    slider.min = minZoom;

    let newVal = parseInt(slider.value) + delta;
    newVal = Math.max(minZoom, Math.min(parseInt(slider.max), newVal));

    slider.value = newVal;
    updateMapZoom(newVal);
}

function fitMapToWidth() {
    const slider = document.getElementById('zoom-slider');
    if (slider) {
        slider.min = getFitToScreenZoom();
        slider.value = 100;
    }
    updateMapZoom(100);
}

function fitMapToScreen() {
    const minZoom = getFitToScreenZoom();
    const slider = document.getElementById('zoom-slider');
    if (slider) {
        slider.min = minZoom;
        slider.value = minZoom;
    }
    updateMapZoom(minZoom);
}

function updateMapZoom(val) {
    const layer = document.getElementById('pins-layer');
    if (layer) {
        layer.style.width = val + '%';
        layer.style.setProperty('--zoom', val / 100);
    }
}

// --- PIN PLACEMENT & RENDERING ---
function openAddPinModal() {
    document.getElementById('new-pin-name').value = '';

    const savedLabel = (appState.lastShowLabel !== undefined) ? appState.lastShowLabel : true;
    document.getElementById('new-pin-visible').checked = savedLabel;

    const savedSize = appState.lastPinSize || 'big';
    const radios = document.getElementsByName('new-pin-size');
    for (const r of radios) {
        if (r.value === savedSize) r.checked = true;
    }

    document.getElementById('new-pin-capital').checked = false;
    document.getElementById('modal-add-pin').classList.add('active');
    document.getElementById('new-pin-name').focus();
}

function enablePinPlacement() {
    const name = document.getElementById('new-pin-name').value;
    if (!name) return alert("Name is required!");

    const size = document.querySelector('input[name="new-pin-size"]:checked').value;
    const showLabel = document.getElementById('new-pin-visible').checked;

    appState.lastPinSize = size;
    appState.lastShowLabel = showLabel;
    saveState();

    tempPinData = {
        name: name,
        showLabel: showLabel,
        isCapital: document.getElementById('new-pin-capital').checked,
        size: size
    };

    closeModals();

    if (isMeasureMode) {
        toggleMeasureMode();
    }

    isPlacingPin = true;
    document.getElementById('map-section').classList.add('crosshair-mode');
    showToast("Click map to place " + name);
}

function renderPins() {
    const layer = document.getElementById('pins-layer');
    if (!layer) return;
    layer.querySelectorAll('.map-pin-wrapper').forEach(p => p.remove());

    appState.pins.forEach(pin => {
        let isVisible = false;

        if (pin.isCapital) {
            if (filterConfig.capitals) isVisible = true;
        } else if (pin.size === 'region') {
            if (filterConfig.regions) isVisible = true;
        } else if (pin.size === 'quest') {
            if (filterConfig.quests) isVisible = true;
        } else {
            if (filterConfig.places) isVisible = true;
        }

        if (!isVisible) return;

        const wrapper = document.createElement('div');
        wrapper.className = 'map-pin-wrapper';
        wrapper.style.left = pin.x + '%';
        wrapper.style.top = pin.y + '%';

        const dot = document.createElement('div');
        const sizeClass = pin.size ? `pin-${pin.size}` : 'pin-big';
        dot.className = `map-pin ${sizeClass}`;

        if (pin.isCapital) dot.classList.add('is-capital');
        dot.onclick = (e) => { e.stopPropagation(); openNoteModal(pin.id); };

        if (pin.showLabel) {
            const label = document.createElement('div');
            label.className = 'pin-label';
            label.innerText = pin.name;
            wrapper.appendChild(label);
        }

        wrapper.appendChild(dot);
        layer.appendChild(wrapper);
    });
}

// --- GRID SYSTEM ---
function updateGrid() {
    const cols = parseInt(document.getElementById('grid-cols').value) || 20;

    const radios = document.getElementsByName('grid-type');
    let type = 'none';
    for (const r of radios) {
        if (r.checked) type = r.value;
    }

    appState.grid = { cols, type };
    saveState();
    renderGrid();
}

function renderGrid() {
    const svg = document.getElementById('grid-overlay');
    if (!svg) return;
    svg.innerHTML = '';

    if (!filterConfig.grid || !appState.grid || appState.grid.type === 'none') {
        svg.style.display = 'none';
        return;
    }
    svg.style.display = 'block';

    const mapImg = document.getElementById('world-map');
    if (!mapImg || mapImg.naturalWidth === 0) return;

    const w = mapImg.naturalWidth;
    const h = mapImg.naturalHeight;
    const cols = appState.grid.cols;

    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);

    if (appState.grid.type === 'square') {
        const size = w / cols;
        const rows = Math.ceil(h / size);

        const rowInput = document.getElementById('grid-rows-display');
        if (rowInput) rowInput.value = rows;

        let pathStr = "";
        for (let i = 1; i < cols; i++) {
            const x = i * size;
            pathStr += `M${x},0 L${x},${h} `;
        }
        for (let j = 1; j <= rows; j++) {
            const y = j * size;
            pathStr += `M0,${y} L${w},${y} `;
        }

        drawGridPath(svg, pathStr);
    } else if (appState.grid.type === 'hex') {
        const hexW = w / cols;
        const radius = hexW / Math.sqrt(3);
        const hexH = 2 * radius;
        const vertDist = hexH * 0.75;
        const rows = Math.ceil(h / vertDist) + 1;

        const rowInput = document.getElementById('grid-rows-display');
        if (rowInput) rowInput.value = rows;

        let hexPathStr = "";
        for (let row = 0; row < rows; row++) {
            for (let col = 0; col < cols + 1; col++) {
                const xOffset = (row % 2 === 1) ? (hexW / 2) : 0;
                const cx = (col * hexW) + xOffset - (hexW / 4);
                const cy = (row * vertDist) + radius;

                if (cx < -hexW || cx > w + hexW || cy < -hexH || cy > h + hexH) continue;

                hexPathStr += `M${cx},${cy - radius} `;
                hexPathStr += `L${cx + (hexW / 2)},${cy - (radius / 2)} `;
                hexPathStr += `L${cx + (hexW / 2)},${cy + (radius / 2)} `;
                hexPathStr += `L${cx},${cy + radius} `;
                hexPathStr += `L${cx - (hexW / 2)},${cy + (radius / 2)} `;
                hexPathStr += `L${cx - (hexW / 2)},${cy - (radius / 2)} Z `;
            }
        }
        drawGridPath(svg, hexPathStr, true);
    }
}

function drawGridPath(svg, d, isHex = false) {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", d);
    path.setAttribute("class", "grid-line");
    if (isHex) path.style.stroke = "rgba(255, 215, 0, 0.2)";
    svg.appendChild(path);
}
