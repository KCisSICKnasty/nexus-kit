(() => {
    const containerSelector = '.popup-mod-tagging > div:first-child > div:not([id="error-box"])';
    const nativeMasonrySupported = CSS.supports("grid-template-rows", "masonry");
    const rowUnit = 1;
    let bodyObserver;
    let containerObserver;
    let containerResizeObserver;
    let itemResizeObserver;
    let layoutScheduled = false;
    let currentContainer;
    function layoutMasonry(container) {
        layoutScheduled = false;
        if (!container.isConnected) return;
        container.style.gridAutoRows = `${rowUnit}px`;
        container.style.alignItems = "start";
        const items = [ ...container.children ];
        const heights = items.map(item => item.getBoundingClientRect().height);
        const rowGap = Number.parseFloat(getComputedStyle(container).rowGap) || 0;
        items.forEach((item, i) => {
            const span = Math.ceil((heights[i] + rowGap) / (rowUnit + rowGap));
            item.style.gridRowEnd = `span ${span}`;
        });
    }
    function scheduleLayout(container) {
        if (layoutScheduled) return;
        layoutScheduled = true;
        requestAnimationFrame(() => layoutMasonry(container));
    }
    function watchItems(container) {
        itemResizeObserver?.disconnect();
        itemResizeObserver = new ResizeObserver(() => scheduleLayout(container));
        for (const item of container.children) itemResizeObserver.observe(item);
    }
    function attachContainer(container) {
        watchItems(container);
        scheduleLayout(container);
        containerResizeObserver?.disconnect();
        containerResizeObserver = new ResizeObserver(() => scheduleLayout(container));
        containerResizeObserver.observe(container);
        containerObserver?.disconnect();
        containerObserver = new MutationObserver(() => {
            watchItems(container);
            scheduleLayout(container);
        });
        containerObserver.observe(container, {
            childList: true
        });
    }
    function detachContainer() {
        containerObserver?.disconnect();
        containerResizeObserver?.disconnect();
        itemResizeObserver?.disconnect();
    }
    function handleTransitionSettle() {
        if (currentContainer) scheduleLayout(currentContainer);
    }
    function onEnable() {
        nmxEnsureFlagFont();
        if (nativeMasonrySupported) return;
        bodyObserver = new MutationObserver(() => {
            const container = document.querySelector(containerSelector);
            if (container === currentContainer) return;
            detachContainer();
            currentContainer = container;
            if (container) attachContainer(container);
        });
        bodyObserver.observe(document.body, {
            childList: true,
            subtree: true
        });
        document.addEventListener("transitionend", handleTransitionSettle);
        document.addEventListener("animationend", handleTransitionSettle);
        currentContainer = document.querySelector(containerSelector);
        if (currentContainer) attachContainer(currentContainer);
    }
    function onDisable() {
        bodyObserver?.disconnect();
        document.removeEventListener("transitionend", handleTransitionSettle);
        document.removeEventListener("animationend", handleTransitionSettle);
        detachContainer();
        currentContainer = undefined;
    }
    nmxRegisterToggle("optToggleNewTagStyles", {
        cssFiles: [ "src/features/new-tag-styles/new-tag-styles.css", "src/features/new-tag-styles/new-tag-styles-flags.css" ],
        onEnable: onEnable,
        onDisable: onDisable
    });
})();
