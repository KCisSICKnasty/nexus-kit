(() => {
    if (window.__nmxModEditPermissionsLoaded) return;
    window.__nmxModEditPermissionsLoaded = true;
    const settingName = "optToggleModEditPermissions";
    const classPicker = "nmx-perm-license";
    const classApplying = "nmx-perm-applying";
    const CARDS = {
        upload: "Re-upload",
        convert: "Conversion (other games)",
        modify: "Modification",
        use: "Asset use",
        money: "Monetisation (third-party)"
    };
    const NOT_ALLOWED = "Not allowed";
    const CREDIT = "Allowed (Credit required)";
    const NO_CREDIT = "Allowed (No credit required)";
    const ALLOWED = "Allowed";
    const OPEN = {
        upload: CREDIT,
        convert: CREDIT,
        modify: CREDIT,
        use: CREDIT,
        money: ALLOWED
    };
    const NON_COMMERCIAL = {
        ...OPEN,
        money: NOT_ALLOWED
    };
    const NO_DERIVATIVES = {
        upload: CREDIT,
        convert: NOT_ALLOWED,
        modify: NOT_ALLOWED,
        use: NOT_ALLOWED,
        money: ALLOWED
    };
    const PUBLIC_DOMAIN = {
        upload: CREDIT,
        convert: CREDIT,
        modify: NO_CREDIT,
        use: NO_CREDIT,
        money: ALLOWED
    };
    const LICENSE_GROUPS = [ {
        label: "Permissive",
        licenses: [ [ "mit", "MIT", OPEN ], [ "apache-2.0", "Apache 2.0", OPEN ], [ "bsd-2-clause", "BSD 2-Clause", OPEN ], [ "bsd-3-clause", "BSD 3-Clause", OPEN ], [ "isc", "ISC", OPEN ] ]
    }, {
        label: "Copyleft",
        licenses: [ [ "mpl-2.0", "MPL 2.0", OPEN ], [ "lgpl-3.0", "LGPL 3.0", OPEN ], [ "gpl-2.0", "GPL 2.0", OPEN ], [ "gpl-3.0", "GPL 3.0", OPEN ], [ "agpl-3.0", "AGPL 3.0", OPEN ] ]
    }, {
        label: "Creative Commons",
        licenses: [ [ "cc-by-4.0", "CC BY 4.0", OPEN ], [ "cc-by-sa-4.0", "CC BY-SA 4.0", OPEN ], [ "cc-by-nc-4.0", "CC BY-NC 4.0", NON_COMMERCIAL ], [ "cc-by-nc-sa-4.0", "CC BY-NC-SA 4.0", NON_COMMERCIAL ], [ "cc-by-nd-4.0", "CC BY-ND 4.0", NO_DERIVATIVES ], [ "cc-by-nc-nd-4.0", "CC BY-NC-ND 4.0", {
            ...NO_DERIVATIVES,
            money: NOT_ALLOWED
        } ] ]
    }, {
        label: "Public domain",
        licenses: [ [ "cc0-1.0", "CC0 1.0", PUBLIC_DOMAIN ], [ "unlicense", "The Unlicense", PUBLIC_DOMAIN ] ]
    }, {
        label: "Other",
        licenses: [ [ "all-rights-reserved", "All rights reserved", {
            upload: NOT_ALLOWED,
            convert: NOT_ALLOWED,
            modify: NOT_ALLOWED,
            use: NOT_ALLOWED,
            money: NOT_ALLOWED
        } ] ]
    } ];
    const LICENSES = new Map(LICENSE_GROUPS.flatMap(group => group.licenses.map(([id, name, perms]) => [ id, {
        name: name,
        perms: perms
    } ])));
    const FEATURED_LICENSES = new Set([ "mit", "gpl-3.0" ]);
    let watcher = null;
    let chosenLicense = "";
    let applying = false;
    nmxRegisterToggle(settingName, {
        cssFiles: [ "src/features/mod-edit-permissions/mod-edit-permissions.css" ],
        onEnable: () => {
            if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", injectJS); else injectJS();
        },
        onDisable: removeJS
    });
    function injectJS() {
        document.removeEventListener("DOMContentLoaded", injectJS);
        watcher?.stop();
        watcher = nmxWatchPage(scan, {
            debounceMs: 150,
            ignorePortalChurn: true,
            pollMs: 1e3
        });
        scan();
    }
    function removeJS() {
        document.removeEventListener("DOMContentLoaded", injectJS);
        watcher?.stop();
        watcher = null;
        document.querySelectorAll(`.${classPicker}`).forEach(el => {
            el.remove();
        });
    }
    function isPermissionsStep() {
        return /\/mods\/\d+\/edit\/permissions\/?$/.test(location.pathname);
    }
    function findImportButton() {
        for (const button of document.querySelectorAll("button")) {
            if (button.textContent.trim() === "Import permissions") return button;
        }
        return null;
    }
    function scan() {
        if (!isPermissionsStep()) return;
        const importButton = findImportButton();
        if (!importButton) return;
        let picker = importButton.parentElement.querySelector(`:scope > .${classPicker}`);
        if (!picker) {
            picker = buildPicker();
            importButton.insertAdjacentElement("beforebegin", picker);
        }
        if (!applying && chosenLicense && !cardsMatch(LICENSES.get(chosenLicense).perms)) chosenLicense = "";
        if (picker.value !== chosenLicense) picker.value = chosenLicense;
        if (picker.disabled !== applying) picker.disabled = applying;
    }
    function buildPicker() {
        const select = document.createElement("select");
        select.className = classPicker;
        select.setAttribute("aria-label", "Apply license preset");
        select.title = "Set the permissions below to match a common license. Earning donation points is left as it is.";
        const placeholder = document.createElement("option");
        placeholder.value = "";
        placeholder.textContent = "Apply license…";
        select.appendChild(placeholder);
        for (const group of LICENSE_GROUPS) {
            const optgroup = document.createElement("optgroup");
            optgroup.label = group.label;
            for (const [id, name] of group.licenses) {
                const option = document.createElement("option");
                option.value = id;
                option.textContent = name;
                if (FEATURED_LICENSES.has(id)) option.className = "nmx-perm-license-featured";
                optgroup.appendChild(option);
            }
            select.appendChild(optgroup);
        }
        select.addEventListener("change", () => {
            const id = select.value;
            if (!id || applying) return;
            applyLicense(id);
        });
        return select;
    }
    function findCard(title) {
        const button = document.querySelector(`button[aria-label="Change ${CSS.escape(title)} permission"]`);
        if (!button) return null;
        let card = button.parentElement;
        while (card && !card.querySelector("span.font-semibold")) card = card.parentElement;
        if (!card) return null;
        const titleSpan = card.querySelector("span.font-semibold");
        return {
            button: button,
            currentLabel: () => titleSpan.nextElementSibling?.textContent.trim() ?? ""
        };
    }
    function currentCardLabel(title) {
        return findCard(title)?.currentLabel() ?? null;
    }
    function cardsMatch(perms) {
        return Object.entries(perms).every(([key, label]) => currentCardLabel(CARDS[key]) === label);
    }
    async function applyLicense(id) {
        const license = LICENSES.get(id);
        if (!license) return;
        applying = true;
        chosenLicense = id;
        scan();
        document.documentElement.classList.add(classApplying);
        const failed = [];
        try {
            for (const [key, label] of Object.entries(license.perms)) {
                if (!await setCard(CARDS[key], label)) failed.push(CARDS[key]);
            }
        } finally {
            setTimeout(() => document.documentElement.classList.remove(classApplying), 150);
            applying = false;
        }
        if (failed.length) {
            console.warn(`[Nexus Kit] Couldn't apply ${license.name} to: ${failed.join(", ")}`);
            chosenLicense = "";
        }
        scan();
        document.querySelector(`.${classPicker}`)?.focus();
    }
    async function setCard(title, label) {
        const card = findCard(title);
        if (!card) return false;
        if (card.currentLabel() === label) return true;
        const {button: button} = card;
        if (button.getAttribute("aria-expanded") !== "true") nmxSimulateClick(button);
        const menu = await waitFor(() => findOpenMenu(button));
        if (!menu) return false;
        const item = [ ...menu.querySelectorAll('[role="menuitem"]') ].find(el => itemLabel(el) === label);
        if (!item) {
            if (button.getAttribute("aria-expanded") === "true") nmxSimulateClick(button);
            await waitFor(() => !findOpenMenu(button));
            return false;
        }
        nmxSimulateClick(item);
        await waitFor(() => !findOpenMenu(button));
        return await waitFor(() => findCard(title)?.currentLabel() === label) !== null;
    }
    function findOpenMenu(button) {
        if (!button.id) return null;
        const menu = document.querySelector(`[role="menu"][aria-labelledby="${CSS.escape(button.id)}"]`);
        if (!menu) return null;
        const state = menu.getAttribute("data-headlessui-state");
        return state === null || state.split(" ").includes("open") ? menu : null;
    }
    function itemLabel(item) {
        return (item.querySelector(".nxm-dropdown-item-label") ?? item).textContent.trim();
    }
    function waitFor(check, timeoutMs = 2e3) {
        return new Promise(resolve => {
            const start = performance.now();
            const tick = () => {
                const result = check();
                if (result) resolve(result); else if (performance.now() - start > timeoutMs) resolve(null); else requestAnimationFrame(tick);
            };
            tick();
        });
    }
})();
