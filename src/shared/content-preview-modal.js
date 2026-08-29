const FILE_METADATA_BASE = "https://file-metadata.nexusmods.com/file/nexus-files-s3-meta";

const RISK_TIER_SETS = Object.fromEntries(Object.entries(RISK_TIERS).map(([tier, exts]) => [ tier, new Set(exts) ]));

let currentModalTree;

let modalKeyHandler;

let modalCssTextPromise;

let filterDebounceTimer;

const FILTER_DEBOUNCE_MS = 150;

const REMEMBERED_STORAGE_KEY = "nmxRememberedFileHashes";

function loadRememberedFileSet() {
    try {
        const raw = localStorage.getItem(REMEMBERED_STORAGE_KEY);
        return raw ? JSON.parse(raw) : undefined;
    } catch {
        return undefined;
    }
}

function getModPageUrl() {
    return document.querySelector('meta[property="og:url"]')?.content || location.href;
}

function saveRememberedFileSet(sourceUrl, hashToPaths) {
    localStorage.setItem(REMEMBERED_STORAGE_KEY, JSON.stringify({
        sourceUrl: sourceUrl,
        hashToPaths: hashToPaths,
        modPageUrl: getModPageUrl()
    }));
}

const HASH_TOOLTIP_SHOW_DELAY_MS = 300;

let hashTooltipShowTimer;

let hashTooltipEl;

function loadModalCssText() {
    if (!modalCssTextPromise) {
        modalCssTextPromise = fetch(browser.runtime.getURL("src/shared/content-preview-modal.css")).then(response => response.text());
    }
    return modalCssTextPromise;
}

let safeDllHashesPromise;

function loadSafeDllHashes() {
    if (!safeDllHashesPromise) {
        safeDllHashesPromise = fetch(browser.runtime.getURL("src/shared/safe_dll_hashes.txt")).then(response => response.text()).then(text => new Set(text.split("\n").map(line => line.trim().toLowerCase()).filter(line => line && !line.startsWith("#")))).catch(error => {
            console.error("Failed to load safe DLL hash list:", error);
            return new Set;
        });
    }
    return safeDllHashesPromise;
}

async function annotateHashVerifiedDlls(nodes) {
    const safeHashes = await loadSafeDllHashes();
    function walk(list) {
        for (const node of list) {
            if (node.type === "dir") {
                walk(node.children);
                continue;
            }
            if (node.sha256 && getExtension(node.name) === "dll" && safeHashes.has(node.sha256)) {
                node.hashVerifiedSafe = true;
            }
        }
    }
    walk(nodes);
}

async function nmxOpenContentPreviewModal(url) {
    nmxCloseContentPreviewModal();
    const host = await buildModalShell();
    document.documentElement.appendChild(host);
    const shadowRoot = host.shadowRoot;
    const treeContainer = shadowRoot.querySelector(".nmx-fcp-tree");
    treeContainer.textContent = "Loading…";
    let json;
    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        json = await response.json();
    } catch (error) {
        treeContainer.textContent = `Failed to load file contents: ${error.message}`;
        return;
    }
    const manifestEntries = Array.isArray(json) ? json : Array.isArray(json.files) ? json.files : undefined;
    const tree = manifestEntries ? buildTreeFromManifest(manifestEntries) : buildTreeFromLegacy(json.children ?? []);
    sortTree(tree);
    await annotateHashVerifiedDlls(tree);
    renderModalContents(shadowRoot, tree, url);
}

function nmxCloseContentPreviewModal() {
    document.querySelector(".nmx-fcp-overlay")?.remove();
    if (modalKeyHandler) {
        document.removeEventListener("keydown", modalKeyHandler);
        modalKeyHandler = undefined;
    }
    clearTimeout(filterDebounceTimer);
    clearTimeout(hashTooltipShowTimer);
    hashTooltipEl = undefined;
    fileContextMenuEl = undefined;
    currentModalTree = undefined;
}

