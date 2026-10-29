(() => {
    if (window.__nmxAdvancedModSearchInjected) return;
    window.__nmxAdvancedModSearchInjected = true;
    const GRAPHQL_ENDPOINTS = [ "api.nexusmods.com/v2/graphql", "api-router.nexusmods.com/graphql" ];
    const SETTINGS_EVENT_NAME = "nmx-search-settings-change";
    const TAGS_EVENT_NAME = "nmx-mod-search-tags";
    const TAGS_REPLAY_EVENT_NAME = "nmx-mod-search-tags-replay";
    const TILE_FRAGMENT_PATTERN = /fragment\s+ModTileFragment\s+on\s+Mod\s*\{/;
    const AI_TAGS_ENDPOINT = "https://api.nexusmods.com/v2/graphql";
    const AI_TAGS_OPERATION = "ModsAiTags";
    const AI_TAG_NAMES = {
        4488: "AI-Generated Content",
        4905: "AI Media",
        4902: "AI Assisted"
    };
    const tagsByMod = new Map;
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
        },
        fileExt: {
            param: "nmxFileExt",
            default: ""
        },
        fileName: {
            param: "nmxFileName",
            default: ""
        },
        filePath: {
            param: "nmxFilePath",
            default: ""
        },
        builderFilter: {
            param: "nmxFilter",
            default: ""
        }
    };
    function readSetting(key) {
        return new URLSearchParams(location.search).get(SETTINGS[key].param) || SETTINGS[key].default;
    }
    const settings = Object.fromEntries(Object.keys(SETTINGS).map(key => [ key, readSetting(key) ]));
    settings.builderPath = location.pathname;
    document.addEventListener(SETTINGS_EVENT_NAME, event => {
        try {
            Object.assign(settings, JSON.parse(event.detail));
        } catch {}
    });
    function isGraphQLRequest(method, url) {
        if (String(method).toUpperCase() !== "POST" || typeof url !== "string") return false;
        try {
            const parsed = new URL(url, location.href);
            return GRAPHQL_ENDPOINTS.includes(parsed.hostname + parsed.pathname);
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
    const FILE_CONTENTS_SEARCH_ENABLED = false;
    const FILE_STATUS_EVENT_NAME = "nmx-mod-search-file-status";
    const FILE_STATUS_REPLAY_EVENT_NAME = "nmx-mod-search-file-status-replay";
    const FILE_PAGE_SIZE = 80;
    const FILE_MAX_REQUESTS = 50;
    const FILE_MOD_BATCH = 250;
    const NO_MATCH_UID = "0";
    const fileMatchCache = new Map;
    const gameIdCache = new Map;
    let lastFileStatus = null;
    class FileSearchTooBroad extends Error {}
    function publishFileStatus(status) {
        lastFileStatus = status;
        document.dispatchEvent(new CustomEvent(FILE_STATUS_EVENT_NAME, {
            detail: JSON.stringify(status)
        }));
    }
    document.addEventListener(FILE_STATUS_REPLAY_EVENT_NAME, () => {
        if (lastFileStatus) publishFileStatus(lastFileStatus);
    });
    function fileCriteria() {
        if (!FILE_CONTENTS_SEARCH_ENABLED) return null;
        const ext = settings.fileExt.trim().replace(/^[*.]+/, "");
        const name = settings.fileName.replace(/\*/g, "").trim();
        const path = settings.filePath.replace(/\*/g, "").trim();
        if (!ext && !name && !path) return null;
        return {
            ext: ext ? [ ...new Set([ `.${ext}`, `.${ext.toLowerCase()}`, `.${ext.toUpperCase()}` ]) ] : [],
            name: name,
            path: path
        };
    }
    function fileContentFilter(criteria, groups = []) {
        const filter = {
            op: "AND",
            filter: [ ...groups ]
        };
        if (criteria.ext.length) filter.filter.push({
            op: "OR",
            fileExtensionExact: criteria.ext.map(value => ({
                op: "EQUALS",
                value: value
            }))
        });
        if (criteria.name) filter.fileNameWildcard = [ {
            op: "WILDCARD",
            value: criteria.name
        } ];
        if (criteria.path) filter.filePathWildcard = [ {
            op: "WILDCARD",
            value: criteria.path
        } ];
        return filter;
    }
    function uidOf(gameId, modId) {
        return String((BigInt(gameId) << 32n) + BigInt(modId));
    }
    function gameDomainOf(variables) {
        const entries = variables?.filter?.gameDomainName;
        if (Array.isArray(entries) && entries.length === 1 && (entries[0]?.op ?? "EQUALS") === "EQUALS") return entries[0].value;
        const facet = variables?.facets?.gameDomainName;
        return Array.isArray(facet) && facet.length === 1 ? facet[0] : null;
    }
    async function apiQuery(operationName, query, variables) {
        const response = await originalFetch.call(window, AI_TAGS_ENDPOINT, {
            method: "POST",
            credentials: "include",
            headers: {
                "Content-Type": "application/json",
                "X-GraphQL-OperationName": operationName
            },
            body: JSON.stringify({
                query: query,
                operationName: operationName,
                variables: variables
            })
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const result = await response.json();
        if (!result?.data) throw new Error(result?.errors?.[0]?.message ?? "the API returned no data");
        return result.data;
    }
    function gameIdFor(domain) {
        if (!gameIdCache.has(domain)) gameIdCache.set(domain, apiQuery("NmxGameId", "query NmxGameId($domain: String) { game(domainName: $domain) { id } }", {
            domain: domain
        }).then(data => data.game?.id ?? null).catch(() => {
            gameIdCache.delete(domain);
            return null;
        }));
        return gameIdCache.get(domain);
    }
    const FILE_COUNTS_QUERY = `query NmxFileSearchCounts($files: ModFileContentSearchFilter, $facets: ModsFacet, $filter: ModsFilter, $postFilter: ModsFilter) {\n  files: modFileContents(filter: $files, count: 0) {\n    totalCount\n  }\n  mods: mods(facets: $facets, filter: $filter, postFilter: $postFilter, count: 0) {\n    totalCount\n  }\n}`;
    const FILE_ROWS_QUERY = `query NmxFileSearchFiles($filter: ModFileContentSearchFilter) {\n  modFileContents(filter: $filter, count: ${FILE_PAGE_SIZE}, sort: [{gameId: {direction: ASC}}, {modId: {direction: ASC}}]) {\n    nodes {\n      gameId\n      modId\n    }\n  }\n}`;
    const FILE_MODS_QUERY = `query NmxFileSearchMods($facets: ModsFacet, $filter: ModsFilter, $postFilter: ModsFilter, $offset: Int) {\n  mods(facets: $facets, filter: $filter, postFilter: $postFilter, offset: $offset, count: ${FILE_PAGE_SIZE}, sort: [{createdAt: {direction: ASC}}]) {\n    nodes {\n      modId\n      game {\n        id\n      }\n    }\n  }\n}`;
    async function distinctFileMods(filter, budget, found) {
        let cursor = null;
        for (;;) {
            const groups = cursor ? [ {
                op: "OR",
                filter: [ {
                    op: "AND",
                    gameId: [ {
                        op: "EQUALS",
                        value: cursor.gameId
                    } ],
                    modId: [ {
                        op: "GT",
                        value: cursor.modId
                    } ]
                }, {
                    op: "AND",
                    gameId: [ {
                        op: "GT",
                        value: cursor.gameId
                    } ]
                } ]
            } ] : [];
            const data = await budget.query("NmxFileSearchFiles", FILE_ROWS_QUERY, {
                filter: {
                    ...filter,
                    filter: [ ...filter.filter, ...groups ]
                }
            });
            const nodes = data.modFileContents?.nodes ?? [];
            for (const node of nodes) found.add(uidOf(node.gameId, node.modId));
            budget.progress(found.size);
            if (nodes.length < FILE_PAGE_SIZE) return;
            cursor = nodes.at(-1);
        }
    }
    async function filesFirst(criteria, gameId, budget) {
        const found = new Set;
        const groups = gameId == null ? [] : [ {
            op: "AND",
            gameId: [ {
                op: "EQUALS",
                value: Number(gameId)
            } ]
        } ];
        await distinctFileMods(fileContentFilter(criteria, groups), budget, found);
        return found;
    }
    async function modsFirst(criteria, listing, modTotal, budget) {
        const modsByGame = new Map;
        for (let offset = 0; offset < modTotal; offset += FILE_PAGE_SIZE) {
            const data = await budget.query("NmxFileSearchMods", FILE_MODS_QUERY, {
                ...listing,
                offset: offset
            });
            const nodes = data.mods?.nodes ?? [];
            for (const node of nodes) {
                const gameId = node?.game?.id;
                if (gameId == null || node.modId == null) continue;
                if (!modsByGame.has(gameId)) modsByGame.set(gameId, []);
                modsByGame.get(gameId).push(node.modId);
            }
            if (nodes.length < FILE_PAGE_SIZE) break;
        }
        const found = new Set;
        for (const [gameId, modIds] of modsByGame) {
            for (let i = 0; i < modIds.length; i += FILE_MOD_BATCH) {
                const batch = {
                    op: "OR",
                    modId: modIds.slice(i, i + FILE_MOD_BATCH).map(value => ({
                        op: "EQUALS",
                        value: Number(value)
                    }))
                };
                const scope = {
                    op: "AND",
                    gameId: [ {
                        op: "EQUALS",
                        value: Number(gameId)
                    } ]
                };
                await distinctFileMods(fileContentFilter(criteria, [ scope, batch ]), budget, found);
            }
        }
        return found;
    }
    function createBudget() {
        const budget = {
            requests: 0,
            async query(operationName, query, variables) {
                if (budget.requests >= FILE_MAX_REQUESTS) throw new FileSearchTooBroad;
                budget.requests++;
                return apiQuery(operationName, query, variables);
            },
            progress(found) {
                publishFileStatus({
                    state: "searching",
                    requests: budget.requests,
                    found: found
                });
            }
        };
        return budget;
    }
    async function resolveFileMatches(criteria, listing, domain) {
        const budget = createBudget();
        let fileRows = null;
        let modTotal = null;
        try {
            budget.progress(0);
            const gameId = domain ? await gameIdFor(domain) : null;
            const files = fileContentFilter(criteria, gameId == null ? [] : [ {
                op: "AND",
                gameId: [ {
                    op: "EQUALS",
                    value: Number(gameId)
                } ]
            } ]);
            const counts = await budget.query("NmxFileSearchCounts", FILE_COUNTS_QUERY, {
                ...listing,
                files: files
            });
            fileRows = counts.files?.totalCount ?? 0;
            modTotal = counts.mods?.totalCount ?? 0;
            if (fileRows === 0 || modTotal === 0) return {
                state: "done",
                strategy: "none",
                uids: [],
                fileRows: fileRows,
                modTotal: modTotal,
                requests: budget.requests
            };
            const filesCost = Math.ceil(fileRows / FILE_PAGE_SIZE);
            const modsCost = Math.ceil(modTotal / FILE_PAGE_SIZE) + Math.ceil(modTotal / FILE_MOD_BATCH);
            const strategy = modsCost < filesCost ? "mods-first" : "files-first";
            const found = strategy === "mods-first" ? await modsFirst(criteria, listing, modTotal, budget) : await filesFirst(criteria, gameId, budget);
            return {
                state: "done",
                strategy: strategy,
                uids: [ ...found ],
                fileRows: fileRows,
                modTotal: modTotal,
                requests: budget.requests
            };
        } catch (error) {
            return {
                state: error instanceof FileSearchTooBroad ? "too-broad" : "error",
                message: error instanceof FileSearchTooBroad ? undefined : String(error?.message ?? error),
                uids: [],
                fileRows: fileRows,
                modTotal: modTotal,
                requests: budget.requests
            };
        }
    }
    async function fileMatchesFor(criteria, variables) {
        const listing = {
            facets: variables?.facets,
            filter: variables?.filter,
            postFilter: variables?.postFilter
        };
        const domain = gameDomainOf(variables);
        const key = JSON.stringify({
            criteria: criteria,
            domain: domain,
            listing: listing
        });
        if (!fileMatchCache.has(key)) fileMatchCache.set(key, resolveFileMatches(criteria, listing, domain));
        const result = await fileMatchCache.get(key);
        if (result.state === "error") fileMatchCache.delete(key);
        publishFileStatus({
            state: result.state,
            strategy: result.strategy,
            matched: result.uids.length,
            fileRows: result.fileRows,
            modTotal: result.modTotal,
            requests: result.requests,
            message: result.message
        });
        return result;
    }
    function withExtraGroup(variables, group) {
        const filter = variables?.filter ?? {};
        return {
            ...variables,
            filter: {
                ...filter,
                filter: [ ...Array.isArray(filter.filter) ? filter.filter : [], group ]
            }
        };
    }
    function withModRestriction(variables, uids) {
        return withExtraGroup(variables, {
            op: "OR",
            id: (uids.length ? uids : [ NO_MATCH_UID ]).map(value => ({
                op: "EQUALS",
                value: value
            }))
        });
    }
    const LISTING_EVENT_NAME = "nmx-mod-search-listing";
    const LISTING_REPLAY_EVENT_NAME = "nmx-mod-search-listing-replay";
    const BUILDER_VALUE_TYPES = {
        name: "string",
        nameStemmed: "string",
        description: "string",
        primaryImage: "string",
        tag: "string",
        categoryName: "string",
        languageName: "string",
        status: "string",
        author: "string",
        uploader: "string",
        uploaderId: "string",
        modId: "string",
        id: "string",
        gameDomainName: "string",
        gameName: "string",
        gameId: "string",
        createdAt: "string",
        updatedAt: "string",
        downloads: "number",
        endorsements: "number",
        fileSize: "number",
        adultContent: "boolean",
        hasUpdated: "boolean",
        supportsVortex: "boolean",
        directDownloadEnabled: "boolean"
    };
    let lastListingStatus = null;
    function publishListing(status) {
        lastListingStatus = status;
        document.dispatchEvent(new CustomEvent(LISTING_EVENT_NAME, {
            detail: JSON.stringify(status)
        }));
    }
    document.addEventListener(LISTING_REPLAY_EVENT_NAME, () => {
        if (lastListingStatus) publishListing(lastListingStatus);
    });
    function checkBuilderGroup(group) {
        if (!group || typeof group !== "object" || Array.isArray(group)) return "a group isn't an object";
        for (const [key, value] of Object.entries(group)) {
            if (key === "op") {
                if (value !== "AND" && value !== "OR") return `"${value}" isn't AND or OR`;
                continue;
            }
            if (key === "filter") {
                if (!Array.isArray(value)) return "a group's filter isn't a list";
                for (const sub of value) {
                    const problem = checkBuilderGroup(sub);
                    if (problem) return problem;
                }
                continue;
            }
            const type = BUILDER_VALUE_TYPES[key];
            if (!type) return `"${key}" isn't a mod search field`;
            if (!Array.isArray(value) || !value.every(entry => typeof entry?.op === "string" && typeof entry.value === type)) return `"${key}" isn't a list of {op, value}`;
        }
        return null;
    }
    function countBuilderEntries(group) {
        let count = 0;
        for (const [key, value] of Object.entries(group)) if (key === "filter") for (const sub of value) count += countBuilderEntries(sub); else if (key !== "op") count += value.length;
        return count;
    }
    function builderFilterFor() {
        if (!settings.builderFilter || location.pathname !== settings.builderPath) return null;
        let filter;
        try {
            filter = JSON.parse(settings.builderFilter);
        } catch {
            return {
                error: "The filter isn't valid JSON."
            };
        }
        const problem = checkBuilderGroup(filter);
        if (problem) return {
            error: `The filter is malformed: ${problem}.`
        };
        return countBuilderEntries(filter) ? {
            filter: filter
        } : null;
    }
    async function resolveBuilderModIds(group, variables) {
        const resolved = {
            ...group
        };
        if (Array.isArray(resolved.filter)) resolved.filter = await Promise.all(resolved.filter.map(sub => resolveBuilderModIds(sub, variables)));
        if (!resolved.modId || resolved.gameId) return resolved;
        const domain = gameDomainOf(variables);
        const gameId = domain ? await gameIdFor(domain) : null;
        if (gameId == null) throw new Error("Mod ID conditions need a search on a single game.");
        const entries = resolved.modId;
        delete resolved.modId;
        resolved.filter = [ ...resolved.filter ?? [], ...entries.map(entry => ({
            op: "AND",
            gameId: [ {
                op: "EQUALS",
                value: String(gameId)
            } ],
            modId: [ entry ]
        })) ];
        return resolved;
    }
    async function buildListingVariables(variables, builder, criteria) {
        let next = variables;
        if (builder?.error) next = withModRestriction(next, []); else if (builder) {
            try {
                next = withExtraGroup(next, await resolveBuilderModIds(builder.filter, next));
            } catch (error) {
                publishListing({
                    builder: "error",
                    message: String(error?.message ?? error)
                });
                next = withModRestriction(next, []);
            }
        }
        if (criteria) next = withModRestriction(next, (await fileMatchesFor(criteria, next)).uids);
        return next;
    }
    function rewriteRequestBody(text) {
        const unchanged = {
            body: text,
            hasTiles: false
        };
        if (typeof text !== "string") return unchanged;
        let payload;
        try {
            payload = JSON.parse(text);
        } catch {
            return unchanged;
        }
        const hasTiles = typeof payload?.query === "string" && TILE_FRAGMENT_PATTERN.test(payload.query);
        if (payload?.operationName === "ModsListing") {
            const variables = rewriteVariables(payload.variables);
            const builder = builderFilterFor();
            const criteria = fileCriteria();
            publishListing({
                builder: builder ? builder.error ? "error" : "applied" : "off",
                message: builder?.error
            });
            if (builder || criteria) return {
                body: text,
                hasTiles: hasTiles,
                pending: buildListingVariables(variables, builder, criteria).then(next => {
                    payload.variables = next;
                    return JSON.stringify(payload);
                })
            };
            if (FILE_CONTENTS_SEARCH_ENABLED && lastFileStatus?.state !== "off") publishFileStatus({
                state: "off"
            });
            if (variables !== payload.variables) {
                payload.variables = variables;
                return {
                    body: JSON.stringify(payload),
                    hasTiles: hasTiles
                };
            }
        }
        return {
            body: text,
            hasTiles: hasTiles
        };
    }
    function publishTags(entries) {
        if (!entries.length) return;
        document.dispatchEvent(new CustomEvent(TAGS_EVENT_NAME, {
            detail: JSON.stringify(entries)
        }));
    }
    const AI_TAGS_QUERY = `query ${AI_TAGS_OPERATION}(${Object.keys(AI_TAG_NAMES).map(id => `$tag${id}: ModsFilter`).join(", ")}, $count: Int) {\n${Object.keys(AI_TAG_NAMES).map(id => `  tag${id}: mods(count: $count, filter: $tag${id}, viewUserBlockedContent: true, viewUploaderHidden: true) {\n    nodes {\n      uid\n    }\n  }`).join("\n")}\n}`;
    function lookupAiTags(payload) {
        const nodes = payload?.data?.mods?.nodes;
        if (!Array.isArray(nodes)) return;
        const mods = [];
        for (const node of nodes) {
            const domain = node?.game?.domainName;
            if (typeof domain !== "string" || node.modId == null || node.uid == null) continue;
            mods.push({
                key: `${domain}/${node.modId}`,
                uid: String(node.uid)
            });
        }
        if (!mods.length) return;
        const ids = mods.map(mod => ({
            op: "EQUALS",
            value: mod.uid
        }));
        const variables = {
            count: mods.length
        };
        for (const [id, name] of Object.entries(AI_TAG_NAMES)) {
            variables[`tag${id}`] = {
                op: "AND",
                tag: [ {
                    op: "EQUALS",
                    value: name
                } ],
                filter: [ {
                    op: "OR",
                    id: ids
                } ]
            };
        }
        originalFetch.call(window, AI_TAGS_ENDPOINT, {
            method: "POST",
            credentials: "include",
            headers: {
                "Content-Type": "application/json",
                "X-GraphQL-OperationName": AI_TAGS_OPERATION
            },
            body: JSON.stringify({
                query: AI_TAGS_QUERY,
                operationName: AI_TAGS_OPERATION,
                variables: variables
            })
        }).then(response => response.json()).then(result => {
            if (!result?.data) return;
            const tagIdsByUid = new Map;
            for (const id of Object.keys(AI_TAG_NAMES)) {
                for (const node of result.data[`tag${id}`]?.nodes ?? []) {
                    const uid = String(node?.uid);
                    if (!tagIdsByUid.has(uid)) tagIdsByUid.set(uid, []);
                    tagIdsByUid.get(uid).push(id);
                }
            }
            const entries = mods.map(mod => ({
                key: mod.key,
                tagIds: tagIdsByUid.get(mod.uid) ?? []
            }));
            for (const entry of entries) tagsByMod.set(entry.key, entry.tagIds);
            publishTags(entries);
        }).catch(() => {});
    }
    document.addEventListener(TAGS_REPLAY_EVENT_NAME, () => {
        publishTags([ ...tagsByMod ].map(([key, tagIds]) => ({
            key: key,
            tagIds: tagIds
        })));
    });
    const originalFetch = window.fetch;
    window.fetch = function(input, init) {
        const url = typeof input === "string" ? input : input?.url;
        const method = init?.method ?? (input instanceof Request ? input.method : "GET");
        if (!isGraphQLRequest(method, url) || typeof init?.body !== "string") return originalFetch.call(this, input, init);
        const {body: body, hasTiles: hasTiles, pending: pending} = rewriteRequestBody(init.body);
        const send = finalBody => {
            const promise = originalFetch.call(this, input, finalBody === init.body ? init : {
                ...init,
                body: finalBody
            });
            if (hasTiles) promise.then(response => response.clone().json()).then(lookupAiTags).catch(() => {});
            return promise;
        };
        return pending ? pending.then(send) : send(body);
    };
    const originalOpen = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function(method, url, ...rest) {
        this.nmxIsModsListingGraphQL = isGraphQLRequest(method, url);
        this.nmxHasTiles = false;
        if (!this.nmxTagsListenerAttached) {
            this.nmxTagsListenerAttached = true;
            this.addEventListener("readystatechange", () => {
                if (!this.nmxHasTiles || this.readyState !== 4 || this.status !== 200) return;
                try {
                    lookupAiTags(this.responseType === "json" ? this.response : JSON.parse(this.responseText));
                } catch {}
            });
        }
        return originalOpen.apply(this, [ method, url, ...rest ]);
    };
    const originalSend = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.send = function(body) {
        if (!this.nmxIsModsListingGraphQL) return originalSend.call(this, body);
        const rewritten = rewriteRequestBody(body);
        this.nmxHasTiles = rewritten.hasTiles;
        if (rewritten.pending) {
            rewritten.pending.then(finalBody => originalSend.call(this, finalBody));
            return;
        }
        return originalSend.call(this, rewritten.body);
    };
})();
