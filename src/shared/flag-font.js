const nmxEnsureFlagFont = (() => {
    let registered = false;
    return function nmxEnsureFlagFont() {
        if (registered) return;
        registered = true;
        const fontUrl = browser.runtime.getURL("src/shared/TwemojiCountryFlags.woff2");
        const font = new FontFace("Twemoji Country Flags", `url("${fontUrl}")`, {
            unicodeRange: "U+1F1E6-1F1FF, U+1F3F4, U+E0062-E0063, U+E0065, U+E0067, U+E006C, U+E006E, U+E0073-E0074, U+E0077, U+E007F"
        });
        font.load().then(loaded => document.fonts.add(loaded)).catch(error => console.error("Failed to load flag font:", error));
    };
})();
