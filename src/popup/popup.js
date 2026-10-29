(() => {
    const debug = false;
    try {
        if (document.getElementById("optToggleDisplayIPInfo")) nmxEnsureFlagFont();
    } catch (error) {
        console.error("Failed to set up the flag font:", error);
    }
    function revealToggles() {
        void document.documentElement.offsetHeight;
        document.documentElement.classList.remove("nmx-syncing");
    }
    try {
        browser.storage.local.get().then(result => {
            for (const [key, value] of Object.entries(result)) {
                if (!key.startsWith("opt")) continue;
                if (key.startsWith("optToggle")) {
                    const toggle = document.getElementById(key)?.querySelector(":scope > span.nx-toggle__thumb");
                    toggle?.classList.toggle("nx-toggle__thumb--checked", Boolean(value));
                    toggle?.classList.toggle("nx-toggle__thumb--unchecked", !value);
                }
            }
        }).catch(error => console.error("Failed to read stored toggle state:", error)).finally(revealToggles);
    } catch (error) {
        console.error("Failed to read stored toggle state:", error);
        revealToggles();
    }
    document.querySelectorAll("button.nx-toggle").forEach(btn => {
        btn.addEventListener("click", () => {
            const span = btn.querySelector("span.nx-toggle__thumb");
            const enabled = span.classList.replace("nx-toggle__thumb--unchecked", "nx-toggle__thumb--checked");
            if (!enabled) span.classList.replace("nx-toggle__thumb--checked", "nx-toggle__thumb--unchecked");
            browser.storage.local.set({
                [btn.id]: enabled
            });
            if (debug) console.log(`${btn.id} : ${enabled}`);
        });
    });
    const openTemplateManagerBtn = document.getElementById("openTemplateManagerBtn");
    openTemplateManagerBtn?.addEventListener("click", () => {
        browser.runtime.sendMessage({
            action: "openTemplateManager"
        });
        window.close();
    });
    const updateIPDatabaseBtn = document.getElementById("updateIPDatabaseBtn");
    const updateIPDatabaseStatus = document.getElementById("updateIPDatabaseStatus");
    if (updateIPDatabaseBtn && updateIPDatabaseStatus) {
        const defaultStatusText = updateIPDatabaseStatus.textContent;
        updateIPDatabaseBtn.addEventListener("click", () => {
            updateIPDatabaseBtn.disabled = true;
            updateIPDatabaseBtn.textContent = "Updating…";
            updateIPDatabaseStatus.textContent = "Downloading latest IP country database…";
            browser.runtime.sendMessage({
                action: "updateIPDatabase"
            }).then(result => {
                updateIPDatabaseStatus.textContent = result?.success ? `Updated: ${result.count.toLocaleString()} ranges (${result.dataMonth}).` : `Failed: ${result?.error ?? "unknown error"}`;
            }).catch(error => {
                updateIPDatabaseStatus.textContent = `Failed: ${error.message}`;
            }).finally(() => {
                updateIPDatabaseBtn.disabled = false;
                updateIPDatabaseBtn.textContent = "Update";
                setTimeout(() => {
                    updateIPDatabaseStatus.textContent = defaultStatusText;
                }, 8e3);
            });
        });
    }
})();
