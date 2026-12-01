(() => {
  const projectToken = "phc_vp8vWGfuzMVhGLYG3TRasdBxSfJgoveLc5G6jQHe6T2X";
  if (!projectToken || location.origin !== "https://xinhaodong.github.io") return;

  const consentKey = "posthog-site-analytics";
  let choice = null;
  let sdkTag = null;
  let analytics = null;

  const preferences = document.createElement("button");
  preferences.type = "button";
  preferences.className = "replay-preferences";
  preferences.textContent = "Analytics settings";
  preferences.setAttribute("aria-controls", "replay-consent");
  document.querySelector(".footer-links").append(preferences);

  const prompt = document.createElement("section");
  prompt.id = "replay-consent";
  prompt.className = "replay-consent ph-no-capture";
  prompt.setAttribute("aria-label", "Optional site analytics");
  prompt.innerHTML = `
    <p>Allow PostHog to collect your IP address, page visits, clicks, and scroll activity for traffic statistics and session replay? <a href="https://posthog.com/privacy" target="_blank" rel="noopener noreferrer">PostHog privacy policy</a>.</p>
    <div class="replay-consent-actions">
      <button type="button" value="denied">Decline</button>
      <button type="button" value="granted">Allow analytics</button>
    </div>`;
  document.body.append(prompt);

  function showPrompt(visible) {
    prompt.hidden = !visible;
    preferences.setAttribute("aria-expanded", String(visible));
  }

  function readChoice() {
    try {
      return localStorage.getItem(consentKey);
    } catch {
      return choice;
    }
  }

  function applyChoice(value) {
    choice = value;
    showPrompt(choice !== "granted" && choice !== "denied");

    if (choice !== "granted") {
      if (analytics) {
        analytics.stopSessionRecording();
        analytics.opt_out_capturing();
        location.reload();
      }
      return;
    }

    if (sdkTag) return;
    sdkTag = document.createElement("script");
    sdkTag.async = true;
    sdkTag.crossOrigin = "anonymous";
    sdkTag.src = "https://us-assets.i.posthog.com/static/array.js";
    sdkTag.addEventListener("load", () => {
      if (choice !== "granted") {
        sdkTag.remove();
        sdkTag = null;
        return;
      }

      analytics = window.posthog.init(projectToken, {
        api_host: "https://us.i.posthog.com",
        ui_host: "https://us.posthog.com",
        capture_pageview: true,
        capture_pageleave: true,
        person_profiles: "identified_only",
        disable_surveys: true,
        session_recording: { maskAllInputs: true },
        loaded: (client) => {
          if (client.has_opted_out_capturing()) client.opt_in_capturing();
        },
      });
    });
    sdkTag.addEventListener("error", () => {
      sdkTag.remove();
      sdkTag = null;
    });
    document.head.append(sdkTag);
  }

  function trackFileLink(event) {
    if (choice !== "granted" || !analytics || !(event.target instanceof Element)) return;
    const link = event.target.closest("a[href]");
    if (!link || (event.type === "auxclick" && event.button !== 1)) return;

    const file = new URL(link.href);
    if (!(["https:", "http:"].includes(file.protocol) && /\.pdf$/i.test(file.pathname))) return;

    analytics.capture("file_link_clicked", {
      file_name: file.pathname.split("/").at(-1),
      file_url: file.origin + file.pathname,
    }, { send_instantly: true });
  }

  document.addEventListener("click", trackFileLink);
  document.addEventListener("auxclick", trackFileLink);

  preferences.addEventListener("click", () => {
    showPrompt(prompt.hidden);
    if (!prompt.hidden) prompt.querySelector("button").focus();
  });

  for (const button of prompt.querySelectorAll("button")) {
    button.addEventListener("click", () => {
      try {
        localStorage.setItem(consentKey, button.value);
      } catch {
        // The current page can still honor the choice without browser storage.
      }
      applyChoice(button.value);
    });
  }

  window.addEventListener("storage", (event) => {
    if (event.key === consentKey || event.key === null) applyChoice(readChoice());
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) applyChoice(readChoice());
  });
  applyChoice(readChoice());
})();
