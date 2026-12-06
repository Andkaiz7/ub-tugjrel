const assert = require("assert");
const remind = require("../ugee-buu-mart/remind.js");

assert.strictEqual(
  remind.buildUrl("https://api.test/", "svc-1"),
  "https://api.test/services/svc-1/reminders/daily"
);
assert.strictEqual(
  remind.buildUrl("https://api.test///", "a/b c"),
  "https://api.test/services/a%2Fb%20c/reminders/daily"
);
assert.strictEqual(remind.buildUrl("", "svc-1"), "");
assert.strictEqual(remind.buildUrl("https://api.test", ""), "");
assert.strictEqual(remind.buildUrl(null, "svc-1"), "");

assert.deepStrictEqual(remind.cleanLocal(null), { rounds: 0, dismissed: false });
assert.deepStrictEqual(remind.cleanLocal([]), { rounds: 0, dismissed: false });
assert.deepStrictEqual(
  remind.cleanLocal({ rounds: -3, dismissed: 1 }),
  { rounds: 0, dismissed: false }
);
assert.deepStrictEqual(
  remind.cleanLocal({ rounds: 2.9, dismissed: true }),
  { rounds: 2, dismissed: true }
);

assert.strictEqual(remind.cleanSub(null), null);
assert.strictEqual(remind.cleanSub([]), null);
assert.deepStrictEqual(
  remind.cleanSub({
    service_id: "svc-1",
    enabled: true,
    decided: false,
    locale: "mn",
    permission_granted: true,
    muted: false,
    configured: true,
    next_run_at: "2026-12-06T11:00:00Z",
    schedule: { hour_utc: 11, minute_utc: 0 }
  }),
  {
    enabled: true,
    decided: false,
    configured: true,
    permissionGranted: true,
    muted: false,
    nextRunAt: "2026-12-06T11:00:00Z",
    locale: "mn",
    schedule: { hourUtc: 11, minuteUtc: 0 }
  }
);
assert.deepStrictEqual(
  remind.cleanSub({
    enabled: false,
    decided: false,
    configured: false,
    permission_granted: false,
    muted: true,
    next_run_at: null,
    schedule: null
  }),
  {
    enabled: false,
    decided: false,
    configured: false,
    permissionGranted: false,
    muted: true,
    nextRunAt: "",
    locale: "",
    schedule: null
  }
);

assert.strictEqual(remind.parseApiError(401, { detail: { code: "NOT_AUTHENTICATED" } }), "auth");
assert.strictEqual(remind.parseApiError(403, { detail: { code: "NOT_CONFIGURED" } }), "not_configured");
assert.strictEqual(remind.parseApiError(404, { detail: { code: "NOT_FOUND" } }), "not_configured");
assert.strictEqual(remind.parseApiError(403, { detail: { code: "PERMISSION_REQUIRED" } }), "permission_required");
assert.strictEqual(remind.parseApiError(409, { detail: { code: "CONFLICT" } }), "conflict");
assert.strictEqual(remind.parseApiError(503, { detail: { code: "UNAVAILABLE" } }), "unavailable");
assert.strictEqual(remind.parseApiError(422, { detail: { code: "INVALID_INPUT" } }), "invalid");
assert.strictEqual(remind.parseApiError(500, null), "error");

assert.strictEqual(remind.formatNextRun("2026-12-06T11:00:00Z", 480), "2026-12-06 19:00");
assert.strictEqual(remind.formatNextRun("2026-12-06T11:00:00Z", 0), "2026-12-06 11:00");
assert.strictEqual(remind.formatNextRun("", 480), "");
assert.strictEqual(remind.formatNextRun("not-a-date", 480), "");

assert.strictEqual(remind.isGuestId("guest_abc"), true);
assert.strictEqual(remind.isGuestId("u_123"), false);
assert.strictEqual(remind.isGuestId(null), false);

const baseSub = {
  enabled: false,
  decided: false,
  configured: true,
  permissionGranted: true,
  muted: false,
  nextRunAt: "",
  locale: "mn",
  schedule: { hourUtc: 11, minuteUtc: 0 }
};

assert.strictEqual(
  remind.shouldShowPrompt({ available: true, guest: false, rounds: 2, dismissed: false, sub: baseSub }),
  true
);
assert.strictEqual(
  remind.shouldShowPrompt({ available: true, guest: false, rounds: 1, dismissed: false, sub: baseSub }),
  false
);
assert.strictEqual(
  remind.shouldShowPrompt({ available: true, guest: false, rounds: 2, dismissed: true, sub: baseSub }),
  false
);
assert.strictEqual(
  remind.shouldShowPrompt({ available: true, guest: true, rounds: 2, dismissed: false, sub: baseSub }),
  false
);
assert.strictEqual(
  remind.shouldShowPrompt({ available: false, guest: false, rounds: 2, dismissed: false, sub: baseSub }),
  false
);
assert.strictEqual(
  remind.shouldShowPrompt({
    available: true,
    guest: false,
    rounds: 2,
    dismissed: false,
    sub: Object.assign({}, baseSub, { decided: true })
  }),
  false
);
assert.strictEqual(
  remind.shouldShowPrompt({
    available: true,
    guest: false,
    rounds: 2,
    dismissed: false,
    sub: Object.assign({}, baseSub, { enabled: true })
  }),
  false
);
assert.strictEqual(
  remind.shouldShowPrompt({
    available: true,
    guest: false,
    rounds: 2,
    dismissed: false,
    sub: Object.assign({}, baseSub, { configured: false })
  }),
  false
);

console.log("ok");
