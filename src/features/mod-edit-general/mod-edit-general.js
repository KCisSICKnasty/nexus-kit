(() => {
    const settingName = "optToggleModEditGeneralToolbarTools";
    const classButtonFindReplace = "nmx-find-replace-button";
    const classButtonFixLegacyIssues = "nmx-fix-legacy-issues-button";
    const classButtonLinkify = "nmx-linkify-button";
    const classDisabled = "nmx-disabled";
    const idPanel = "nmx-find-replace-panel";
    const idToast = "nmx-toolbar-toast";
    const iconMagnify = "M9.5,3A6.5,6.5 0 0,1 16,9.5C16,11.11 15.41,12.59 14.44,13.73L14.71,14H15.5L20.5,19L19,20.5L14,15.5V14.71L13.73,14.44C12.59,15.41 11.11,16 9.5,16A6.5,6.5 0 0,1 3,9.5A6.5,6.5 0 0,1 9.5,3M9.5,5C7,5 5,7 5,9.5C5,12 7,14 9.5,14C12,14 14,12 14,9.5C14,7 12,5 9.5,5Z";
    const iconWrench = "M22.7,19L13.6,9.9C14.5,7.6 14,4.9 12.1,3C10.1,1 7.1,0.6 4.7,1.7L9,6L6,9L1.6,4.7C0.4,7.1 0.9,10.1 2.9,12.1C4.8,14 7.5,14.5 9.8,13.6L18.9,22.7C19.3,23.1 19.9,23.1 20.3,22.7L22.6,20.4C23.1,20 23.1,19.3 22.7,19Z";
    const iconLink = "M3.9,12C3.9,10.29 5.29,8.9 7,8.9H11V7H7A5,5 0 0,0 2,12A5,5 0 0,0 7,17H11V15.1H7C5.29,15.1 3.9,13.71 3.9,12M8,13H16V11H8V13M17,7H13V8.9H17C18.71,8.9 20.1,10.29 20.1,12C20.1,13.71 18.71,15.1 17,15.1H13V17H17A5,5 0 0,0 22,12A5,5 0 0,0 17,7Z";
    let observer;
    let rescanTimer;
    let pollTimer;
    let panel;
    let panelState;
    let closePanelOnOutsideClick;
    let ignoreScrollCloseUntil = 0;
    let toastEl;
    let toastTimer;
    let gameDomainsPromise;
    nmxRegisterToggle(settingName, {
        cssFiles: [ "src/features/mod-edit-general/mod-edit-general.css" ],
        onEnable: () => {
            if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", injectJS); else injectJS();
        },
        onDisable: removeJS
    });
    function injectJS() {
        document.removeEventListener("DOMContentLoaded", injectJS);
        startObserver();
        rescan();
        clearInterval(pollTimer);
        pollTimer = setInterval(rescan, 1e3);
    }
    function removeJS() {
        document.removeEventListener("DOMContentLoaded", injectJS);
        stopObserver();
        clearTimeout(rescanTimer);
        clearInterval(pollTimer);
        pollTimer = undefined;
        closePanel();
        hideToast();
        removeButtons(classButtonFindReplace);
        removeButtons(classButtonFixLegacyIssues);
        removeButtons(classButtonLinkify);
    }
    function removeButtons(className) {
        document.querySelectorAll(`.${className}`).forEach(el => {
            el.closest(".sceditor-group")?.remove();
        });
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
    function rescan() {
        document.querySelectorAll(".sceditor-toolbar").forEach(toolbar => {
            ensureFindReplaceButton(toolbar);
            ensureFixLegacyIssuesButton(toolbar);
            ensureLinkifyButton(toolbar);
        });
    }
    function createToolbarButton(className, label, iconPath) {
        const button = document.createElement("a");
        button.className = `sceditor-button ${className}`;
        button.title = label;
        button.setAttribute("role", "button");
        button.setAttribute("aria-label", label);
        button.tabIndex = 0;
        button.appendChild(createSvgIcon(iconPath));
        return button;
    }
    function appendButtonGroup(toolbar, button) {
        const group = document.createElement("div");
        group.className = "sceditor-group";
        group.appendChild(button);
        toolbar.appendChild(group);
    }
    function bindActivation(button, onActivate) {
        button.addEventListener("click", e => {
            e.preventDefault();
            onActivate();
        });
        button.addEventListener("keydown", e => {
            if (e.key !== "Enter" && e.key !== " ") return;
            e.preventDefault();
            onActivate();
        });
    }
    function ensureFindReplaceButton(toolbar) {
        if (toolbar.querySelector(`.${classButtonFindReplace}`)) return;
        const container = toolbar.closest(".sceditor-container");
        if (!container) return;
        const button = createToolbarButton(classButtonFindReplace, "Find & Replace", iconMagnify);
        bindActivation(button, () => togglePanel(button, container));
        appendButtonGroup(toolbar, button);
    }
    function ensureFixLegacyIssuesButton(toolbar) {
        if (toolbar.querySelector(`.${classButtonFixLegacyIssues}`)) return;
        const container = toolbar.closest(".sceditor-container");
        if (!container) return;
        const button = createToolbarButton(classButtonFixLegacyIssues, "Fix Legacy Nexus Issues", iconWrench);
        bindActivation(button, () => onFixLegacyIssuesClick(button, container));
        appendButtonGroup(toolbar, button);
    }
    function ensureLinkifyButton(toolbar) {
        if (toolbar.querySelector(`.${classButtonLinkify}`)) return;
        const container = toolbar.closest(".sceditor-container");
        if (!container) return;
        const button = createToolbarButton(classButtonLinkify, "Linkify Bare URLs", iconLink);
        bindActivation(button, () => onLinkifyBareUrlsClick(button, container));
        appendButtonGroup(toolbar, button);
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
    function dispatchChange(el) {
        el.dispatchEvent(new Event("input", {
            bubbles: true,
            cancelable: true
        }));
        el.dispatchEvent(new Event("keyup", {
            bubbles: true,
            cancelable: true
        }));
    }
    function escapeRegExp(str) {
        return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }
    function sourceAdapter(textarea) {
        return {
            mode: "source",
            getMatches(query, caseSensitive) {
                if (!query) return [];
                const re = new RegExp(escapeRegExp(query), caseSensitive ? "g" : "gi");
                const value = textarea.value;
                const matches = [];
                let m = re.exec(value);
                while (m) {
                    matches.push({
                        start: m.index,
                        end: m.index + m[0].length
                    });
                    if (m[0].length === 0) re.lastIndex++;
                    m = re.exec(value);
                }
                return matches;
            },
            selectMatch(match) {
                textarea.focus();
                textarea.setSelectionRange(match.start, match.end);
                return true;
            },
            replaceMatch(match, replacement) {
                const value = textarea.value;
                textarea.value = value.slice(0, match.start) + replacement + value.slice(match.end);
                dispatchChange(textarea);
            },
            replaceAll(matches, replacement) {
                let value = textarea.value;
                for (let i = matches.length - 1; i >= 0; i--) {
                    const match = matches[i];
                    value = value.slice(0, match.start) + replacement + value.slice(match.end);
                }
                textarea.value = value;
                dispatchChange(textarea);
            },
            currentSelectionText() {
                return textarea.value.slice(textarea.selectionStart, textarea.selectionEnd);
            }
        };
    }
    function collectTextNodes(root) {
        const nodes = [];
        const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
            acceptNode(node) {
                const tag = node.parentElement?.tagName;
                return tag === "SCRIPT" || tag === "STYLE" ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
            }
        });
        let node = walker.nextNode();
        while (node) {
            nodes.push(node);
            node = walker.nextNode();
        }
        return nodes;
    }
    function wysiwygAdapter(iframe) {
        function body() {
            return iframe.contentDocument?.body ?? null;
        }
        return {
            mode: "wysiwyg",
            getMatches(query, caseSensitive) {
                const root = body();
                if (!query || !root) return [];
                const needle = caseSensitive ? query : query.toLowerCase();
                const matches = [];
                collectTextNodes(root).forEach(node => {
                    const text = node.textContent;
                    const haystack = caseSensitive ? text : text.toLowerCase();
                    let from = 0;
                    let idx = haystack.indexOf(needle, from);
                    while (idx !== -1) {
                        matches.push({
                            node: node,
                            start: idx,
                            end: idx + needle.length
                        });
                        from = idx + needle.length;
                        idx = haystack.indexOf(needle, from);
                    }
                });
                return matches;
            },
            selectMatch(match) {
                const doc = iframe.contentDocument;
                const win = iframe.contentWindow;
                if (!doc || !win || !doc.contains(match.node)) return false;
                const range = doc.createRange();
                range.setStart(match.node, match.start);
                range.setEnd(match.node, match.end);
                const selection = win.getSelection();
                selection.removeAllRanges();
                selection.addRange(range);
                match.node.parentElement?.scrollIntoView({
                    block: "center"
                });
                return true;
            },
            applyReplace(match, replacement) {
                const doc = iframe.contentDocument;
                if (!doc?.contains(match.node)) return;
                const text = match.node.textContent;
                match.node.textContent = text.slice(0, match.start) + replacement + text.slice(match.end);
                const root = body();
                if (root) dispatchChange(root);
            },
            replaceAll(matches, replacement) {
                for (let i = matches.length - 1; i >= 0; i--) {
                    const match = matches[i];
                    const text = match.node.textContent;
                    match.node.textContent = text.slice(0, match.start) + replacement + text.slice(match.end);
                }
                const root = body();
                if (root) dispatchChange(root);
            },
            currentSelectionText() {
                return iframe.contentWindow?.getSelection()?.toString() ?? "";
            }
        };
    }
    function getAdapter(container) {
        if (container.classList.contains("sourceMode")) {
            const textarea = container.querySelector("textarea");
            return textarea ? sourceAdapter(textarea) : null;
        }
        const iframe = container.querySelector("iframe");
        return iframe ? wysiwygAdapter(iframe) : null;
    }
    function loadGameDomains() {
        if (!gameDomainsPromise) {
            gameDomainsPromise = fetch(browser.runtime.getURL("src/shared/game-domains.json")).then(response => response.json()).catch(() => ({}));
        }
        return gameDomainsPromise;
    }
    function fixLegacyFileLinks(text) {
        let count = 0;
        const fixed = text.replace(/https?:\/\/([a-z0-9]+)\.nexusmods\.com\/downloads\/file\.php\?id=(\d+)/gi, (_match, domain, modId) => {
            count++;
            return `https://www.nexusmods.com/${domain.toLowerCase()}/mods/${modId}`;
        });
        return {
            text: fixed,
            count: count
        };
    }
    function fixLegacyImageLinks(text, domainToId) {
        let count = 0;
        const fixed = text.replace(/https?:\/\/(?:static\.)?([a-z0-9]+)\.nexusmods\.com\/downloads\/images\/([^\s[\]"']+)/gi, (match, domain, filename) => {
            const gameId = domainToId[domain.toLowerCase()];
            if (gameId === undefined) return match;
            count++;
            return `https://staticdelivery.nexusmods.com/mods/${gameId}/images/${filename}`;
        });
        return {
            text: fixed,
            count: count
        };
    }
    function fixLegacyStaticShardImageLinks(text) {
        let count = 0;
        const fixed = text.replace(/https?:\/\/static-\d+\.nexusmods\.com\/\d+\/mods\/(\d+)\/images\/([^\s[\]"']+)/gi, (_match, gameId, filename) => {
            count++;
            return `https://staticdelivery.nexusmods.com/mods/${gameId}/images/${filename}`;
        });
        return {
            text: fixed,
            count: count
        };
    }
    const MAX_BBCODE_SIZE = 6;
    function capOversizedBbcodeSizes(text) {
        let count = 0;
        const fixed = text.replace(/\[size=(\d+)\]/gi, (match, size) => {
            if (Number(size) <= MAX_BBCODE_SIZE) return match;
            count++;
            return `[size=${MAX_BBCODE_SIZE}]`;
        });
        return {
            text: fixed,
            count: count
        };
    }
    const LEGACY_FIX_RULES = [ text => fixLegacyFileLinks(text), (text, ctx) => fixLegacyImageLinks(text, ctx.domainToId), text => fixLegacyStaticShardImageLinks(text), text => capOversizedBbcodeSizes(text) ];
    function applyRules(text, rules, ctx) {
        let current = text;
        let total = 0;
        for (const rule of rules) {
            const result = rule(current, ctx);
            current = result.text;
            total += result.count;
        }
        return {
            text: current,
            total: total
        };
    }
    async function runSourceTextFix(button, container, rules, {prepare: prepare, messageFor: messageFor}) {
        if (button.classList.contains(classDisabled)) return;
        button.classList.add(classDisabled);
        try {
            const ctx = prepare ? await prepare() : undefined;
            const wasSourceMode = container.classList.contains("sourceMode");
            const sourceToggle = container.querySelector(".sceditor-toolbar .sceditor-button-source");
            if (!wasSourceMode) sourceToggle?.click();
            const textarea = container.querySelector("textarea");
            if (!textarea) {
                showToast(button, "Couldn't find the description's source view");
                return;
            }
            const {text: text, total: total} = applyRules(textarea.value, rules, ctx);
            if (total > 0) {
                textarea.value = text;
                dispatchChange(textarea);
            }
            if (!wasSourceMode) sourceToggle?.click();
            showToast(button, messageFor(total));
        } finally {
            button.classList.remove(classDisabled);
        }
    }
    function onFixLegacyIssuesClick(button, container) {
        return runSourceTextFix(button, container, LEGACY_FIX_RULES, {
            prepare: async () => ({
                domainToId: await loadGameDomains()
            }),
            messageFor: total => total === 0 ? "No legacy issues found" : `Fixed ${total} legacy issue${total === 1 ? "" : "s"}`
        });
    }
    function linkifyBareUrls(text) {
        let count = 0;
        const fixed = text.replace(/\[url(?:=[^\]]*)?\][\s\S]*?\[\/url\]|\[img\][\s\S]*?\[\/img\]|https?:\/\/[^\s[\]"']+/gi, match => {
            if (!/^https?:\/\//i.test(match)) return match;
            const url = nmxTrimTrailingUrlPunctuation(match);
            if (!url) return match;
            const trailing = match.slice(url.length);
            count++;
            return `[url=${url}]${url}[/url]${trailing}`;
        });
        return {
            text: fixed,
            count: count
        };
    }
    const LINKIFY_RULES = [ text => linkifyBareUrls(text) ];
    function onLinkifyBareUrlsClick(button, container) {
        return runSourceTextFix(button, container, LINKIFY_RULES, {
            messageFor: total => total === 0 ? "No bare URLs found" : `Linkified ${total} URL${total === 1 ? "" : "s"}`
        });
    }
    function showToast(anchorButton, message) {
        hideToast();
        toastEl = document.createElement("div");
        toastEl.id = idToast;
        toastEl.className = "nmx-element";
        toastEl.textContent = message;
        document.documentElement.appendChild(toastEl);
        const rect = anchorButton.getBoundingClientRect();
        toastEl.style.top = `${Math.round(rect.bottom + 6)}px`;
        toastEl.style.left = `${Math.round(rect.left)}px`;
        toastTimer = setTimeout(hideToast, 5e3);
    }
    function hideToast() {
        clearTimeout(toastTimer);
        toastEl?.remove();
        toastEl = undefined;
    }
    const CLIPBOARD_EVENT_TYPES = [ "paste", "copy", "cut" ];
    function isClipboardShortcut(e) {
        const key = e.key.toLowerCase();
        if ((e.ctrlKey || e.metaKey) && (key === "c" || key === "v" || key === "x" || key === "a")) return true;
        if (key === "insert" && (e.ctrlKey || e.shiftKey)) return true;
        if (key === "delete" && e.shiftKey) return true;
        return false;
    }
    function guardClipboardEvent(e) {
        if (!panel?.contains(e.target)) return;
        if (e.type !== "keydown" || isClipboardShortcut(e)) e.stopPropagation();
    }
    function togglePanel(button, container) {
        if (panel && panelState?.button === button) {
            closePanel();
            return;
        }
        openPanel(button, container);
    }
    function suppressScrollClose() {
        ignoreScrollCloseUntil = Date.now() + 500;
    }
    function closePanelFromScroll() {
        if (Date.now() < ignoreScrollCloseUntil) return;
        closePanel();
    }
    function closePanel() {
        if (closePanelOnOutsideClick) {
            document.removeEventListener("click", closePanelOnOutsideClick, true);
            window.removeEventListener("scroll", closePanelFromScroll);
            window.removeEventListener("resize", closePanel);
            closePanelOnOutsideClick = undefined;
        }
        document.removeEventListener("keydown", guardClipboardEvent, true);
        CLIPBOARD_EVENT_TYPES.forEach(type => {
            document.removeEventListener(type, guardClipboardEvent, true);
        });
        panel?.remove();
        panel = undefined;
        panelState = undefined;
    }
    function openPanel(button, container) {
        closePanel();
        panel = document.createElement("div");
        panel.id = idPanel;
        panel.className = "nmx-element";
        const findInput = document.createElement("input");
        findInput.type = "text";
        findInput.className = "nmx-find-replace-input";
        findInput.placeholder = "Find";
        const countLabel = document.createElement("span");
        countLabel.className = "nmx-find-replace-count";
        const findWrap = document.createElement("div");
        findWrap.className = "nmx-find-replace-find-wrap";
        findWrap.append(findInput, countLabel);
        const findRow = document.createElement("div");
        findRow.className = "nmx-find-replace-row";
        findRow.append(findWrap);
        const replaceInput = document.createElement("input");
        replaceInput.type = "text";
        replaceInput.className = "nmx-find-replace-input";
        replaceInput.placeholder = "Replace with";
        const replaceRow = document.createElement("div");
        replaceRow.className = "nmx-find-replace-row";
        replaceRow.append(replaceInput);
        const caseCheckbox = document.createElement("input");
        caseCheckbox.type = "checkbox";
        const caseLabel = document.createElement("label");
        caseLabel.className = "nmx-find-replace-checkbox-label";
        caseLabel.append(caseCheckbox, document.createTextNode("Match case"));
        const findNextBtn = createPanelButton("Find next");
        const replaceBtn = createPanelButton("Replace");
        const replaceAllBtn = createPanelButton("Replace all");
        const closeBtn = createPanelButton("✕");
        closeBtn.classList.add("nmx-find-replace-close");
        closeBtn.setAttribute("aria-label", "Close find and replace");
        const actionsRow = document.createElement("div");
        actionsRow.className = "nmx-find-replace-row nmx-find-replace-actions";
        actionsRow.append(caseLabel, findNextBtn, replaceBtn, replaceAllBtn, closeBtn);
        panel.append(findRow, replaceRow, actionsRow);
        document.documentElement.appendChild(panel);
        positionPanel(button);
        panelState = {
            button: button,
            container: container,
            matches: [],
            index: -1
        };
        function updateCount() {
            const adapter = getAdapter(container);
            const query = findInput.value;
            panelState.matches = adapter ? adapter.getMatches(query, caseCheckbox.checked) : [];
            if (panelState.index >= panelState.matches.length) panelState.index = -1;
            countLabel.textContent = !query ? "" : panelState.matches.length === 0 ? "No matches" : `${panelState.matches.length} found`;
        }
        function findNext() {
            const adapter = getAdapter(container);
            if (!adapter) return;
            const query = findInput.value;
            const matches = adapter.getMatches(query, caseCheckbox.checked);
            panelState.matches = matches;
            if (!matches.length) {
                panelState.index = -1;
                countLabel.textContent = query ? "No matches" : "";
                return;
            }
            panelState.index = (panelState.index + 1) % matches.length;
            suppressScrollClose();
            adapter.selectMatch(matches[panelState.index]);
            countLabel.textContent = `${panelState.index + 1} / ${matches.length}`;
        }
        function replaceCurrent() {
            const adapter = getAdapter(container);
            if (!adapter) return;
            const match = panelState.matches[panelState.index];
            if (!match) {
                findNext();
                return;
            }
            if (adapter.mode === "source") adapter.replaceMatch(match, replaceInput.value); else adapter.applyReplace(match, replaceInput.value);
            panelState.index--;
            findNext();
        }
        function replaceAll() {
            const adapter = getAdapter(container);
            if (!adapter) return;
            const query = findInput.value;
            if (!query) return;
            const matches = adapter.getMatches(query, caseCheckbox.checked);
            if (!matches.length) {
                countLabel.textContent = "No matches";
                return;
            }
            adapter.replaceAll(matches, replaceInput.value);
            panelState.index = -1;
            countLabel.textContent = `Replaced ${matches.length}`;
        }
        findInput.addEventListener("input", updateCount);
        findInput.addEventListener("keydown", e => {
            if (e.key === "Enter") {
                e.preventDefault();
                findNext();
            } else if (e.key === "Escape") {
                closePanel();
            }
        });
        replaceInput.addEventListener("keydown", e => {
            if (e.key === "Enter") {
                e.preventDefault();
                replaceCurrent();
            } else if (e.key === "Escape") {
                closePanel();
            }
        });
        caseCheckbox.addEventListener("change", updateCount);
        findNextBtn.addEventListener("click", findNext);
        replaceBtn.addEventListener("click", replaceCurrent);
        replaceAllBtn.addEventListener("click", replaceAll);
        closeBtn.addEventListener("click", closePanel);
        const adapter = getAdapter(container);
        const selected = adapter?.currentSelectionText() ?? "";
        if (selected && !selected.includes("\n") && selected.length < 200) {
            findInput.value = selected;
            updateCount();
        }
        findInput.focus();
        findInput.select();
        closePanelOnOutsideClick = e => {
            if (panel?.contains(e.target) || e.target === button) return;
            closePanel();
        };
        setTimeout(() => {
            document.addEventListener("click", closePanelOnOutsideClick, true);
        }, 0);
        window.addEventListener("scroll", closePanelFromScroll);
        window.addEventListener("resize", closePanel);
        document.addEventListener("keydown", guardClipboardEvent, true);
        CLIPBOARD_EVENT_TYPES.forEach(type => {
            document.addEventListener(type, guardClipboardEvent, true);
        });
    }
    function createPanelButton(label) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "nmx-find-replace-panel-button";
        btn.textContent = label;
        return btn;
    }
    function positionPanel(button) {
        const rect = button.getBoundingClientRect();
        panel.style.top = `${Math.round(rect.bottom + 6)}px`;
        panel.style.left = `${Math.round(rect.left)}px`;
    }
})();
