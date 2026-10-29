function nmxRegisterToggle(settingName, {cssFiles: cssFiles, onEnable: onEnable, onDisable: onDisable, defaultEnabled: defaultEnabled = true} = {}) {
    function apply(enabled, isInitial, registered) {
        if (cssFiles && !(isInitial && registered.includes(settingName))) {
            browser.runtime.sendMessage({
                action: enabled ? "insertCSS" : "removeCSS",
                files: cssFiles
            });
        }
        if (enabled) onEnable?.(isInitial); else onDisable?.();
    }
    let stateDecided = false;
    browser.storage.local.get({
        [settingName]: defaultEnabled,
        nmxRegisteredCss: []
    }).then(result => {
        if (stateDecided) return;
        stateDecided = true;
        if (result[settingName]) apply(true, true, result.nmxRegisteredCss);
    });
    browser.storage.onChanged.addListener((changes, area) => {
        if (area !== "local") return;
        if (!changes[settingName]) return;
        if (changes[settingName].newValue === changes[settingName].oldValue) return;
        stateDecided = true;
        apply(changes[settingName].newValue, false, []);
    });
}
