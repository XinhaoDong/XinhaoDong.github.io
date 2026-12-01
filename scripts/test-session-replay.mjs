import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const root = new URL("../", import.meta.url);
const source = readFileSync(process.env.REPLAY_SOURCE_FILE || new URL("assets/js/session-replay.js", root), "utf8");
const consentKey = "posthog-site-analytics";
const flagKey = "session-replay-auto-region";
const allowed = () => ({
  errorsWhileComputingFlags: false,
  flags: { [flagKey]: {
    enabled: true,
    reason: { code: "condition_match" },
    metadata: { payload: '{"policy":"regional-replay-v1"}' },
  } },
});

class Element {
  constructor(tag = "div") { this.tag = tag; this.listeners = {}; this.children = []; this.attributes = {}; }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  emit(type, data = {}) { for (const fn of this.listeners[type] || []) fn({ type, ...data }); }
  append(node) { this.children.push(node); }
  setAttribute(name, value) { this.attributes[name] = value; }
  focus() { this.focused = true; }
  remove() { this.removed = true; }
  set innerHTML(html) {
    this.html = html;
    this.buttons = [...html.matchAll(/<button[^>]+value="([^"]+)"[^>]*>([^<]+)<\/button>/g)].map((match) => {
      const el = new Element("button"); el.value = match[1]; el.textContent = match[2]; return el;
    });
    this.status = new Element("p");
  }
  querySelector(selector) { return selector === ".replay-status" ? this.status : this.buttons?.[0]; }
  querySelectorAll(selector) { return selector === "button" ? this.buttons : []; }
  closest() { return this.link || null; }
}

function setup(page, options = {}) {
  const html = readFileSync(new URL(page, root), "utf8");
  assert.match(html, /class="footer-links"/);
  const scriptPath = html.match(/<script src="([^"]*session-replay\.js)\?v=([^"]+)" defer>/);
  assert.ok(scriptPath, `${page} loads the shared analytics script`);
  assert.equal(fileURLToPath(new URL(scriptPath[1], new URL(page, root))), fileURLToPath(new URL("assets/js/session-replay.js", root)));
  assert.equal(scriptPath[2], "20261201-regional");

  const doc = new Element("document");
  doc.head = new Element("head"); doc.body = new Element("body");
  const footer = new Element("footer");
  doc.querySelector = () => footer;
  doc.createElement = (tag) => new Element(tag);
  const win = new Element("window");
  const calls = [], requests = [], timers = new Map(), storage = new Map();
  if (options.choice !== undefined) storage.set(consentKey, options.choice);
  const navigator = { ...options.navigator };
  let reloads = 0, timerId = 0;
  const clientFactory = (config) => {
    let optedOut = !!options.sdkOptOut;
    return {
      config, stops: 0, optOuts: 0, events: [],
      stopSessionRecording() { this.stops++; },
      opt_out_capturing() { optedOut = true; this.optOuts++; },
      has_opted_out_capturing() { return optedOut; },
      opt_in_capturing() { optedOut = false; },
      capture(event, properties, settings) { this.events.push({ event, properties, settings }); },
    };
  };
  win.posthog = { init(token, config, name) {
    const client = clientFactory(config);
    calls.push({ token, config, name, client });
    if (!options.deferLoaded) config.loaded(client);
    return client;
  } };
  const originalAppend = doc.head.append.bind(doc.head);
  doc.head.append = (node) => {
    originalAppend(node);
    if (options.autoLoad !== false) queueMicrotask(() => node.emit(options.scriptError ? "error" : "load"));
  };
  const ctx = {
    window: win, document: doc, navigator, Element, URL, AbortController,
    location: { origin: "https://xinhaodong.github.io", reload() { reloads++; } },
    localStorage: {
      getItem(key) { if (options.storageBlocked) throw Error("blocked"); return storage.get(key) ?? null; },
      setItem(key, value) { if (options.storageBlocked) throw Error("blocked"); storage.set(key, value); },
    },
    setTimeout(fn) { const id = ++timerId; timers.set(id, fn); return id; },
    clearTimeout(id) { timers.delete(id); },
    fetch(url, init) {
      requests.push({ url, init });
      if (options.fetch) return options.fetch(url, init);
      return Promise.resolve({ ok: options.ok !== false, json: async () => options.result ?? allowed() });
    },
  };
  vm.runInNewContext(source, ctx);
  return {
    calls, requests, doc, win, navigator, storage, timers, footer,
    get reloads() { return reloads; },
    get prompt() { return doc.body.children[0]; },
    click(value) { this.prompt.buttons.find((button) => button.value === value).emit("click"); },
    async settle() { for (let i = 0; i < 12; i++) await Promise.resolve(); },
  };
}

function expectBasic(h) {
  assert.equal(h.calls.length, 1);
  const config = h.calls[0].config;
  assert.equal(config.disable_session_recording, true);
  assert.equal(config.cookieless_mode, "always");
  assert.equal(config.autocapture, false);
  assert.equal(config.person_profiles, "never");
  assert.equal(h.prompt.hidden, true);
}

