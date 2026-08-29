(() => {
    nmxRegisterToggle("optToggleProfileBling", {
        cssFiles: [ "src/features/profile-bling/profile-bling.css" ],
        onEnable: () => {
            startObserver();
            injectJS();
        },
        onDisable: removeJS,
        defaultEnabled: false
    });
    const particleFieldClass = "nmx-bling-particle-field";
    const particleClass = "nmx-bling-particle";
    let observer = null;
    let pollIntervalId = null;
    const BRONZE_AT = 3e4;
    const SILVER_AT = 5e5;
    const GOLD_AT = 1e6;
    const PARTICLE_STEP = 1e5;
    const POP_AT = 2e6;
    const TORRENT_AT = 2e7;
    const MAX_PARTICLES = 40;
    function startObserver() {
        stopObserver();
        observer = new MutationObserver(injectJS);
        observer.observe(document.body, {
            childList: true,
            subtree: true
        });
        pollIntervalId = setInterval(injectJS, 1e3);
    }
    function stopObserver() {
        observer?.disconnect();
        observer = null;
        clearInterval(pollIntervalId);
        pollIntervalId = null;
    }
    function parseAbbreviatedCount(text) {
        if (!text) return null;
        const match = text.trim().replaceAll(",", "").match(/^([\d.]+)\s*([KMB])?/i);
        if (!match) return null;
        const value = Number.parseFloat(match[1]);
        if (Number.isNaN(value)) return null;
        const multiplier = {
            K: 1e3,
            M: 1e6,
            B: 1e9
        }[match[2]?.toUpperCase()] ?? 1;
        return Math.round(value * multiplier);
    }
    function getUniqueDownloadCount() {
        const el = document.querySelector('[data-e2eid="mod-downloads"]');
        return parseAbbreviatedCount(el?.textContent);
    }
    function findModAuthorBadge() {
        return Array.from(document.querySelectorAll("span.rounded-full")).find(el => el.textContent.trim() === "Mod Author");
    }
    function getTier(udl) {
        if (udl >= GOLD_AT) return "gold";
        if (udl >= SILVER_AT) return "silver";
        if (udl >= BRONZE_AT) return "bronze";
        return null;
    }
    function getMode(udl) {
        if (udl >= TORRENT_AT) return "torrent";
        if (udl >= POP_AT) return "pop";
        return "";
    }
    function getParticleCount(udl) {
        if (udl < GOLD_AT) return 0;
        return Math.min(MAX_PARTICLES, Math.floor((udl - GOLD_AT) / PARTICLE_STEP));
    }
    const PARTICLE_RANGES = {
        "": {
            farMin: 8,
            farMax: 16,
            durationMin: 1.3,
            durationMax: 2.2
        },
        pop: {
            farMin: 30,
            farMax: 60,
            durationMin: .9,
            durationMax: 1.4
        },
        torrent: {
            farMin: 55,
            farMax: 95,
            durationMin: .5,
            durationMax: .9
        }
    };
    function randomBetween(min, max) {
        return min + Math.random() * (max - min);
    }
    function buildParticles(count, mode) {
        const frag = document.createDocumentFragment();
        const {farMin: farMin, farMax: farMax, durationMin: durationMin, durationMax: durationMax} = PARTICLE_RANGES[mode];
        for (let i = 0; i < count; i++) {
            const angle = 2 * Math.PI * i / count + Math.random() * .6;
            const distance = randomBetween(farMin, farMax);
            const span = document.createElement("span");
            span.className = particleClass;
            span.textContent = "✦";
            span.style.setProperty("--nmx-dx", `${(Math.cos(angle) * distance).toFixed(1)}px`);
            span.style.setProperty("--nmx-dy", `${(Math.sin(angle) * distance).toFixed(1)}px`);
            span.style.setProperty("--nmx-delay", `${(Math.random() * -2).toFixed(2)}s`);
            span.style.setProperty("--nmx-duration", `${randomBetween(durationMin, durationMax).toFixed(2)}s`);
            frag.append(span);
        }
        return frag;
    }
    function applyBling(badge, udl) {
        const tier = getTier(udl);
        if (!tier) {
            removeBling(badge);
            return;
        }
        if (badge.dataset.nmxBlingTier !== tier) badge.dataset.nmxBlingTier = tier;
        const mode = getMode(udl);
        if (badge.dataset.nmxBlingMode !== mode) badge.dataset.nmxBlingMode = mode;
        const particleCount = getParticleCount(udl);
        let field = badge.querySelector(`.${particleFieldClass}`);
        const key = `${particleCount}:${mode}`;
        if (particleCount > 0) {
            if (!field) {
                field = document.createElement("span");
                field.className = particleFieldClass;
                badge.append(field);
            }
            if (field.dataset.nmxBlingKey !== key) {
                field.dataset.nmxBlingKey = key;
                field.replaceChildren(buildParticles(particleCount, mode));
            }
        } else {
            field?.remove();
        }
    }
    function removeBling(badge) {
        delete badge.dataset.nmxBlingTier;
        delete badge.dataset.nmxBlingMode;
        badge.querySelector(`.${particleFieldClass}`)?.remove();
    }
    function injectJS() {
        const badge = findModAuthorBadge();
        if (!badge) return;
        const udl = getUniqueDownloadCount();
        if (udl === null) return;
        applyBling(badge, udl);
    }
    function removeJS() {
        stopObserver();
        document.querySelectorAll(`span.rounded-full[data-nmx-bling-tier]`).forEach(removeBling);
    }
})();
