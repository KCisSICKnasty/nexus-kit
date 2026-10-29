(() => {
    const adultTagIds = new Set([ "1795", "2492", "2497", "4765", "4768", "4771", "4774", "4777", "4780", "4783" ]);
    const aiTagIds = new Set([ "4488", "4902", "4905" ]);
    const adultTagClass = "nmx-tag-adult";
    const aiTagClass = "nmx-tag-ai";
    let originalSpanOrder = null;
    function getTagId(li) {
        const href = li.querySelector("a")?.getAttribute("href");
        if (!href) return null;
        try {
            return new URL(href, location.origin).searchParams.get("tags_yes[]");
        } catch {
            return null;
        }
    }
    function classifyTag(li) {
        const id = getTagId(li);
        if (!id) return null;
        if (adultTagIds.has(id)) return "adult";
        if (aiTagIds.has(id)) return "ai";
        return null;
    }
    function frontMatches(visibleSpan, combined) {
        const children = visibleSpan.children;
        if (children.length < combined.length) return false;
        for (let i = 0; i < combined.length; i++) {
            if (children[i] !== combined[i]) return false;
        }
        return true;
    }
    function reorderAndColorTags() {
        const tagsList = document.querySelector(".side-tags ul.tags");
        if (!tagsList) return;
        const spans = [ ...tagsList.querySelectorAll(":scope > span") ];
        if (!spans.length) return;
        const visibleSpan = spans[0];
        if (!originalSpanOrder) {
            originalSpanOrder = spans.map(span => [ ...span.children ]);
        }
        const adultLis = [];
        const aiLis = [];
        for (const span of spans) {
            for (const li of span.children) {
                const category = classifyTag(li);
                li.classList.toggle(adultTagClass, category === "adult");
                li.classList.toggle(aiTagClass, category === "ai");
                if (category === "adult") adultLis.push(li); else if (category === "ai") aiLis.push(li);
            }
        }
        const combined = [ ...adultLis, ...aiLis ];
        if (combined.length === 0 || frontMatches(visibleSpan, combined)) return;
        for (let i = combined.length - 1; i >= 0; i--) {
            visibleSpan.prepend(combined[i]);
        }
    }
    function restoreTagOrder() {
        if (!originalSpanOrder) return;
        const tagsList = document.querySelector(".side-tags ul.tags");
        const spans = tagsList ? [ ...tagsList.querySelectorAll(":scope > span") ] : [];
        spans.forEach((span, i) => {
            const original = originalSpanOrder[i]?.filter(li => li.isConnected);
            if (!original) return;
            span.append(...original);
            for (const li of original) li.classList.remove(adultTagClass, aiTagClass);
        });
        originalSpanOrder = null;
    }
    const requiredByLazyUrlSelector = '.tabbed-block[data-lazy-url*="/required-by"]';
    let originalCountText = null;
    const removedRowsByTable = new WeakMap;
    function getTranslationHrefs() {
        const hrefs = new Set;
        const table = document.querySelector("table.translation-table");
        if (!table) return hrefs;
        for (const a of table.querySelectorAll("tbody a[href]")) hrefs.add(a.getAttribute("href"));
        return hrefs;
    }
    function findModsUsingThisModDt() {
        for (const dt of document.querySelectorAll("dt.clearfix")) {
            const text = dt.firstChild;
            if (text?.nodeType === Node.TEXT_NODE && /Mods using this mod\s*\(\d+\)/.test(text.textContent)) {
                return dt;
            }
        }
        return null;
    }
    function adjustModsUsingThisModCount() {
        const dt = findModsUsingThisModDt();
        const textNode = dt?.firstChild;
        if (!textNode) return;
        if (originalCountText === null) originalCountText = textNode.textContent;
        const match = originalCountText.match(/\((\d+)\)/);
        if (!match) return;
        const total = Number(match[1]);
        const translationCount = getTranslationHrefs().size;
        const adjusted = originalCountText.replace(/\((\d+)\)/, `(${Math.max(0, total - translationCount)})`);
        if (textNode.textContent !== adjusted) textNode.textContent = adjusted;
    }
    function restoreModsUsingThisModCount() {
        if (originalCountText === null) return;
        const textNode = findModsUsingThisModDt()?.firstChild;
        if (textNode) textNode.textContent = originalCountText;
        originalCountText = null;
    }
    function filterRequiredByTable(table) {
        if (table.dataset.nmxFiltered) return;
        table.dataset.nmxFiltered = "true";
        const translationHrefs = getTranslationHrefs();
        if (translationHrefs.size === 0) return;
        const removed = [];
        for (const row of table.querySelectorAll("tbody tr")) {
            const href = row.querySelector(".table-require-name a")?.getAttribute("href");
            if (href && translationHrefs.has(href)) {
                removed.push({
                    row: row,
                    nextSibling: row.nextElementSibling
                });
                row.remove();
            }
        }
        removedRowsByTable.set(table, removed);
    }
    function restoreRequiredByTable(table) {
        const removed = removedRowsByTable.get(table);
        if (!removed) return;
        const tbody = table.querySelector("tbody");
        for (const {row: row, nextSibling: nextSibling} of removed) {
            if (nextSibling?.isConnected) tbody.insertBefore(row, nextSibling); else tbody?.append(row);
        }
        removedRowsByTable.delete(table);
        delete table.dataset.nmxFiltered;
    }
    function findRequiredByTable() {
        return document.querySelector(`${requiredByLazyUrlSelector} table.required-by-table`);
    }
    let descriptionTabObserver;
    function startDescriptionTabObserver() {
        descriptionTabObserver = new MutationObserver(() => {
            reorderAndColorTags();
            adjustModsUsingThisModCount();
            const table = findRequiredByTable();
            if (table) filterRequiredByTable(table);
        });
        descriptionTabObserver.observe(document.body, {
            childList: true,
            subtree: true
        });
    }
    function stopDescriptionTabObserver() {
        descriptionTabObserver?.disconnect();
        descriptionTabObserver = undefined;
    }
    function injectJS() {
        reorderAndColorTags();
        adjustModsUsingThisModCount();
        const table = findRequiredByTable();
        if (table) filterRequiredByTable(table);
        startDescriptionTabObserver();
    }
    function removeJS() {
        restoreTagOrder();
        restoreModsUsingThisModCount();
        stopDescriptionTabObserver();
        const table = findRequiredByTable();
        if (table) restoreRequiredByTable(table);
    }
    nmxRegisterToggle("optToggleModPageTweaks", {
        cssFiles: [ "src/features/mod-page-tweaks/mod-page-tweaks.css" ],
        onEnable: injectJS,
        onDisable: removeJS
    });
})();
