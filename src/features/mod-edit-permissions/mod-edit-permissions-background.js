(() => {
    browser.webNavigation.onHistoryStateUpdated.addListener(details => {
        if (details.frameId !== 0) return;
        if (!/\/mods\/\d+\/edit\/permissions\/?$/.test(new URL(details.url).pathname)) return;
        browser.scripting.insertCSS({
            target: {
                tabId: details.tabId
            },
            files: [ "src/features/mod-edit-permissions/mod-edit-permissions.css" ]
        }).catch(error => console.error("Failed to insert mod-edit-permissions CSS after a soft navigation:", error));
        browser.scripting.executeScript({
            target: {
                tabId: details.tabId
            },
            files: [ "src/shared/toggle.js", "src/shared/dom-utils.js", "src/features/mod-edit-permissions/mod-edit-permissions.js" ]
        }).catch(error => console.error("Failed to inject mod-edit-permissions after a soft navigation:", error));
    }, {
        url: [ {
            hostSuffix: "nexusmods.com",
            pathContains: "/edit/permissions"
        } ]
    });
})();
