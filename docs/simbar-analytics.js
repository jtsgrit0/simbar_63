(() => {
  "use strict";
  const id = "G-34MMKGC3C4";
  const key = "simbar.analytics.consent.v1";
  const rootPath = "/simbar_63/";
  const rootUrl = "https://jtsgrit0.github.io" + rootPath;
  if (location.protocol !== "https:" || location.hostname !== "jtsgrit0.github.io" ||
      ![rootPath, rootPath + "index.html"].includes(location.pathname) ||
      window.simbarAnalyticsRedirecting) return;
  if (window.self !== window.top) {
    try { if (window.frameElement?.id !== "simbar-landscape-frame" ||
      window.parent.location.origin !== location.origin) return; } catch (_) { return; }
  }
  const shell = document.getElementById("game-shell");
  if (!shell) return;
  const ko = {"title":"\uc120\ud0dd\uc801 \ubc29\ubb38 \ubd84\uc11d","notice":"Google Analytics\ub85c \ubc29\ubb38 \ubc0f \uacf5\uc5f0 \uc2dc\uc791 \ud1b5\uacc4\ub97c \uce21\uc815\ud569\ub2c8\ub2e4. \uac70\ubd80\ud574\ub3c4 \uac8c\uc784\uc740 \uadf8\ub300\ub85c \uc774\uc6a9\ud560 \uc218 \uc788\uc2b5\ub2c8\ub2e4.","accept":"\ub3d9\uc758","reject":"\uac70\ubd80","prefs":"\ubd84\uc11d \uc124\uc815","privacy":"\uac1c\uc778\uc815\ubcf4 \uc548\ub0b4"};
  const disabled = "ga-disable-" + id;
  let choice = null, started = false, viewed = false, g = null;
  try { choice = localStorage.getItem(key); } catch (_) {}
  if (!["yes", "no"].includes(choice)) choice = null;
  const prefs = document.createElement("button");
  prefs.type = "button"; prefs.id = "simbar-analytics-settings";
  prefs.textContent = ko.prefs + " / Analytics";
  prefs.setAttribute("aria-expanded", "false");
  const box = document.createElement("section");
  box.id = "simbar-analytics-choice";
  box.setAttribute("aria-label", "Optional analytics");
  box.innerHTML = '<strong></strong><p></p><div class="simbar-analytics-actions"><button type="button" data-choice="yes"></button><button type="button" data-choice="no"></button><a href="privacy-analytics.html" target="_blank" rel="noopener noreferrer"></a></div>';
  box.querySelector("strong").textContent = ko.title + " / Optional analytics";
  box.querySelector("p").textContent = ko.notice + " Optional Google Analytics measures visits and show starts. Declining does not affect play.";
  box.querySelector('[data-choice="yes"]').textContent = ko.accept + " / Allow";
  box.querySelector('[data-choice="no"]').textContent = ko.reject + " / Decline";
  box.querySelector("a").textContent = ko.privacy + " / Privacy";
  const css = document.createElement("style");
  css.textContent = `
    #simbar-analytics-settings{position:absolute;z-index:1200;left:8px;top:8px;min-height:30px;padding:4px 8px;font:12px system-ui,sans-serif;background:#161c20e8;color:#f5f2e9;border:1px solid #626b70;border-radius:5px}
    #simbar-analytics-choice{position:absolute;z-index:1201;left:50%;bottom:9px;transform:translateX(-50%);box-sizing:border-box;width:min(530px,calc(100% - 20px));padding:12px 14px;background:#161c20f5;color:#f5f2e9;border:1px solid #626b70;border-radius:8px;font:13px/1.4 system-ui,sans-serif;box-shadow:0 3px 16px #0008}
    #simbar-analytics-choice p{margin:5px 0 8px}
    .simbar-analytics-actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
    #simbar-analytics-choice button{font:inherit;min-height:36px;padding:5px 12px}
    #simbar-analytics-choice a{color:#f0cf91;text-decoration:underline}
    @media(max-height:400px){#simbar-analytics-choice{font-size:11px;padding:7px 10px;bottom:5px}#simbar-analytics-choice p{margin:3px 0}#simbar-analytics-choice button{min-height:32px}}
  `;
  document.head.append(css);
  shell.append(prefs, box);
  let open = choice === null;
  function refresh() {
    const menu = !g || g.phase === "lobby";
    prefs.hidden = !menu;
    box.hidden = !(menu && open);
    prefs.setAttribute("aria-expanded", String(menu && open));
  }
  function safeLocation() {
    const url = new URL(rootUrl);
    const allowed = {
      utm_source: ["sticker", "instagram", "threads", "reddit", "itch", "itch.io", "youtube", "tiktok", "facebook", "webgempick"],
      utm_medium: ["qr", "social", "referral", "organic"],
      utm_campaign: ["simbar", "simbar_launch", "demo"]
    };
    const current = new URL(location.href);
    for (const name of Object.keys(allowed)) {
      const value = current.searchParams.get(name);
      if (allowed[name].includes(value)) url.searchParams.set(name, value);
    }
    return url.href;
  }
  function safeReferrer() {
    try {
      const raw = window.self === window.top ? document.referrer : window.parent.document.referrer;
      const ref = new URL(raw);
      return /^https?:$/.test(ref.protocol) && ref.origin !== location.origin ? ref.origin + "/" : "";
    } catch (_) { return ""; }
  }
  function tag() { window.dataLayer.push(arguments); }
  function send(name) {
    if (choice !== "yes" || !started || window[disabled]) return;
    tag("event", name, {send_to:id, page_location:safeLocation(), page_referrer:safeReferrer(), page_title:"SIMBAR"});
  }
  function clearCookies() {
    try {
      for (const entry of document.cookie.split(";")) {
        const name = entry.split("=")[0].trim();
        if (!/^simbar_(?:ga|_ga)(?:_|$)/.test(name)) continue;
        document.cookie = name + "=; Max-Age=0; path=" + rootPath + "; Secure; SameSite=Lax";
      }
    } catch (_) {}
  }
  function enable() {
    if (choice !== "yes") return;
    window[disabled] = false;
    if (!started) {
      started = true;
      window.dataLayer = window.dataLayer || [];
      window.gtag = tag;
      tag("consent", "default", {analytics_storage:"denied", ad_storage:"denied", ad_user_data:"denied", ad_personalization:"denied"});
      tag("consent", "update", {analytics_storage:"granted"});
      tag("js", new Date());
      tag("config", id, {
        send_page_view:false, allow_google_signals:false, allow_ad_personalization_signals:false,
        cookie_prefix:"simbar", cookie_domain:"none", cookie_path:rootPath, cookie_expires:7776000,
        cookie_update:false, cookie_flags:"SameSite=Lax;Secure",
        page_location:safeLocation(), page_referrer:safeReferrer(), page_title:"SIMBAR"
      });
      const script = document.createElement("script");
      script.async = true; script.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
      document.head.append(script);
    } else {
      tag("consent", "update", {analytics_storage:"granted"});
    }
    if (!viewed) { viewed = true; send("page_view"); }
  }
  function disable() {
    window[disabled] = true;
    if (started) tag("consent", "update", {analytics_storage:"denied", ad_storage:"denied", ad_user_data:"denied", ad_personalization:"denied"});
    clearCookies();
  }
  function select(value) {
    choice = value; open = false;
    try { localStorage.setItem(key, choice); } catch (_) {}
    try { if (choice === "yes") enable(); else disable(); } catch (_) {}
    refresh();
  }
  prefs.addEventListener("click", () => { open = !open; refresh(); });
  box.addEventListener("click", e => {
    const value = e.target.closest?.("[data-choice]")?.dataset.choice;
    if (value === "yes" || value === "no") select(value);
  });
  window.addEventListener("storage", e => {
    if (e.key !== key) return;
    if (e.newValue === "yes" || e.newValue === "no") select(e.newValue);
    else { choice = null; open = true; disable(); refresh(); }
  });
  refresh();
  try { if (choice === "yes") enable(); else disable(); } catch (_) {}
  window.simbarPlayerReady?.then(() => {
    g = window.simbarApplication?.g;
    if (!g || typeof g.act !== "function") return;
    const original = g.act;
    g.act = function(type, ...args) {
      const previous = this.phase;
      const result = original.apply(this, [type, ...args]);
      try {
        if (result?.success && this.phase === "playing" &&
            ((type === "launch" && previous === "planning") || (type === "guide" && previous === "guide"))) send("show_start");
        if (result?.then && type === "lobby") result.then(refresh, refresh);
        refresh();
      } catch (_) {}
      return result;
    };
    refresh();
  }).catch(() => {});
})();
