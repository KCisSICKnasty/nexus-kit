(() => {
    const CORRECT_PAGE_EVENT_NAME = "nmx-comment-page-correction";
    document.addEventListener(CORRECT_PAGE_EVENT_NAME, event => {
        if (typeof window.RH_CommentContainer?.Send !== "function") return;
        window.RH_CommentContainer.Send("page", event.detail);
    });
})();
