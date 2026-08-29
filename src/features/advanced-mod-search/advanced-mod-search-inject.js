(() => {
    const GRAPHQL_HOST = "api-router.nexusmods.com";
    const GRAPHQL_PATH = "/graphql";
    const SETTINGS_EVENT_NAME = "nmx-search-settings-change";
    const SETTINGS = {
        tagMode: {
            param: "nmxTagMode",
            default: "any"
        },
        titleOp: {
            param: "nmxTitleOp",
            default: "WILDCARD"
        },
        descriptionOp: {
            param: "nmxDescriptionOp",
            default: "MATCHES"
        }
    };
    function readSetting(key) {
        return new URLSearchParams(location.search).get(SETTINGS[key].param) || SETTINGS[key].default;
    }
    const settings = {
        tagMode: readSetting("tagMode"),
        titleOp: readSetting("titleOp"),
        descriptionOp: readSetting("descriptionOp")
    };
    document.addEventListener(SETTINGS_EVENT_NAME, event => {
        try {
            Object.assign(settings, JSON.parse(event.detail));
        } catch {}
    });
    function isGraphQLRequest(method, url) {
        if (String(method).toUpperCase() !== "POST" || typeof url !== "string") return false;
        try {
            const parsed = new URL(url, location.href);
            return parsed.hostname === GRAPHQL_HOST && parsed.pathname === GRAPHQL_PATH;
        } catch {
            return false;
        }
    }
    function rewriteTagMode(variables) {
        if (settings.tagMode !== "all") return variables;
        const includedTags = variables?.facets?.tag;
        if (!Array.isArray(includedTags) || includedTags.length === 0) return variables;
        const existingTagPostFilter = Array.isArray(variables?.postFilter?.tag) ? variables.postFilter.tag : [];
        const equalsFilters = includedTags.map(tag => ({
            op: "EQUALS",
            value: tag
        }));
        return {
            ...variables,
            postFilter: {
                ...variables.postFilter,
                tag: [ ...existingTagPostFilter, ...equalsFilters ]
            }
        };
    }
    function rewriteFieldOp(variables, filterKey, settingKey) {
        const entries = variables?.filter?.[filterKey];
        if (!Array.isArray(entries) || entries.length === 0) return variables;
        const op = settings[settingKey];
        if (entries.every(entry => entry.op === op)) return variables;
        return {
            ...variables,
            filter: {
                ...variables.filter,
                [filterKey]: entries.map(entry => ({
                    ...entry,
                    op: op
                }))
            }
        };
    }
    function rewriteVariables(variables) {
        let next = variables;
        next = rewriteTagMode(next);
        next = rewriteFieldOp(next, "name", "titleOp");
        next = rewriteFieldOp(next, "description", "descriptionOp");
        return next;
    }
    function rewriteRequestBody(text) {
        if (typeof text !== "string") return text;
        let payload;
        try {
            payload = JSON.parse(text);
        } catch {
            return text;
        }
        if (payload?.operationName !== "ModsListing") return text;
        const variables = rewriteVariables(payload.variables);
        if (variables === payload.variables) return text;
        payload.variables = variables;
        return JSON.stringify(payload);
    }
    const originalFetch = window.fetch;
    window.fetch = function(input, init) {
        const url = typeof input === "string" ? input : input?.url;
        const method = init?.method ?? (input instanceof Request ? input.method : "GET");
        if (!isGraphQLRequest(method, url)) return originalFetch.call(this, input, init);
        if (typeof init?.body === "string") {
            const rewritten = rewriteRequestBody(init.body);
            if (rewritten !== init.body) init = {
                ...init,
                body: rewritten
            };
        }
        return originalFetch.call(this, input, init);
    };
    const originalOpen = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function(method, url, ...rest) {
        this.nmxIsModsListingGraphQL = isGraphQLRequest(method, url);
        return originalOpen.apply(this, [ method, url, ...rest ]);
    };
    const originalSend = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.send = function(body) {
        const rewritten = this.nmxIsModsListingGraphQL ? rewriteRequestBody(body) : body;
        return originalSend.call(this, rewritten);
    };
})();
