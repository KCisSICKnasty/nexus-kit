(() => {
    nmxRegisterToggle("optToggleForumTweaks", {
        onEnable: start,
        onDisable: stop
    });
    const linkWrapperClass = "nmx-site-profile-link";
    let watcher = null;
    function start() {
        stop();
        addSiteProfileLinks();
        watcher = nmxWatchPage(addSiteProfileLinks, {
            debounceMs: 200
        });
    }
    function stop() {
        watcher?.stop();
        watcher = null;
        document.querySelectorAll(`.${linkWrapperClass}`).forEach(el => {
            el.remove();
        });
    }
    function addSiteProfileLinks() {
        document.querySelectorAll(".cAuthorPane_author").forEach(addSiteProfileLink);
    }
    function buildProfileLink(userId) {
        const link = document.createElement("a");
        link.className = "ipsType_blendLinks";
        link.href = `https://www.nexusmods.com/users/${userId}`;
        link.target = "_blank";
        link.rel = "noreferrer";
        link.textContent = "Site Profile";
        return link;
    }
    function addSiteProfileLink(heading) {
        const profileLink = heading.querySelector('a[href*="/profile/"]');
        const userId = profileLink?.href.match(/\/profile\/(\d+)-/)?.[1];
        if (!userId) return;
        const infoList = heading.nextElementSibling?.classList.contains("cAuthorPane_info") ? heading.nextElementSibling : null;
        if (infoList) {
            if (infoList.querySelector(`:scope > li.${linkWrapperClass}`)) return;
            const item = document.createElement("li");
            item.className = linkWrapperClass;
            item.dataset.role = "site-profile";
            item.append(buildProfileLink(userId));
            const groupIconItem = infoList.querySelector(":scope > li:has(.cAuthorGroupIcon)");
            if (groupIconItem) groupIconItem.insertAdjacentElement("afterend", item); else infoList.append(item);
            return;
        }
        if (heading.nextElementSibling?.classList.contains(linkWrapperClass)) return;
        const wrapper = document.createElement("div");
        wrapper.className = `${linkWrapperClass} ipsType_light ipsType_reset`;
        wrapper.append(buildProfileLink(userId));
        heading.insertAdjacentElement("afterend", wrapper);
    }
})();
