(() => {
    const settingName = "optToggleModEditFilesScanStatus";
    const EVENT_NAME = "nmx-mod-files-response";
    const SVG_NS = "http://www.w3.org/2000/svg";
    const ICON_SPRITE_PATH = "/assets/images/icons/icons.svg";
    const classIcon = "nmx-file-scan-icon";
    const classPreviewBtn = "nmx-file-preview-btn";
    const classFileSize = "nmx-file-size";
    const classQueueLink = "nmx-file-queue-link";
    const iconIdByStatus = {
        NOT_SCANNED: "icon-question",
        QUEUED: "icon-question",
        WAITING_REPORT: "icon-question",
        MOD_DOES_NOT_EXIST: "icon-question",
        FILE_NOT_FOUND: "icon-question",
        REPORT_ERROR: "icon-question",
        QUARANTINED: "icon-tickunsafe",
        PARTIAL: "icon-tick-transparent",
        TOO_LARGE: "icon-tick-transparent",
        VERIFIED: "icon-ticksafe",
        INTERNALLY_VERIFIED: "icon-tick-blue",
        MANUALLY_VERIFIED: "icon-tick-blue"
    };
    const iconEyePath = "M12,9A3,3 0 0,0 9,12A3,3 0 0,0 12,15A3,3 0 0,0 15,12A3,3 0 0,0 12,9M12,17A5,5 0 0,1 7,12A5,5 0 0,1 12,7A5,5 0 0,1 17,12A5,5 0 0,1 12,17M12,4.5C7,4.5 2.73,7.61 1,12C2.73,16.39 7,19.5 12,19.5C17,19.5 21.27,16.39 23,12C21.27,7.61 17,4.5 12,4.5Z";
    const iconOpenInNewTabPath = "M14,3V5H17.59L7.76,14.83L9.17,16.24L19,6.41V10H21V3M19,19H5V5H12V3H5C3.89,3 3,3.9 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V12H19V19Z";
    const isModeratorVariant = browser.runtime.getManifest().nmxVariant === "moderator";
    let latestModFiles = [];
    let observer;
    let rescanTimer;
    nmxRegisterToggle(settingName, {
        cssFiles: [ "src/features/mod-edit-files/mod-edit-files.css", "src/shared/content-preview-modal.css" ],
        onEnable: injectJS,
        onDisable: removeJS
    });
    function injectJS() {
        injectPageScript();
        document.addEventListener(EVENT_NAME, onModFilesEvent);
        if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", startAfterReady); else startAfterReady();
    }
    function startAfterReady() {
        document.removeEventListener("DOMContentLoaded", startAfterReady);
        startObserver();
        applyScanIcons();
    }
    function removeJS() {
        document.removeEventListener("DOMContentLoaded", startAfterReady);
        document.removeEventListener(EVENT_NAME, onModFilesEvent);
        stopObserver();
        clearTimeout(rescanTimer);
        nmxCloseContentPreviewModal();
        document.querySelectorAll(`.${classIcon}, .${classPreviewBtn}, .${classFileSize}, .${classQueueLink}`).forEach(el => {
            el.remove();
        });
        latestModFiles = [];
    }
    function injectPageScript() {
        const script = document.createElement("script");
        script.src = browser.runtime.getURL("src/features/mod-edit-files/mod-edit-files-inject.js");
        script.addEventListener("load", () => script.remove());
        (document.head || document.documentElement).prepend(script);
    }
    function onModFilesEvent(event) {
        latestModFiles = Array.isArray(event.detail) ? event.detail : [];
        applyScanIcons();
    }
    function startObserver() {
        observer = new MutationObserver(mutationList => {
            const portalRoot = document.getElementById("headlessui-portal-root");
            if (portalRoot && mutationList.every(mutation => portalRoot.contains(mutation.target))) return;
            clearTimeout(rescanTimer);
            rescanTimer = setTimeout(applyScanIcons, 200);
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
    function isFileTable(table) {
        const headers = Array.from(table.querySelectorAll(":scope > thead th")).map(th => th.textContent.trim());
        return headers.includes("Name") && headers.includes("Version") && headers.includes("Uploaded");
    }
    function findFileTables() {
        return Array.from(document.querySelectorAll("table")).filter(isFileTable);
    }
    function rowKey(row) {
        const cells = row.children;
        const name = cells[0]?.querySelector("p")?.textContent.trim();
        const version = cells[2]?.querySelector("p")?.textContent.trim();
        const datetime = cells[3]?.querySelector("time")?.getAttribute("datetime");
        if (!name || !version || !datetime) return null;
        return `${name} ${version} ${datetime}`;
    }
    function entryKey(entry) {
        if (!entry?.name || !entry?.version || typeof entry.date !== "number") return null;
        return `${entry.name} ${entry.version} ${new Date(entry.date * 1e3).toISOString()}`;
    }
    function createScanIcon(iconId, status) {
        const svg = document.createElementNS(SVG_NS, "svg");
        svg.classList.add(classIcon);
        svg.setAttribute("data-nmx-icon-id", iconId);
        svg.setAttribute("role", "img");
        const title = document.createElementNS(SVG_NS, "title");
        title.textContent = `Scan status: ${status}`;
        svg.appendChild(title);
        const use = document.createElementNS(SVG_NS, "use");
        use.setAttribute("href", `${ICON_SPRITE_PATH}#${iconId}`);
        svg.appendChild(use);
        return svg;
    }
    function createPreviewButton(entry) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.classList.add(classPreviewBtn);
        btn.title = "Preview file contents";
        btn.setAttribute("aria-label", "Preview file contents");
        btn.setAttribute("data-nmx-uri", entry.uri);
        const svg = document.createElementNS(SVG_NS, "svg");
        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("role", "presentation");
        const path = document.createElementNS(SVG_NS, "path");
        path.setAttribute("d", iconEyePath);
        svg.appendChild(path);
        btn.appendChild(svg);
        btn.addEventListener("click", event => {
            event.preventDefault();
            event.stopPropagation();
            openPreviewForEntry(entry);
        });
        return btn;
    }
    function parseModIdFromLocation() {
        return location.pathname.match(/\/mods\/(\d+)\//)?.[1] ?? null;
    }
    function findNumericGameId() {
        const pattern = /\/images\/games\/(?:4_3\/(?:b\/)?tile_(\d+)\.|v2\/(\d+)\/)/;
        for (const img of document.images) {
            const match = img.src.match(pattern);
            if (match) return match[1] ?? match[2];
        }
        return null;
    }
    function buildPreviewUrl(entry) {
        if (entry.uri.includes("/")) return `https://file-manifests.nexusmods.com/${entry.uri}.json`;
        const modId = parseModIdFromLocation();
        const gameId = findNumericGameId();
        if (!modId || !gameId) return null;
        return `https://file-metadata.nexusmods.com/file/nexus-files-s3-meta/${gameId}/${modId}/${entry.uri}.json`;
    }
    function openPreviewForEntry(entry) {
        const url = buildPreviewUrl(entry);
        if (!url) {
            console.error("[Nexus Kit] Could not determine a preview URL for this file.");
            return;
        }
        nmxOpenContentPreviewModal(url);
    }
    function formatFileSize(sizeInKb) {
        if (typeof sizeInKb !== "number" || !Number.isFinite(sizeInKb)) return null;
        const units = [ "KB", "MB", "GB" ];
        let value = sizeInKb;
        let unitIndex = 0;
        while (value >= 1024 && unitIndex < units.length - 1) {
            value /= 1024;
            unitIndex++;
        }
        return `${value.toFixed(1)} ${units[unitIndex]}`;
    }
    function buildUploadQueueUrl(entry, gameId) {
        if (!gameId || typeof entry.fileId !== "number") return null;
        return `https://www.nexusmods.com/admin/uploads/queue?game_id=${gameId}&file_id=${entry.fileId}`;
    }
    function createUploadQueueLink(url) {
        const link = document.createElement("a");
        link.classList.add(classQueueLink);
        link.href = url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.title = "View in upload queue";
        link.setAttribute("aria-label", "View in upload queue");
        const svg = document.createElementNS(SVG_NS, "svg");
        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("role", "presentation");
        const path = document.createElementNS(SVG_NS, "path");
        path.setAttribute("d", iconOpenInNewTabPath);
        svg.appendChild(path);
        link.appendChild(svg);
        return link;
    }
    function applyRowExtras(row, entry, gameId) {
        const nameParagraph = row.children[0]?.querySelector("p");
        if (!nameParagraph) return;
        const iconId = iconIdByStatus[entry.scannedV2] ?? "icon-question";
        let icon = nameParagraph.querySelector(`:scope > svg.${classIcon}`);
        if (icon?.getAttribute("data-nmx-icon-id") !== iconId) {
            icon?.remove();
            icon = createScanIcon(iconId, entry.scannedV2);
            nameParagraph.insertBefore(icon, nameParagraph.firstChild);
        }
        const existingBtn = nameParagraph.querySelector(`:scope > button.${classPreviewBtn}`);
        if (existingBtn?.getAttribute("data-nmx-uri") !== entry.uri) {
            existingBtn?.remove();
            nameParagraph.insertBefore(createPreviewButton(entry), icon.nextSibling);
        }
        const sizeText = formatFileSize(entry.size);
        let sizeLabel = nameParagraph.querySelector(`:scope > .${classFileSize}`);
        if (sizeText && sizeLabel?.textContent !== sizeText) {
            sizeLabel?.remove();
            sizeLabel = document.createElement("span");
            sizeLabel.className = classFileSize;
            sizeLabel.textContent = sizeText;
            nameParagraph.appendChild(sizeLabel);
        }
        const actionsCell = row.children[4];
        const updateButton = actionsCell?.querySelector('button:not([aria-haspopup="menu"])');
        const queueUrl = isModeratorVariant && updateButton && buildUploadQueueUrl(entry, gameId);
        if (queueUrl) {
            const existingLink = actionsCell.querySelector(`a.${classQueueLink}`);
            if (existingLink?.href !== queueUrl) {
                existingLink?.remove();
                const link = createUploadQueueLink(queueUrl);
                link.style.height = `${updateButton.offsetHeight}px`;
                link.style.width = `${updateButton.offsetHeight}px`;
                updateButton.parentElement.insertBefore(link, updateButton);
            }
        }
    }
    function applyScanIcons() {
        if (!latestModFiles.length) return;
        const byKey = new Map;
        latestModFiles.forEach(entry => {
            const key = entryKey(entry);
            if (key) byKey.set(key, entry);
        });
        const gameId = findNumericGameId();
        findFileTables().forEach(table => {
            table.querySelectorAll(":scope > tbody > tr").forEach(row => {
                const key = rowKey(row);
                const entry = key && byKey.get(key);
                if (!entry) return;
                applyRowExtras(row, entry, gameId);
            });
        });
    }
})();
