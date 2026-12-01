(() => {
  const projectToken = "phc_vp8vWGfuzMVhGLYG3TRasdBxSfJgoveLc5G6jQHe6T2X";
  if (!projectToken || location.origin !== "https://xinhaodong.github.io") return;

  const consentKey = "posthog-site-analytics";
  let choice = "basic";
  let sdkTag = null;
  let analytics = null;

  const preferences = document.createElement("button");
  preferences.type = "button";
  preferences.className = "replay-preferences ph-no-capture";
  preferences.textContent = "Analytics settings";
  preferences.setAttribute("aria-controls", "replay-consent");
  preferences.setAttribute("aria-expanded", "false");
  document.querySelector(".footer-links").append(preferences);

  const prompt = document.createElement("section");
  prompt.id = "replay-consent";
  prompt.className = "replay-consent ph-no-capture";
  prompt.hidden = true;
  prompt.setAttribute("aria-label", "PostHog analytics settings");
  prompt.innerHTML = `
    <p>This site uses cookieless PostHog analytics to count visits and file link clicks. If you allow session replay, PostHog also saves your IP address and records clicks, scrolling, and navigation. <a href="https://posthog.com/privacy" target="_blank" rel="noopener noreferrer">PostHog privacy policy</a>.</p>
    <div class="replay-consent-actions">
      <button type="button" value="basic">Use basic analytics</button>
      <button type="button" value="granted">Allow session replay</button>
      <button type="button" value="denied">Turn off PostHog</button>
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

  function applyChoice(value, saved = true) {
    const previous = choice;
    // Keep the meaning of choices saved before basic analytics became the default.
    choice = value === "granted" || value === "denied" ? value : "basic";

    if (sdkTag && choice !== previous) {
      if (analytics && previous === "granted") {
        analytics.stopSessionRecording();
        analytics.opt_out_capturing();
      }
      if (saved) location.reload();
      return;
    }

    if (choice === "denied" || sdkTag) return;
    const captureMode = choice;
    const replayAllowed = captureMode === "granted";

    sdkTag = document.createElement("script");
    sdkTag.async = true;
    sdkTag.crossOrigin = "anonymous";
    sdkTag.src = "https://us-assets.i.posthog.com/static/array.js";
    sdkTag.addEventListener("load", () => {
      if (choice !== captureMode) {
        sdkTag.remove();
        sdkTag = null;
        return;
      }

      analytics = window.posthog.init(projectToken, {
        api_host: "https://us.i.posthog.com",
        ui_host: "https://us.posthog.com",
        capture_pageview: true,
        capture_pageleave: true,
        person_profiles: replayAllowed ? "identified_only" : "never",
        disable_surveys: true,
        session_recording: { maskAllInputs: true },
        ...(!replayAllowed && {
          cookieless_mode: "always",
          autocapture: false,
          enable_heatmaps: false,
          disable_session_recording: true,
        }),
        before_send: (event) => choice === captureMode ? event : null,
        loaded: (client) => {
          if (replayAllowed && client.has_opted_out_capturing()) client.opt_in_capturing();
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
    if (choice === "denied" || !analytics || !(event.target instanceof Element)) return;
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
      let saved = true;
      try {
        localStorage.setItem(consentKey, button.value);
      } catch {
        // Keep the choice in memory if reloading would lose it.
        saved = false;
      }
      showPrompt(false);
      applyChoice(button.value, saved);
      preferences.focus();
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