let cases = 0;
for (const page of ["index.html", "photography/index.html"]) {
  {
    const h = setup(page); await h.settle();
    assert.equal(h.calls.length, 1);
    assert.notEqual(h.calls[0].config.disable_session_recording, true);
    assert.equal(h.calls[0].config.session_recording.maskAllInputs, true);
    assert.equal(h.prompt.hidden, true);
    assert.equal(h.storage.size, 0, "automatic recording must not be stored as consent");
    const { init } = h.requests[0];
    assert.equal(init.credentials, "omit"); assert.equal(init.referrerPolicy, "no-referrer");
    const body = JSON.parse(init.body);
    assert.deepEqual(Object.keys(body).sort(), ["api_key", "distinct_id"]);
    assert.equal(body.distinct_id, "regional-replay-policy-check");
    const event = h.calls[0].config.before_send({ properties: {} });
    assert.equal(event.properties.site_analytics_mode, "automatic");
    h.click("denied");
    assert.equal(h.calls[0].client.stops, 1);
    assert.equal(h.calls[0].config.before_send({ properties: {} }), null);
    assert.equal(h.reloads, 1);
    cases++;
  }
  for (const options of [
    { result: { errorsWhileComputingFlags: false, flags: {} } },
    { result: { ...allowed(), errorsWhileComputingFlags: true } },
    { result: { flags: allowed().flags } },
    { result: { ...allowed(), quotaLimited: ["feature_flags"] } },
    { result: { ...allowed(), flags: { [flagKey]: { enabled: false } } } },
    { result: { ...allowed(), flags: { [flagKey]: { enabled: "true" } } } },
    { result: { ...allowed(), flags: { [flagKey]: { ...allowed().flags[flagKey], reason: { code: "no_condition_match" } } } } },
    { result: { ...allowed(), flags: { [flagKey]: { ...allowed().flags[flagKey], metadata: { payload: "broken JSON" } } } } },
    { result: { ...allowed(), flags: { [flagKey]: { ...allowed().flags[flagKey], metadata: { payload: '{"policy":"wrong"}' } } } } },
    { ok: false },
    { fetch: async () => { throw Error("offline"); } },
    { choice: "basic" }, { choice: "unexpected" },
    { navigator: { globalPrivacyControl: true } },
    { navigator: { doNotTrack: "1" } },
    { choice: "granted", navigator: { globalPrivacyControl: true } },
  ]) {
    const h = setup(page, options); await h.settle(); expectBasic(h);
    if (options.choice || options.navigator) assert.equal(h.requests.length, 0);
    cases++;
  }
  {
    const h = setup(page, { choice: "denied" }); await h.settle();
    assert.equal(h.calls.length, 0); assert.equal(h.requests.length, 0); assert.equal(h.doc.head.children.length, 0); cases++;
  }
  {
    const h = setup(page, { choice: "granted", sdkOptOut: true }); await h.settle();
    assert.equal(h.requests.length, 0); assert.equal(h.calls[0].client.has_opted_out_capturing(), false); cases++;
  }
  {
    const h = setup(page, { sdkOptOut: true }); await h.settle();
    assert.equal(h.calls[0].client.has_opted_out_capturing(), true, "automatic mode must respect an SDK opt-out"); cases++;
  }
  {
    let resolve;
    const h = setup(page, { fetch: () => new Promise((done) => { resolve = done; }) });
    await h.settle(); assert.equal(h.calls.length, 0); assert.equal(h.doc.head.children.length, 0);
    h.click("denied"); resolve({ ok: true, json: async () => allowed() }); await h.settle();
    assert.equal(h.calls.length, 0, "late region responses cannot override a visitor choice"); cases++;
  }
  {
    const h = setup(page, { fetch: (url, init) => new Promise((resolve, reject) => {
      init.signal.addEventListener("abort", () => reject(Error("timeout")));
    }) });
    for (const timeout of h.timers.values()) timeout();
    await h.settle(); expectBasic(h); cases++;
  }
  {
    const h = setup(page, { autoLoad: false }); await h.settle();
    h.navigator.globalPrivacyControl = true; h.doc.head.children[0].emit("load");
    await h.settle(); expectBasic(h); cases++;
  }
  {
    const h = setup(page, { storageBlocked: true }); await h.settle();
    const previous = h.calls[0]; h.click("basic"); await h.settle();
    assert.equal(h.reloads, 0); assert.equal(h.calls.length, 2);
    assert.equal(previous.client.stops, 1); assert.equal(previous.config.before_send({ properties: {} }), null);
    assert.equal(h.calls[1].config.disable_session_recording, true); cases++;
  }
  {
    const h = setup(page); await h.settle();
    h.storage.set(consentKey, "denied"); h.win.emit("storage", { key: consentKey });
    assert.equal(h.calls[0].client.stops, 1); assert.equal(h.reloads, 1); cases++;
  }
  {
    const h = setup(page); await h.settle(); h.win.emit("pageshow", { persisted: true });
    assert.equal(h.calls[0].client.stops, 1); assert.equal(h.reloads, 1); cases++;
  }
  {
    const h = setup(page, { choice: "basic" }); await h.settle();
    const target = new Element("span"); target.link = { href: "https://xinhaodong.github.io/assets/cv/CV_XinhaoDong.pdf?download=1" };
    h.doc.emit("click", { target });
    assert.equal(h.calls[0].client.events[0].event, "file_link_clicked");
    assert.equal(h.calls[0].client.events[0].properties.file_url, "https://xinhaodong.github.io/assets/cv/CV_XinhaoDong.pdf"); cases++;
  }
  {
    const h = setup(page, { scriptError: true }); await h.settle();
    assert.equal(h.calls.length, 0); assert.match(h.prompt.status.textContent, /unavailable/); cases++;
  }
  {
    const h = setup(page, { choice: "granted", deferLoaded: true }); await h.settle();
    h.click("denied");
    h.calls[0].config.loaded(h.calls[0].client);
    assert.equal(h.calls[0].client.has_opted_out_capturing(), true, "late SDK callback cannot restore revoked consent"); cases++;
  }
}
console.log(`PASS ${cases} analytics cases across the homepage and photography page`);
