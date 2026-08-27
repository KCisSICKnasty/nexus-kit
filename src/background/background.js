(() => {
    const LEGACY_STORAGE_KEYS = [];
    browser.webNavigation.onHistoryStateUpdated.addListener(details => {
        if (details.frameId !== 0) return;
        browser.scripting.executeScript({
            target: {
                tabId: details.tabId
            },
            files: [ "src/shared/toggle.js", "src/features/advanced-mod-search/advanced-mod-search.js" ]
        }).catch(error => console.error("Failed to inject advanced-mod-search after a soft navigation:", error));
    }, {
        url: [ {
            hostSuffix: "nexusmods.com",
            pathContains: "/mods"
        } ]
    });
    if (LEGACY_STORAGE_KEYS.length > 0) {
        browser.runtime.onInstalled.addListener(() => {
            browser.storage.local.remove(LEGACY_STORAGE_KEYS).catch(error => {
                console.error("Failed to clean up legacy storage:", error);
            });
        });
    }
    browser.runtime.onMessage.addListener((request, sender, sendResponse) => {
        if (request.action === "insertCSS" && sender.tab) {
            browser.scripting.insertCSS({
                target: {
                    tabId: sender.tab.id
                },
                files: request.files
            }).catch(error => console.error("CSS insertion failed:", error));
        }
        if (request.action === "removeCSS" && sender.tab) {
            browser.scripting.removeCSS({
                target: {
                    tabId: sender.tab.id
                },
                files: request.files
            }).catch(error => console.error("CSS removal failed:", error));
        }
        if (request.action === "checkThumbnailStatus") {
            fetch(request.url, {
                method: "HEAD"
            }).then(response => sendResponse({
                status: response.status
            })).catch(error => {
                console.error("Thumbnail status check failed:", error);
                sendResponse({
                    status: null
                });
            });
            return true;
        }
        if (request.action === "cacheModerationCookies" && sender.tab) {
            const url = sender.tab.url;
            Promise.all([ browser.cookies.get({
                url: url,
                name: "nexusmods_session"
            }), browser.cookies.get({
                url: url,
                name: "nexusmods_session_refresh"
            }) ]).then(([session, refresh]) => {
                const parts = [];
                if (session) parts.push(`nexusmods_session=${session.value}`);
                if (refresh) parts.push(`nexusmods_session_refresh=${refresh.value}`);
                if (parts.length === 0) return;
                browser.storage.local.set({
                    nmxModerationCookie: parts.join("; ")
                });
            }).catch(error => console.error("Failed to cache moderation cookies:", error));
        }
    });
})();