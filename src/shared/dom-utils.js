function nmxInjectPageScript(path, onLoad) {
    const script = document.createElement("script");
    script.src = browser.runtime.getURL(path);
    script.addEventListener("load", () => {
        script.remove();
        onLoad?.();
    });
    script.addEventListener("error", () => script.remove());
    (document.head || document.documentElement).prepend(script);
}

function nmxWatchPage(callback, {debounceMs: debounceMs = 0, pollMs: pollMs = 0, attributes: attributes = false, ignorePortalChurn: ignorePortalChurn = false} = {}) {
    let debounceTimer;
    const observer = new MutationObserver(mutationList => {
        if (ignorePortalChurn) {
            const portalRoot = document.getElementById("headlessui-portal-root");
            if (portalRoot && mutationList.every(mutation => portalRoot.contains(mutation.target))) return;
        }
        if (debounceMs > 0) {
            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(callback, debounceMs);
        } else {
            callback();
        }
    });
    observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: attributes
    });
    const intervalId = pollMs > 0 ? setInterval(callback, pollMs) : null;
    return {
        stop() {
            observer.disconnect();
            clearTimeout(debounceTimer);
            if (intervalId !== null) clearInterval(intervalId);
        }
    };
}

function nmxSimulateClick(el) {
    const rect = el.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const common = {
        bubbles: true,
        cancelable: true,
        composed: true,
        view: window,
        clientX: x,
        clientY: y,
        button: 0
    };
    const pointer = {
        ...common,
        pointerId: 1,
        pointerType: "mouse",
        isPrimary: true
    };
    el.dispatchEvent(new PointerEvent("pointerdown", pointer));
    el.dispatchEvent(new MouseEvent("mousedown", common));
    if (typeof el.focus === "function") el.focus();
    el.dispatchEvent(new PointerEvent("pointerup", pointer));
    el.dispatchEvent(new MouseEvent("mouseup", common));
    el.dispatchEvent(new MouseEvent("click", common));
}

function nmxCreateSvgIcon(pathData, {svgClass: svgClass, svgStyle: svgStyle, pathStyle: pathStyle} = {}) {
    const svgNs = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNs, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("role", "presentation");
    if (svgClass) svg.setAttribute("class", svgClass);
    if (svgStyle) svg.setAttribute("style", svgStyle);
    const path = document.createElementNS(svgNs, "path");
    path.setAttribute("d", pathData);
    if (pathStyle) path.setAttribute("style", pathStyle);
    svg.appendChild(path);
    return svg;
}

function nmxCreateIconSpan(pathData) {
    const span = document.createElement("span");
    span.className = "flex items-center";
    span.appendChild(nmxCreateSvgIcon(pathData, {
        svgClass: "shrink-0 size-4",
        pathStyle: "fill:currentColor"
    }));
    return span;
}

function nmxHtmlDecode(input) {
    const doc = (new DOMParser).parseFromString(input, "text/html");
    return doc.documentElement.textContent;
}

function nmxSetFieldValue(element, value, {events: events = [ "input", "change" ]} = {}) {
    const prototype = element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const nativeSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
    if (nativeSetter) nativeSetter.call(element, value); else element.value = value;
    for (const type of events) {
        element.dispatchEvent(new Event(type, {
            bubbles: true
        }));
    }
}
