(() => {
    const tweaksClass = "file-tweaks";
    const copyIdBtnClass = "nmx-copy-file-id-btn";
    let tabObserver;
    const SVG_NS = "http://www.w3.org/2000/svg";
    const pathCopy = "M19,21H8V7H19M19,5H8A2,2 0 0,0 6,7V21A2,2 0 0,0 8,23H19A2,2 0 0,0 21,21V7A2,2 0 0,0 19,5M16,1H4A2,2 0 0,0 2,3V17H4V3H16V1Z";
    const pathCopied = "M21,7L9,19L3.5,13.5L4.91,12.09L9,16.17L19.59,5.59L21,7Z";
    function createIconSpan(pathData) {
        const span = document.createElement("span");
        span.className = "flex items-center";
        const svg = document.createElementNS(SVG_NS, "svg");
        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("role", "presentation");
        svg.setAttribute("class", "shrink-0 size-4");
        const path = document.createElementNS(SVG_NS, "path");
        path.setAttribute("d", pathData);
        path.setAttribute("style", "fill:currentColor");
        svg.appendChild(path);
        span.appendChild(svg);
        return span;
    }
    nmxRegisterToggle("optToggleFilesTabTweaks", {
        cssFiles: [ "src/features/files-tab-tweaks/files-tab-tweaks.css" ],
        onEnable: injectJS,
        onDisable: removeJS
    });
    function injectJS() {
        document.querySelectorAll(`.${tweaksClass}`).forEach(e => {
            e.remove();
        });
        nmxCloseContentPreviewModal();
        document.addEventListener("click", interceptPreviewClick, true);
        if (document.getElementById("mod_files")) checkTabContent();
        observerStart();
    }
    function removeJS() {
        observerStop();
        document.removeEventListener("click", interceptPreviewClick, true);
        nmxCloseContentPreviewModal();
        document.querySelectorAll(`.${tweaksClass}`).forEach(e => {
            e.remove();
        });
    }
    function observerStart() {
        observerStop();
        const targetNodeTab = document.querySelector("div.tabcontent");
        if (!targetNodeTab) return;
        window.addEventListener("unload", observerStop);
        tabObserver = new MutationObserver(callbackTab);
        tabObserver.observe(targetNodeTab, {
            attributes: false,
            childList: true,
            subtree: false
        });
    }
    function observerStop() {
        window.removeEventListener("unload", observerStop);
        if (tabObserver) {
            tabObserver.disconnect();
            tabObserver = null;
        }
    }
    function callbackTab(mutationList, _observer) {
        for (const mutation of mutationList) {
            if (mutation.type !== "childList") continue;
            if (mutation.addedNodes.length !== 0) {
                for (const node of mutation.addedNodes) {
                    if (node.nodeType !== Node.ELEMENT_NODE) continue;
                    if (node.id !== "mod_files") continue;
                    checkTabContent();
                    return;
                }
            }
        }
    }
    function checkTabContent() {
        const files_container = document.getElementById("mod_files");
        if (files_container === null) return;
        addFileNames(files_container);
        addFileIdButtons(files_container);
        addArchiveButton();
    }
    function addFileNames(files_container) {
        files_container.querySelectorAll(".add-to-upload-queue").forEach(e => {
            const fileTitle = files_container.querySelector(`dt[data-id="${e.dataset.id}"] > div > p`);
            const span = document.createElement("span");
            span.className = tweaksClass;
            span.innerText = e.dataset.uri;
            fileTitle.parentNode.parentNode.insertBefore(span, fileTitle.parentNode.parentNode.firstChild);
        });
    }
    function addFileIdButtons(files_container) {
        files_container.querySelectorAll(".inline-flex.actions").forEach(actions => {
            const fileId = actions.closest("dd[data-id]")?.dataset.id;
            if (!fileId) return;
            const span = document.createElement("span");
            span.className = tweaksClass;
            const idText = document.createElement("span");
            idText.className = "nmx-file-id-text";
            idText.innerText = `File ID: ${fileId}`;
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = copyIdBtnClass;
            btn.title = `Copy file ID (${fileId})`;
            btn.dataset.fileId = fileId;
            btn.replaceChildren(createIconSpan(pathCopy));
            btn.addEventListener("click", copyFileId);
            span.append(idText, btn);
            actions.append(span);
        });
    }
    function copyFileId() {
        if (this.classList.contains("disabled")) return;
        const fileId = this.dataset.fileId;
        navigator.clipboard.writeText(fileId).then(() => {
            this.classList.add("disabled");
            this.replaceChildren(createIconSpan(pathCopied));
            setTimeout(() => {
                this.replaceChildren(createIconSpan(pathCopy));
                this.classList.remove("disabled");
            }, 1500);
        }).catch(error => {
            console.error(error.message);
            this.classList.add("disabled", "nmx-copy-failed");
            setTimeout(() => {
                this.classList.remove("disabled", "nmx-copy-failed");
            }, 1500);
        });
    }
    function addArchiveButton() {
        const files_footer = document.getElementById("files-tab-footer");
        if (!files_footer) return;
        if (files_footer.querySelector("& > a")) return;
        const span = document.createElement("span");
        span.className = "flex-label";
        span.innerText = "File archive";
        const a = document.createElement("a");
        a.className = `${tweaksClass} btn inline-flex`;
        a.href = `${document.querySelector('meta[property="og:url"]').content}?tab=files&category=archived`;
        a.appendChild(span);
        files_footer.insertBefore(a, files_footer.firstChild);
    }
    const FILE_METADATA_BASE = "https://file-metadata.nexusmods.com/file/nexus-files-s3-meta";
    function interceptPreviewClick(event) {
        const btn = event.target.closest(".btn-ajax-content-preview, .btn-ajax-manifest");
        if (!btn) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        nmxOpenContentPreviewModal(getPreviewURL(btn));
    }
    function getPreviewURL(btn) {
        if (btn.classList.contains("btn-ajax-manifest")) {
            return btn.dataset.manifestUri;
        }
        const {gid: gid, mid: mid, url: url} = btn.dataset;
        return `${FILE_METADATA_BASE}/${gid}/${mid}/${encodeURIComponent(url)}.json`;
    }
})();
