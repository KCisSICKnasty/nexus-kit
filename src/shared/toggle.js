function nmxRegisterToggle(settingName, {cssFiles: cssFiles, onEnable: onEnable, onDisable: onDisable, defaultEnabled: defaultEnabled = true} = {}) {
    function apply(enabled, isInitial) {
        if (cssFiles) {
            browser.runtime.sendMessage({
                action: enabled ? "insertCSS" : "removeCSS",
                files: cssFiles
            });
        }
        if (enabled) onEnable?.(isInitial); else onDisable?.();
    }
    browser.storage.local.get({
        [settingName]: defaultEnabled
    }).then(result => {
        if (result[settingName]) apply(true, true);
    });
    browser.storage.onChanged.addListener((changes, area) => {
        if (area !== "local") return;
        if (!changes[settingName]) return;
        if (changes[settingName].newValue === changes[settingName].oldValue) return;
        apply(changes[settingName].newValue, false);
    });
}