async function buildModalShell() {
    const host = document.createElement("div");
    host.className = "nmx-fcp-overlay";
    const shadowRoot = host.attachShadow({
        mode: "open"
    });
    const style = document.createElement("style");
    style.textContent = await loadModalCssText();
    shadowRoot.appendChild(style);
    const backdrop = document.createElement("div");
    backdrop.className = "nmx-fcp-backdrop";
    backdrop.addEventListener("click", e => {
        if (e.target === backdrop) nmxCloseContentPreviewModal();
    });
    shadowRoot.appendChild(backdrop);
    modalKeyHandler = e => {
        if (e.key === "Escape") nmxCloseContentPreviewModal();
    };
    document.addEventListener("keydown", modalKeyHandler);
    const modal = document.createElement("div");
    modal.className = "nmx-fcp-modal";
    backdrop.appendChild(modal);
    const header = document.createElement("div");
    header.className = "nmx-fcp-header";
    modal.appendChild(header);
    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "nmx-fcp-close";
    closeBtn.title = "Close (Esc)";
    closeBtn.textContent = "×";
    closeBtn.addEventListener("click", nmxCloseContentPreviewModal);
    header.appendChild(closeBtn);
    const titleRow = document.createElement("div");
    titleRow.className = "nmx-fcp-title-row";
    header.appendChild(titleRow);
    const title = document.createElement("h2");
    title.className = "nmx-fcp-title";
    title.textContent = "File Contents";
    titleRow.appendChild(title);
    const hashActions = document.createElement("div");
    hashActions.className = "nmx-fcp-hash-actions";
    titleRow.appendChild(hashActions);
    const rememberBtn = document.createElement("button");
    rememberBtn.type = "button";
    rememberBtn.className = "nmx-fcp-hash-btn nmx-fcp-remember-btn";
    hashActions.appendChild(rememberBtn);
    const compareBtn = document.createElement("button");
    compareBtn.type = "button";
    compareBtn.className = "nmx-fcp-hash-btn nmx-fcp-compare-btn";
    compareBtn.textContent = "Compare";
    compareBtn.hidden = true;
    hashActions.appendChild(compareBtn);
    const goToModBtn = document.createElement("a");
    goToModBtn.className = "nmx-fcp-hash-btn nmx-fcp-hash-btn--goto nmx-fcp-goto-btn";
    goToModBtn.target = "_blank";
    goToModBtn.rel = "noopener noreferrer";
    goToModBtn.title = "View the remembered file's mod page";
    goToModBtn.textContent = "🔗";
    goToModBtn.hidden = true;
    hashActions.appendChild(goToModBtn);
    const forgetBtn = document.createElement("button");
    forgetBtn.type = "button";
    forgetBtn.className = "nmx-fcp-hash-btn nmx-fcp-hash-btn--forget nmx-fcp-forget-btn";
    forgetBtn.title = "Forget the remembered file";
    forgetBtn.textContent = "🧹";
    forgetBtn.hidden = true;
    hashActions.appendChild(forgetBtn);
    const meta = document.createElement("div");
    meta.className = "nmx-fcp-meta";
    header.appendChild(meta);
    const filterInput = document.createElement("input");
    filterInput.type = "text";
    filterInput.className = "nmx-fcp-filter";
    filterInput.placeholder = "Filter files/folders… (wrap in /slashes/ for regex)";
    filterInput.addEventListener("input", () => {
        clearTimeout(filterDebounceTimer);
        filterDebounceTimer = setTimeout(() => applyFilter(filterInput.value), FILTER_DEBOUNCE_MS);
    });
    header.appendChild(filterInput);
    const tree = document.createElement("div");
    tree.className = "nmx-fcp-tree";
    modal.appendChild(tree);
    return host;
}

function renderModalContents(shadowRoot, tree, url) {
    currentModalTree = tree;
    computeNodePaths(tree);
    const meta = shadowRoot.querySelector(".nmx-fcp-meta");
    const filterInput = shadowRoot.querySelector(".nmx-fcp-filter");
    const treeContainer = shadowRoot.querySelector(".nmx-fcp-tree");
    treeContainer.textContent = "";
    const extensions = collectExtensions(tree);
    const {high: high, medium: medium, low: low, safe: safe, default: unclassified} = partitionExtensions(extensions);
    const overallRisk = computeOverallRisk(tree);
    const riskBadge = document.createElement("span");
    riskBadge.className = `nmx-fcp-risk nmx-fcp-risk--${overallRisk}`;
    riskBadge.textContent = overallRisk === "safe" ? "SAFE" : overallRisk === "default" ? "UNKNOWN" : `${overallRisk.toUpperCase()} RISK`;
    meta.appendChild(riskBadge);
    const extList = document.createElement("div");
    extList.className = "nmx-fcp-extensions";
    for (const ext of [ ...high, ...medium, ...low, ...safe, ...unclassified ]) {
        const tier = riskTierOf(ext);
        const chip = document.createElement("span");
        chip.className = `nmx-fcp-ext nmx-fcp-ext--${tier}`;
        chip.textContent = `.${ext}`;
        chip.addEventListener("click", () => {
            const chipFilter = `/\\.${escapeRegExp(ext)}$/`;
            filterInput.value = filterInput.value === chipFilter ? "" : chipFilter;
            clearTimeout(filterDebounceTimer);
            applyFilter(filterInput.value);
        });
        extList.appendChild(chip);
    }
    meta.appendChild(extList);
    for (const node of tree) renderNode(node, treeContainer, 0);
    wireHashComparison(shadowRoot, tree, url);
    wireFileContextMenu(shadowRoot, treeContainer);
    applyFilter("");
}

