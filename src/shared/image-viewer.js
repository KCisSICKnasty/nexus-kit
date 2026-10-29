function nmxCreateImageViewer(options) {
    const classNMX = "nmx-element";
    const classOpen = "nmx-open";
    const classPaused = "nmx-paused";
    const classCurrent = "nmx-current";
    const classTransparent = "nmx-transparent";
    const classDisabled = "nmx-disabled";
    const classBodyLock = "nmx-image-viewer-locked";
    const classActive = "nmx-active";
    const classMagnifierVisible = "nmx-visible";
    const classSliderGroup = "nmx-image-viewer-slider-group";
    const classZoomControl = "nmx-image-viewer-zoom-control";
    const classZoomed = "nmx-zoomed";
    const classDragging = "nmx-dragging";
    const idOverlay = "nmx-image-viewer";
    const idTopBar = "nmx-image-viewer-topbar";
    const idLabelGroup = "nmx-image-viewer-label-group";
    const idGroupLabel = "nmx-image-viewer-group-label";
    const idPosition = "nmx-image-viewer-position";
    const idToolbar = "nmx-image-viewer-toolbar";
    const idMagnifierPanel = "nmx-image-viewer-magnifier-panel";
    const idMagnifierLens = "nmx-image-viewer-magnifier-lens";
    const idTopActions = "nmx-image-viewer-top-actions";
    const idThumbBar = "nmx-image-viewer-thumb-bar";
    const idImageBox = "nmx-image-viewer-image";
    const idControls = "nmx-image-viewer-controls";
    const classThumbGroup = "nmx-image-viewer-thumb-group";
    const classThumbGroupLabel = "nmx-image-viewer-thumb-group-label";
    const classThumbGroupItems = "nmx-image-viewer-thumb-group-items";
    const classThumbnail = "nmx-image-viewer-thumbnail";
    const classArrow = "nmx-image-viewer-arrow";
    const classArrowLeft = "nmx-left-arrow";
    const classArrowRight = "nmx-right-arrow";
    const classIconButton = "nmx-image-viewer-icon-btn";
    const classControlButton = "nmx-image-viewer-control";
    const iconClose = "M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z";
    const iconMagnify = "M9.5,3A6.5,6.5 0 0,1 16,9.5C16,11.11 15.41,12.59 14.44,13.73L14.71,14H15.5L20.49,19L19,20.5L14,15.5V14.71L13.73,14.44C12.59,15.41 11.11,16 9.5,16A6.5,6.5 0 0,1 3,9.5A6.5,6.5 0 0,1 9.5,3M9.5,5C7,5 5,7 5,9.5C5,12 7,14 9.5,14C12,14 14,12 14,9.5C14,7 12,5 9.5,5Z";
    const lsKeyMagnifier = "nmxImageViewerMagnifierPrefs";
    const defaultMagnifierSize = 200;
    const defaultMagnifierPower = 3;
    let groups = [];
    let entries = [];
    let currentId = null;
    let thumbBarSignature = null;
    let lastWheelTime = 0;
    let swapTimer;
    let overlay, groupLabelEl, positionEl, thumbBar, imageBox, mainImage, controlsBar;
    const topActionRecords = [];
    let magnifierBtn, magnifierPanel, magnifierLens, zoomSlider;
    let magnifierEnabled = false;
    let magnifierSize = defaultMagnifierSize;
    let magnifierPower = defaultMagnifierPower;
    let imageZoom = 1;
    let lastPointer = null;
    let panX = 0;
    let panY = 0;
    let isDragging = false;
    let dragMoved = false;
    let dragStart = null;
    let panStart = null;
    const api = {
        open: open,
        close: close,
        refresh: refresh,
        isOpen: isOpen,
        setPaused: setPaused,
        current: current,
        destroy: destroy,
        createControlButton: createControlButton,
        createIconButton: createIconButton
    };
    function ensureOverlay() {
        if (overlay) return;
        const prefs = loadMagnifierPrefs();
        magnifierEnabled = prefs.enabled ?? false;
        magnifierSize = prefs.size ?? defaultMagnifierSize;
        magnifierPower = prefs.power ?? defaultMagnifierPower;
        overlay = document.createElement("div");
        overlay.id = idOverlay;
        overlay.classList.add(classNMX);
        overlay.setAttribute("role", "dialog");
        overlay.setAttribute("aria-modal", "true");
        overlay.setAttribute("aria-label", options.ariaLabel ?? "Image viewer");
        const topBar = document.createElement("div");
        topBar.id = idTopBar;
        const labelGroup = document.createElement("div");
        labelGroup.id = idLabelGroup;
        groupLabelEl = document.createElement("span");
        groupLabelEl.id = idGroupLabel;
        positionEl = document.createElement("span");
        positionEl.id = idPosition;
        labelGroup.append(groupLabelEl, positionEl);
        const topActions = document.createElement("div");
        topActions.id = idTopActions;
        (options.topActions ?? []).forEach(action => {
            const btn = createIconButton(resolveTopActionValue(action.icon, null), resolveTopActionValue(action.label, null), () => action.onClick(current(), api));
            topActionRecords.push({
                action: action,
                btn: btn
            });
            topActions.appendChild(btn);
        });
        topActions.appendChild(createIconButton(iconClose, "Close", () => close()));
        const toolbar = buildToolbar();
        topBar.append(labelGroup, toolbar, topActions);
        thumbBar = document.createElement("div");
        thumbBar.id = idThumbBar;
        imageBox = document.createElement("div");
        imageBox.id = idImageBox;
        mainImage = document.createElement("img");
        imageBox.appendChild(mainImage);
        controlsBar = document.createElement("div");
        controlsBar.id = idControls;
        const leftArrow = document.createElement("div");
        leftArrow.classList.add(classArrow, classArrowLeft);
        leftArrow.textContent = "‹";
        leftArrow.addEventListener("click", () => step(-1));
        const rightArrow = document.createElement("div");
        rightArrow.classList.add(classArrow, classArrowRight);
        rightArrow.textContent = "›";
        rightArrow.addEventListener("click", () => step(1));
        magnifierLens = document.createElement("div");
        magnifierLens.id = idMagnifierLens;
        overlay.append(topBar, thumbBar, imageBox, controlsBar, leftArrow, rightArrow, magnifierLens);
        document.documentElement.appendChild(overlay);
        overlay.addEventListener("click", e => {
            if (dragMoved) {
                dragMoved = false;
                return;
            }
            if (e.target === overlay || e.target === imageBox) close();
        });
        imageBox.addEventListener("wheel", onWheel, {
            passive: false
        });
        imageBox.addEventListener("mousemove", onImageMouseMove);
        imageBox.addEventListener("mouseleave", () => {
            lastPointer = null;
            hideMagnifier();
        });
        imageBox.addEventListener("pointerdown", onImagePointerDown);
        imageBox.addEventListener("pointermove", onImagePointerMove);
        imageBox.addEventListener("pointerup", onImagePointerUp);
        imageBox.addEventListener("pointercancel", onImagePointerUp);
        thumbBar.addEventListener("wheel", onThumbBarWheel, {
            passive: false
        });
        document.addEventListener("keydown", onKeyDown);
    }
    function resolveTopActionValue(value, entry) {
        return typeof value === "function" ? value(entry) : value;
    }
    function createIconButton(pathData, label, onClick) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.classList.add(classIconButton);
        btn.title = label;
        btn.setAttribute("aria-label", label);
        btn.appendChild(nmxCreateSvgIcon(pathData));
        btn.addEventListener("click", onClick);
        return btn;
    }
    function createControlButton(pathData, label, disabled, onClick) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.classList.add(classControlButton);
        if (disabled) btn.classList.add(classDisabled);
        btn.disabled = disabled;
        btn.appendChild(nmxCreateSvgIcon(pathData));
        const span = document.createElement("span");
        span.textContent = label;
        btn.appendChild(span);
        btn.addEventListener("click", onClick);
        return btn;
    }
    function createSliderControl(labelText, min, max, step, value, onInput) {
        const wrapper = document.createElement("label");
        wrapper.classList.add(classSliderGroup);
        const span = document.createElement("span");
        span.textContent = labelText;
        const input = document.createElement("input");
        input.type = "range";
        input.min = String(min);
        input.max = String(max);
        input.step = String(step);
        input.value = String(value);
        input.addEventListener("input", () => onInput(Number(input.value)));
        wrapper.append(span, input);
        return {
            wrapper: wrapper,
            input: input
        };
    }
    function buildToolbar() {
        const toolbar = document.createElement("div");
        toolbar.id = idToolbar;
        const zoomControl = createSliderControl("Zoom", 1, 4, .1, imageZoom, applyImageZoom);
        zoomControl.wrapper.classList.add(classZoomControl);
        zoomSlider = zoomControl.input;
        magnifierBtn = createIconButton(iconMagnify, "Toggle magnifier", toggleMagnifier);
        magnifierBtn.setAttribute("aria-pressed", String(magnifierEnabled));
        magnifierBtn.classList.toggle(classActive, magnifierEnabled);
        const sizeControl = createSliderControl("Size", 100, 400, 10, magnifierSize, value => {
            magnifierSize = value;
            updateMagnifier();
            saveMagnifierPrefs();
        });
        const powerControl = createSliderControl("Power", 1.5, 6, .5, magnifierPower, value => {
            magnifierPower = value;
            updateMagnifier();
            saveMagnifierPrefs();
        });
        magnifierPanel = document.createElement("div");
        magnifierPanel.id = idMagnifierPanel;
        magnifierPanel.hidden = !magnifierEnabled;
        magnifierPanel.append(sizeControl.wrapper, powerControl.wrapper);
        toolbar.append(zoomControl.wrapper, magnifierBtn, magnifierPanel);
        return toolbar;
    }
    function toggleMagnifier() {
        magnifierEnabled = !magnifierEnabled;
        magnifierBtn.setAttribute("aria-pressed", String(magnifierEnabled));
        magnifierBtn.classList.toggle(classActive, magnifierEnabled);
        magnifierPanel.hidden = !magnifierEnabled;
        if (magnifierEnabled) updateMagnifier(); else hideMagnifier();
        saveMagnifierPrefs();
    }
    function onImageMouseMove(e) {
        lastPointer = {
            x: e.clientX,
            y: e.clientY
        };
        updateMagnifier();
    }
    function hideMagnifier() {
        magnifierLens?.classList.remove(classMagnifierVisible);
    }
    function updateMagnifier() {
        if (!magnifierEnabled || !lastPointer || !mainImage.getAttribute("src")) {
            hideMagnifier();
            return;
        }
        const rect = mainImage.getBoundingClientRect();
        const {x: x, y: y} = lastPointer;
        if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom || rect.width === 0 || rect.height === 0) {
            hideMagnifier();
            return;
        }
        const size = magnifierSize;
        const offsetX = x - rect.left;
        const offsetY = y - rect.top;
        magnifierLens.style.width = `${size}px`;
        magnifierLens.style.height = `${size}px`;
        magnifierLens.style.left = `${x - size / 2}px`;
        magnifierLens.style.top = `${y - size / 2}px`;
        magnifierLens.style.backgroundImage = `url("${mainImage.currentSrc || mainImage.src}")`;
        magnifierLens.style.backgroundSize = `${rect.width * magnifierPower}px ${rect.height * magnifierPower}px`;
        magnifierLens.style.backgroundPosition = `${-(offsetX * magnifierPower - size / 2)}px ` + `${-(offsetY * magnifierPower - size / 2)}px`;
        magnifierLens.classList.add(classMagnifierVisible);
    }
    function applyImageZoom(value) {
        imageZoom = value;
        if (value === 1) {
            panX = 0;
            panY = 0;
        } else {
            clampPan();
        }
        imageBox.classList.toggle(classZoomed, value > 1);
        applyImageTransform();
        updateMagnifier();
    }
    function resetImageZoom() {
        imageZoom = 1;
        panX = 0;
        panY = 0;
        imageBox.classList.remove(classZoomed);
        applyImageTransform();
        if (zoomSlider) zoomSlider.value = "1";
    }
    function applyImageTransform() {
        mainImage.style.transform = imageZoom === 1 ? "" : `translate(${panX}px, ${panY}px) scale(${imageZoom})`;
    }
    function clampPan() {
        const fittedWidth = mainImage.offsetWidth;
        const fittedHeight = mainImage.offsetHeight;
        const boxRect = imageBox.getBoundingClientRect();
        const maxPanX = Math.max(0, (fittedWidth * imageZoom - boxRect.width) / 2);
        const maxPanY = Math.max(0, (fittedHeight * imageZoom - boxRect.height) / 2);
        panX = Math.min(maxPanX, Math.max(-maxPanX, panX));
        panY = Math.min(maxPanY, Math.max(-maxPanY, panY));
    }
    function onImagePointerDown(e) {
        if (imageZoom <= 1 || e.button !== 0) return;
        isDragging = true;
        dragMoved = false;
        dragStart = {
            x: e.clientX,
            y: e.clientY
        };
        panStart = {
            x: panX,
            y: panY
        };
        imageBox.setPointerCapture(e.pointerId);
        imageBox.classList.add(classDragging);
        e.preventDefault();
    }
    function onImagePointerMove(e) {
        if (!isDragging) return;
        const dx = e.clientX - dragStart.x;
        const dy = e.clientY - dragStart.y;
        if (Math.abs(dx) > 3 || Math.abs(dy) > 3) dragMoved = true;
        panX = panStart.x + dx;
        panY = panStart.y + dy;
        clampPan();
        applyImageTransform();
    }
    function onImagePointerUp(e) {
        if (!isDragging) return;
        isDragging = false;
        imageBox.classList.remove(classDragging);
        imageBox.releasePointerCapture(e.pointerId);
    }
    function loadMagnifierPrefs() {
        try {
            const raw = localStorage.getItem(lsKeyMagnifier);
            return raw ? JSON.parse(raw) : {};
        } catch {
            return {};
        }
    }
    function saveMagnifierPrefs() {
        try {
            localStorage.setItem(lsKeyMagnifier, JSON.stringify({
                enabled: magnifierEnabled,
                size: magnifierSize,
                power: magnifierPower
            }));
        } catch {}
    }
    function rebuildThumbBar() {
        const signature = JSON.stringify(groups.map(group => [ group.label, group.entries.map(entry => [ entry.id, entry.badge ?? "" ]) ]));
        if (signature === thumbBarSignature) return;
        thumbBarSignature = signature;
        thumbBar.innerHTML = "";
        groups.forEach(group => {
            const groupEl = document.createElement("div");
            groupEl.classList.add(classThumbGroup);
            const label = document.createElement("span");
            label.classList.add(classThumbGroupLabel);
            label.textContent = group.label ?? "";
            label.title = group.label ?? "";
            const items = document.createElement("div");
            items.classList.add(classThumbGroupItems);
            group.entries.forEach(entry => {
                const thumb = document.createElement("button");
                thumb.type = "button";
                thumb.classList.add(classThumbnail);
                thumb.dataset.nmxImageId = entry.id;
                if (entry.badge) thumb.dataset.nmxBadge = entry.badge;
                thumb.title = entry.title || "Untitled image";
                const img = document.createElement("img");
                img.src = entry.thumbSrc ?? entry.fullSrc;
                img.alt = "";
                img.loading = "lazy";
                thumb.appendChild(img);
                thumb.addEventListener("click", () => open(entry.id));
                items.appendChild(thumb);
            });
            groupEl.append(label, items);
            thumbBar.appendChild(groupEl);
        });
    }
    function refresh() {
        const previousEntries = entries;
        const previousId = currentId;
        groups = (options.getGroups?.() ?? []).filter(group => group.entries?.length);
        entries = groups.flatMap(group => group.entries);
        if (overlay) rebuildThumbBar();
        if (!isOpen()) return;
        if (entries.length === 0) {
            close();
            return;
        }
        let idx = entries.findIndex(entry => entry.id === previousId);
        if (idx === -1) {
            const oldIdx = previousEntries.findIndex(entry => entry.id === previousId);
            idx = Math.min(Math.max(oldIdx, 0), entries.length - 1);
        }
        currentId = entries[idx].id;
        render();
    }
    function groupLabelFor(entry) {
        return groups.find(group => group.entries.includes(entry))?.label ?? "";
    }
    function render() {
        const idx = entries.findIndex(entry => entry.id === currentId);
        const entry = entries[idx];
        if (!entry) return;
        showImage(entry);
        groupLabelEl.textContent = groupLabelFor(entry);
        positionEl.textContent = `${idx + 1} / ${entries.length}`;
        topActionRecords.forEach(({action: action, btn: btn}) => {
            if (typeof action.label === "function") {
                const label = resolveTopActionValue(action.label, entry);
                if (btn.title !== label) {
                    btn.title = label;
                    btn.setAttribute("aria-label", label);
                }
            }
            if (typeof action.icon === "function") {
                const icon = resolveTopActionValue(action.icon, entry);
                if (btn.dataset.nmxIconKey !== icon) {
                    btn.dataset.nmxIconKey = icon;
                    btn.replaceChildren(nmxCreateSvgIcon(icon));
                }
            }
        });
        thumbBar.querySelector(`.${classThumbnail}.${classCurrent}`)?.classList.remove(classCurrent);
        const activeThumb = thumbBar.querySelector(`[data-nmx-image-id="${CSS.escape(entry.id)}"]`);
        activeThumb?.classList.add(classCurrent);
        activeThumb?.scrollIntoView({
            behavior: "smooth",
            inline: "center",
            block: "nearest"
        });
        controlsBar.innerHTML = "";
        options.renderControls?.(entry, controlsBar, api);
    }
    function showImage(entry) {
        mainImage.alt = entry.title || "";
        if (mainImage.getAttribute("src") === entry.fullSrc) {
            mainImage.classList.remove(classTransparent);
            return;
        }
        resetImageZoom();
        mainImage.classList.add(classTransparent);
        clearTimeout(swapTimer);
        swapTimer = setTimeout(() => {
            mainImage.onload = () => {
                mainImage.classList.remove(classTransparent);
                updateMagnifier();
            };
            mainImage.onerror = () => mainImage.classList.remove(classTransparent);
            mainImage.src = entry.fullSrc;
        }, 120);
    }
    function step(delta) {
        if (!entries.length) return;
        const idx = entries.findIndex(entry => entry.id === currentId);
        const nextIdx = (idx + delta + entries.length) % entries.length;
        currentId = entries[nextIdx].id;
        render();
    }
    function open(id) {
        ensureOverlay();
        refresh();
        if (!entries.some(entry => entry.id === id)) return;
        options.onOpen?.();
        setPaused(false);
        currentId = id;
        overlay.classList.add(classOpen);
        document.body.classList.add(classBodyLock);
        render();
    }
    function close() {
        if (!isOpen()) return;
        overlay.classList.remove(classOpen);
        overlay.classList.remove(classPaused);
        document.body.classList.remove(classBodyLock);
        clearTimeout(swapTimer);
        mainImage.removeAttribute("src");
        lastPointer = null;
        hideMagnifier();
    }
    function isOpen() {
        return !!overlay?.classList.contains(classOpen);
    }
    function setPaused(paused) {
        overlay?.classList.toggle(classPaused, paused);
    }
    function current() {
        return entries.find(entry => entry.id === currentId);
    }
    function destroy() {
        document.removeEventListener("keydown", onKeyDown);
        document.body.classList.remove(classBodyLock);
        clearTimeout(swapTimer);
        overlay?.remove();
        overlay = undefined;
        groups = [];
        entries = [];
        currentId = null;
        thumbBarSignature = null;
    }
    function isTypingTarget(el) {
        return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
    }
    function onKeyDown(e) {
        if (!isOpen() || overlay.classList.contains(classPaused)) return;
        if (isTypingTarget(document.activeElement)) return;
        if (e.key === "Escape" || e.key === " " || e.code === "Space") {
            e.preventDefault();
            close();
        } else if (e.key === "ArrowLeft") {
            e.preventDefault();
            step(-1);
        } else if (e.key === "ArrowRight") {
            e.preventDefault();
            step(1);
        }
    }
    function onWheel(e) {
        e.preventDefault();
        const now = Date.now();
        if (now - lastWheelTime < 150) return;
        const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        if (Math.abs(delta) < 1) return;
        lastWheelTime = now;
        step(delta > 0 ? 1 : -1);
    }
    function onThumbBarWheel(e) {
        e.preventDefault();
        thumbBar.scrollLeft += e.deltaY || e.deltaX;
    }
    return api;
}
