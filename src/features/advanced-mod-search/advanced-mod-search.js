(() => {
    if (window.__nmxAdvancedModSearchLoaded) return;
    window.__nmxAdvancedModSearchLoaded = true;
    const SETTINGS_EVENT_NAME = "nmx-search-settings-change";
    const classToggle = "nmx-tag-mode-toggle";
    const classActive = "nxm-button-secondary-filled-weak";
    const classInactive = "nxm-button-secondary";
    const classTooltip = "nmx-tag-mode-tooltip";
    const tooltipId = "nmx-tag-mode-tooltip";
    const classOpToggle = "nmx-field-op-toggle";
    const SVG_NS = "http://www.w3.org/2000/svg";
    const TAGS_EVENT_NAME = "nmx-mod-search-tags";
    const TAGS_REPLAY_EVENT_NAME = "nmx-mod-search-tags-replay";
    const classAiPills = "nmx-ai-pills";
    const AI_TAGS = [ {
        id: "4488",
        name: "AI-Generated Content",
        label: "AI Generated",
        modifier: "generated"
    }, {
        id: "4905",
        name: "AI Media",
        label: "AI Media",
        modifier: "media"
    }, {
        id: "4902",
        name: "AI Assisted",
        label: "AI Assisted",
        modifier: "assisted"
    } ];
    const TILE_SELECTOR = '[data-e2eid="mod-tile"], [data-e2eid="mod-tile-compact"], [data-e2eid="mod-tile-landscape"]';
    const MOD_PATH_PATTERN = /^\/([^/]+)\/mods\/(\d+)\/?$/;
    let aiTagsByMod = new Map;
    const FIELD_CONFIGS = [ {
        settingKey: "titleOp",
        inputId: "title-search-parameters",
        cycle: [ "WILDCARD", "EQUALS", "NOT_EQUALS" ],
        labels: {
            WILDCARD: "ALL\n(Fuzzy)",
            EQUALS: "IS\n(Strict)",
            NOT_EQUALS: "NOT\n(Strict)"
        },
        tooltips: {
            WILDCARD: "Site default - matches mods whose Title contains every word you type, in any order.\nClick to switch to an exact Title match.",
            EQUALS: "Matches mods whose Title is exactly what you type (case-sensitive).\nClick to switch to excluding an exact match.",
            NOT_EQUALS: "Excludes mods whose Title is exactly what you type (case-sensitive).\nClick to switch back to the site's default (contains)."
        }
    }, {
        settingKey: "descriptionOp",
        inputId: "description-search-parameters",
        cycle: [ "MATCHES", "EQUALS", "NOT_EQUALS" ],
        labels: {
            MATCHES: "ALL\n(Fuzzy)",
            EQUALS: "ALL\n(Strict)",
            NOT_EQUALS: "Excludes\n(Strict)"
        },
        tooltips: {
            MATCHES: 'Site default - matches mods whose Description contains every word you type,\nanywhere, including similar word forms (e.g. "replace" also matches "replacer").\nClick to switch to an exact-word match.',
            EQUALS: "Matches mods whose Description contains every word you type,\nanywhere, but not similar word forms.\nClick to switch to excluding that instead.",
            NOT_EQUALS: "Excludes mods whose Description contains every word you type,\nwithout matching similar word forms.\nClick to switch back to the site's default (contains, with similar word forms)."
        }
    } ];
    const SETTINGS = {
        tagMode: {
            param: "nmxTagMode",
            default: "any"
        },
        titleOp: {
            param: "nmxTitleOp",
            default: "WILDCARD"
        },
        descriptionOp: {
            param: "nmxDescriptionOp",
            default: "MATCHES"
        },
        fileExt: {
            param: "nmxFileExt",
            default: ""
        },
        fileName: {
            param: "nmxFileName",
            default: ""
        },
        filePath: {
            param: "nmxFilePath",
            default: ""
        },
        builderFilter: {
            param: "nmxFilter",
            default: ""
        }
    };
    const FILE_CONTENTS_SEARCH_ENABLED = false;
    const FILE_STATUS_EVENT_NAME = "nmx-mod-search-file-status";
    const FILE_STATUS_REPLAY_EVENT_NAME = "nmx-mod-search-file-status-replay";
    const classFileSearch = "nmx-file-search";
    const FILE_FIELDS = [ {
        settingKey: "fileExt",
        id: "nmx-file-ext-search-parameters",
        label: "File extension",
        placeholder: "File extension, e.g. .dll"
    }, {
        settingKey: "fileName",
        id: "nmx-file-name-search-parameters",
        label: "File name contains",
        placeholder: "File name contains"
    }, {
        settingKey: "filePath",
        id: "nmx-file-path-search-parameters",
        label: "File path contains",
        placeholder: "File path contains"
    } ];
    let fileStatus = null;
    const LISTING_EVENT_NAME = "nmx-mod-search-listing";
    const LISTING_REPLAY_EVENT_NAME = "nmx-mod-search-listing-replay";
    const classBuilder = "nmx-filter-builder";
    const BUILDER_REFRESH_TIMEOUT_MS = 2500;
    const BUILDER_OP_LABELS = {
        EQUALS: "is",
        NOT_EQUALS: "is not",
        WILDCARD: "contains",
        MATCHES: "matches",
        GT: ">",
        GTE: ">=",
        LT: "<",
        LTE: "<="
    };
    const BUILDER_DATE_OP_LABELS = {
        EQUALS: "is exactly",
        NOT_EQUALS: "is not exactly",
        GT: "after",
        GTE: "on or after",
        LT: "before",
        LTE: "on or before"
    };
    const BUILDER_IS_OPS = [ "EQUALS", "NOT_EQUALS" ];
    const BUILDER_RANGE_OPS = [ "EQUALS", "NOT_EQUALS", "GT", "GTE", "LT", "LTE" ];
    const BUILDER_DATE_OPS = [ "GTE", "LT", "GT", "LTE" ];
    const BUILDER_STATUSES = [ [ "published", "Published" ], [ "not_published", "Not published" ], [ "publish_with_game", "Awaiting game approval" ], [ "under_moderation", "Under moderation" ], [ "hidden", "Hidden" ], [ "removed", "Removed by author" ], [ "wastebinned", "Removed by staff" ] ];
    const BUILDER_FIELDS = [ {
        key: "name",
        label: "Title",
        group: "Text",
        kind: "text",
        ops: [ "WILDCARD", "EQUALS", "NOT_EQUALS" ],
        opLabels: {
            WILDCARD: "contains all words",
            EQUALS: "is exactly",
            NOT_EQUALS: "is not exactly"
        }
    }, {
        key: "nameStemmed",
        label: "Title (word forms)",
        group: "Text",
        kind: "text",
        ops: [ "MATCHES", "EQUALS", "NOT_EQUALS" ],
        hint: 'Also matches related word forms ("replacer" finds "replacement").'
    }, {
        key: "description",
        label: "Description",
        group: "Text",
        kind: "text",
        ops: [ "MATCHES", "EQUALS", "NOT_EQUALS" ],
        opLabels: {
            MATCHES: "has all words (fuzzy)",
            EQUALS: "has all words (exact)",
            NOT_EQUALS: "lacks all words"
        }
    }, {
        key: "primaryImage",
        label: "Primary image URL",
        group: "Text",
        kind: "text",
        ops: [ "WILDCARD", "EQUALS", "NOT_EQUALS" ]
    }, {
        key: "tag",
        label: "Tag",
        group: "Classification",
        kind: "text",
        ops: BUILDER_IS_OPS,
        hint: "The tag's exact, case-sensitive name."
    }, {
        key: "categoryName",
        label: "Category",
        group: "Classification",
        kind: "text",
        ops: BUILDER_IS_OPS,
        hint: "The category's exact name."
    }, {
        key: "languageName",
        label: "Language",
        group: "Classification",
        kind: "text",
        ops: BUILDER_IS_OPS
    }, {
        key: "status",
        label: "Status",
        group: "Classification",
        kind: "select",
        options: BUILDER_STATUSES,
        ops: BUILDER_IS_OPS,
        hint: "Anything but Published needs moderator permissions."
    }, {
        key: "author",
        label: "Author",
        group: "People",
        kind: "text",
        ops: [ "EQUALS", "NOT_EQUALS", "WILDCARD", "MATCHES" ],
        hint: "The author credit as written on the mod, not an account."
    }, {
        key: "uploader",
        label: "Uploader",
        group: "People",
        kind: "text",
        ops: [ "EQUALS", "NOT_EQUALS", "WILDCARD" ],
        hint: "Account name."
    }, {
        key: "uploaderId",
        label: "Uploader ID",
        group: "People",
        kind: "id",
        ops: BUILDER_IS_OPS,
        hint: "Member ID."
    }, {
        key: "modId",
        label: "Mod ID",
        group: "Game and mod",
        kind: "id",
        ops: BUILDER_RANGE_OPS,
        hint: "Needs a search on a single game, which is added to each entry."
    }, {
        key: "id",
        label: "Mod UID",
        group: "Game and mod",
        kind: "id",
        ops: BUILDER_IS_OPS,
        hint: "Game ID × 2^32 + mod ID; works across games."
    }, {
        key: "gameDomainName",
        label: "Game domain",
        group: "Game and mod",
        kind: "text",
        ops: BUILDER_IS_OPS,
        hint: "As in the URL, e.g. skyrimspecialedition."
    }, {
        key: "gameName",
        label: "Game name",
        group: "Game and mod",
        kind: "text",
        ops: [ "EQUALS", "NOT_EQUALS", "WILDCARD" ]
    }, {
        key: "gameId",
        label: "Game ID",
        group: "Game and mod",
        kind: "id",
        ops: BUILDER_IS_OPS
    }, {
        key: "downloads",
        label: "Downloads",
        group: "Numbers",
        kind: "int",
        ops: BUILDER_RANGE_OPS
    }, {
        key: "endorsements",
        label: "Endorsements",
        group: "Numbers",
        kind: "int",
        ops: BUILDER_RANGE_OPS
    }, {
        key: "fileSize",
        label: "File size (KB)",
        group: "Numbers",
        kind: "int",
        ops: BUILDER_RANGE_OPS,
        hint: "Total across the mod's files."
    }, {
        key: "createdAt",
        label: "Created",
        group: "Dates",
        kind: "date",
        ops: BUILDER_DATE_OPS
    }, {
        key: "updatedAt",
        label: "Updated",
        group: "Dates",
        kind: "date",
        ops: BUILDER_DATE_OPS
    }, {
        key: "adultContent",
        label: "Adult content",
        group: "Flags",
        kind: "bool",
        ops: [ "EQUALS" ]
    }, {
        key: "hasUpdated",
        label: "Updated since upload",
        group: "Flags",
        kind: "bool",
        ops: [ "EQUALS" ]
    }, {
        key: "supportsVortex",
        label: "Supports Vortex",
        group: "Flags",
        kind: "bool",
        ops: [ "EQUALS" ]
    }, {
        key: "directDownloadEnabled",
        label: "Direct download enabled",
        group: "Flags",
        kind: "bool",
        ops: [ "EQUALS" ]
    } ];
    const BUILDER_FIELD_BY_KEY = new Map(BUILDER_FIELDS.map(field => [ field.key, field ]));
    let listingStatus = null;
    let listingCount = 0;
    let refreshTimer;
    let builderOverlay = null;
    let builderDraft = null;
    let builderTab = "builder";
    let builderJsonText = "";
    let builderError = "";
    let builderReturnFocus = null;
    function readSetting(key) {
        return new URLSearchParams(location.search).get(SETTINGS[key].param) || SETTINGS[key].default;
    }
    const settings = Object.fromEntries(Object.keys(SETTINGS).map(key => [ key, readSetting(key) ]));
    settings.builderPath = location.pathname;
    const TOOLTIP_SHOW_DELAY_MS = 400;
    let watcher = null;
    let tooltipShowTimer;
    let tooltipButton;
    let tooltipPortal;
    let tooltipBox;
    let tooltipLabel;
    let tooltipArrow;
    nmxRegisterToggle("optToggleAdvancedModSearch", {
        cssFiles: [ "src/features/advanced-mod-search/advanced-mod-search.css" ],
        onEnable: injectJS,
        onDisable: removeJS
    });
    function injectJS() {
        nmxInjectPageScript("src/features/advanced-mod-search/advanced-mod-search-inject.js");
        document.addEventListener(TAGS_EVENT_NAME, onTagsEvent);
        document.dispatchEvent(new CustomEvent(TAGS_REPLAY_EVENT_NAME));
        document.addEventListener(FILE_STATUS_EVENT_NAME, onFileStatusEvent);
        document.dispatchEvent(new CustomEvent(FILE_STATUS_REPLAY_EVENT_NAME));
        document.addEventListener(LISTING_EVENT_NAME, onListingEvent);
        document.dispatchEvent(new CustomEvent(LISTING_REPLAY_EVENT_NAME));
        if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", startAfterReady); else startAfterReady();
    }
    function startAfterReady() {
        document.removeEventListener("DOMContentLoaded", startAfterReady);
        startObserver();
        ensureControls();
    }
    function removeJS() {
        document.removeEventListener("DOMContentLoaded", startAfterReady);
        document.removeEventListener(TAGS_EVENT_NAME, onTagsEvent);
        document.removeEventListener(FILE_STATUS_EVENT_NAME, onFileStatusEvent);
        document.removeEventListener(LISTING_EVENT_NAME, onListingEvent);
        stopObserver();
        hideTooltip();
        closeBuilder();
        document.querySelectorAll(`.${classToggle}, .${classOpToggle}, .${classAiPills}, .${classFileSearch}, .${classBuilder}`).forEach(el => {
            el.remove();
        });
        aiTagsByMod = new Map;
        fileStatus = null;
        listingStatus = null;
        for (const key of Object.keys(SETTINGS)) setSetting(key, SETTINGS[key].default, {
            skipRender: true
        });
    }
    function writeSetting(key, value) {
        const url = new URL(location.href);
        if (value === SETTINGS[key].default) url.searchParams.delete(SETTINGS[key].param); else url.searchParams.set(SETTINGS[key].param, value);
        history.replaceState(history.state, "", url);
    }
    function dispatchSettings() {
        document.dispatchEvent(new CustomEvent(SETTINGS_EVENT_NAME, {
            detail: JSON.stringify(settings)
        }));
    }
    function setSetting(key, value, {skipRender: skipRender = false} = {}) {
        settings[key] = value;
        writeSetting(key, value);
        dispatchSettings();
        if (!skipRender) renderAllControls();
    }
    function syncSettingsFromUrl() {
        let changed = false;
        const pathChanged = location.pathname !== settings.builderPath;
        if (pathChanged) {
            settings.builderPath = location.pathname;
            changed = true;
        }
        for (const key of Object.keys(SETTINGS)) {
            const urlValue = readSetting(key);
            if (key === "builderFilter" && !pathChanged && settings.builderFilter && urlValue === SETTINGS.builderFilter.default) {
                writeSetting(key, settings.builderFilter);
                continue;
            }
            if (urlValue !== settings[key]) {
                settings[key] = urlValue;
                changed = true;
            }
        }
        if (!changed) return;
        dispatchSettings();
        renderAllControls();
    }
    function tagTooltipMessage() {
        return settings.tagMode === "all" ? "Matching mods with ALL selected tags\nApplies on page load or selection change." : "Matching mods with ANY selected tag (default)\nApplies on page load or selection change.";
    }
    function opTooltipMessage(config) {
        return config.tooltips[settings[config.settingKey]] ?? "";
    }
    function tooltipTextFor(button) {
        const opConfig = FIELD_CONFIGS.find(config => config.settingKey === button.dataset.nmxFieldOpKey);
        return opConfig ? opTooltipMessage(opConfig) : tagTooltipMessage();
    }
    function createTooltipEls() {
        const portal = document.createElement("div");
        portal.className = "nmx-tag-mode-tooltip-portal";
        const box = document.createElement("div");
        box.className = `z-tooltip ${classTooltip}`;
        box.id = tooltipId;
        box.setAttribute("role", "tooltip");
        const label = document.createElement("span");
        label.className = "text-body-md text-neutral-strong block rounded bg-surface-mid px-3 py-2 shadow-md";
        box.appendChild(label);
        const arrow = document.createElementNS(SVG_NS, "svg");
        arrow.setAttribute("class", "fill-surface-mid drop-shadow-md");
        arrow.setAttribute("aria-hidden", "true");
        arrow.setAttribute("width", "14");
        arrow.setAttribute("height", "14");
        arrow.setAttribute("viewBox", "0 0 14 14");
        const path = document.createElementNS(SVG_NS, "path");
        path.setAttribute("stroke", "none");
        path.setAttribute("d", "M0,0 H14 L7,8 Q7,8 7,8 Z");
        arrow.appendChild(path);
        box.appendChild(arrow);
        portal.appendChild(box);
        return {
            portal: portal,
            box: box,
            label: label,
            arrow: arrow
        };
    }
    function positionTooltip() {
        const anchorRect = tooltipButton.getBoundingClientRect();
        const boxRect = tooltipBox.getBoundingClientRect();
        const gap = 8;
        const spaceAbove = anchorRect.top;
        const spaceBelow = window.innerHeight - anchorRect.bottom;
        const placeAbove = spaceAbove >= boxRect.height + gap || spaceAbove >= spaceBelow;
        const left = Math.max(4, anchorRect.left + anchorRect.width / 2 - boxRect.width / 2);
        const top = placeAbove ? anchorRect.top - boxRect.height - gap : anchorRect.bottom + gap;
        tooltipBox.style.left = `${left + window.scrollX}px`;
        tooltipBox.style.top = `${top + window.scrollY}px`;
        tooltipArrow.style.left = `${anchorRect.left + anchorRect.width / 2 - left - 7}px`;
        if (placeAbove) {
            tooltipArrow.style.top = "100%";
            tooltipArrow.style.bottom = "";
            tooltipArrow.style.transform = "";
        } else {
            tooltipArrow.style.top = "";
            tooltipArrow.style.bottom = "100%";
            tooltipArrow.style.transform = "rotate(180deg)";
        }
    }
    function repositionIfVisible() {
        if (tooltipButton) positionTooltip();
    }
    function showTooltip(button) {
        tooltipButton = button;
        if (!tooltipPortal) ({portal: tooltipPortal, box: tooltipBox, label: tooltipLabel, arrow: tooltipArrow} = createTooltipEls());
        tooltipLabel.textContent = tooltipTextFor(button);
        button.setAttribute("aria-describedby", tooltipId);
        if (!tooltipPortal.isConnected) document.documentElement.appendChild(tooltipPortal);
        positionTooltip();
        window.addEventListener("scroll", repositionIfVisible, {
            passive: true,
            capture: true
        });
        window.addEventListener("resize", repositionIfVisible);
    }
    function hideTooltip() {
        clearTimeout(tooltipShowTimer);
        tooltipButton?.removeAttribute("aria-describedby");
        tooltipButton = undefined;
        tooltipPortal?.remove();
        window.removeEventListener("scroll", repositionIfVisible, {
            capture: true
        });
        window.removeEventListener("resize", repositionIfVisible);
    }
    function scheduleShowTooltip(button) {
        clearTimeout(tooltipShowTimer);
        tooltipShowTimer = setTimeout(() => showTooltip(button), TOOLTIP_SHOW_DELAY_MS);
    }
    function startObserver() {
        stopObserver();
        watcher = nmxWatchPage(ensureControls, {
            debounceMs: 200,
            ignorePortalChurn: true,
            attributes: true,
            pollMs: 1e3
        });
    }
    function stopObserver() {
        watcher?.stop();
        watcher = null;
    }
    function findIncludesLabel() {
        const containers = document.querySelectorAll('[data-e2eid="tags-filter"] > .space-y-1');
        for (const container of containers) {
            const label = container.querySelector(":scope > label");
            if (label?.textContent.trim() === "Includes") return label;
        }
        return null;
    }
    function createTagButton() {
        const button = document.createElement("button");
        button.type = "button";
        button.className = `${classToggle} nxm-button nxm-button-sm`;
        button.addEventListener("click", () => setSetting("tagMode", settings.tagMode === "all" ? "any" : "all"));
        button.addEventListener("mouseenter", () => scheduleShowTooltip(button));
        button.addEventListener("mouseleave", hideTooltip);
        button.addEventListener("focus", () => scheduleShowTooltip(button));
        button.addEventListener("blur", hideTooltip);
        renderTagButton(button);
        return button;
    }
    function renderTagButton(button) {
        const isAll = settings.tagMode === "all";
        const label = isAll ? "ALL" : "ANY";
        if (button.textContent !== label) button.textContent = label;
        const pressed = String(isAll);
        if (button.getAttribute("aria-pressed") !== pressed) button.setAttribute("aria-pressed", pressed);
        button.classList.toggle(classActive, isAll);
        button.classList.toggle(classInactive, !isAll);
        if (tooltipButton === button) tooltipLabel.textContent = tooltipTextFor(button);
    }
    function ensureTagButton() {
        const label = findIncludesLabel();
        if (!label) return;
        const existing = label.nextElementSibling?.classList.contains(classToggle) ? label.nextElementSibling : null;
        if (existing) {
            renderTagButton(existing);
            return;
        }
        label.insertAdjacentElement("afterend", createTagButton());
    }
    function nextOp(config) {
        const current = settings[config.settingKey];
        const index = config.cycle.indexOf(current);
        return index === -1 ? config.cycle[0] : config.cycle[(index + 1) % config.cycle.length];
    }
    function findApplyButton() {
        return document.querySelector('[data-e2eid="search-parameters-filter"] button[type="submit"]');
    }
    function triggerReapply() {
        const button = findApplyButton();
        if (button) nmxSimulateClick(button);
    }
    function createOpButton(config) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = `${classOpToggle} nxm-button nxm-button-sm`;
        button.dataset.nmxFieldOpKey = config.settingKey;
        button.addEventListener("click", () => {
            setSetting(config.settingKey, nextOp(config));
            triggerReapply();
        });
        button.addEventListener("mouseenter", () => scheduleShowTooltip(button));
        button.addEventListener("mouseleave", hideTooltip);
        button.addEventListener("focus", () => scheduleShowTooltip(button));
        button.addEventListener("blur", hideTooltip);
        renderOpButton(button, config);
        return button;
    }
    function renderOpButton(button, config) {
        const op = settings[config.settingKey];
        const isDefault = op === config.cycle[0];
        const label = config.labels[op] ?? op;
        if (button.textContent !== label) button.textContent = label;
        button.classList.toggle(classActive, !isDefault);
        button.classList.toggle(classInactive, isDefault);
        if (tooltipButton === button) tooltipLabel.textContent = tooltipTextFor(button);
    }
    function renderAllOpButtons() {
        FIELD_CONFIGS.forEach(config => {
            document.querySelectorAll(`.${classOpToggle}[data-nmx-field-op-key="${config.settingKey}"]`).forEach(button => {
                renderOpButton(button, config);
            });
        });
    }
    function ensureOpButtons() {
        FIELD_CONFIGS.forEach(config => {
            const input = document.getElementById(config.inputId);
            if (!input) return;
            const existing = input.nextElementSibling?.classList.contains(classOpToggle) ? input.nextElementSibling : null;
            if (existing) {
                renderOpButton(existing, config);
                return;
            }
            input.insertAdjacentElement("afterend", createOpButton(config));
        });
    }
    function renderAllControls() {
        document.querySelectorAll(`.${classToggle}`).forEach(renderTagButton);
        renderAllOpButtons();
        document.querySelectorAll(`.${classFileSearch}`).forEach(renderFileSearch);
        document.querySelectorAll(`.${classBuilder}`).forEach(renderBuilderSection);
    }
    function ensureControls() {
        syncSettingsFromUrl();
        ensureTagButton();
        ensureOpButtons();
        ensureFileSearch();
        ensureFilterBuilder();
        applyAiTagMarks();
    }
    function ensureFileSearch() {
        if (!FILE_CONTENTS_SEARCH_ENABLED) return;
        const description = document.getElementById("description-search-parameters");
        const wrapper = description?.parentElement;
        if (!wrapper?.parentElement) return;
        const existing = wrapper.parentElement.querySelector(`:scope > .${classFileSearch}`);
        if (existing) {
            renderFileSearch(existing);
            return;
        }
        const section = createFileSearch(description.className);
        const apply = wrapper.parentElement.querySelector(':scope > button[type="submit"]');
        if (apply) apply.insertAdjacentElement("beforebegin", section); else wrapper.insertAdjacentElement("afterend", section);
    }
    function createFileSearch(inputClassName) {
        const section = document.createElement("div");
        section.className = classFileSearch;
        const heading = document.createElement("div");
        heading.className = "nmx-file-search-heading text-body-md text-neutral-moderate";
        heading.textContent = "File contents";
        section.append(heading);
        for (const field of FILE_FIELDS) {
            const label = document.createElement("label");
            label.className = "sr-only";
            label.htmlFor = field.id;
            label.textContent = field.label;
            const input = document.createElement("input");
            input.type = "text";
            input.id = field.id;
            input.className = inputClassName;
            input.placeholder = field.placeholder;
            input.autocomplete = "off";
            input.spellcheck = false;
            input.dataset.nmxFileKey = field.settingKey;
            input.value = settings[field.settingKey];
            input.addEventListener("input", () => setSetting(field.settingKey, input.value, {
                skipRender: true
            }));
            section.append(label, input);
        }
        const status = document.createElement("p");
        status.className = "nmx-file-search-status text-body-md text-neutral-moderate";
        status.setAttribute("aria-live", "polite");
        section.append(status);
        renderFileSearch(section);
        return section;
    }
    function fileSearchActive() {
        return FILE_FIELDS.some(field => settings[field.settingKey].replace(/[*.]/g, "").trim() !== "");
    }
    function fileStatusText() {
        if (!fileSearchActive()) return "";
        const count = n => Number(n ?? 0).toLocaleString();
        const plural = (n, word) => `${count(n)} ${word}${n === 1 ? "" : "s"}`;
        switch (fileStatus?.state) {
          case "searching":
            return `Searching file contents… ${plural(fileStatus.found, "mod")} found (${plural(fileStatus.requests, "request")})`;

          case "done":
            if (fileStatus.strategy === "mods-first") return `${count(fileStatus.matched)} of the ${plural(fileStatus.modTotal, "mod")} matching the other filters contain a matching file.`;
            return `${plural(fileStatus.matched, "mod")} contain a matching file (${plural(fileStatus.fileRows, "file")}); results show those that also match the other filters.`;

          case "too-broad":
            return `Too broad to search here: ${plural(fileStatus.fileRows, "matching file")} and ${plural(fileStatus.modTotal, "mod")} matching the other filters. Narrow either side and apply again.`;

          case "error":
            return `File contents search failed (${fileStatus.message}). Apply again to retry.`;

          default:
            return "Press Enter or Apply to search file contents.";
        }
    }
    function renderFileSearch(section) {
        for (const input of section.querySelectorAll("input[data-nmx-file-key]")) {
            const value = settings[input.dataset.nmxFileKey];
            if (input.value !== value && document.activeElement !== input) input.value = value;
        }
        const status = section.querySelector(".nmx-file-search-status");
        if (!status) return;
        const text = fileStatusText();
        if (status.textContent !== text) status.textContent = text;
        if (status.hidden !== !text) status.hidden = !text;
        const warning = String(fileStatus?.state === "too-broad" || fileStatus?.state === "error");
        if (status.dataset.nmxWarning !== warning) status.dataset.nmxWarning = warning;
    }
    function onFileStatusEvent(event) {
        try {
            fileStatus = JSON.parse(event.detail);
        } catch {
            return;
        }
        document.querySelectorAll(`.${classFileSearch}`).forEach(renderFileSearch);
    }
    function onTagsEvent(event) {
        let entries;
        try {
            entries = JSON.parse(event.detail);
        } catch {
            return;
        }
        if (!Array.isArray(entries)) return;
        for (const entry of entries) {
            if (typeof entry?.key !== "string" || !Array.isArray(entry.tagIds)) continue;
            aiTagsByMod.set(entry.key, AI_TAGS.filter(tag => entry.tagIds.includes(tag.id)));
        }
        if (watcher) applyAiTagMarks();
    }
    function modKeyOf(link) {
        try {
            const match = MOD_PATH_PATTERN.exec(new URL(link.href).pathname);
            return match ? `${match[1]}/${match[2]}` : null;
        } catch {
            return null;
        }
    }
    function titleLinksOf(tile) {
        return [ ...tile.querySelectorAll('a[href*="/mods/"]') ].filter(link => !link.querySelector("img") && link.textContent.trim() !== "" && modKeyOf(link));
    }
    function createAiPills(key, tags) {
        const container = document.createElement("span");
        container.className = classAiPills;
        container.dataset.nmxKey = key;
        container.dataset.nmxTags = tags.map(tag => tag.id).join(",");
        for (const tag of tags) {
            const pill = document.createElement("span");
            pill.className = `nxm-pill nxm-pill-sm nmx-ai-pill nmx-ai-pill--${tag.modifier}`;
            pill.title = `Generative AI Usage: ${tag.name}`;
            const label = document.createElement("span");
            label.className = "nxm-pill-label";
            label.textContent = tag.label;
            pill.append(label);
            container.append(pill);
        }
        return container;
    }
    function aiPillSlotFor(tile, link) {
        if (tile.dataset.e2eid === "mod-tile-landscape") {
            const row = link.parentElement?.parentElement?.querySelector(":scope > div.flex.gap-2");
            if (row) return {
                parent: row,
                after: row.querySelector(":scope > .nxm-pill:not(.nxm-pill-danger)")
            };
        }
        return {
            parent: link.parentElement,
            after: link
        };
    }
    function applyAiTagMarks() {
        for (const tile of document.querySelectorAll(TILE_SELECTOR)) {
            for (const link of titleLinksOf(tile)) {
                const key = modKeyOf(link);
                const tags = aiTagsByMod.get(key);
                const slot = aiPillSlotFor(tile, link);
                if (!slot.parent) continue;
                const existing = slot.parent.querySelector(`:scope > .${classAiPills}`);
                if (tags === undefined) {
                    if (existing && existing.dataset.nmxKey !== key) existing.remove();
                    continue;
                }
                const signature = tags.map(tag => tag.id).join(",");
                if (existing && existing.dataset.nmxKey === key && existing.dataset.nmxTags === signature) continue;
                existing?.remove();
                if (!tags.length) continue;
                const pills = createAiPills(key, tags);
                if (slot.after) slot.after.after(pills); else slot.parent.prepend(pills);
            }
        }
    }
    function builderValueValid(field, value) {
        switch (field.kind) {
          case "bool":
            return typeof value === "boolean";

          case "int":
            return Number.isInteger(value);

          case "id":
          case "date":
            return typeof value === "string" && /^\d+$/.test(value);

          default:
            return typeof value === "string" && value.trim() !== "";
        }
    }
    function builderValueRule(field) {
        switch (field.kind) {
          case "bool":
            return "must be true or false";

          case "int":
            return "must be a whole number";

          case "id":
            return 'must be digits, as a string (e.g. "266")';

          case "date":
            return 'must be epoch seconds, as a string (e.g. "1735689600")';

          default:
            return "must be a non-empty string";
        }
    }
    function validateBuilderGroup(group, path) {
        if (!group || typeof group !== "object" || Array.isArray(group)) return `${path} must be an object`;
        for (const [key, value] of Object.entries(group)) {
            if (key === "op") {
                if (value !== "AND" && value !== "OR") return `${path}.op must be "AND" or "OR"`;
                continue;
            }
            if (key === "filter") {
                if (!Array.isArray(value)) return `${path}.filter must be an array of groups`;
                for (const [index, sub] of value.entries()) {
                    const problem = validateBuilderGroup(sub, `${path}.filter[${index}]`);
                    if (problem) return problem;
                }
                continue;
            }
            const field = BUILDER_FIELD_BY_KEY.get(key);
            if (!field) return `${path}.${key} isn't a mod search field`;
            if (!Array.isArray(value)) return `${path}.${key} must be an array of {op, value}`;
            for (const [index, entry] of value.entries()) {
                const at = `${path}.${key}[${index}]`;
                if (!entry || typeof entry !== "object") return `${at} must be {op, value}`;
                if (!Object.hasOwn(BUILDER_OP_LABELS, entry.op)) return `${at}.op must be one of ${Object.keys(BUILDER_OP_LABELS).join(", ")}`;
                if (!builderValueValid(field, entry.value)) return `${at}.value ${builderValueRule(field)}`;
            }
        }
        return null;
    }
    function listifyBuilderGroup(group) {
        if (!group || typeof group !== "object" || Array.isArray(group)) return;
        for (const [key, value] of Object.entries(group)) {
            if (key === "op") continue;
            if (value && typeof value === "object" && !Array.isArray(value)) group[key] = [ value ];
            if (key === "filter" && Array.isArray(group[key])) {
                for (const sub of group[key]) listifyBuilderGroup(sub);
            }
        }
    }
    function parseBuilderFilter(text) {
        if (!text) return {
            filter: null
        };
        let filter;
        try {
            filter = JSON.parse(text);
        } catch {
            return {
                error: "it isn't valid JSON"
            };
        }
        listifyBuilderGroup(filter);
        const error = validateBuilderGroup(filter, "filter");
        return error ? {
            error: error
        } : {
            filter: filter
        };
    }
    function pruneBuilderGroup(group, isRoot) {
        const pruned = {
            op: group.op === "OR" ? "OR" : "AND"
        };
        for (const field of BUILDER_FIELDS) {
            const entries = (group[field.key] ?? []).filter(entry => builderValueValid(field, entry.value));
            if (entries.length) pruned[field.key] = entries.map(entry => ({
                op: entry.op,
                value: entry.value
            }));
        }
        const subs = (group.filter ?? []).map(sub => pruneBuilderGroup(sub, false)).filter(Boolean);
        if (subs.length) pruned.filter = subs;
        if (!isRoot && countBuilderConditions(pruned) === 0) return null;
        return pruned;
    }
    function countBuilderConditions(group) {
        let count = 0;
        for (const field of BUILDER_FIELDS) count += group[field.key]?.length ?? 0;
        for (const sub of group.filter ?? []) count += countBuilderConditions(sub);
        return count;
    }
    function builderOpLabel(field, op) {
        return field.opLabels?.[op] ?? (field.kind === "date" ? BUILDER_DATE_OP_LABELS[op] : undefined) ?? BUILDER_OP_LABELS[op] ?? op;
    }
    function builderValueText(field, value) {
        switch (field.kind) {
          case "bool":
            return value ? "yes" : "no";

          case "date":
            return new Date(Number(value) * 1e3).toLocaleString();

          case "select":
            return field.options.find(([option]) => option === value)?.[1] ?? value;

          case "int":
            return value.toLocaleString();

          case "text":
            return `"${value}"`;

          default:
            return value;
        }
    }
    function describeBuilderGroup(group, nested) {
        const parts = [];
        for (const field of BUILDER_FIELDS) for (const entry of group[field.key] ?? []) parts.push(`${field.label} ${builderOpLabel(field, entry.op)} ${builderValueText(field, entry.value)}`);
        for (const sub of group.filter ?? []) parts.push(describeBuilderGroup(sub, true));
        const text = parts.join(group.op === "OR" ? " OR " : " AND ");
        return nested && parts.length > 1 ? `(${text})` : text;
    }
    function epochToLocalInput(epoch) {
        if (!/^\d+$/.test(String(epoch))) return "";
        const date = new Date(Number(epoch) * 1e3);
        const pad = n => String(n).padStart(2, "0");
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
    }
    function localInputToEpoch(text) {
        const ms = new Date(text).getTime();
        return Number.isFinite(ms) ? String(Math.floor(ms / 1e3)) : "";
    }
    function writeText(element, text) {
        if (element.textContent !== text) element.textContent = text;
    }
    function writeAttr(element, name, value) {
        if (element.getAttribute(name) !== value) element.setAttribute(name, value);
    }
    function ensureFilterBuilder() {
        if (location.pathname.startsWith("/profile/")) return;
        const panel = document.querySelector('[data-e2eid="search-parameters-filter"]');
        const form = panel?.querySelector("form");
        if (!form) return;
        const existing = panel.querySelector(`.${classBuilder}`);
        if (existing) {
            renderBuilderSection(existing);
            return;
        }
        form.insertAdjacentElement("afterend", createBuilderSection());
    }
    function builderButton(label, onClick, className) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = className;
        button.textContent = label;
        button.addEventListener("click", onClick);
        return button;
    }
    function createBuilderSection() {
        const section = document.createElement("div");
        section.className = classBuilder;
        const heading = document.createElement("div");
        heading.className = "nmx-filter-builder-heading text-body-md text-neutral-moderate";
        heading.textContent = "Filter builder";
        const summary = document.createElement("p");
        summary.className = "nmx-filter-builder-summary";
        const status = document.createElement("p");
        status.className = "nmx-filter-builder-status";
        status.setAttribute("aria-live", "polite");
        const actions = document.createElement("div");
        actions.className = "nmx-filter-builder-actions";
        const edit = builderButton("Build a filter…", () => openBuilder(edit), `nxm-button nxm-button-sm ${classInactive}`);
        edit.dataset.nmxAction = "edit";
        const clear = builderButton("Clear", () => applyBuilderFilter(null), `nxm-button nxm-button-sm ${classInactive}`);
        clear.dataset.nmxAction = "clear";
        actions.append(edit, clear);
        section.append(heading, summary, status, actions);
        renderBuilderSection(section);
        return section;
    }
    function renderBuilderSection(section) {
        const parsed = parseBuilderFilter(settings.builderFilter);
        const active = parsed.filter !== null || parsed.error !== undefined;
        writeAttr(section, "data-nmx-active", String(active));
        const summary = section.querySelector(".nmx-filter-builder-summary");
        const summaryText = parsed.error ? "" : parsed.filter ? describeBuilderGroup(parsed.filter, false) : "Combine any of the API's mod fields in AND/OR groups, on top of the filters above.";
        writeText(summary, summaryText);
        writeAttr(summary, "title", summaryText);
        const status = section.querySelector(".nmx-filter-builder-status");
        let statusText = "";
        if (parsed.error) statusText = `The filter in the URL can't be used: ${parsed.error}. No results are shown until it's edited or cleared.`; else if (parsed.filter && listingStatus?.builder === "error") statusText = `Not applied: ${listingStatus.message} No results are shown.`;
        writeText(status, statusText);
        if (status.hidden !== !statusText) status.hidden = !statusText;
        writeText(section.querySelector('[data-nmx-action="edit"]'), active ? "Edit filter…" : "Build a filter…");
        const clear = section.querySelector('[data-nmx-action="clear"]');
        if (clear.hidden !== !active) clear.hidden = !active;
    }
    function onListingEvent(event) {
        let status;
        try {
            status = JSON.parse(event.detail);
        } catch {
            return;
        }
        listingStatus = status;
        listingCount++;
        document.querySelectorAll(`.${classBuilder}`).forEach(renderBuilderSection);
    }
    function applyBuilderFilter(filter) {
        settings.builderPath = location.pathname;
        setSetting("builderFilter", filter ? JSON.stringify(filter) : "");
        refreshListing();
    }
    function refreshListing() {
        const before = listingCount;
        const apply = findApplyButton();
        if (apply) nmxSimulateClick(apply);
        clearTimeout(refreshTimer);
        refreshTimer = setTimeout(() => {
            if (listingCount === before) location.reload();
        }, apply ? BUILDER_REFRESH_TIMEOUT_MS : 0);
    }
    function openBuilder(returnFocus) {
        closeBuilder();
        builderReturnFocus = returnFocus ?? null;
        const parsed = parseBuilderFilter(settings.builderFilter);
        builderDraft = parsed.filter ? structuredClone(parsed.filter) : {
            op: "AND"
        };
        builderTab = parsed.error ? "json" : "builder";
        builderJsonText = parsed.error ? settings.builderFilter : JSON.stringify(builderDraft, null, 2);
        builderError = parsed.error ? `The current filter can't be used: ${parsed.error}.` : "";
        const overlay = document.createElement("div");
        overlay.className = "nmx-fb-overlay";
        const dialog = document.createElement("div");
        dialog.className = "nmx-fb-dialog";
        dialog.setAttribute("role", "dialog");
        dialog.setAttribute("aria-modal", "true");
        dialog.setAttribute("aria-labelledby", "nmx-fb-title");
        const header = document.createElement("div");
        header.className = "nmx-fb-header";
        const title = document.createElement("h2");
        title.id = "nmx-fb-title";
        title.textContent = "Filter builder";
        const tabs = document.createElement("div");
        tabs.className = "nmx-fb-tabs";
        tabs.setAttribute("role", "tablist");
        for (const [tab, label] of [ [ "builder", "Builder" ], [ "json", "JSON" ] ]) {
            const button = builderButton(label, () => switchBuilderTab(tab), "nmx-fb-tab");
            button.setAttribute("role", "tab");
            button.dataset.nmxTab = tab;
            tabs.append(button);
        }
        const close = builderButton("×", closeBuilder, "nmx-fb-close");
        close.setAttribute("aria-label", "Close");
        header.append(title, tabs, close);
        const intro = document.createElement("p");
        intro.className = "nmx-fb-intro";
        intro.textContent = "Applied on top of the filters in the sidebar. Each group combines its conditions - and the groups inside it - with its own All/Any. Conditions left empty are ignored.";
        const body = document.createElement("div");
        body.className = "nmx-fb-body";
        const footer = document.createElement("div");
        footer.className = "nmx-fb-footer";
        const error = document.createElement("p");
        error.className = "nmx-fb-error";
        error.setAttribute("role", "alert");
        const buttons = document.createElement("div");
        buttons.className = "nmx-fb-footer-buttons";
        buttons.append(builderButton("Clear all", clearBuilderDraft, "nmx-fb-button nmx-fb-clear"), builderButton("Cancel", closeBuilder, "nmx-fb-button"), builderButton("Apply filter", applyFromBuilder, "nmx-fb-button nmx-fb-primary"));
        footer.append(error, buttons);
        dialog.append(header, intro, body, footer);
        overlay.append(dialog);
        builderOverlay = overlay;
        document.documentElement.append(overlay);
        document.addEventListener("keydown", onBuilderKeydown, true);
        renderBuilderBody();
        dialog.querySelector(".nmx-fb-body select, .nmx-fb-body input, .nmx-fb-body textarea")?.focus();
    }
    function closeBuilder() {
        if (!builderOverlay) return;
        document.removeEventListener("keydown", onBuilderKeydown, true);
        builderOverlay.remove();
        builderOverlay = null;
        builderDraft = null;
        if (builderReturnFocus?.isConnected) builderReturnFocus.focus();
        builderReturnFocus = null;
    }
    function onBuilderKeydown(event) {
        if (event.key !== "Escape") return;
        event.stopPropagation();
        event.preventDefault();
        closeBuilder();
    }
    function clearBuilderDraft() {
        builderDraft = {
            op: "AND"
        };
        builderJsonText = "";
        builderError = "";
        renderBuilderBody();
    }
    function switchBuilderTab(tab) {
        if (tab === builderTab) return;
        if (tab === "json") {
            builderJsonText = JSON.stringify(pruneBuilderGroup(builderDraft, true), null, 2);
        } else {
            const parsed = parseBuilderFilter(builderJsonText.trim());
            if (parsed.error) {
                builderError = `The JSON can't be used: ${parsed.error}.`;
                renderBuilderBody();
                return;
            }
            builderDraft = parsed.filter ?? {
                op: "AND"
            };
        }
        builderTab = tab;
        builderError = "";
        renderBuilderBody();
    }
    function applyFromBuilder() {
        let filter;
        if (builderTab === "json") {
            const parsed = parseBuilderFilter(builderJsonText.trim());
            if (parsed.error) {
                builderError = `The JSON can't be used: ${parsed.error}.`;
                renderBuilderBody();
                return;
            }
            filter = parsed.filter && pruneBuilderGroup(parsed.filter, true);
        } else {
            filter = pruneBuilderGroup(builderDraft, true);
        }
        if (filter && countBuilderConditions(filter) === 0) filter = null;
        closeBuilder();
        applyBuilderFilter(filter);
    }
    function renderBuilderBody() {
        if (!builderOverlay) return;
        const body = builderOverlay.querySelector(".nmx-fb-body");
        const scroll = body.scrollTop;
        body.replaceChildren(builderTab === "json" ? createBuilderJsonView() : createBuilderGroup(builderDraft, null));
        body.scrollTop = scroll;
        for (const tab of builderOverlay.querySelectorAll(".nmx-fb-tab")) tab.setAttribute("aria-selected", String(tab.dataset.nmxTab === builderTab));
        writeText(builderOverlay.querySelector(".nmx-fb-error"), builderError);
    }
    function createBuilderJsonView() {
        const wrap = document.createElement("div");
        wrap.className = "nmx-fb-json-view";
        const hint = document.createElement("p");
        hint.className = "nmx-fb-hint";
        hint.textContent = 'The API\'s own ModsFilter: {"op": "AND" | "OR", "<field>": [{"op", "value"}], "filter": [groups]}. Dates are epoch seconds; Mod ID needs a single-game search.';
        const textarea = document.createElement("textarea");
        textarea.className = "nmx-fb-json";
        textarea.spellcheck = false;
        textarea.setAttribute("aria-label", "Filter as JSON");
        textarea.value = builderJsonText;
        textarea.addEventListener("input", () => {
            builderJsonText = textarea.value;
        });
        wrap.append(hint, textarea);
        return wrap;
    }
    function newBuilderEntry(field) {
        return {
            op: field.ops[0],
            value: field.kind === "bool" ? true : ""
        };
    }
    function createBuilderSelect(options, value, onChange) {
        const select = document.createElement("select");
        for (const [optionValue, label] of options) {
            const option = document.createElement("option");
            option.value = optionValue;
            option.textContent = label;
            select.append(option);
        }
        select.value = value;
        select.addEventListener("change", () => onChange(select.value));
        return select;
    }
    function createBuilderGroup(group, parent) {
        const box = document.createElement("div");
        box.className = "nmx-fb-group";
        box.dataset.nmxRoot = String(!parent);
        const head = document.createElement("div");
        head.className = "nmx-fb-group-head";
        const match = document.createElement("span");
        match.textContent = "Match";
        const op = createBuilderSelect([ [ "AND", "all" ], [ "OR", "any" ] ], group.op === "OR" ? "OR" : "AND", value => {
            group.op = value;
            renderBuilderBody();
        });
        op.className = "nmx-fb-group-op";
        op.setAttribute("aria-label", "Combine this group's conditions with");
        const of = document.createElement("span");
        of.textContent = "of these";
        const hint = document.createElement("span");
        hint.className = "nmx-fb-hint";
        hint.textContent = group.op === "OR" ? "At least one must be met" : "Every one must be met";
        head.append(match, op, of, hint);
        if (parent) head.append(builderButton("Delete group", () => {
            parent.filter.splice(parent.filter.indexOf(group), 1);
            if (!parent.filter.length) delete parent.filter;
            renderBuilderBody();
        }, "nmx-fb-link nmx-fb-danger"));
        box.append(head);
        for (const field of BUILDER_FIELDS) if (group[field.key]?.length) box.append(createBuilderField(group, field));
        for (const sub of group.filter ?? []) box.append(createBuilderGroup(sub, group));
        if (!countBuilderConditions(group) && !group.filter?.length) {
            const empty = document.createElement("p");
            empty.className = "nmx-fb-hint";
            empty.textContent = parent ? "Empty groups are ignored." : "No conditions yet.";
            box.append(empty);
        }
        const foot = document.createElement("div");
        foot.className = "nmx-fb-group-foot";
        const add = document.createElement("select");
        add.className = "nmx-fb-add";
        add.setAttribute("aria-label", "Add a condition");
        const placeholder = document.createElement("option");
        placeholder.value = "";
        placeholder.textContent = "Add a condition…";
        add.append(placeholder);
        const optgroups = new Map;
        for (const field of BUILDER_FIELDS) {
            if (group[field.key]?.length) continue;
            if (!optgroups.has(field.group)) {
                const optgroup = document.createElement("optgroup");
                optgroup.label = field.group;
                optgroups.set(field.group, optgroup);
                add.append(optgroup);
            }
            const option = document.createElement("option");
            option.value = field.key;
            option.textContent = field.label;
            optgroups.get(field.group).append(option);
        }
        add.addEventListener("change", () => {
            const field = BUILDER_FIELD_BY_KEY.get(add.value);
            if (!field) return;
            group[field.key] = [ newBuilderEntry(field) ];
            renderBuilderBody();
            builderOverlay?.querySelector(`[data-nmx-field="${field.key}"] .nmx-fb-value`)?.focus();
        });
        const addGroup = builderButton("+ Add group", () => {
            group.filter = [ ...group.filter ?? [], {
                op: group.op === "OR" ? "AND" : "OR"
            } ];
            renderBuilderBody();
        }, "nmx-fb-link");
        foot.append(add, addGroup);
        box.append(foot);
        return box;
    }
    function createBuilderField(group, field) {
        const wrap = document.createElement("div");
        wrap.className = "nmx-fb-field";
        wrap.dataset.nmxField = field.key;
        const head = document.createElement("div");
        head.className = "nmx-fb-field-head";
        const label = document.createElement("strong");
        label.textContent = field.label;
        head.append(label);
        if (field.hint) {
            const hint = document.createElement("span");
            hint.className = "nmx-fb-hint";
            hint.textContent = field.hint;
            head.append(hint);
        }
        head.append(builderButton("Remove", () => {
            delete group[field.key];
            renderBuilderBody();
        }, "nmx-fb-link nmx-fb-danger"));
        wrap.append(head);
        const entries = group[field.key];
        entries.forEach((entry, index) => {
            if (index > 0) {
                const joiner = document.createElement("span");
                joiner.className = "nmx-fb-joiner";
                joiner.textContent = group.op === "OR" ? "or" : "and";
                wrap.append(joiner);
            }
            wrap.append(createBuilderEntry(entries, field, entry));
        });
        wrap.append(builderButton(`+ Add another ${field.label}`, () => {
            entries.push(newBuilderEntry(field));
            renderBuilderBody();
        }, "nmx-fb-link"));
        return wrap;
    }
    function createBuilderEntry(entries, field, entry) {
        const row = document.createElement("div");
        row.className = "nmx-fb-entry";
        const ops = field.ops.includes(entry.op) ? field.ops : [ ...field.ops, entry.op ];
        const op = createBuilderSelect(ops.map(value => [ value, builderOpLabel(field, value) ]), entry.op, value => {
            entry.op = value;
        });
        op.className = "nmx-fb-op";
        op.setAttribute("aria-label", `${field.label} comparison`);
        row.append(op, createBuilderValueControl(field, entry));
        if (entries.length > 1) row.append(builderButton("×", () => {
            entries.splice(entries.indexOf(entry), 1);
            renderBuilderBody();
        }, "nmx-fb-link nmx-fb-danger nmx-fb-remove-entry"));
        return row;
    }
    function createBuilderValueControl(field, entry) {
        let control;
        if (field.kind === "bool") {
            control = createBuilderSelect([ [ "true", "Yes" ], [ "false", "No" ] ], String(entry.value === true), value => {
                entry.value = value === "true";
            });
        } else if (field.kind === "select") {
            control = createBuilderSelect([ [ "", "Choose…" ], ...field.options ], entry.value, value => {
                entry.value = value;
            });
        } else {
            control = document.createElement("input");
            control.spellcheck = false;
            control.autocomplete = "off";
            if (field.kind === "date") {
                control.type = "datetime-local";
                control.value = epochToLocalInput(entry.value);
            } else if (field.kind === "int") {
                control.type = "number";
                control.step = "1";
                control.value = entry.value === "" ? "" : String(entry.value);
            } else {
                control.type = "text";
                if (field.kind === "id") control.inputMode = "numeric";
                control.value = entry.value;
            }
            const read = () => {
                const raw = control.value.trim();
                if (field.kind === "date") entry.value = localInputToEpoch(raw); else if (field.kind === "int") entry.value = raw === "" ? "" : Number(raw); else entry.value = field.kind === "id" ? raw : control.value;
                writeAttr(control, "aria-invalid", String(raw !== "" && !builderValueValid(field, entry.value)));
            };
            control.addEventListener("input", read);
            control.addEventListener("change", read);
        }
        control.classList.add("nmx-fb-value");
        control.setAttribute("aria-label", `${field.label} value`);
        return control;
    }
})();
