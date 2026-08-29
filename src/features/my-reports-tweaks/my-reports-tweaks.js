(() => {
    const EVENT_NAME = "nmx-my-reports-response";
    const classNMX = "nmx-mrt";
    const classSection = "nmx-mrt-attachments";
    const classList = "nmx-mrt-attachment-list";
    const classAttachment = "nmx-mrt-attachment";
    const classActions = "nmx-mrt-attachment-actions";
    const classTitleLink = "nmx-mrt-title-link";
    const classReportedContent = "nmx-mrt-reported-content";
    const CARD_SELECTOR = "div.flex.flex-col.rounded-lg.border.border-stroke-weak.bg-surface-low";
    const TITLE_SELECTOR = "p.text-body-lg.text-neutral-strong.break-words";
    const REPORT_ID_PATTERN = /^ID: RPT(\d+)$/;
    let reportDataById = new Map;
    let observer;
    let rescanTimer;
    let imageOverlay;
    let imageOverlayImg;
    let textOverlay;
    let textOverlayTitle;
    let textOverlayContent;
    let textOverlayToken = 0;
    nmxRegisterToggle("optToggleMyReportsTweaks", {
        cssFiles: [ "src/features/my-reports-tweaks/my-reports-tweaks.css" ],
        onEnable: injectJS,
        onDisable: removeJS
    });
    function injectJS() {
        injectPageScript();
        document.addEventListener(EVENT_NAME, onReportsEvent);
        document.addEventListener("keydown", overlayKeyHandler);
        if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", startAfterReady); else startAfterReady();
    }
    function startAfterReady() {
        document.removeEventListener("DOMContentLoaded", startAfterReady);
        startObserver();
        applyReportEnhancements();
    }
    function removeJS() {
        document.removeEventListener("DOMContentLoaded", startAfterReady);
        document.removeEventListener(EVENT_NAME, onReportsEvent);
        document.removeEventListener("keydown", overlayKeyHandler);
        stopObserver();
        clearTimeout(rescanTimer);
        document.querySelectorAll(`.${classSection}, .${classReportedContent}`).forEach(el => {
            el.remove();
        });
        document.querySelectorAll(`[data-nmx-linked] > .${classTitleLink}`).forEach(link => {
            const title = link.parentElement;
            while (link.firstChild) title.insertBefore(link.firstChild, link);
            link.remove();
            delete title.dataset.nmxLinked;
        });
        closeImageOverlay();
        closeTextOverlay();
        reportDataById = new Map;
    }
    function injectPageScript() {
        const script = document.createElement("script");
        script.src = browser.runtime.getURL("src/features/my-reports-tweaks/my-reports-tweaks-inject.js");
        script.addEventListener("load", () => script.remove());
        (document.head || document.documentElement).prepend(script);
    }
    function onReportsEvent(event) {
        (event.detail ?? []).forEach(entry => {
            if (entry?.id == null) return;
            reportDataById.set(String(entry.id), {
                attachments: Array.isArray(entry.attachments) ? entry.attachments : [],
                reportedContentUrl: entry.reportedContentUrl ?? null,
                reportedContent: typeof entry.reportedContent === "string" ? entry.reportedContent : null
            });
        });
        applyReportEnhancements();
    }
    function startObserver() {
        observer = new MutationObserver(mutationList => {
            const portalRoot = document.getElementById("headlessui-portal-root");
            if (portalRoot && mutationList.every(mutation => portalRoot.contains(mutation.target))) return;
            clearTimeout(rescanTimer);
            rescanTimer = setTimeout(applyReportEnhancements, 200);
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
    function findReportCards() {
        const cards = [];
        document.querySelectorAll("button").forEach(button => {
            const match = button.textContent.trim().match(REPORT_ID_PATTERN);
            const card = match && button.closest(CARD_SELECTOR);
            if (card) cards.push({
                id: match[1],
                card: card
            });
        });
        return cards;
    }
    function applyReportEnhancements() {
        findReportCards().forEach(({id: id, card: card}) => {
            const data = reportDataById.get(id);
            if (!data) return;
            ensureTitleLink(card, data.reportedContentUrl);
            ensureReportedContentSection(card, data.reportedContent);
            ensureAttachmentsSection(card, data.attachments);
        });
    }
    function ensureAttachmentsSection(card, attachments) {
        if (!attachments?.length) return;
        const bottomSection = card.lastElementChild;
        if (!bottomSection || bottomSection.querySelector(`:scope > .${classSection}`)) return;
        bottomSection.appendChild(buildAttachmentsSection(attachments));
    }
    function ensureTitleLink(card, url) {
        if (!url) return;
        const title = card.querySelector(TITLE_SELECTOR);
        if (!title || title.dataset.nmxLinked) return;
        title.dataset.nmxLinked = "1";
        const link = document.createElement("a");
        link.className = classTitleLink;
        link.href = url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        while (title.firstChild) link.appendChild(title.firstChild);
        title.appendChild(link);
    }
    function extractReportedContent(rawValue) {
        if (!rawValue) return null;
        const tail = htmlDecode(rawValue.split("</div>").pop()).trim();
        return tail || null;
    }
    function htmlDecode(input) {
        const doc = (new DOMParser).parseFromString(input, "text/html");
        return doc.documentElement.textContent;
    }
    function ensureReportedContentSection(card, reportedContentRaw) {
        const reportedContent = extractReportedContent(reportedContentRaw);
        if (!reportedContent) return;
        const bottomSection = card.lastElementChild;
        if (!bottomSection || bottomSection.querySelector(`:scope > .${classReportedContent}`)) return;
        const section = document.createElement("div");
        section.className = `${classNMX} ${classReportedContent}`;
        const heading = document.createElement("p");
        heading.className = "typography-body-md text-neutral-moderate font-semibold";
        heading.textContent = "Reported Content";
        section.appendChild(heading);
        const quote = document.createElement("blockquote");
        quote.className = "nmx-mrt-reported-content-text typography-body-sm";
        quote.textContent = reportedContent;
        section.appendChild(quote);
        bottomSection.appendChild(section);
    }
    function buildAttachmentsSection(attachments) {
        const section = document.createElement("div");
        section.className = `${classNMX} ${classSection}`;
        const heading = document.createElement("p");
        heading.className = "typography-body-md text-neutral-moderate font-semibold";
        heading.textContent = "Attachments";
        section.appendChild(heading);
        const list = document.createElement("div");
        list.className = classList;
        attachments.forEach(attachment => {
            list.appendChild(buildAttachmentRow(attachment));
        });
        section.appendChild(list);
        return section;
    }
    function buildAttachmentRow(attachment) {
        const row = document.createElement("div");
        row.className = classAttachment;
        const size = formatBytes(attachment.fileSizeBytes);
        const name = document.createElement("span");
        name.className = "typography-body-sm nmx-mrt-attachment-name";
        name.textContent = size ? `${attachment.fileName} (${size})` : attachment.fileName;
        row.appendChild(name);
        const actions = document.createElement("div");
        actions.className = classActions;
        row.appendChild(actions);
        const mimeType = attachment.mimeType ?? "";
        const isImage = mimeType.startsWith("image/");
        const isText = mimeType.startsWith("text/");
        if (isImage || isText) {
            const viewButton = document.createElement("button");
            viewButton.type = "button";
            viewButton.className = "nxm-button nxm-button-sm nxm-button-secondary";
            viewButton.textContent = "View";
            viewButton.addEventListener("click", () => {
                if (isImage) openImageOverlay(attachment.url, attachment.fileName); else openTextOverlay(attachment.url, attachment.fileName);
            });
            actions.appendChild(viewButton);
        }
        const downloadLink = document.createElement("a");
        downloadLink.className = "nxm-button nxm-button-sm nxm-button-secondary";
        downloadLink.href = attachment.url;
        downloadLink.textContent = "Download";
        actions.appendChild(downloadLink);
        return row;
    }
    function formatBytes(bytes) {
        if (typeof bytes !== "number" || Number.isNaN(bytes)) return "";
        const units = [ "B", "KB", "MB", "GB" ];
        let value = bytes;
        let unitIndex = 0;
        while (value >= 1024 && unitIndex < units.length - 1) {
            value /= 1024;
            unitIndex++;
        }
        return `${unitIndex === 0 ? value : value.toFixed(1)} ${units[unitIndex]}`;
    }
    function createImageOverlay() {
        imageOverlay = document.createElement("div");
        imageOverlay.className = `${classNMX} nmx-mrt-image-overlay`;
        imageOverlayImg = document.createElement("img");
        imageOverlay.appendChild(imageOverlayImg);
        imageOverlay.addEventListener("click", e => {
            if (e.target === imageOverlay) closeImageOverlay();
        });
        document.documentElement.appendChild(imageOverlay);
    }
    function openImageOverlay(url, filename) {
        if (!imageOverlay) createImageOverlay();
        imageOverlayImg.src = url;
        imageOverlayImg.alt = filename ?? "";
        imageOverlay.classList.add("nmx-mrt-open");
    }
    function closeImageOverlay() {
        if (!imageOverlay?.classList.contains("nmx-mrt-open")) return;
        imageOverlay.classList.remove("nmx-mrt-open");
        imageOverlayImg.src = "";
    }
    function createTextOverlay() {
        textOverlay = document.createElement("div");
        textOverlay.className = `${classNMX} nmx-mrt-text-overlay`;
        const box = document.createElement("div");
        box.className = "nmx-mrt-text-overlay-box";
        const titleRow = document.createElement("div");
        titleRow.className = "nmx-mrt-text-overlay-title";
        textOverlayTitle = document.createElement("span");
        titleRow.appendChild(textOverlayTitle);
        const closeButton = document.createElement("span");
        closeButton.className = "nmx-mrt-text-overlay-close";
        closeButton.textContent = "×";
        closeButton.addEventListener("click", closeTextOverlay);
        titleRow.appendChild(closeButton);
        textOverlayContent = document.createElement("pre");
        textOverlayContent.className = "nmx-mrt-text-overlay-content";
        box.appendChild(titleRow);
        box.appendChild(textOverlayContent);
        textOverlay.appendChild(box);
        textOverlay.addEventListener("click", e => {
            if (e.target === textOverlay) closeTextOverlay();
        });
        document.documentElement.appendChild(textOverlay);
    }
    async function openTextOverlay(url, filename) {
        if (!textOverlay) createTextOverlay();
        textOverlay.classList.add("nmx-mrt-open");
        textOverlayTitle.textContent = filename ?? "";
        textOverlayContent.textContent = "Loading…";
        const token = ++textOverlayToken;
        try {
            const response = await fetch(url);
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const text = await response.text();
            if (token !== textOverlayToken) return;
            textOverlayContent.textContent = text;
        } catch (error) {
            if (token !== textOverlayToken) return;
            textOverlayContent.textContent = `Failed to load file: ${error.message}`;
        }
    }
    function closeTextOverlay() {
        if (!textOverlay?.classList.contains("nmx-mrt-open")) return;
        textOverlay.classList.remove("nmx-mrt-open");
        textOverlayToken++;
    }
    function overlayKeyHandler(e) {
        if (e.key !== "Escape") return;
        if (imageOverlay?.classList.contains("nmx-mrt-open")) closeImageOverlay(); else if (textOverlay?.classList.contains("nmx-mrt-open")) closeTextOverlay();
    }
})();