function computeNodePaths(nodes, prefix = "") {
    for (const node of nodes) {
        node.fullPath = prefix ? `${prefix}/${node.name}` : node.name;
        if (node.type === "dir") computeNodePaths(node.children, node.fullPath);
    }
}

function collectFileHashes(nodes) {
    const result = [];
    for (const node of nodes) {
        if (node.type === "dir") {
            result.push(...collectFileHashes(node.children));
        } else if (node.sha256) {
            result.push({
                path: node.fullPath,
                sha256: node.sha256,
                node: node
            });
        }
    }
    return result;
}

function wireHashComparison(shadowRoot, tree, url) {
    const rememberBtn = shadowRoot.querySelector(".nmx-fcp-remember-btn");
    const compareBtn = shadowRoot.querySelector(".nmx-fcp-compare-btn");
    const goToModBtn = shadowRoot.querySelector(".nmx-fcp-goto-btn");
    const forgetBtn = shadowRoot.querySelector(".nmx-fcp-forget-btn");
    const treeContainer = shadowRoot.querySelector(".nmx-fcp-tree");
    const hashEntries = collectFileHashes(tree);
    const hasHashes = hashEntries.length > 0;
    function refreshButtons() {
        const remembered = loadRememberedFileSet();
        forgetBtn.hidden = !remembered;
        goToModBtn.hidden = !remembered;
        if (remembered) goToModBtn.href = remembered.modPageUrl;
        if (!hasHashes) {
            rememberBtn.textContent = "Not Available for Compare";
            rememberBtn.disabled = true;
            rememberBtn.title = "Legacy file previews don't include file hashes, so there's nothing to compare.";
            compareBtn.hidden = true;
            return;
        }
        const isRemembered = remembered?.sourceUrl === url;
        rememberBtn.textContent = isRemembered ? "Remembered ✓" : "Remember for Compare";
        rememberBtn.disabled = isRemembered;
        rememberBtn.classList.toggle("nmx-fcp-hash-btn--remembered", isRemembered);
        compareBtn.hidden = !remembered || remembered.sourceUrl === url;
    }
    refreshButtons();
    forgetBtn.addEventListener("click", () => {
        localStorage.removeItem(REMEMBERED_STORAGE_KEY);
        clearHashComparison(hashEntries);
        compareBtn.disabled = false;
        compareBtn.textContent = "Compare";
        refreshButtons();
    });
    if (!hasHashes) return;
    rememberBtn.addEventListener("click", () => {
        const hashToPaths = {};
        for (const {path: path, sha256: sha256} of hashEntries) {
            if (!hashToPaths[sha256]) hashToPaths[sha256] = [];
            hashToPaths[sha256].push(path);
        }
        saveRememberedFileSet(url, hashToPaths);
        clearHashComparison(hashEntries);
        compareBtn.disabled = false;
        compareBtn.textContent = "Compare";
        refreshButtons();
    });
    compareBtn.addEventListener("click", () => {
        applyHashComparison(shadowRoot, treeContainer, hashEntries);
        compareBtn.disabled = true;
        compareBtn.textContent = "Compared ✓";
    });
}

function applyHashComparison(shadowRoot, treeContainer, hashEntries) {
    const remembered = loadRememberedFileSet();
    if (!remembered) return;
    for (const {sha256: sha256, node: node} of hashEntries) {
        const nameEl = node.rowEl?.querySelector(".nmx-fcp-name");
        if (!nameEl) continue;
        const matches = remembered.hashToPaths[sha256];
        if (matches?.length) {
            nameEl.classList.add("nmx-fcp-hash--shared");
            attachHashTooltip(shadowRoot, nameEl, matches);
        } else {
            nameEl.classList.add("nmx-fcp-hash--unique");
        }
    }
    treeContainer.addEventListener("scroll", hideHashTooltip, {
        passive: true
    });
}

