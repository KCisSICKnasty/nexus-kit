(() => {
    const settingName = "optToggleModEditMediaViewer";
    const classNMX = "nmx-element";
    const classOpen = "nmx-open";
    const classPaused = "nmx-paused";
    const classCurrent = "nmx-current";
    const classTransparent = "nmx-transparent";
    const classHighlight = "nmx-highlight";
    const classDisabled = "nmx-disabled";
    const classBodyLock = "nmx-media-viewer-locked";
    const classPeeking = "nmx-media-viewer-peeking";
    const idOverlay = "nmx-media-viewer";
    const idTopBar = "nmx-media-viewer-topbar";
    const idLabelGroup = "nmx-media-viewer-label-group";
    const idSectionLabel = "nmx-media-viewer-section-label";
    const idPosition = "nmx-media-viewer-position";
    const idTopActions = "nmx-media-viewer-top-actions";
    const idThumbBar = "nmx-media-viewer-thumb-bar";
    const idImageBox = "nmx-media-viewer-image";
    const idControls = "nmx-media-viewer-controls";
    const classThumbGroup = "nmx-media-viewer-thumb-group";
    const classThumbGroupLabel = "nmx-media-viewer-thumb-group-label";
    const classThumbGroupItems = "nmx-media-viewer-thumb-group-items";
    const classThumbnail = "nmx-media-viewer-thumbnail";
    const classThumbnailIsCover = "nmx-media-viewer-thumbnail--cover";
    const classArrow = "nmx-media-viewer-arrow";
    const classArrowLeft = "nmx-left-arrow";
    const classArrowRight = "nmx-right-arrow";
    const classIconButton = "nmx-media-viewer-icon-btn";
    const classControlButton = "nmx-media-viewer-control";
    const SECTION_AUTHOR = "author";
    const SECTION_PENDING = "pending";
    const SECTION_APPROVED = "approved";
    const iconClose = "M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z";
    const iconLocate = "M12,8A4,4 0 0,1 16,12A4,4 0 0,1 12,16A4,4 0 0,1 8,12A4,4 0 0,1 12,8M3.05,13H1V11H3.05C3.5,6.83 6.83,3.5 11,3.05V1H13V3.05C17.17,3.5 20.5,6.83 20.95,11H23V13H20.95C20.5,17.17 17.17,20.5 13,20.95V23H11V20.95C6.83,20.5 3.5,17.17 3.05,13M12,5A7,7 0 0,0 5,12A7,7 0 0,0 12,19A7,7 0 0,0 19,12A7,7 0 0,0 12,5Z";
    const iconDefault = "M12,16A2,2 0 0,1 14,18A2,2 0 0,1 12,20A2,2 0 0,1 10,18A2,2 0 0,1 12,16M12,10A2,2 0 0,1 14,12A2,2 0 0,1 12,14A2,2 0 0,1 10,12A2,2 0 0,1 12,10M12,4A2,2 0 0,1 14,6A2,2 0 0,1 12,8A2,2 0 0,1 10,6A2,2 0 0,1 12,4Z";
    const iconOpenInNewTab = "M14,3V5H17.59L7.76,14.83L9.17,16.24L19,6.41V10H21V3M19,19H5V5H12V3H5C3.89,3 3,3.9 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V12H19V19Z";
    const menuItemIcons = {
        "edit title": "M20.71,7.04C21.1,6.65 21.1,6 20.71,5.63L18.37,3.29C18,2.9 17.35,2.9 16.96,3.29L15.12,5.12L18.87,8.87M3,17.25V21H6.75L17.81,9.93L14.06,6.18L3,17.25Z",
        "set as thumbnail": "M19,19H5V5H19M19,3H5A2,2 0 0,0 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V5A2,2 0 0,0 19,3M13.96,12.29L11.21,15.83L9.25,13.47L6.5,17H17.5L13.96,12.29Z",
        delete: "M19,4H15.5L14.5,3H9.5L8.5,4H5V6H19M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19Z"
    };
    const hashParamHighlightImage = "nmx-highlight-image";
    let entries = [];
    let currentId = null;
    let observer;
    let rescanTimer;
    let dialogWatcher;
    let lastWheelTime = 0;
    let menuHideRequests = 0;
    let pendingHighlightId;
    const controlsCacheById = new Map;
    let overlay, sectionLabelEl, positionEl, thumbBar, imageBox, mainImage, controlsBar;
    nmxRegisterToggle(settingName, {
        cssFiles: [ "src/features/mod-edit-media/mod-edit-media.css" ],
        onEnable: () => {
            if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", injectJS); else injectJS();
        },
        onDisable: removeJS
    });
    function readPendingHighlightId() {
        const match = location.hash.match(new RegExp(`${hashParamHighlightImage}=([^&]+)`));
        return match ? decodeURIComponent(match[1]) : undefined;
    }
    function injectJS() {
        document.removeEventListener("DOMContentLoaded", injectJS);
        document.addEventListener("click", onDocumentClick);
        pendingHighlightId = readPendingHighlightId();
        startObserver();
        rescan();
    }
    function removeJS() {
        document.removeEventListener("click", onDocumentClick);
        document.removeEventListener("keydown", onKeyDown);
        stopObserver();
        dialogWatcher?.disconnect();
        dialogWatcher = undefined;
        clearTimeout(rescanTimer);
        closeViewer(false);
        overlay?.remove();
        overlay = undefined;
        document.querySelectorAll("[data-nmx-image-id]").forEach(el => {
            delete el.dataset.nmxImageId;
        });
        document.body.classList.remove(classBodyLock);
        document.documentElement.classList.remove(classPeeking);
        menuHideRequests = 0;
        controlsCacheById.clear();
        entries = [];
        currentId = null;
        pendingHighlightId = undefined;
    }
    function startObserver() {
        observer = new MutationObserver(mutationList => {
            const portalRoot = document.getElementById("headlessui-portal-root");
            if (portalRoot && mutationList.every(mutation => portalRoot.contains(mutation.target))) return;
            clearTimeout(rescanTimer);
            rescanTimer = setTimeout(rescan, 200);
        });
        observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    }
    function stopObserver() {
        observer?.disconnect();
        observer = undefined;
    }
    function findSectionHeadings() {
        const found = [];
        document.querySelectorAll("h3, h4").forEach(heading => {
            const text = heading.textContent.trim();
            if (heading.tagName === "H3" && text.includes("Images")) {
                found.push({
                    heading: heading,
                    section: SECTION_AUTHOR,
                    label: text
                });
            } else if (heading.tagName === "H4" && text.includes("Pending images")) {
                found.push({
                    heading: heading,
                    section: SECTION_PENDING,
                    label: text
                });
            } else if (heading.tagName === "H4" && text.includes("Approved images")) {
                found.push({
                    heading: heading,
                    section: SECTION_APPROVED,
                    label: text
                });
            }
        });
        return found;
    }
    function findGalleryList(descriptor) {
        if (descriptor.section === SECTION_AUTHOR) {
            const container = descriptor.heading.parentElement?.parentElement?.parentElement;
            return container?.querySelector("ul") ?? null;
        }
        const sibling = descriptor.heading.nextElementSibling;
        return sibling?.tagName === "UL" ? sibling : null;
    }
    function extractCaption(li) {
        const blocks = Array.from(li.children).filter(el => el.tagName === "DIV");
        const captionBlock = blocks[blocks.length - 1];
        const paragraphs = captionBlock ? Array.from(captionBlock.querySelectorAll("p")) : [];
        return {
            title: paragraphs[0]?.textContent.trim() || "",
            uploader: paragraphs[1]?.textContent.trim() || ""
        };
    }
    function buildEntryFromLi(li, section, sectionLabel, indexInSection) {
        const link = li.querySelector("a[href]");
        const thumbImg = li.querySelector("img");
        const menuButton = li.querySelector('button[aria-haspopup="menu"]');
        const isThumbnail = Array.from(li.querySelectorAll(".nxm-pill-label")).some(el => el.textContent.trim() === "Thumbnail");
        const {title: title, uploader: uploader} = extractCaption(li);
        const id = link?.href || thumbImg?.src || `${section}-${indexInSection}`;
        if (link) link.dataset.nmxImageId = id;
        return {
            id: id,
            section: section,
            sectionLabel: sectionLabel,
            li: li,
            menuButton: menuButton,
            isThumbnail: isThumbnail,
            title: title,
            uploader: uploader,
            thumbSrc: thumbImg?.src ?? "",
            fullSrc: link?.href || thumbImg?.src || ""
        };
    }
    function rescan() {
        const previousEntries = entries;
        const previousId = currentId;
        const sections = findSectionHeadings().map(descriptor => {
            const ul = findGalleryList(descriptor);
            const items = ul ? Array.from(ul.querySelectorAll(":scope > li")) : [];
            return {
                section: descriptor.section,
                label: descriptor.label,
                entries: items.map((li, i) => buildEntryFromLi(li, descriptor.section, descriptor.label, i))
            };
        }).filter(section => section.entries.length > 0);
        entries = sections.flatMap(section => section.entries);
        if (pendingHighlightId) {
            const target = entries.find(entry => entry.id === pendingHighlightId);
            if (target) {
                pendingHighlightId = undefined;
                scrollAndHighlight(target.li);
            }
        }
        if (thumbBar) rebuildThumbBar(sections);
        if (!overlay?.classList.contains(classOpen)) return;
        if (entries.length === 0) {
            closeViewer(false);
            return;
        }
        let idx = entries.findIndex(entry => entry.id === previousId);
        if (idx === -1) {
            const oldIdx = previousEntries.findIndex(entry => entry.id === previousId);
            idx = Math.min(Math.max(oldIdx, 0), entries.length - 1);
        }
        currentId = entries[idx].id;
        renderCurrentEntry();
    }
    function ensureOverlay() {
        if (overlay) return;
        overlay = document.createElement("div");
        overlay.id = idOverlay;
        overlay.classList.add(classNMX);
        overlay.setAttribute("role", "dialog");
        overlay.setAttribute("aria-modal", "true");
        overlay.setAttribute("aria-label", "Image viewer");
        const topBar = document.createElement("div");
        topBar.id = idTopBar;
        const labelGroup = document.createElement("div");
        labelGroup.id = idLabelGroup;
        sectionLabelEl = document.createElement("span");
        sectionLabelEl.id = idSectionLabel;
        positionEl = document.createElement("span");
        positionEl.id = idPosition;
        labelGroup.append(sectionLabelEl, positionEl);
        const topActions = document.createElement("div");
        topActions.id = idTopActions;
        topActions.append(createIconButton(iconLocate, "Close and scroll to image", () => closeViewer(true)), createIconButton(iconClose, "Close", () => closeViewer(false)));
        topBar.append(labelGroup, topActions);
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
        leftArrow.addEventListener("click", showPrev);
        const rightArrow = document.createElement("div");
        rightArrow.classList.add(classArrow, classArrowRight);
        rightArrow.textContent = "›";
        rightArrow.addEventListener("click", showNext);
        overlay.append(topBar, thumbBar, imageBox, controlsBar, leftArrow, rightArrow);
        document.documentElement.appendChild(overlay);
        overlay.addEventListener("click", e => {
            if (e.target === overlay || e.target === imageBox) closeViewer(false);
        });
        imageBox.addEventListener("wheel", onWheel, {
            passive: false
        });
        thumbBar.addEventListener("wheel", onThumbBarWheel, {
            passive: false
        });
        document.addEventListener("keydown", onKeyDown);
    }
    function createIconButton(pathData, label, onClick) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.classList.add(classIconButton);
        btn.title = label;
        btn.setAttribute("aria-label", label);
        btn.appendChild(createSvgIcon(pathData));
        btn.addEventListener("click", onClick);
        return btn;
    }
    const SVG_NS = "http://www.w3.org/2000/svg";
    function createSvgIcon(pathData) {
        const svg = document.createElementNS(SVG_NS, "svg");
        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("role", "presentation");
        const path = document.createElementNS(SVG_NS, "path");
        path.setAttribute("d", pathData);
        svg.appendChild(path);
        return svg;
    }
    function rebuildThumbBar(sections) {
        thumbBar.innerHTML = "";
        sections.forEach(section => {
            const group = document.createElement("div");
            group.classList.add(classThumbGroup);
            const label = document.createElement("span");
            label.classList.add(classThumbGroupLabel);
            label.textContent = section.label;
            const items = document.createElement("div");
            items.classList.add(classThumbGroupItems);
            section.entries.forEach(entry => {
                const thumb = document.createElement("button");
                thumb.type = "button";
                thumb.classList.add(classThumbnail);
                if (entry.isThumbnail) thumb.classList.add(classThumbnailIsCover);
                thumb.dataset.nmxImageId = entry.id;
                thumb.title = entry.title || "Untitled image";
                const img = document.createElement("img");
                img.src = entry.thumbSrc;
                img.alt = "";
                img.loading = "lazy";
                thumb.appendChild(img);
                thumb.addEventListener("click", () => openViewer(entry.id));
                items.appendChild(thumb);
            });
            group.append(label, items);
            thumbBar.appendChild(group);
        });
    }
    function openViewer(id) {
        ensureOverlay();
        rescan();
        if (!entries.some(entry => entry.id === id)) return;
        dialogWatcher?.disconnect();
        dialogWatcher = undefined;
        overlay.classList.remove(classPaused);
        currentId = id;
        overlay.classList.add(classOpen);
        document.body.classList.add(classBodyLock);
        renderCurrentEntry();
    }
    function scrollAndHighlight(li) {
        if (!li || !document.contains(li)) return;
        li.scrollIntoView({
            behavior: "smooth",
            block: "center"
        });
        li.classList.add(classHighlight);
        setTimeout(() => li.classList.remove(classHighlight), 1500);
    }
    function closeViewer(scrollToImage) {
        if (!overlay?.classList.contains(classOpen)) return;
        const entry = entries.find(e => e.id === currentId);
        overlay.classList.remove(classOpen);
        document.body.classList.remove(classBodyLock);
        mainImage.removeAttribute("src");
        if (scrollToImage) scrollAndHighlight(entry?.li);
    }
    function showPrev() {
        step(-1);
    }
    function showNext() {
        step(1);
    }
    function step(delta) {
        if (!entries.length) return;
        const idx = entries.findIndex(entry => entry.id === currentId);
        const nextIdx = (idx + delta + entries.length) % entries.length;
        currentId = entries[nextIdx].id;
        renderCurrentEntry();
    }
    function renderCurrentEntry() {
        const idx = entries.findIndex(entry => entry.id === currentId);
        const entry = entries[idx];
        if (!entry) return;
        mainImage.classList.add(classTransparent);
        setTimeout(() => {
            mainImage.onload = () => mainImage.classList.remove(classTransparent);
            mainImage.src = entry.fullSrc;
            mainImage.alt = entry.title || "Mod image";
        }, 120);
        sectionLabelEl.textContent = entry.sectionLabel;
        positionEl.textContent = `${idx + 1} / ${entries.length}`;
        thumbBar.querySelector(`.${classThumbnail}.${classCurrent}`)?.classList.remove(classCurrent);
        const activeThumb = thumbBar.querySelector(`[data-nmx-image-id="${CSS.escape(entry.id)}"]`);
        activeThumb?.classList.add(classCurrent);
        activeThumb?.scrollIntoView({
            behavior: "smooth",
            inline: "center",
            block: "nearest"
        });
        renderControls(entry);
    }
    function renderControls(entry) {
        controlsBar.innerHTML = "";
        const entryId = entry.id;
        if (entry.fullSrc) {
            controlsBar.appendChild(createControlButton(iconOpenInNewTab, "Open in new tab", false, () => {
                window.open(entry.fullSrc, "_blank", "noopener,noreferrer");
            }));
        }
        peekMenuItems(entry).then(items => {
            if (currentId !== entryId) return;
            items.filter(item => item.label.toLowerCase() !== "open in new tab").forEach(item => {
                const icon = menuItemIcons[item.label.toLowerCase()] ?? iconDefault;
                controlsBar.appendChild(createControlButton(icon, item.label, item.disabled, () => invokeMenuAction(entry, item.label)));
            });
        });
    }
    function createControlButton(pathData, label, disabled, onClick) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.classList.add(classControlButton);
        if (disabled) btn.classList.add(classDisabled);
        btn.disabled = disabled;
        btn.appendChild(createSvgIcon(pathData));
        const span = document.createElement("span");
        span.textContent = label;
        btn.appendChild(span);
        btn.addEventListener("click", onClick);
        return btn;
    }
    function resolveMenuButton(entry) {
        if (entry.menuButton && document.contains(entry.menuButton)) return entry.menuButton;
        return entry.li?.querySelector('button[aria-haspopup="menu"]') ?? null;
    }
    function simulateClick(el) {
        const rect = el.getBoundingClientRect();
        const x = rect.left + rect.width / 2;
        const y = rect.top + rect.height / 2;
        const common = {
            bubbles: true,
            cancelable: true,
            composed: true,
            view: window,
            clientX: x,
            clientY: y,
            button: 0
        };
        el.dispatchEvent(new PointerEvent("pointerdown", {
            ...common,
            pointerId: 1,
            pointerType: "mouse",
            isPrimary: true
        }));
        el.dispatchEvent(new MouseEvent("mousedown", common));
        if (typeof el.focus === "function") el.focus();
        el.dispatchEvent(new PointerEvent("pointerup", {
            ...common,
            pointerId: 1,
            pointerType: "mouse",
            isPrimary: true
        }));
        el.dispatchEvent(new MouseEvent("mouseup", common));
        el.dispatchEvent(new MouseEvent("click", common));
    }
    function findMenuFor(button) {
        if (!button?.id) return null;
        const menu = document.querySelector(`[role="menu"][aria-labelledby="${CSS.escape(button.id)}"]`);
        return menu?.dataset.headlessuiState === "open" ? menu : null;
    }
    function waitForMenu(button, timeoutMs = 500) {
        const existing = findMenuFor(button);
        if (existing) return Promise.resolve(existing);
        return new Promise(resolve => {
            const obs = new MutationObserver(() => {
                const menu = findMenuFor(button);
                if (!menu) return;
                obs.disconnect();
                clearTimeout(timer);
                resolve(menu);
            });
            obs.observe(document.body, {
                childList: true,
                subtree: true
            });
            const timer = setTimeout(() => {
                obs.disconnect();
                resolve(findMenuFor(button));
            }, timeoutMs);
        });
    }
    function extractMenuItems(menu) {
        return Array.from(menu.querySelectorAll('[role="menuitem"]')).map(el => ({
            label: el.querySelector(".nxm-dropdown-item-label")?.textContent.trim() ?? el.textContent.trim(),
            disabled: el.getAttribute("aria-disabled") === "true" || el.disabled === true
        }));
    }
    function findMenuItemByLabel(menu, label) {
        return Array.from(menu.querySelectorAll('[role="menuitem"]')).find(el => (el.querySelector(".nxm-dropdown-item-label")?.textContent.trim() ?? el.textContent.trim()) === label);
    }
    function hideRealMenus() {
        menuHideRequests++;
        document.documentElement.classList.add(classPeeking);
    }
    function unhideRealMenusSoon() {
        setTimeout(() => {
            menuHideRequests = Math.max(0, menuHideRequests - 1);
            if (menuHideRequests === 0) document.documentElement.classList.remove(classPeeking);
        }, 300);
    }
    function isMenuButtonExpanded(button) {
        return button.getAttribute("aria-expanded") === "true";
    }
    async function peekMenuItems(entry) {
        if (controlsCacheById.has(entry.id)) return controlsCacheById.get(entry.id);
        const button = resolveMenuButton(entry);
        if (!button?.id) {
            controlsCacheById.set(entry.id, []);
            return [];
        }
        hideRealMenus();
        if (!isMenuButtonExpanded(button)) simulateClick(button);
        const menu = await waitForMenu(button);
        const items = menu ? extractMenuItems(menu) : [];
        if (isMenuButtonExpanded(button)) simulateClick(button);
        unhideRealMenusSoon();
        controlsCacheById.set(entry.id, items);
        return items;
    }
    async function invokeMenuAction(entry, label) {
        const button = resolveMenuButton(entry);
        if (!button?.id) return;
        hideRealMenus();
        if (!isMenuButtonExpanded(button)) simulateClick(button);
        const menu = await waitForMenu(button);
        const target = menu && findMenuItemByLabel(menu, label);
        if (!target || target.getAttribute("aria-disabled") === "true" || target.disabled) {
            if (isMenuButtonExpanded(button)) simulateClick(button);
            unhideRealMenusSoon();
            return;
        }
        simulateClick(target);
        requestAnimationFrame(() => {
            unhideRealMenusSoon();
            if (isAnyDialogOpen()) pauseForNativeDialog(); else refreshAfterAction();
        });
    }
    function isDialogVisible(dialog) {
        if (dialog.hidden) return false;
        const style = getComputedStyle(dialog);
        return style.display !== "none" && style.visibility !== "hidden";
    }
    function isAnyDialogOpen() {
        return Array.from(document.querySelectorAll('[role="dialog"]')).some(isDialogVisible);
    }
    function pauseForNativeDialog() {
        overlay.classList.add(classPaused);
        dialogWatcher?.disconnect();
        dialogWatcher = new MutationObserver(() => {
            if (!isAnyDialogOpen()) {
                dialogWatcher.disconnect();
                dialogWatcher = undefined;
                refreshAfterAction();
                overlay.classList.remove(classPaused);
            }
        });
        dialogWatcher.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: [ "class", "style", "hidden", "aria-hidden", "data-headlessui-state" ]
        });
    }
    function refreshAfterAction() {
        controlsCacheById.clear();
        rescan();
    }
    function onDocumentClick(e) {
        if (!entries.length) return;
        if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        const link = e.target.closest("a[data-nmx-image-id]");
        if (!link) return;
        const id = link.dataset.nmxImageId;
        if (!entries.some(entry => entry.id === id)) return;
        e.preventDefault();
        openViewer(id);
    }
    function isTypingTarget(el) {
        return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
    }
    function onKeyDown(e) {
        if (!overlay?.classList.contains(classOpen) || overlay.classList.contains(classPaused)) return;
        if (isTypingTarget(document.activeElement)) return;
        if (e.key === "Escape" || e.key === " " || e.code === "Space") {
            e.preventDefault();
            closeViewer(false);
        } else if (e.key === "ArrowLeft") {
            e.preventDefault();
            showPrev();
        } else if (e.key === "ArrowRight") {
            e.preventDefault();
            showNext();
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
})();
