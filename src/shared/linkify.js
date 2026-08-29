const CLOSING_TO_OPENING_BRACKET = {
    ")": "(",
    "]": "[",
    "}": "{"
};

function nmxTrimTrailingUrlPunctuation(url) {
    while (url.length > 0) {
        const last = url.at(-1);
        if (/[.,;:!?'"]/.test(last)) {
            url = url.slice(0, -1);
            continue;
        }
        const opening = CLOSING_TO_OPENING_BRACKET[last];
        if (opening && url.split(last).length > url.split(opening).length) {
            url = url.slice(0, -1);
            continue;
        }
        break;
    }
    return url;
}
