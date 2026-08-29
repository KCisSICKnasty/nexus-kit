(() => {
    const GRAPHQL_HOST = "api-router.nexusmods.com";
    const GRAPHQL_PATH = "/graphql";
    const EVENT_NAME = "nmx-mod-files-response";
    function isGraphQLRequest(method, url) {
        if (String(method).toUpperCase() !== "POST" || typeof url !== "string") return false;
        try {
            const parsed = new URL(url, location.href);
            return parsed.hostname === GRAPHQL_HOST && parsed.pathname === GRAPHQL_PATH;
        } catch {
            return false;
        }
    }
    function isModFilesPayload(payload) {
        return !!payload?.data && Array.isArray(payload.data.modFiles);
    }
    function publishModFiles(payload) {
        document.dispatchEvent(new CustomEvent(EVENT_NAME, {
            detail: payload.data.modFiles
        }));
    }
    const originalFetch = window.fetch;
    window.fetch = function(input, init) {
        const url = typeof input === "string" ? input : input?.url;
        const method = init?.method ?? (input instanceof Request ? input.method : "GET");
        const promise = originalFetch.call(this, input, init);
        if (!isGraphQLRequest(method, url)) return promise;
        promise.then(response => response.clone().json()).then(payload => {
            if (isModFilesPayload(payload)) publishModFiles(payload);
        }).catch(() => {});
        return promise;
    };
    const originalOpen = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function(method, url, ...rest) {
        if (isGraphQLRequest(method, url)) {
            this.addEventListener("readystatechange", () => {
                if (this.readyState !== 4 || this.status !== 200) return;
                try {
                    const payload = this.responseType === "json" ? this.response : JSON.parse(this.responseText);
                    if (isModFilesPayload(payload)) publishModFiles(payload);
                } catch {}
            });
        }
        return originalOpen.apply(this, [ method, url, ...rest ]);
    };
})();
