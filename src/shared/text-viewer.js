function nmxCreateTextViewer() {
    const classNMX = "nmx-element";
    const classOpen = "nmx-open";
    const classBodyLock = "nmx-text-viewer-locked";
    const idOverlay = "nmx-text-viewer";
    const idBox = "nmx-text-viewer-box";
    const idTitle = "nmx-text-viewer-title";
    const idControls = "nmx-text-viewer-controls";
    const idLanguageSelect = "nmx-text-viewer-lang";
    const idClose = "nmx-text-viewer-close";
    const idContent = "nmx-text-viewer-content";
    const idMarkdown = "nmx-text-viewer-markdown";
    const languages = [ {
        id: "plain",
        label: "Plain text"
    }, {
        id: "ini",
        label: "INI / Config"
    }, {
        id: "json",
        label: "JSON"
    }, {
        id: "yaml",
        label: "YAML"
    }, {
        id: "xml",
        label: "XML / HTML"
    }, {
        id: "log",
        label: "Log"
    }, {
        id: "javascript",
        label: "JavaScript"
    }, {
        id: "python",
        label: "Python"
    }, {
        id: "lua",
        label: "Lua"
    }, {
        id: "csharp",
        label: "C#"
    }, {
        id: "markdown",
        label: "Markdown (rendered)"
    } ];
    const highlightRules = {
        ini: [ {
            type: "comment",
            pattern: ";[^\\n]*|#[^\\n]*"
        }, {
            type: "section",
            pattern: "^[ \\t]*\\[[^\\]\\n]*\\]"
        }, {
            type: "string",
            pattern: "\"(?:\\\\.|[^\"\\\\\\n])*\"|'(?:\\\\.|[^'\\\\\\n])*'"
        }, {
            type: "key",
            pattern: "^[ \\t]*[A-Za-z0-9_.\\-]+(?=[ \\t]*=)"
        }, {
            type: "boolean",
            pattern: "\\b(?:[Tt]rue|TRUE|[Ff]alse|FALSE|[Yy]es|YES|[Nn]o|NO|[Oo]n|ON|[Oo]ff|OFF)\\b"
        }, {
            type: "number",
            pattern: "-?\\b\\d+(?:\\.\\d+)?\\b"
        }, {
            type: "punctuation",
            pattern: "[=\\[\\]]"
        } ],
        json: [ {
            type: "string",
            pattern: '"(?:\\\\.|[^"\\\\\\n])*"'
        }, {
            type: "boolean",
            pattern: "\\btrue\\b|\\bfalse\\b|\\bnull\\b"
        }, {
            type: "number",
            pattern: "-?\\b\\d+(?:\\.\\d+)?(?:[eE][+-]?\\d+)?\\b"
        }, {
            type: "punctuation",
            pattern: "[{}\\[\\],:]"
        } ],
        yaml: [ {
            type: "comment",
            pattern: "#[^\\n]*"
        }, {
            type: "string",
            pattern: "\"(?:\\\\.|[^\"\\\\\\n])*\"|'(?:[^'\\n]|'')*'"
        }, {
            type: "key",
            pattern: "^[ \\t]*-?[ \\t]*[A-Za-z0-9_.\\-]+(?=:)"
        }, {
            type: "boolean",
            pattern: "\\b(?:[Tt]rue|[Ff]alse|[Yy]es|[Nn]o|[Nn]ull)\\b|~"
        }, {
            type: "number",
            pattern: "-?\\b\\d+(?:\\.\\d+)?\\b"
        }, {
            type: "punctuation",
            pattern: "[:\\-\\[\\]{}]"
        } ],
        xml: [ {
            type: "comment",
            pattern: "\x3c!--[\\s\\S]*?--\x3e"
        }, {
            type: "tag",
            pattern: "<[^>]+>"
        }, {
            type: "entity",
            pattern: "&[A-Za-z#0-9]+;"
        } ],
        log: [ {
            type: "number",
            pattern: "\\b\\d{4}-\\d{2}-\\d{2}[ T]\\d{2}:\\d{2}:\\d{2}(?:[.,]\\d+)?\\b"
        }, {
            type: "error",
            pattern: "\\b(?:ERROR|FATAL|CRITICAL)\\b"
        }, {
            type: "warning",
            pattern: "\\b(?:WARN|WARNING)\\b"
        }, {
            type: "info",
            pattern: "\\b(?:INFO|NOTICE)\\b"
        }, {
            type: "debug",
            pattern: "\\b(?:DEBUG|TRACE)\\b"
        } ],
        javascript: [ {
            type: "comment",
            pattern: "//[^\\n]*|/\\*[\\s\\S]*?\\*/"
        }, {
            type: "string",
            pattern: "`(?:\\\\.|[^`\\\\])*`|\"(?:\\\\.|[^\"\\\\\\n])*\"|'(?:\\\\.|[^'\\\\\\n])*'"
        }, {
            type: "keyword",
            pattern: "\\b(?:const|let|var|function|return|if|else|for|while|do|switch|case|break|continue|class|extends|new|typeof|instanceof|in|of|try|catch|finally|throw|async|await|yield|import|export|default|from|this|super|null|undefined|true|false|void|delete)\\b"
        }, {
            type: "number",
            pattern: "\\b0x[0-9a-fA-F]+\\b|\\b\\d+(?:\\.\\d+)?(?:[eE][+-]?\\d+)?\\b"
        }, {
            type: "punctuation",
            pattern: "[{}()\\[\\];,.:?]"
        } ],
        python: [ {
            type: "comment",
            pattern: "#[^\\n]*"
        }, {
            type: "string",
            pattern: "\"\"\"[\\s\\S]*?\"\"\"|'''[\\s\\S]*?'''|\"(?:\\\\.|[^\"\\\\\\n])*\"|'(?:\\\\.|[^'\\\\\\n])*'"
        }, {
            type: "keyword",
            pattern: "\\b(?:def|class|import|from|as|return|if|elif|else|for|while|break|continue|pass|try|except|finally|raise|with|lambda|yield|global|nonlocal|assert|del|in|is|not|and|or|None|True|False|async|await)\\b"
        }, {
            type: "number",
            pattern: "\\b\\d+(?:\\.\\d+)?(?:[eE][+-]?\\d+)?\\b"
        }, {
            type: "punctuation",
            pattern: "[{}()\\[\\]:,.]"
        } ],
        lua: [ {
            type: "comment",
            pattern: "--\\[\\[[\\s\\S]*?\\]\\]|--[^\\n]*"
        }, {
            type: "string",
            pattern: "\\[\\[[\\s\\S]*?\\]\\]|\"(?:\\\\.|[^\"\\\\\\n])*\"|'(?:\\\\.|[^'\\\\\\n])*'"
        }, {
            type: "keyword",
            pattern: "\\b(?:function|local|end|if|then|else|elseif|for|while|do|repeat|until|return|break|nil|true|false|and|or|not|in)\\b"
        }, {
            type: "number",
            pattern: "\\b0x[0-9a-fA-F]+\\b|\\b\\d+(?:\\.\\d+)?\\b"
        }, {
            type: "punctuation",
            pattern: "[{}()\\[\\],.]"
        } ],
        csharp: [ {
            type: "comment",
            pattern: "//[^\\n]*|/\\*[\\s\\S]*?\\*/"
        }, {
            type: "string",
            pattern: '@"(?:[^"]|"")*"|"(?:\\\\.|[^"\\\\\\n])*"'
        }, {
            type: "keyword",
            pattern: "\\b(?:public|private|protected|internal|class|struct|interface|void|static|readonly|const|new|return|if|else|for|foreach|while|do|switch|case|break|continue|try|catch|finally|throw|using|namespace|null|true|false|var|int|string|bool|float|double|long|this|base|override|virtual|async|await)\\b"
        }, {
            type: "number",
            pattern: "\\b0x[0-9a-fA-F]+\\b|\\b\\d+(?:\\.\\d+)?[fFdDmM]?\\b"
        }, {
            type: "punctuation",
            pattern: "[{}()\\[\\];,.]"
        } ]
    };
    const highlightRegexCache = new Map;
    const fenceLanguages = {
        ini: "ini",
        cfg: "ini",
        toml: "ini",
        json: "json",
        jsonc: "json",
        yaml: "yaml",
        yml: "yaml",
        xml: "xml",
        html: "xml",
        log: "log",
        js: "javascript",
        javascript: "javascript",
        ts: "javascript",
        typescript: "javascript",
        py: "python",
        python: "python",
        lua: "lua",
        cs: "csharp",
        csharp: "csharp",
        "c#": "csharp"
    };
    const reFence = /^( {0,3})(`{3,}|~{3,})(.*)$/;
    const reFenceClose = /^ {0,3}(`{3,}|~{3,})\s*$/;
    const reHeading = /^ {0,3}(#{1,6})(?:[ \t]+(.*?))?(?:[ \t]+#+)?[ \t]*$/;
    const reRule = /^ {0,3}(?:(?:\*[ \t]*){3,}|(?:-[ \t]*){3,}|(?:_[ \t]*){3,})$/;
    const reQuote = /^ {0,3}>/;
    const reListItem = /^( {0,3})([-*+]|\d{1,9}[.)])( +|$)(.*)$/;
    const reTableDelimiter = /^ {0,3}\|?[ \t]*:?-+:?[ \t]*(?:\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*$/;
    const reReferenceDefinition = /^ {0,3}\[([^\]]+)\]:[ \t]*(<[^>]*>|\S+)(?:[ \t]+(?:"([^"]*)"|'([^']*)'|\(([^)]*)\)))?[ \t]*$/;
    const reSetextH1 = /^ {0,3}=+[ \t]*$/;
    const reSetextH2 = /^ {0,3}-+[ \t]*$/;
    const reAutolink = /<((?:https?|mailto):[^\s<>]+)>/iy;
    const reBareUrl = /https?:\/\/[^\s<]+/iy;
    const reAsciiPunctuation = /[!-/:-@[-`{-~]/;
    let overlay;
    let titleText;
    let content;
    let code;
    let markdown;
    let languageSelect;
    let rawText = null;
    let language = "plain";
    let token = 0;
    let markdownReferences = new Map;
    function getHighlightRegex(languageId) {
        let regex = highlightRegexCache.get(languageId);
        if (regex) return regex;
        const source = highlightRules[languageId].map((rule, i) => `(?<t${i}>${rule.pattern})`).join("|");
        regex = new RegExp(source, "gm");
        highlightRegexCache.set(languageId, regex);
        return regex;
    }
    function tokenizeHighlight(text, languageId) {
        const rules = highlightRules[languageId];
        const regex = getHighlightRegex(languageId);
        regex.lastIndex = 0;
        const fragment = document.createDocumentFragment();
        let lastIndex = 0;
        let match = regex.exec(text);
        while (match !== null) {
            if (match.index > lastIndex) {
                fragment.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
            }
            const groupName = Object.keys(match.groups).find(key => match.groups[key] !== undefined);
            const span = document.createElement("span");
            span.className = `nmx-tok-${rules[Number(groupName.slice(1))].type}`;
            span.textContent = match[0];
            fragment.appendChild(span);
            lastIndex = match.index + match[0].length;
            if (match[0].length === 0) regex.lastIndex += 1;
            match = regex.exec(text);
        }
        if (lastIndex < text.length) {
            fragment.appendChild(document.createTextNode(text.slice(lastIndex)));
        }
        return fragment;
    }
    function isBlank(line) {
        return /^[ \t]*$/.test(line);
    }
    function leadingSpaces(line) {
        return /^ */.exec(line)[0].length;
    }
    function normalizeLabel(label) {
        return label.trim().replace(/\s+/g, " ").toLowerCase();
    }
    function isFenceOpener(line) {
        const match = reFence.exec(line);
        return !!match && !(match[2][0] === "`" && match[3].includes("`"));
    }
    function interruptsParagraph(line) {
        if (isFenceOpener(line) || reHeading.test(line) || reRule.test(line) || reQuote.test(line)) return true;
        const item = reListItem.exec(line);
        return !!item && item[4].trim() !== "" && (!/\d/.test(item[2]) || Number.parseInt(item[2], 10) === 1);
    }
    function splitTableRow(line) {
        let row = line.trim();
        if (row.startsWith("|")) row = row.slice(1);
        if (row.endsWith("|") && !row.endsWith("\\|")) row = row.slice(0, -1);
        return row.split(/(?<!\\)\|/).map(cell => cell.trim().replace(/\\\|/g, "|"));
    }
    function parseBlocks(lines) {
        const blocks = [];
        let i = 0;
        while (i < lines.length) {
            const line = lines[i];
            if (isBlank(line)) {
                i++;
                continue;
            }
            let match = reFence.exec(line);
            if (match && isFenceOpener(line)) {
                const fence = match[2];
                const indent = match[1].length;
                const body = [];
                i++;
                while (i < lines.length) {
                    const close = reFenceClose.exec(lines[i]);
                    if (close && close[1][0] === fence[0] && close[1].length >= fence.length) {
                        i++;
                        break;
                    }
                    body.push(lines[i].slice(Math.min(indent, leadingSpaces(lines[i]))));
                    i++;
                }
                blocks.push({
                    type: "code",
                    language: match[3].trim().split(/\s+/)[0].toLowerCase(),
                    text: body.join("\n")
                });
                continue;
            }
            if (leadingSpaces(line) >= 4) {
                const body = [];
                while (i < lines.length && (leadingSpaces(lines[i]) >= 4 || isBlank(lines[i]))) {
                    body.push(lines[i].slice(4));
                    i++;
                }
                while (body.length > 0 && isBlank(body[body.length - 1])) body.pop();
                blocks.push({
                    type: "code",
                    language: "",
                    text: body.join("\n")
                });
                continue;
            }
            match = reHeading.exec(line);
            if (match) {
                blocks.push({
                    type: "heading",
                    level: match[1].length,
                    text: match[2] ?? ""
                });
                i++;
                continue;
            }
            if (reRule.test(line)) {
                blocks.push({
                    type: "rule"
                });
                i++;
                continue;
            }
            if (reQuote.test(line)) {
                const inner = [];
                while (i < lines.length && !isBlank(lines[i])) {
                    if (reQuote.test(lines[i])) inner.push(lines[i].replace(/^ {0,3}> ?/, "")); else if (inner.length > 0 && !isBlank(inner[inner.length - 1]) && !interruptsParagraph(lines[i])) inner.push(lines[i]); else break;
                    i++;
                }
                blocks.push({
                    type: "quote",
                    children: parseBlocks(inner)
                });
                continue;
            }
            match = reListItem.exec(line);
            if (match) {
                const ordered = /\d/.test(match[2]);
                const delimiter = match[2].slice(-1);
                const list = {
                    type: "list",
                    ordered: ordered,
                    start: ordered ? Number.parseInt(match[2], 10) : 1,
                    tight: true,
                    items: []
                };
                while (i < lines.length) {
                    const item = reListItem.exec(lines[i]);
                    if (!item || /\d/.test(item[2]) !== ordered || item[2].slice(-1) !== delimiter) break;
                    const spaces = item[3].length;
                    const markerSpaces = spaces >= 1 && spaces <= 4 ? spaces : 1;
                    const contentIndent = item[1].length + item[2].length + markerSpaces;
                    const itemLines = [ spaces > 4 ? " ".repeat(spaces - 1) + item[4] : item[4] ];
                    i++;
                    while (i < lines.length) {
                        const next = lines[i];
                        if (isBlank(next)) {
                            let j = i;
                            while (j < lines.length && isBlank(lines[j])) j++;
                            if (j < lines.length && leadingSpaces(lines[j]) >= contentIndent) {
                                while (i < j) {
                                    itemLines.push("");
                                    i++;
                                }
                                continue;
                            }
                            break;
                        }
                        if (leadingSpaces(next) >= contentIndent) {
                            itemLines.push(next.slice(contentIndent));
                            i++;
                            continue;
                        }
                        if (reListItem.test(next) || interruptsParagraph(next)) break;
                        if (!isBlank(itemLines[itemLines.length - 1])) {
                            itemLines.push(next.trim());
                            i++;
                            continue;
                        }
                        break;
                    }
                    const children = parseBlocks(itemLines);
                    if (children.length > 1 && itemLines.some(isBlank)) list.tight = false;
                    let checked = null;
                    const first = children[0];
                    const task = first?.type === "paragraph" ? /^\[([ xX])\][ \t]+/.exec(first.text) : null;
                    if (task) {
                        checked = task[1] !== " ";
                        first.text = first.text.slice(task[0].length);
                    }
                    list.items.push({
                        checked: checked,
                        children: children
                    });
                    let j = i;
                    while (j < lines.length && isBlank(lines[j])) j++;
                    if (j === i) continue;
                    const sibling = j < lines.length ? reListItem.exec(lines[j]) : null;
                    if (!sibling || /\d/.test(sibling[2]) !== ordered || sibling[2].slice(-1) !== delimiter) break;
                    list.tight = false;
                    i = j;
                }
                blocks.push(list);
                continue;
            }
            if (line.includes("|") && i + 1 < lines.length && lines[i + 1].includes("|") && reTableDelimiter.test(lines[i + 1])) {
                const header = splitTableRow(line);
                const alignment = splitTableRow(lines[i + 1]).map(cell => {
                    if (cell.startsWith(":") && cell.endsWith(":")) return "center";
                    if (cell.endsWith(":")) return "right";
                    if (cell.startsWith(":")) return "left";
                    return "";
                });
                if (header.length === alignment.length) {
                    i += 2;
                    const rows = [];
                    while (i < lines.length && !isBlank(lines[i]) && lines[i].includes("|") && !interruptsParagraph(lines[i])) {
                        rows.push(splitTableRow(lines[i]));
                        i++;
                    }
                    blocks.push({
                        type: "table",
                        header: header,
                        alignment: alignment,
                        rows: rows
                    });
                    continue;
                }
            }
            match = reReferenceDefinition.exec(line);
            if (match) {
                const label = normalizeLabel(match[1]);
                if (!markdownReferences.has(label)) {
                    markdownReferences.set(label, {
                        url: match[2].replace(/^<|>$/g, ""),
                        title: match[3] ?? match[4] ?? match[5] ?? ""
                    });
                }
                i++;
                continue;
            }
            const paragraph = [ line.replace(/^[ \t]+/, "") ];
            i++;
            let setextLevel = 0;
            while (i < lines.length) {
                const next = lines[i];
                if (isBlank(next)) break;
                if (reSetextH1.test(next)) setextLevel = 1; else if (reSetextH2.test(next)) setextLevel = 2;
                if (setextLevel) {
                    i++;
                    break;
                }
                if (interruptsParagraph(next)) break;
                paragraph.push(next.replace(/^[ \t]+/, ""));
                i++;
            }
            blocks.push(setextLevel ? {
                type: "heading",
                level: setextLevel,
                text: paragraph.join("\n")
            } : {
                type: "paragraph",
                text: paragraph.join("\n")
            });
        }
        return blocks;
    }
    function safeUrl(url) {
        try {
            const parsed = new URL(url.trim());
            return [ "http:", "https:", "mailto:" ].includes(parsed.protocol) ? parsed.href : null;
        } catch {
            return null;
        }
    }
    function appendLink(parent, url, title, renderLabel) {
        const href = safeUrl(url);
        const element = document.createElement(href ? "a" : "span");
        if (href) {
            element.href = href;
            element.target = "_blank";
            element.rel = "noopener noreferrer";
        }
        element.title = title || url;
        renderLabel(element);
        parent.appendChild(element);
    }
    function trimBareUrl(url) {
        let trimmed = url.replace(/[.,;:!?'"*_~]+$/, "");
        while (trimmed.endsWith(")") && (trimmed.match(/\(/g)?.length ?? 0) < (trimmed.match(/\)/g)?.length ?? 0)) {
            trimmed = trimmed.slice(0, -1).replace(/[.,;:!?'"*_~]+$/, "");
        }
        return trimmed;
    }
    function runLength(text, index, char) {
        let end = index;
        while (text[end] === char) end++;
        return end - index;
    }
    function matchLink(text, index) {
        let depth = 0;
        let close = -1;
        for (let i = index; i < text.length; i++) {
            const char = text[i];
            if (char === "\\") {
                i++;
            } else if (char === "`") {
                const ticks = runLength(text, i, "`");
                const end = text.indexOf("`".repeat(ticks), i + ticks);
                if (end !== -1) i = end + ticks - 1;
            } else if (char === "[") {
                depth++;
            } else if (char === "]" && --depth === 0) {
                close = i;
                break;
            }
        }
        if (close === -1) return null;
        const label = text.slice(index + 1, close);
        if (text[close + 1] === "(") {
            let i = close + 2;
            while (text[i] === " " || text[i] === "\n") i++;
            let url = "";
            if (text[i] === "<") {
                const end = text.indexOf(">", i);
                if (end === -1) return null;
                url = text.slice(i + 1, end);
                i = end + 1;
            } else {
                let parens = 0;
                const start = i;
                while (i < text.length && !/\s/.test(text[i])) {
                    if (text[i] === "\\") i++; else if (text[i] === "(") parens++; else if (text[i] === ")" && parens-- === 0) break;
                    i++;
                }
                url = text.slice(start, i);
            }
            while (text[i] === " " || text[i] === "\n") i++;
            let title = "";
            const quote = text[i];
            if (quote === '"' || quote === "'" || quote === "(") {
                const end = text.indexOf(quote === "(" ? ")" : quote, i + 1);
                if (end === -1) return null;
                title = text.slice(i + 1, end);
                i = end + 1;
                while (text[i] === " " || text[i] === "\n") i++;
            }
            if (text[i] !== ")") return null;
            return {
                label: label,
                url: url,
                title: title,
                end: i + 1
            };
        }
        let end = close + 1;
        let reference = label;
        if (text[close + 1] === "[") {
            const refClose = text.indexOf("]", close + 2);
            if (refClose !== -1) {
                if (refClose > close + 2) reference = text.slice(close + 2, refClose);
                end = refClose + 1;
            }
        }
        const definition = markdownReferences.get(normalizeLabel(reference));
        if (!definition) return null;
        return {
            label: label,
            url: definition.url,
            title: definition.title,
            end: end
        };
    }
    function matchEmphasis(text, index) {
        const char = text[index];
        const run = runLength(text, index, char);
        const after = text[index + run];
        if (after === undefined || /\s/.test(after)) return null;
        if (char === "_" && /[\p{L}\p{N}]/u.test(text[index - 1] ?? "")) return null;
        let widths = [ 1 ];
        if (char === "~") widths = run >= 2 ? [ 2 ] : []; else if (run >= 2) widths = [ 2, 1 ];
        for (const width of widths) {
            let j = index + width;
            while (j < text.length) {
                if (text[j] === "\\") {
                    j += 2;
                    continue;
                }
                if (text[j] !== char) {
                    j++;
                    continue;
                }
                const closeRun = runLength(text, j, char);
                const closeEnd = j + closeRun;
                const close = closeEnd - width;
                const usable = closeRun >= width && close > index + width && !/\s/.test(text[j - 1]) && !(char === "_" && /[\p{L}\p{N}]/u.test(text[closeEnd] ?? ""));
                if (usable) {
                    let element = "em";
                    if (width === 2) element = char === "~" ? "del" : "strong";
                    return {
                        element: element,
                        inner: text.slice(index + width, close),
                        end: close + width
                    };
                }
                j = closeEnd;
            }
        }
        return null;
    }
    function renderInline(text, parent) {
        let buffer = "";
        const flush = () => {
            if (buffer) parent.appendChild(document.createTextNode(buffer));
            buffer = "";
        };
        const appendElement = (tag, inner) => {
            flush();
            const element = document.createElement(tag);
            renderInline(inner, element);
            parent.appendChild(element);
        };
        let i = 0;
        while (i < text.length) {
            const char = text[i];
            if (char === "\\") {
                const next = text[i + 1];
                if (next === "\n") {
                    flush();
                    parent.appendChild(document.createElement("br"));
                    i += 2;
                    continue;
                }
                if (next !== undefined && reAsciiPunctuation.test(next)) {
                    buffer += next;
                    i += 2;
                    continue;
                }
            }
            if (char === "\n") {
                const hard = / {2,}$/.test(buffer);
                buffer = buffer.replace(/ +$/, "");
                if (hard) {
                    flush();
                    parent.appendChild(document.createElement("br"));
                } else {
                    buffer += "\n";
                }
                i++;
                continue;
            }
            if (char === "`") {
                const ticks = runLength(text, i, "`");
                let end = text.indexOf("`".repeat(ticks), i + ticks);
                while (end !== -1 && text[end + ticks] === "`") end = text.indexOf("`".repeat(ticks), runLength(text, end, "`") + end);
                if (end === -1) {
                    buffer += "`".repeat(ticks);
                    i += ticks;
                    continue;
                }
                let inner = text.slice(i + ticks, end).replace(/\n/g, " ");
                if (/^ .*[^ ].* $/.test(inner)) inner = inner.slice(1, -1);
                flush();
                const element = document.createElement("code");
                element.textContent = inner;
                parent.appendChild(element);
                i = end + ticks;
                continue;
            }
            if (char === "<") {
                reAutolink.lastIndex = i;
                const match = reAutolink.exec(text);
                if (match) {
                    flush();
                    appendLink(parent, match[1], "", element => {
                        element.textContent = match[1];
                    });
                    i += match[0].length;
                    continue;
                }
            }
            if (char === "!" && text[i + 1] === "[") {
                const link = matchLink(text, i + 1);
                if (link) {
                    flush();
                    appendLink(parent, link.url, link.title, element => {
                        element.className = "nmx-md-image";
                        element.textContent = `Image: ${link.label || link.url}`;
                    });
                    i = link.end;
                    continue;
                }
            }
            if (char === "[") {
                const link = matchLink(text, i);
                if (link) {
                    flush();
                    appendLink(parent, link.url, link.title, element => renderInline(link.label, element));
                    i = link.end;
                    continue;
                }
            }
            if (char === "*" || char === "_" || char === "~") {
                const emphasis = matchEmphasis(text, i);
                if (emphasis) {
                    appendElement(emphasis.element, emphasis.inner);
                    i = emphasis.end;
                    continue;
                }
                const run = runLength(text, i, char);
                buffer += char.repeat(run);
                i += run;
                continue;
            }
            if ((char === "h" || char === "H") && !/[\p{L}\p{N}]/u.test(text[i - 1] ?? "")) {
                reBareUrl.lastIndex = i;
                const match = reBareUrl.exec(text);
                if (match) {
                    const url = trimBareUrl(match[0]);
                    flush();
                    appendLink(parent, url, "", element => {
                        element.textContent = url;
                    });
                    i += url.length;
                    continue;
                }
            }
            buffer += char;
            i++;
        }
        flush();
    }
    function renderBlocks(blocks, parent, tight = false) {
        for (const block of blocks) {
            if (block.type === "heading") {
                const element = document.createElement(`h${block.level}`);
                renderInline(block.text, element);
                parent.appendChild(element);
            } else if (block.type === "paragraph") {
                if (tight) {
                    renderInline(block.text, parent);
                } else {
                    const element = document.createElement("p");
                    renderInline(block.text, element);
                    parent.appendChild(element);
                }
            } else if (block.type === "code") {
                const pre = document.createElement("pre");
                const element = document.createElement("code");
                const highlightId = fenceLanguages[block.language];
                if (highlightId) element.appendChild(tokenizeHighlight(block.text, highlightId)); else element.textContent = block.text;
                pre.appendChild(element);
                parent.appendChild(pre);
            } else if (block.type === "rule") {
                parent.appendChild(document.createElement("hr"));
            } else if (block.type === "quote") {
                const element = document.createElement("blockquote");
                renderBlocks(block.children, element);
                parent.appendChild(element);
            } else if (block.type === "list") {
                const element = document.createElement(block.ordered ? "ol" : "ul");
                if (block.ordered && block.start !== 1) element.start = block.start;
                for (const item of block.items) {
                    const li = document.createElement("li");
                    if (item.checked !== null) {
                        li.className = "nmx-md-task";
                        const checkbox = document.createElement("input");
                        checkbox.type = "checkbox";
                        checkbox.checked = item.checked;
                        checkbox.disabled = true;
                        li.appendChild(checkbox);
                    }
                    renderBlocks(item.children, li, block.tight);
                    element.appendChild(li);
                }
                parent.appendChild(element);
            } else if (block.type === "table") {
                const wrapper = document.createElement("div");
                wrapper.className = "nmx-md-table";
                const table = document.createElement("table");
                const appendRow = (section, cells, cellTag) => {
                    const tr = document.createElement("tr");
                    block.alignment.forEach((align, column) => {
                        const cell = document.createElement(cellTag);
                        if (align) cell.style.textAlign = align;
                        renderInline(cells[column] ?? "", cell);
                        tr.appendChild(cell);
                    });
                    section.appendChild(tr);
                };
                const head = document.createElement("thead");
                appendRow(head, block.header, "th");
                table.appendChild(head);
                if (block.rows.length > 0) {
                    const body = document.createElement("tbody");
                    for (const row of block.rows) appendRow(body, row, "td");
                    table.appendChild(body);
                }
                wrapper.appendChild(table);
                parent.appendChild(wrapper);
            }
        }
    }
    function renderMarkdown(text) {
        const lines = text.replace(/\r\n?/g, "\n").split("\n").map(line => line.replace(/^\t+/, tabs => "    ".repeat(tabs.length)));
        markdownReferences = new Map;
        const fragment = document.createDocumentFragment();
        renderBlocks(parseBlocks(lines), fragment);
        markdownReferences = new Map;
        return fragment;
    }
    function ensureOverlay() {
        if (overlay) return;
        overlay = document.createElement("div");
        overlay.id = idOverlay;
        overlay.classList.add(classNMX);
        const box = document.createElement("div");
        box.id = idBox;
        const title = document.createElement("div");
        title.id = idTitle;
        titleText = document.createElement("span");
        const controls = document.createElement("div");
        controls.id = idControls;
        languageSelect = document.createElement("select");
        languageSelect.id = idLanguageSelect;
        languages.forEach(({id: id, label: label}) => {
            const option = document.createElement("option");
            option.value = id;
            option.textContent = label;
            languageSelect.appendChild(option);
        });
        languageSelect.value = language;
        languageSelect.addEventListener("change", () => {
            language = languageSelect.value;
            renderContent();
        });
        const closeButton = document.createElement("span");
        closeButton.id = idClose;
        closeButton.textContent = "×";
        closeButton.addEventListener("click", close);
        controls.appendChild(languageSelect);
        controls.appendChild(closeButton);
        title.appendChild(titleText);
        title.appendChild(controls);
        content = document.createElement("pre");
        content.id = idContent;
        code = document.createElement("code");
        content.appendChild(code);
        markdown = document.createElement("div");
        markdown.id = idMarkdown;
        markdown.hidden = true;
        box.appendChild(title);
        box.appendChild(content);
        box.appendChild(markdown);
        overlay.appendChild(box);
        overlay.addEventListener("click", e => {
            if (e.target === overlay) close();
        });
        document.addEventListener("keydown", onKeyDown);
        document.documentElement.appendChild(overlay);
    }
    function showMessage(message) {
        markdown.hidden = true;
        markdown.replaceChildren();
        content.hidden = false;
        code.textContent = message;
    }
    function renderContent() {
        if (rawText === null) return;
        const showMarkdown = language === "markdown";
        content.hidden = showMarkdown;
        markdown.hidden = !showMarkdown;
        if (showMarkdown) {
            code.replaceChildren();
            markdown.replaceChildren(renderMarkdown(rawText));
            markdown.scrollTop = 0;
        } else {
            markdown.replaceChildren();
            if (highlightRules[language]) code.replaceChildren(tokenizeHighlight(rawText, language)); else code.textContent = rawText;
        }
    }
    async function open(url, filename) {
        ensureOverlay();
        overlay.classList.add(classOpen);
        document.body.classList.add(classBodyLock);
        titleText.textContent = filename ?? "";
        rawText = null;
        showMessage("Loading…");
        const openToken = ++token;
        try {
            const response = await fetch(url);
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const text = await response.text();
            if (openToken !== token) return;
            rawText = text;
            renderContent();
        } catch (error) {
            if (openToken !== token) return;
            showMessage(`Failed to load file: ${error.message}`);
        }
    }
    function close() {
        if (!isOpen()) return;
        overlay.classList.remove(classOpen);
        document.body.classList.remove(classBodyLock);
        token++;
    }
    function isOpen() {
        return !!overlay?.classList.contains(classOpen);
    }
    function destroy() {
        document.removeEventListener("keydown", onKeyDown);
        document.body.classList.remove(classBodyLock);
        token++;
        overlay?.remove();
        overlay = undefined;
        titleText = undefined;
        content = undefined;
        code = undefined;
        markdown = undefined;
        languageSelect = undefined;
        rawText = null;
        language = "plain";
    }
    function onKeyDown(e) {
        if (isOpen() && e.key === "Escape") close();
    }
    return {
        open: open,
        close: close,
        isOpen: isOpen,
        destroy: destroy
    };
}
