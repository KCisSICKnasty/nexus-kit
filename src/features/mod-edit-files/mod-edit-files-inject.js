(() => {
    if (window.__nmxModEditFilesInjected) return;
    window.__nmxModEditFilesInjected = true;
    const GRAPHQL_ENDPOINTS = [ "api.nexusmods.com/v2/graphql", "api-router.nexusmods.com/graphql" ];
    const EVENT_NAME = "nmx-mod-files-response";
    function isGraphQLRequest(method, url) {
        if (String(method).toUpperCase() !== "POST" || typeof url !== "string") return false;
        try {
            const parsed = new URL(url, location.href);
            return GRAPHQL_ENDPOINTS.includes(parsed.hostname + parsed.pathname);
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
        this.nmxIsModFilesGraphQL = isGraphQLRequest(method, url);
        if (!this.nmxModFilesListenerAttached) {
            this.nmxModFilesListenerAttached = true;
            this.addEventListener("readystatechange", () => {
                if (!this.nmxIsModFilesGraphQL) return;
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