function clearHashComparison(hashEntries) {
    for (const {node: node} of hashEntries) {
        node.rowEl?.querySelector(".nmx-fcp-name")?.classList.remove("nmx-fcp-hash--shared", "nmx-fcp-hash--unique");
    }
    hideHashTooltip();
}

function attachHashTooltip(shadowRoot, nameEl, matchPaths) {
    nameEl.addEventListener("mouseenter", () => {
        if (!nameEl.classList.contains("nmx-fcp-hash--shared")) return;
        clearTimeout(hashTooltipShowTimer);
        hashTooltipShowTimer = setTimeout(() => showHashTooltip(shadowRoot, nameEl, matchPaths), HASH_TOOLTIP_SHOW_DELAY_MS);
    });
    nameEl.addEventListener("mouseleave", hideHashTooltip);
}

function showHashTooltip(shadowRoot, anchor, paths) {
    if (!hashTooltipEl) {
        hashTooltipEl = document.createElement("div");
        hashTooltipEl.className = "nmx-fcp-hash-tooltip";
        hashTooltipEl.setAttribute("role", "tooltip");
        shadowRoot.appendChild(hashTooltipEl);
    }
    hashTooltipEl.textContent = "";
    const title = document.createElement("div");
    title.className = "nmx-fcp-hash-tooltip-title";
    title.textContent = paths.length === 1 ? "Identical to remembered file:" : `Identical to ${paths.length} remembered files:`;
    hashTooltipEl.appendChild(title);
    const list = document.createElement("ul");
    for (const path of paths) {
        const item = document.createElement("li");
        item.textContent = path;
        list.appendChild(item);
    }
    hashTooltipEl.appendChild(list);
    hashTooltipEl.style.display = "block";
    positionHashTooltip(anchor);
}

function positionHashTooltip(anchor) {
    const anchorRect = anchor.getBoundingClientRect();
    const boxRect = hashTooltipEl.getBoundingClientRect();
    const gap = 6;
    const spaceAbove = anchorRect.top;
    const spaceBelow = window.innerHeight - anchorRect.bottom;
    const placeAbove = spaceAbove >= boxRect.height + gap || spaceAbove >= spaceBelow;
    const left = Math.min(Math.max(4, anchorRect.left), window.innerWidth - boxRect.width - 4);
    const top = placeAbove ? anchorRect.top - boxRect.height - gap : anchorRect.bottom + gap;
    hashTooltipEl.style.left = `${left}px`;
    hashTooltipEl.style.top = `${top}px`;
}

function hideHashTooltip() {
    clearTimeout(hashTooltipShowTimer);
    if (hashTooltipEl) hashTooltipEl.style.display = "none";
}

let fileContextMenuEl;

function wireFileContextMenu(shadowRoot, treeContainer) {
    treeContainer.addEventListener("contextmenu", e => {
        const row = e.target.closest(".nmx-fcp-row");
        if (!row?.nmxNode) {
            hideFileContextMenu();
            return;
        }
        e.preventDefault();
        showFileContextMenu(shadowRoot, row.nmxNode, e.clientX, e.clientY);
    });
    shadowRoot.addEventListener("click", e => {
        if (fileContextMenuEl && !fileContextMenuEl.contains(e.target)) hideFileContextMenu();
    });
    treeContainer.addEventListener("scroll", hideFileContextMenu, {
        passive: true
    });
}

function showFileContextMenu(shadowRoot, node, x, y) {
    if (!fileContextMenuEl) {
        fileContextMenuEl = document.createElement("div");
        fileContextMenuEl.className = "nmx-fcp-context-menu";
        shadowRoot.appendChild(fileContextMenuEl);
    }
    fileContextMenuEl.textContent = "";
    const items = [ buildContextMenuItem("Copy Name", () => copyToClipboard(node.name)), buildContextMenuItem("Copy Path", () => copyToClipboard(node.fullPath)) ];
    if (node.sha256) items.push(buildContextMenuItem("Copy Hash", () => copyToClipboard(node.sha256)));
    items.forEach((item, i) => {
        if (i > 0) fileContextMenuEl.appendChild(buildContextMenuDivider());
        fileContextMenuEl.appendChild(item);
    });
    fileContextMenuEl.style.display = "block";
    positionContextMenu(x, y);
}

