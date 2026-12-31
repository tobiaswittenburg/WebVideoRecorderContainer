import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import "./support/jsx-loader.js";

const { window } = new JSDOM('<!doctype html><div id="root"></div>', { url: "http://localhost/" });
Object.assign(globalThis, {
  window,
  document: window.document,
  localStorage: window.localStorage,
  FormData: window.FormData,
  IS_REACT_ACT_ENVIRONMENT: true
});

const { act, createElement } = await import("react");
const { createRoot } = await import("react-dom/client");
const { default: RecorderApp } = await import("../src/components/RecorderApp.jsx");

const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)));

for (const formName of ["playlist", "channel"]) {
  test(`${formName} form resets and refreshes after asynchronous submission`, async () => {
    const calls = [];
    const alerts = [];
    globalThis.alert = (message) => alerts.push(message);
    globalThis.fetch = async (url, options) => {
      calls.push({ url, method: options.method });
      return {
        ok: true,
        status: 200,
        json: async () => url === "/api/status" ? { activeRecordings: 0 } : []
      };
    };
    const root = createRoot(document.querySelector("#root"));
    try {
      await act(async () => root.render(createElement(RecorderApp)));
      await settle();

      const form = document.querySelector(`#${formName}-form`);
      form.elements.name.value = "Test";
      form.elements.url.value = "https://example.com/list.m3u";
      await act(async () => form.requestSubmit());
      await settle();

      assert.equal(form.elements.name.value, "");
      assert.equal(form.elements.url.value, "");
      assert.equal(document.querySelector("#status").hidden, true);
      const submission = calls.findIndex((call) => call.method === "POST");
      assert.ok(submission >= 0);
      assert.ok(calls.slice(submission + 1).some((call) => call.url === "/api/channels" && !call.method));
      assert.deepEqual(alerts, []);
    } finally {
      await act(async () => root.unmount());
    }
  });
}
