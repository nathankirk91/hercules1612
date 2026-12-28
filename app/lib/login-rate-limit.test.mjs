import assert from "node:assert/strict";

const {
  LOGIN_RATE_LIMIT_MAX_FAILURES,
  LOGIN_RATE_LIMIT_MAX_IP_FAILURES,
  LOGIN_RATE_LIMIT_WINDOW_MS,
  checkLoginRateLimit,
  clearLoginFailures,
  clientIpFromRequest,
  recordLoginFailure,
  resetLoginRateLimitStore,
} = await import("./login-rate-limit.ts");

resetLoginRateLimitStore();

{
  const request = new Request("https://hercules1612.com/login", {
    headers: {
      "x-vercel-forwarded-for": "203.0.113.10, 10.0.0.1",
      "x-forwarded-for": "198.51.100.1",
    },
  });
  assert.equal(clientIpFromRequest(request), "203.0.113.10");
}

{
  const now = 1_000_000;
  const ip = "203.0.113.20";
  const email = "Admin@Example.com";
  for (let i = 0; i < LOGIN_RATE_LIMIT_MAX_FAILURES - 1; i += 1) {
    recordLoginFailure({ ip, email, now });
    assert.equal(checkLoginRateLimit({ ip, email, now }).ok, true);
  }
  recordLoginFailure({ ip, email, now });
  const blocked = checkLoginRateLimit({ ip, email, now });
  assert.equal(blocked.ok, false);
  if (!blocked.ok) {
    assert.ok(blocked.retryAfterSeconds > 0);
  }

  // Different email on same IP is still allowed until the IP cap.
  assert.equal(
    checkLoginRateLimit({ ip, email: "other@example.com", now }).ok,
    true,
  );

  const later = now + LOGIN_RATE_LIMIT_WINDOW_MS + 1;
  assert.equal(checkLoginRateLimit({ ip, email, now: later }).ok, true);
}

{
  resetLoginRateLimitStore();
  const now = 2_000_000;
  const ip = "203.0.113.30";
  recordLoginFailure({ ip, email: "a@example.com", now });
  clearLoginFailures({ ip, email: "a@example.com" });
  assert.equal(
    checkLoginRateLimit({ ip, email: "a@example.com", now }).ok,
    true,
  );
}

{
  resetLoginRateLimitStore();
  const now = 3_000_000;
  const ip = "203.0.113.40";
  for (let i = 0; i < LOGIN_RATE_LIMIT_MAX_IP_FAILURES; i += 1) {
    recordLoginFailure({ ip, email: `user${i}@example.com`, now });
  }
  const blocked = checkLoginRateLimit({
    ip,
    email: "fresh@example.com",
    now,
  });
  assert.equal(blocked.ok, false);
}

resetLoginRateLimitStore();
console.log("login-rate-limit unit tests passed");
