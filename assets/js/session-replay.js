/* PostHog paused 2026-12-11. The complete implementation is retained below.
 * Both HTML loaders and the related CSS are also commented out; see README.md.

(() => {
  const projectToken = "phc_vp8vWGfuzMVhGLYG3TRasdBxSfJgoveLc5G6jQHe6T2X";
  if (!projectToken || location.origin !== "https://xinhaodong.github.io") return;

  const consentKey = "posthog-site-analytics";
  const regionFlag = "session-replay-auto-region";
  let choice = null;
  let generation = 0;
  let sdkPromise = null;
  let instanceCount = 0;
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
    <p>This site uses cookieless PostHog analytics to count visits and file link clicks. Session replay helps improve this site's navigation. It starts automatically only in enabled regions; elsewhere it starts after you allow it. Replay saves your IP address and records clicks, scrolling, and navigation in PostHog's US cloud. Form inputs are masked. You can turn replay or PostHog off below. <a href="https://posthog.com/privacy" target="_blank" rel="noopener noreferrer">PostHog privacy policy</a>.</p>
    <p class="replay-status" role="status"></p>
    <div class="replay-consent-actions">
      <button type="button" value="basic">Use basic analytics</button>
      <button type="button" value="granted">Allow session replay</button>
      <button type="button" value="denied">Turn off PostHog</button>
    </div>`;
  document.body.append(prompt);
  const status = prompt.querySelector(".replay-status");

  function privacySignal() {
    return navigator.globalPrivacyControl === true ||
      [navigator.doNotTrack, window.doNotTrack].some((value) => value === "1" || value === "yes");
  }

  function normalizeChoice(value) {
    // Missing preference permits regional evaluation; an explicit basic choice never does.
    if (value === null || ["basic", "granted", "denied"].includes(value)) return value;
    return "basic";
  }

  function showPrompt(visible) {
    prompt.hidden = !visible;
    preferences.setAttribute("aria-expanded", String(visible));
  }

  function readChoice() {
    try {
      return normalizeChoice(localStorage.getItem(consentKey));
    } catch {
      return choice;
    }
  }

  async function regionAllowsReplay() {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2000);
    try {
      // The server evaluates GeoIP before the recording SDK is initialized.
      // This shared value is not a visitor ID. Do not send page URLs or create a person for it.
      const response = await fetch("https://us.i.posthog.com/flags?v=2", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "omit",
        cache: "no-store",
        referrerPolicy: "no-referrer",
        signal: controller.signal,
        body: JSON.stringify({
          api_key: projectToken,
          distinct_id: "regional-replay-policy-check",
        }),
      });
      if (!response.ok) return false;
      const result = await response.json();
      const flag = result.flags?.[regionFlag];
      if (result.errorsWhileComputingFlags !== false ||
          result.quotaLimited?.includes("feature_flags") ||
          flag?.enabled !== true || flag.reason?.code !== "condition_match") return false;
      const payload = JSON.parse(flag.metadata?.payload || "null");
      return payload?.policy === "regional-replay-v1";
    } catch {
      // Unknown location, timeout, blocked requests, and invalid responses require consent.
      return false;
    } finally {
      clearTimeout(timeout);
    }
  }

  function loadSDK() {
    if (sdkPromise) return sdkPromise;
    sdkPromise = new Promise((resolve, reject) => {
      const sdkTag = document.createElement("script");
      sdkTag.async = true;
      sdkTag.crossOrigin = "anonymous";
      sdkTag.src = "https://us-assets.i.posthog.com/static/array.js";
      sdkTag.addEventListener("load", resolve);
      sdkTag.addEventListener("error", () => {
        sdkTag.remove();
        sdkPromise = null;
        reject(new Error("Analytics unavailable"));
      });
      document.head.append(sdkTag);
    });
    return sdkPromise;
  }

  function stopCapture() {
    // Invalidate queued requests and callbacks before stopping the old instance.
    generation += 1;
    if (analytics) {
      analytics.stopSessionRecording();
      analytics.opt_out_capturing();
      analytics = null;
    }
    preferences.textContent = "Analytics settings";
  }

  async function applyChoice(value) {
    stopCapture();
    const currentGeneration = generation;
    choice = normalizeChoice(value);
    if (choice === "denied") {
      status.textContent = "PostHog is off.";
      return;
    }
    status.textContent = "Checking analytics settings…";
    let mode = "basic";
    if (!privacySignal()) {
      if (choice === "granted") mode = "granted";
      else if (choice === null && await regionAllowsReplay()) mode = "automatic";
    }
    if (currentGeneration !== generation) return;
    try {
      await loadSDK();
      if (currentGeneration !== generation) return;
      // Check again after both network requests, before recording can start.
      if (privacySignal()) mode = "basic";
      const replayAllowed = mode !== "basic";
      const config = {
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
        before_send: (event) => {
          if (currentGeneration !== generation || (replayAllowed && privacySignal())) return null;
          event.properties.site_analytics_mode = mode;
          return event;
        },
        loaded: (client) => {
          if (currentGeneration !== generation || (replayAllowed && privacySignal())) {
            client.stopSessionRecording();
            client.opt_out_capturing();
            return;
          }
          // Only an explicit visitor choice overrides a previous SDK opt-out.
          if (mode === "granted" && client.has_opted_out_capturing()) client.opt_in_capturing();
        },
      };
      // Ordinary saved changes reload the page. A new named instance also lets
      // visitors change modes for this page when browser storage is unavailable.
      analytics = instanceCount === 0
        ? window.posthog.init(projectToken, config)
        : window.posthog.init(projectToken, config, `siteChoice${instanceCount}`);
      instanceCount += 1;
      const recordingEnabled = replayAllowed && !analytics.has_opted_out_capturing();
      preferences.textContent = recordingEnabled ? "Session replay on · Analytics settings" : "Analytics settings";
      status.textContent = recordingEnabled
        ? (mode === "automatic" ? "Session replay is on for your region." : "Session replay is on with your permission.")
        : "Basic analytics only. Session replay is off.";
    } catch {
      if (currentGeneration === generation) status.textContent = "PostHog is unavailable. Session replay is off.";
    }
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
      if (saved && instanceCount > 0) {
        stopCapture();
        choice = button.value;
        location.reload();
      } else {
        applyChoice(button.value);
      }
      preferences.focus();
    });
  }

  window.addEventListener("storage", (event) => {
    if (event.key === consentKey || event.key === null) {
      const next = readChoice();
      if (next === choice) return;
      stopCapture();
      if (instanceCount > 0) location.reload();
      else applyChoice(next);
    }
  });
  window.addEventListener("pageshow", (event) => {
    // A cached page must not reuse a regional decision made on a previous network.
    if (event.persisted) {
      stopCapture();
      location.reload();
    }
  });
  applyChoice(readChoice());
})();
*/