function buildContextMenuDivider() {
    const divider = document.createElement("div");
    divider.className = "nmx-fcp-context-menu-divider";
    return divider;
}

const SVG_NS = "http://www.w3.org/2000/svg";

const COPY_ICON_PATH = "M16 1H4C2.9 1 2 1.9 2 3V17H4V3H16V1ZM19 5H8C6.9 5 6 5.9 6 7V21C6 22.1 6.9 23 8 23H19C20.1 23 21 22.1 21 21V7C21 5.9 20.1 5 19 5ZM19 21H8V7H19V21Z";

function buildContextMenuItem(label, onClick) {
    const item = document.createElement("button");
    item.type = "button";
    item.className = "nmx-fcp-context-menu-item";
    const icon = document.createElementNS(SVG_NS, "svg");
    icon.setAttribute("viewBox", "0 0 24 24");
    icon.setAttribute("width", "14");
    icon.setAttribute("height", "14");
    icon.setAttribute("aria-hidden", "true");
    icon.classList.add("nmx-fcp-context-menu-icon");
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", COPY_ICON_PATH);
    icon.appendChild(path);
    item.appendChild(icon);
    const text = document.createElement("span");
    text.textContent = label;
    item.appendChild(text);
    item.addEventListener("click", () => {
        onClick();
        hideFileContextMenu();
    });
    return item;
}

function positionContextMenu(x, y) {
    const boxRect = fileContextMenuEl.getBoundingClientRect();
    const left = Math.min(x, window.innerWidth - boxRect.width - 4);
    const top = Math.min(y, window.innerHeight - boxRect.height - 4);
    fileContextMenuEl.style.left = `${left}px`;
    fileContextMenuEl.style.top = `${top}px`;
}

function hideFileContextMenu() {
    if (fileContextMenuEl) fileContextMenuEl.style.display = "none";
}

function copyToClipboard(text) {
    if (!text) return;
    navigator.clipboard.writeText(text).catch(error => {
        console.error("[Nexus Kit] Failed to copy to clipboard:", error);
    });
}

function renderNode(node, container, depth) {
    const row = document.createElement("div");
    row.className = `nmx-fcp-row nmx-fcp-${node.type}`;
    const dep = node.type === "dir" ? depth : depth + 1;
    if (node.type === "file") depth++;
    row.style.paddingLeft = `${dep * 18 + 8}px`;
    node.rowEl = row;
    row.nmxNode = node;
    if (node.type === "dir") {
        const arrow = document.createElement("span");
        arrow.className = "nmx-fcp-arrow";
        row.appendChild(arrow);
    }
    const icon = document.createElement("span");
    icon.className = "nmx-fcp-icon";
    icon.textContent = node.type === "dir" ? "📁" : "📄";
    row.appendChild(icon);
    const name = document.createElement("span");
    name.className = "nmx-fcp-name";
    name.textContent = node.hashVerifiedSafe ? `✅ ${node.name}` : node.name;
    if (node.type === "file") {
        const tier = riskTierOfNode(node);
        name.classList.add(`nmx-fcp-name--${tier}`);
    }
    row.appendChild(name);
    container.appendChild(row);
    if (node.type === "file") {
        const size = document.createElement("span");
        size.className = "nmx-fcp-size";
        size.textContent = node.sizeText;
        row.appendChild(size);
        return;
    }
    const childrenEl = document.createElement("div");
    childrenEl.className = "nmx-fcp-children";
    node.childrenEl = childrenEl;
    row.addEventListener("click", () => {
        node.collapsed = !node.collapsed;
        const filterInput = row.getRootNode().querySelector(".nmx-fcp-filter");
        applyFilter(filterInput?.value ?? "");
    });
    container.appendChild(childrenEl);
    for (const child of node.children) renderNode(child, childrenEl, depth + 1);
}

function applyFilter(filterValue) {
    if (!currentModalTree) return;
    const filtering = filterValue.trim() !== "";
    const test = buildTestFn(filterValue);
    function walk(nodes) {
        let anyVisible = false;
        for (const node of nodes) {
            const selfMatch = filtering ? test(node.name) : true;
            const childVisible = node.type === "dir" ? walk(node.children) : false;
            const visible = filtering ? selfMatch || childVisible : true;
            node.rowEl.style.display = visible ? "" : "none";
            if (node.type === "dir") {
                const childrenShown = filtering ? visible : !node.collapsed;
                node.childrenEl.style.display = childrenShown ? "" : "none";
                node.rowEl.classList.toggle("nmx-fcp-collapsed", !childrenShown);
            }
            if (visible) anyVisible = true;
        }
        return anyVisible;
    }
    walk(currentModalTree);
}

