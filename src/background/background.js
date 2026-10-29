(() => {
    const LEGACY_STORAGE_KEYS = [ "optToggleLargeReasonFields" ];
    if (typeof browser.storage.session?.setAccessLevel === "function") {
        browser.storage.session.setAccessLevel({
            accessLevel: "TRUSTED_AND_UNTRUSTED_CONTEXTS"
        }).catch(error => console.error("Failed to grant content scripts access to storage.session:", error));
    }
    if (LEGACY_STORAGE_KEYS.length > 0) {
        browser.runtime.onInstalled.addListener(() => {
            browser.storage.local.remove(LEGACY_STORAGE_KEYS).catch(error => {
                console.error("Failed to clean up legacy storage:", error);
            });
        });
    }
    browser.runtime.onMessage.addListener((request, sender) => {
        if (request.action === "insertCSS" && sender.tab) {
            browser.scripting.insertCSS({
                target: {
                    tabId: sender.tab.id
                },
                files: request.files
            }).catch(error => console.error("CSS insertion failed:", error));
        }
        if (request.action === "removeCSS" && sender.tab) {
            browser.scripting.removeCSS({
                target: {
                    tabId: sender.tab.id
                },
                files: request.files
            }).catch(error => console.error("CSS removal failed:", error));
        }
        return undefined;
    });
    const REGISTRATION_KINDS = [ {
        manifestKey: "nmxToggledCss",
        idPrefix: "nmx-toggled-css-",
        publishTo: "nmxRegisteredCss",
        injection: entry => ({
            css: entry.css,
            runAt: "document_start"
        })
    }, {
        manifestKey: "nmxToggledPageScripts",
        idPrefix: "nmx-toggled-script-",
        publishTo: null,
        injection: entry => ({
            js: entry.scripts,
            world: "MAIN",
            runAt: "document_start"
        })
    } ];
    function toExtensionRelativePath(pathOrUrl) {
        if (!pathOrUrl.includes("://")) return pathOrUrl;
        return new URL(pathOrUrl).pathname.replace(/^\//, "");
    }
    function registrationsFor(kind, setting, entry) {
        const registrations = [];
        (browser.runtime.getManifest().content_scripts ?? []).forEach((block, index) => {
            if (!(block.js ?? []).some(file => toExtensionRelativePath(file) === entry.js)) return;
            registrations.push({
                id: `${kind.idPrefix}${setting}-${index}`,
                matches: block.matches,
                ...block.exclude_matches ? {
                    excludeMatches: block.exclude_matches
                } : {},
                ...kind.injection(entry)
            });
        });
        return registrations;
    }
    function declarationsFor(kind) {
        return Object.entries(browser.runtime.getManifest()[kind.manifestKey] ?? {});
    }
    async function reconcile(kind, replaceAll) {
        const declarations = declarationsFor(kind);
        try {
            const defaults = {};
            for (const [setting, entry] of declarations) defaults[setting] = entry.default ?? true;
            const stored = await browser.storage.local.get(defaults);
            const wanted = [];
            for (const [setting, entry] of declarations) {
                if (!stored[setting]) continue;
                const registrations = registrationsFor(kind, setting, entry);
                if (registrations.length === 0) {
                    console.warn(`${kind.manifestKey}["${setting}"]: no content_scripts block lists ${entry.js} - not registered.`);
                }
                wanted.push(...registrations);
            }
            const wantedIds = new Set(wanted.map(registration => registration.id));
            const existing = (await browser.scripting.getRegisteredContentScripts()).filter(script => script.id.startsWith(kind.idPrefix));
            const stale = existing.filter(script => replaceAll || !wantedIds.has(script.id));
            const missing = replaceAll ? wanted : wanted.filter(registration => !existing.some(script => script.id === registration.id));
            if (stale.length > 0) {
                await browser.scripting.unregisterContentScripts({
                    ids: stale.map(script => script.id)
                });
            }
            if (missing.length > 0) await browser.scripting.registerContentScripts(missing);
            if (kind.publishTo) {
                await browser.storage.local.set({
                    [kind.publishTo]: [ ...new Set((await browser.scripting.getRegisteredContentScripts()).filter(script => script.id.startsWith(kind.idPrefix)).map(script => script.id.slice(kind.idPrefix.length).replace(/-\d+$/, ""))) ]
                });
            }
        } catch (error) {
            console.error(`Failed to reconcile ${kind.manifestKey} registrations:`, error);
        }
    }
    for (const kind of REGISTRATION_KINDS) {
        const declarations = declarationsFor(kind);
        if (declarations.length === 0) continue;
        browser.runtime.onInstalled.addListener(() => reconcile(kind, true));
        browser.runtime.onStartup.addListener(() => reconcile(kind, false));
        browser.storage.onChanged.addListener((changes, area) => {
            if (area !== "local") return;
            if (!declarations.some(([setting]) => setting in changes)) return;
            reconcile(kind, false);
        });
    }
})();
