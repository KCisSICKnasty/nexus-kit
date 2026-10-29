(() => {
    if (window.__nmxMyReportsTweaksInjected) return;
    window.__nmxMyReportsTweaksInjected = true;
    const GRAPHQL_HOST = "moderation-router.nexusmods.com";
    const GRAPHQL_PATH = "/graphql";
    const EVENT_NAME = "nmx-my-reports-response";
    function isGraphQLRequest(method, url) {
        if (String(method).toUpperCase() !== "POST" || typeof url !== "string") return false;
        try {
            const parsed = new URL(url, location.href);
            return parsed.hostname === GRAPHQL_HOST && parsed.pathname === GRAPHQL_PATH;
        } catch {
            return false;
        }
    }
    function isMyReportsPayload(payload) {
        return Array.isArray(payload?.data?.myReports?.edges);
    }
    function getReportedContentMetadata(node) {
        const entry = (node.metadata ?? []).find(m => m?.key === "reported_content");
        return typeof entry?.value === "string" ? entry.value : null;
    }
    function publishReportData(payload) {
        const entries = payload.data.myReports.edges.filter(edge => edge?.node?.id != null).map(edge => ({
            id: edge.node.id,
            attachments: Array.isArray(edge.node.attachments) ? edge.node.attachments : [],
            reportedContentUrl: edge.node.reportedContentUrl ?? null,
            reportedContent: getReportedContentMetadata(edge.node)
        }));
        if (!entries.length) return;
        document.dispatchEvent(new CustomEvent(EVENT_NAME, {
            detail: entries
        }));
    }
    function readAndPublish(promiseOrResponse) {
        Promise.resolve(promiseOrResponse).then(response => response.clone().json()).then(payload => {
            if (isMyReportsPayload(payload)) publishReportData(payload);
        }).catch(() => {});
    }
    const originalFetch = window.fetch;
    window.fetch = function(input, init) {
        const url = typeof input === "string" ? input : input?.url;
        const method = init?.method ?? (input instanceof Request ? input.method : "GET");
        const promise = originalFetch.call(this, input, init);
        if (isGraphQLRequest(method, url)) readAndPublish(promise);
        return promise;
    };
    const originalOpen = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function(method, url, ...rest) {
        this.nmxIsMyReportsGraphQL = isGraphQLRequest(method, url);
        if (!this.nmxMyReportsListenerAttached) {
            this.nmxMyReportsListenerAttached = true;
            this.addEventListener("readystatechange", () => {
                if (!this.nmxIsMyReportsGraphQL) return;
                if (this.readyState !== 4 || this.status !== 200) return;
                try {
                    const payload = this.responseType === "json" ? this.response : JSON.parse(this.responseText);
                    if (isMyReportsPayload(payload)) publishReportData(payload);
                } catch {}
            });
        }
        return originalOpen.apply(this, [ method, url, ...rest ]);
    };
})();
