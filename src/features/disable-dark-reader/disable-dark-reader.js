(() => {
    const ADMIN_PANEL_PATH_PREFIXES = [ "/admin/games/", "/admin/members/", "/admin/moderation/", "/admin/uploads/", "/admin/users/edit", "/admin/vortex/" ];
    if (location.hostname === "graphql.nexusmods.com" || location.hostname === "help.nexusmods.com" || location.pathname === "/admin" || ADMIN_PANEL_PATH_PREFIXES.some(prefix => location.pathname.startsWith(prefix))) {
        return;
    }
    if (document.head) injectJS(); else startObserver();
    function injectJS() {
        if (document.getElementsByName("darkreader-lock").length !== 0) return;
        const lock = document.createElement("meta");
        lock.name = "darkreader-lock";
        document.head.appendChild(lock);
    }
    function startObserver() {
        const observer = new MutationObserver(callback);
        observer.observe(document, {
            attributes: false,
            childList: true,
            subtree: true
        });
    }
    function callback(mutationList, observer) {
        for (const mutation of mutationList) {
            if (mutation.type !== "childList") continue;
            if (mutation.addedNodes.length === 0) continue;
            for (const node of mutation.addedNodes) {
                if (node.nodeName !== "HEAD") continue;
                observer.disconnect();
                injectJS();
                return;
            }
        }
    }
})();
