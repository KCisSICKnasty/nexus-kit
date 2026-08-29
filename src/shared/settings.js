function nmxGetSetting(key, defaultValue) {
    return browser.storage.local.get({
        [key]: defaultValue
    }).then(result => result[key]);
}

function nmxSetSetting(key, value) {
    return browser.storage.local.set({
        [key]: value
    });
}

function nmxOnSettingChange(key, callback) {
    browser.storage.onChanged.addListener((changes, area) => {
        if (area !== "local") return;
        if (!(key in changes)) return;
        if (changes[key].newValue === changes[key].oldValue) return;
        callback(changes[key].newValue);
    });
}
