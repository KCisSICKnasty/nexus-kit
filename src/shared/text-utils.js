function nmxEscapeRegExp(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function nmxEscapeHtml(text) {
    return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function nmxTrimTrailingUrlPunctuation(url) {
    const closingToOpening = {
        ")": "(",
        "]": "[",
        "}": "{"
    };
    while (url.length > 0) {
        const last = url.at(-1);
        if (/[.,;:!?'"]/.test(last)) {
            url = url.slice(0, -1);
            continue;
        }
        const opening = closingToOpening[last];
        if (opening && url.split(last).length > url.split(opening).length) {
            url = url.slice(0, -1);
            continue;
        }
        break;
    }
    return url;
}

function nmxToHtmlMessage(text) {
    let html = "";
    let lastIndex = 0;
    for (const match of text.matchAll(/https?:\/\/[^\s<>"]+/g)) {
        const url = nmxTrimTrailingUrlPunctuation(match[0]);
        const escapedUrl = nmxEscapeHtml(url);
        html += `${nmxEscapeHtml(text.slice(lastIndex, match.index))}<a href="${escapedUrl}">${escapedUrl}</a>`;
        lastIndex = match.index + url.length;
    }
    html += nmxEscapeHtml(text.slice(lastIndex));
    return html.replaceAll("\r\n", "\n").replaceAll("\n", "<br>");
}