function buildTestFn(value) {
    const trimmed = value.trim();
    const regexMatch = trimmed.match(/^\/(.*)\/$/);
    if (regexMatch) {
        try {
            const re = new RegExp(regexMatch[1], "i");
            return name => re.test(name);
        } catch {
            return () => false;
        }
    }
    const needle = trimmed.toLowerCase();
    return name => name.toLowerCase().includes(needle);
}

function escapeRegExp(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildTreeFromLegacy(children) {
    return children.map(node => {
        if (node.type === "directory") {
            return {
                name: node.name,
                type: "dir",
                children: buildTreeFromLegacy(node.children ?? [])
            };
        }
        return {
            name: node.name,
            type: "file",
            sizeText: node.size
        };
    });
}

function buildTreeFromManifest(entries) {
    const root = [];
    for (const entry of entries) {
        const parts = entry.file_path.split("/").filter(Boolean);
        const sha256 = entry.file_hashes?.SHA256?.toLowerCase();
        insertManifestPath(root, parts, entry.file_size, sha256);
    }
    return root;
}

const manifestDirIndexes = new WeakMap;

function insertManifestPath(children, parts, fileSize, sha256) {
    const [head, ...rest] = parts;
    if (rest.length === 0) {
        children.push({
            name: head,
            type: "file",
            sizeText: formatBytes(fileSize),
            sha256: sha256
        });
        return;
    }
    let dirIndex = manifestDirIndexes.get(children);
    if (!dirIndex) {
        dirIndex = new Map;
        manifestDirIndexes.set(children, dirIndex);
    }
    let dir = dirIndex.get(head);
    if (!dir) {
        dir = {
            name: head,
            type: "dir",
            children: []
        };
        dirIndex.set(head, dir);
        children.push(dir);
    }
    insertManifestPath(dir.children, rest, fileSize, sha256);
}

function formatBytes(bytes) {
    const units = [ "B", "KB", "MB", "GB", "TB" ];
    let value = bytes;
    let unitIndex = 0;
    while (value >= 1024 && unitIndex < units.length - 1) {
        value /= 1024;
        unitIndex++;
    }
    return `${value.toFixed(1)} ${units[unitIndex]}`;
}

function sortTree(nodes) {
    nodes.sort((a, b) => {
        if (a.type !== b.type) return a.type === "dir" ? -1 : 1;
        return a.name.localeCompare(b.name);
    });
    for (const node of nodes) {
        if (node.type === "dir") sortTree(node.children);
    }
}

function getExtension(name) {
    const idx = name.lastIndexOf(".");
    if (idx <= 0) return null;
    return name.slice(idx + 1).toLowerCase();
}

function collectExtensions(nodes, set = new Set) {
    for (const node of nodes) {
        if (node.type === "dir") collectExtensions(node.children, set); else {
            const ext = getExtension(node.name);
            if (ext) set.add(ext);
        }
    }
    return set;
}

function riskTierOf(ext) {
    for (const [tier, exts] of Object.entries(RISK_TIER_SETS)) {
        if (exts.has(ext)) return tier;
    }
    return "default";
}

function riskTierOfNode(node) {
    if (node.hashVerifiedSafe) return "safe";
    return riskTierOf(getExtension(node.name));
}

function partitionExtensions(extensions) {
    const buckets = {
        default: []
    };
    for (const tier of Object.keys(RISK_TIER_SETS)) buckets[tier] = [];
    for (const ext of extensions) buckets[riskTierOf(ext)].push(ext);
    for (const tier of Object.values(buckets)) tier.sort();
    return buckets;
}

function computeOverallRisk(tree) {
    const seen = new Set;
    function walk(nodes) {
        for (const node of nodes) {
            if (node.type === "dir") {
                walk(node.children);
                continue;
            }
            seen.add(riskTierOfNode(node));
        }
    }
    walk(tree);
    if (seen.has("high")) return "high";
    if (seen.has("medium")) return "medium";
    if (seen.has("low")) return "low";
    if (seen.has("safe") && !seen.has("default")) return "safe";
    return "default";
}
