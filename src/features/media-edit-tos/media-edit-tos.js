(() => {
    nmxRegisterToggle("optToggleMediaTermsAutoAgree", {
        onEnable: injectJS,
        onDisable: removeJS
    });
    function injectJS() {
        const terms = document.querySelector('input[id$="-terms"]');
        if (terms && !terms.checked) terms.click();
    }
    function removeJS() {
        const terms = document.querySelector('input[id$="-terms"]');
        if (terms?.checked) terms.click();
    }
})();
