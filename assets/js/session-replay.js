(() => {
  const projectId = "zmar0pn1uy";
  if (location.origin !== "https://xinhaodong.github.io") return;

  const consentKey = "clarity-session-replay";
  let choice = null;
  let recordingStarted = false;

  const preferences = document.createElement("button");
  preferences.type = "button";
  preferences.className = "replay-preferences";
  preferences.textContent = "Session replay settings";
  preferences.setAttribute("aria-controls", "replay-consent");
  document.querySelector(".footer-links").append(preferences);

  const prompt = document.createElement("section");
  prompt.id = "replay-consent";
  prompt.className = "replay-consent";
  prompt.setAttribute("aria-label", "Optional session replay");
  prompt.innerHTML = `
    <p>Allow Microsoft Clarity to record page visits, clicks, and scrolling to help improve this site? <a href="https://privacy.microsoft.com/privacystatement" target="_blank" rel="noopener noreferrer">Microsoft privacy statement</a>.</p>
    <div class="replay-consent-actions">
      <button type="button" value="denied">Decline</button>
      <button type="button" value="granted">Allow replay</button>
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
      if (recordingStarted) {
        window.clarity("consentv2", { ad_Storage: "denied", analytics_Storage: "denied" });
        location.reload();
      }
      return;
    }

    if (recordingStarted) return;
    recordingStarted = true;
    window.clarity = window.clarity || function (...args) {
      (window.clarity.q ||= []).push(args);
    };
    window.clarity("consentv2", { ad_Storage: "denied", analytics_Storage: "granted" });

    const tag = document.createElement("script");
    tag.async = true;
    tag.src = `https://www.clarity.ms/tag/${projectId}`;
    document.head.append(tag);
  }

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
