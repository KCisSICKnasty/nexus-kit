(() => {
    let observer;
    const urlIPUse = new URLPattern("*://*.nexusmods.com/admin/members/ipuse*");
    nmxRegisterToggle("optTogglePageTitleTweaks", {
        onEnable: injectJS,
        onDisable: removeJS
    });
    function injectJS() {
        setTitle();
        const targetNode = document.querySelector("title");
        observerStart(targetNode);
    }
    function removeJS() {
        observerStop();
        if ("originalTitle" in document.head.dataset) {
            document.title = document.head.dataset.originalTitle;
            delete document.head.dataset.originalTitle;
        }
    }
    function observerStart(targetNode) {
        observerStop();
        if (!targetNode) return;
        window.addEventListener("unload", observerStop);
        observer = new MutationObserver(callback);
        observer.observe(targetNode, {
            characterData: true,
            childList: true,
            subtree: true
        });
    }
    function observerStop() {
        window.removeEventListener("unload", observerStop);
        if (observer) {
            observer.disconnect();
            observer = null;
        }
    }
    function callback(mutationList, _observer) {
        for (const mutation of mutationList) {
            if (mutation.type === "characterData" && mutation.target.nodeType !== Node.TEXT_NODE) continue;
            setTitle();
            return;
        }
    }
    function setTitle() {
        let title = document.title;
        if (urlIPUse.test(location.href)) {
            const params = new URLSearchParams(location.search);
            const userID = params.get("uid");
            if (userID) {
                const userLink = document.querySelector(`table a[href="/users/${userID}"]`);
                title = `IP Use: ${userLink?.innerText || userID}`;
            } else {
                const ip = params.get("ip");
                if (ip) title = `IP Use: ${ip}`; else title = `IP Use`;
            }
        } else {
            title = title.replace(/^(.+) at .+Nexus - Mods and community$/i, "$1");
            title = title.replace(/^(.+) at Modding Tools - Nexus Mods$/i, "$1");
            title = title.replace(/^(.+) - Nexus Mods$/i, "$1");
        }
        if (title !== document.title) {
            document.head.dataset.originalTitle = document.title;
            document.title = title;
        }
    }
})();
