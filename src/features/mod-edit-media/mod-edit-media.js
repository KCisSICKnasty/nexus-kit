(() => {
    const settingName = "optToggleModEditMediaViewer";
    const classHighlight = "nmx-highlight";
    const classPeeking = "nmx-media-viewer-peeking";
    const SECTION_AUTHOR = "author";
    const SECTION_PENDING = "pending";
    const SECTION_APPROVED = "approved";
    const iconLocate = "M12,8A4,4 0 0,1 16,12A4,4 0 0,1 12,16A4,4 0 0,1 8,12A4,4 0 0,1 12,8M3.05,13H1V11H3.05C3.5,6.83 6.83,3.5 11,3.05V1H13V3.05C17.17,3.5 20.5,6.83 20.95,11H23V13H20.95C20.5,17.17 17.17,20.5 13,20.95V23H11V20.95C6.83,20.5 3.5,17.17 3.05,13M12,5A7,7 0 0,0 5,12A7,7 0 0,0 12,19A7,7 0 0,0 19,12A7,7 0 0,0 12,5Z";
    const iconDefault = "M12,16A2,2 0 0,1 14,18A2,2 0 0,1 12,20A2,2 0 0,1 10,18A2,2 0 0,1 12,16M12,10A2,2 0 0,1 14,12A2,2 0 0,1 12,14A2,2 0 0,1 10,12A2,2 0 0,1 12,10M12,4A2,2 0 0,1 14,6A2,2 0 0,1 12,8A2,2 0 0,1 10,6A2,2 0 0,1 12,4Z";
    const iconOpenInNewTab = "M14,3V5H17.59L7.76,14.83L9.17,16.24L19,6.41V10H21V3M19,19H5V5H12V3H5C3.89,3 3,3.9 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V12H19V19Z";
    const menuItemIcons = {
        "edit title": "M20.71,7.04C21.1,6.65 21.1,6 20.71,5.63L18.37,3.29C18,2.9 17.35,2.9 16.96,3.29L15.12,5.12L18.87,8.87M3,17.25V21H6.75L17.81,9.93L14.06,6.18L3,17.25Z",
        "set as thumbnail": "M19,19H5V5H19M19,3H5A2,2 0 0,0 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V5A2,2 0 0,0 19,3M13.96,12.29L11.21,15.83L9.25,13.47L6.5,17H17.5L13.96,12.29Z",
        delete: "M19,4H15.5L14.5,3H9.5L8.5,4H5V6H19M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19Z"
    };
    const hashParamHighlightImage = "nmx-highlight-image";
    let sections = [];
    let entries = [];
    let viewer;
    let watcher = null;
    let dialogWatcher;
    let menuHideRequests = 0;
    let pendingHighlightId;
    const controlsCacheById = new Map;
    nmxRegisterToggle(settingName, {
        cssFiles: [ "src/shared/image-viewer.css", "src/features/mod-edit-media/mod-edit-media.css" ],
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
        ensureViewer();
        startObserver();
        rescan();
    }
    function removeJS() {
        document.removeEventListener("click", onDocumentClick);
        stopObserver();
        dialogWatcher?.disconnect();
        dialogWatcher = undefined;
        viewer?.destroy();
        viewer = undefined;
        document.querySelectorAll("[data-nmx-image-id]").forEach(el => {
            delete el.dataset.nmxImageId;
        });
        document.documentElement.classList.remove(classPeeking);
        menuHideRequests = 0;
        controlsCacheById.clear();
        sections = [];
        entries = [];
        pendingHighlightId = undefined;
    }
    function ensureViewer() {
        if (viewer) return;
        viewer = nmxCreateImageViewer({
            ariaLabel: "Image viewer",
            getGroups: () => sections,
            topActions: [ {
                icon: iconLocate,
                label: "Close and scroll to image",
                onClick: (entry, api) => {
                    api.close();
                    scrollAndHighlight(entry?.li);
                }
            } ],
            onOpen: () => {
                dialogWatcher?.disconnect();
                dialogWatcher = undefined;
            },
            renderControls: renderControls
        });
    }
    function startObserver() {
        stopObserver();
        watcher = nmxWatchPage(rescan, {
            debounceMs: 200,
            ignorePortalChurn: true
        });
    }
    function stopObserver() {
        watcher?.stop();
        watcher = null;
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
    function buildEntryFromLi(li, section, indexInSection) {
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
            li: li,
            menuButton: menuButton,
            title: title,
            uploader: uploader,
            badge: isThumbnail ? "★" : undefined,
            thumbSrc: thumbImg?.src ?? "",
            fullSrc: link?.href || thumbImg?.src || ""
        };
    }
    function rescan() {
        sections = findSectionHeadings().map(descriptor => {
            const ul = findGalleryList(descriptor);
            const items = ul ? Array.from(ul.querySelectorAll(":scope > li")) : [];
            return {
                section: descriptor.section,
                label: descriptor.label,
                entries: items.map((li, i) => buildEntryFromLi(li, descriptor.section, i))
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
        viewer?.refresh();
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
    function renderControls(entry, controlsBar, api) {
        const entryId = entry.id;
        if (entry.fullSrc) {
            controlsBar.appendChild(api.createControlButton(iconOpenInNewTab, "Open in new tab", false, () => {
                window.open(entry.fullSrc, "_blank", "noopener,noreferrer");
            }));
        }
        peekMenuItems(entry).then(items => {
            if (api.current()?.id !== entryId) return;
            items.filter(item => item.label.toLowerCase() !== "open in new tab").forEach(item => {
                const icon = menuItemIcons[item.label.toLowerCase()] ?? iconDefault;
                controlsBar.appendChild(api.createControlButton(icon, item.label, item.disabled, () => invokeMenuAction(entry, item.label)));
            });
        });
    }
    function resolveMenuButton(entry) {
        if (entry.menuButton && document.contains(entry.menuButton)) return entry.menuButton;
        return entry.li?.querySelector('button[aria-haspopup="menu"]') ?? null;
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
        if (!isMenuButtonExpanded(button)) nmxSimulateClick(button);
        const menu = await waitForMenu(button);
        const items = menu ? extractMenuItems(menu) : [];
        if (isMenuButtonExpanded(button)) nmxSimulateClick(button);
        unhideRealMenusSoon();
        controlsCacheById.set(entry.id, items);
        return items;
    }
    async function invokeMenuAction(entry, label) {
        const button = resolveMenuButton(entry);
        if (!button?.id) return;
        hideRealMenus();
        if (!isMenuButtonExpanded(button)) nmxSimulateClick(button);
        const menu = await waitForMenu(button);
        const target = menu && findMenuItemByLabel(menu, label);
        if (!target || target.getAttribute("aria-disabled") === "true" || target.disabled) {
            if (isMenuButtonExpanded(button)) nmxSimulateClick(button);
            unhideRealMenusSoon();
            return;
        }
        nmxSimulateClick(target);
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
        viewer.setPaused(true);
        dialogWatcher?.disconnect();
        dialogWatcher = new MutationObserver(() => {
            if (!isAnyDialogOpen()) {
                dialogWatcher.disconnect();
                dialogWatcher = undefined;
                refreshAfterAction();
                viewer.setPaused(false);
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
        viewer?.open(id);
    }
})();
