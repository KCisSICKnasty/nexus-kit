(() => {
    browser.webNavigation.onHistoryStateUpdated.addListener(details => {
        if (details.frameId !== 0) return;
        if (/\/mods\/\d+/.test(new URL(details.url).pathname)) return;
        browser.scripting.executeScript({
            target: {
                tabId: details.tabId
            },
            files: [ "src/shared/toggle.js", "src/shared/dom-utils.js", "src/features/advanced-mod-search/advanced-mod-search.js" ]
        }).catch(error => console.error("Failed to inject advanced-mod-search after a soft navigation:", error));
    }, {
        url: [ {
            hostSuffix: "nexusmods.com",
            pathContains: "/mods"
        } ]
    });
})();
