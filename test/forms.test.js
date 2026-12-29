import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const script = await readFile(new URL("../src/app.js", import.meta.url), "utf8");

for (const formName of ["playlist", "channel"]) {
  test(`${formName} form resets and refreshes after asynchronous submission`, async () => {
    const elements = new Map();
    const calls = [];
    const alerts = [];
    let event;
    function element(selector) {
      if (!elements.has(selector)) {
        elements.set(selector, {
          value: "",
          innerHTML: "",
          textContent: "",
          dataset: {},
          handlers: {},
          addEventListener(type, handler) { this.handlers[type] = handler; },
          reset() { this.resetCalled = true; }
        });
      }
      return elements.get(selector);
    }

    const context = {
      document: {
        querySelector: element,
        querySelectorAll: () => []
      },
      FormData: class {
        get(key) {
          return { name: "Test", url: "https://example.com/list.m3u", headers: "" }[key];
        }
      },
      fetch: async (url, options) => {
        calls.push({ url, method: options?.method });
        if (options?.method === "POST") event.currentTarget = null;
        return {
          ok: true,
          status: 200,
          json: async () => url === "/api/status" ? { activeRecordings: 0 } : []
        };
      },
      alert: (message) => alerts.push(message),
      setInterval() {}
    };
    vm.runInNewContext(script, context);
    const form = element(`#${formName}-form`);
    event = { currentTarget: form, preventDefault() {} };
    await form.handlers.submit(event);
    assert.equal(form.resetCalled, true);
    assert.equal(element("#status").hidden, true);
    const submission = calls.findIndex((call) => call.method === "POST");
    assert.ok(submission >= 0);
    assert.ok(calls.slice(submission + 1).some((call) => call.url === "/api/channels" && !call.method));
    assert.deepEqual(alerts, []);
  });
}
