(function() {
  try {
    var supported = ['ar', 'en', 'zh', 'hi', 'es', 'fr', 'bn', 'ru', 'pt', 'ur'];
    var lang = null;
    // FP-9.2: precedence must match lib/stores/language-store.ts — cookie first
    // (it is the same source the server rendered from, so first paint agrees
    // with SSR), then localStorage, then navigator.language, then 'ar'.
    var cookie = document.cookie.match(/(?:^|;\s*)bayan_language=([^;]*)/);
    if (cookie && cookie[1] && supported.indexOf(cookie[1]) >= 0) {
      lang = cookie[1];
    } else {
      var stored = localStorage.getItem('bayan_language');
      if (stored && supported.indexOf(stored) >= 0) {
        lang = stored;
      } else if (navigator.language) {
        var nav = String(navigator.language).toLowerCase().split('-')[0];
        if (supported.indexOf(nav) >= 0) {
          lang = nav;
        }
      }
    }
    lang = lang || 'ar';
    var rtlLangs = ['ar', 'ur'];
    document.documentElement.dir = rtlLangs.indexOf(lang) >= 0 ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  } catch {}
  try {
    if (localStorage.getItem('bayan_reduced_motion') === '1') {
      document.documentElement.setAttribute('data-reduced-motion', 'true');
    }
  } catch {}
})()