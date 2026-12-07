/* SJ Studios — language switch, menu, reveal, install prompt, early-access form. */
(function () {
  "use strict";

  var root = document.documentElement;
  var STORE = "sj-lang";

  function setLang(lang, remember) {
    if (lang !== "en" && lang !== "ko") return;
    root.setAttribute("data-lang", lang);
    root.setAttribute("lang", lang === "en" ? "en" : "ko");
    var buttons = document.querySelectorAll("[data-set-lang]");
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute("aria-pressed", buttons[i].getAttribute("data-set-lang") === lang ? "true" : "false");
    }
    if (remember) {
      try { localStorage.setItem(STORE, lang); } catch (e) {}
    }
  }

  try {
    var saved = localStorage.getItem(STORE);
    if (saved) setLang(saved, false);
  } catch (e) {}

  document.addEventListener("click", function (e) {
    var btn = e.target.closest ? e.target.closest("[data-set-lang]") : null;
    if (btn) { setLang(btn.getAttribute("data-set-lang"), true); return; }

    var link = e.target.closest ? e.target.closest("a[href^='#']") : null;
    if (link) {
      var openSheet = document.querySelector(".sheet.is-open");
      if (openSheet) toggleMenu(false);
    }
  });

  /* mobile menu */
  var menuBtn = document.querySelector(".menu-btn");
  var sheet = document.getElementById("sheet");
  function toggleMenu(force) {
    if (!sheet || !menuBtn) return;
    var open = typeof force === "boolean" ? force : !sheet.classList.contains("is-open");
    sheet.classList.toggle("is-open", open);
    menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
  }
  if (menuBtn) {
    menuBtn.addEventListener("click", function () { toggleMenu(); });
  }
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") toggleMenu(false);
  });

  /* header rule on scroll */
  var head = document.querySelector(".site-head");
  if (head) {
    var onScroll = function () {
      head.classList.toggle("is-scrolled", window.scrollY > 8);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  /* reveal */
  var items = document.querySelectorAll(".rv");
  if (items.length && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    for (var i = 0; i < items.length; i++) {
      items[i].style.transitionDelay = Math.min(i % 4, 3) * 60 + "ms";
      io.observe(items[i]);
    }
  } else {
    for (var j = 0; j < items.length; j++) items[j].classList.add("in");
  }

  /* early-access form */
  var form = document.querySelector("[data-apply]");
  if (form) {
    var statusEl = form.querySelector(".apply-status");
    var PREVIEW = /(^|\.)github\.io$/.test(location.hostname);
    var meta = document.querySelector('meta[name="sj-apply-endpoint"]');
    var endpoint = meta ? meta.getAttribute("content") : form.getAttribute("data-endpoint") || "apply";
    var thanks = form.getAttribute("data-thanks") || "thanks/";

    /* carry campaign parameters into the submission */
    try {
      var q = new URLSearchParams(location.search);
      ["utm_source", "utm_medium", "utm_campaign"].forEach(function (key) {
        var incoming = q.get(key);
        if (incoming) sessionStorage.setItem("sj-" + key, incoming.slice(0, 60));
        var saved = sessionStorage.getItem("sj-" + key);
        var field = form.elements[key];
        if (field && saved && !field.value) field.value = saved;
      });
    } catch (e) {}

    function say(msg, isError) {
      statusEl.textContent = msg;
      statusEl.className = "apply-status" + (isError ? " err" : "");
    }

    function done() {
      location.href = thanks;
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var company = form.elements.company.value.trim();
      var email = form.elements.email.value.trim();
      var name = form.elements.name.value.trim();
      var honey = form.elements.website.value.trim();
      var agree = form.elements.agree.checked;

      if (!company) { say("회사명을 적어 주세요.", true); form.elements.company.focus(); return; }
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        say("이메일 주소를 확인해 주세요.", true); form.elements.email.focus(); return;
      }
      if (!agree) { say("개인정보 수집·이용에 동의해 주세요.", true); form.elements.agree.focus(); return; }
      if (honey) { done(); return; }

      var payload = {
        company: company,
        name: name,
        email: email,
        agree: true,
        utm_source: form.elements.utm_source ? form.elements.utm_source.value : "",
        utm_medium: form.elements.utm_medium ? form.elements.utm_medium.value : "",
        utm_campaign: form.elements.utm_campaign ? form.elements.utm_campaign.value : "",
        page: location.pathname
      };

      var submitBtn = form.querySelector("button[type=submit]");
      submitBtn.disabled = true;

      if (PREVIEW && /^https?:/.test(endpoint)) {
        /* preview relay: send and continue; the relay answers with an opaque response */
        try {
          fetch(endpoint, {
            method: "POST",
            mode: "no-cors",
            headers: { "content-type": "text/plain;charset=UTF-8" },
            body: JSON.stringify(payload)
          });
        } catch (err) {}
        done();
        return;
      }

      if (PREVIEW && !/^https?:/.test(endpoint)) {
        /* no server on the preview host: hand the request to the visitor's mail app,
           addressed to the studio, so nothing is lost and nothing is stored elsewhere */
        var body = [
          "회사명: " + company,
          "담당자: " + (name || "-"),
          "이메일: " + email,
          "페이지: " + location.href
        ].join("\n");
        location.href = "mailto:sungje5575@gmail.com?subject=" +
          encodeURIComponent("[사전 신청] " + company) + "&body=" + encodeURIComponent(body);
        submitBtn.disabled = false;
        say("메일 앱이 열립니다. 보내기를 누르시면 접수됩니다. (프리뷰 모드 — 서버 저장은 출시 후 연결됩니다)", false);
        return;
      }

      fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload)
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (data) {
          if (!r.ok || !data.ok) throw new Error(data.error || "failed");
          done();
        });
      }).catch(function () {
        submitBtn.disabled = false;
        say("접수하지 못했습니다. 잠시 뒤 다시 시도하시거나 sungje5575@gmail.com으로 보내 주세요.", true);
      });
    });
  }

  /* PWA install */
  var installBtn = document.getElementById("install-btn");
  if (installBtn) {
    var hint = document.getElementById("install-hint");
    var deferred = null;
    var hintText = document.getElementById("install-hint-text");
    var isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    var isStandalone = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone;

    function setInstalled() {
      installBtn.disabled = true;
      installBtn.querySelector(".ko").textContent = "이미 설치됨";
      installBtn.querySelector(".en").textContent = "Already installed";
      if (hint) hint.classList.remove("is-open");
    }

    if (isStandalone) setInstalled();

    window.addEventListener("beforeinstallprompt", function (e) {
      e.preventDefault();
      deferred = e;
      installBtn.disabled = false;
      installBtn.querySelector(".ko").textContent = "바로 가기 만들기";
      installBtn.querySelector(".en").textContent = "Add shortcut";
    });

    window.addEventListener("appinstalled", setInstalled);

    installBtn.addEventListener("click", function () {
      if (deferred) {
        deferred.prompt();
        deferred.userChoice.then(function (choice) {
          if (choice && choice.outcome === "accepted") setInstalled();
          deferred = null;
        });
        return;
      }
      var hintEn = document.getElementById("install-hint-text-en");
      if (isIOS) {
        if (hintText) hintText.innerHTML = 'Safari 아래쪽의 <strong>공유</strong> 버튼을 누르고 <strong>홈 화면에 추가</strong>를 고르세요.';
        if (hintEn) hintEn.innerHTML = 'In Safari, tap <strong>Share</strong> at the bottom and choose <strong>Add to Home Screen</strong>.';
      } else {
        if (hintText) hintText.innerHTML = '이 브라우저는 설치를 직접 요청할 수 없습니다. 주소창 오른쪽의 설치 아이콘이나 메뉴의 <strong>앱 설치</strong>를 이용하세요.';
        if (hintEn) hintEn.innerHTML = 'This browser cannot open the install prompt. Use the install icon at the right of the address bar, or <strong>Install app</strong> in the menu.';
      }
      if (hint) hint.classList.toggle("is-open");
    });
  }

  /* service worker (only where one is present) */
  if ("serviceWorker" in navigator && document.querySelector("link[rel=manifest]")) {
    window.addEventListener("load", function () {
      var scope = new URL(".", location.href);
      navigator.serviceWorker.register(new URL("sw.js", scope).pathname, { scope: scope.pathname }).catch(function () {});
    });
  }
})();
