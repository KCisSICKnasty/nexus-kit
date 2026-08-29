(() => {
    const debug = false;
    if (document.getElementById("optToggleDisplayIPInfo")) nmxEnsureFlagFont();
    browser.storage.local.get().then(result => {
        for (const [key, value] of Object.entries(result)) {
            if (!key.startsWith("opt")) continue;
            if (key.startsWith("optToggle")) {
                const toggle = document.querySelector(`#${key} > span.nx-toggle__thumb`);
                toggle?.classList.toggle("nx-toggle__thumb--checked", Boolean(value));
                toggle?.classList.toggle("nx-toggle__thumb--unchecked", !value);
            }
        }
    });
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
