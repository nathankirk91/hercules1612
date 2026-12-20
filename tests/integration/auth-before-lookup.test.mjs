import assert from "node:assert/strict";

/**
 * Unauthenticated inspection/permit definition routes must redirect to login
 * before looking up whether the id exists (no 404 probe).
 */
delete process.env.DATABASE_URL;

function redirectLocation(error) {
  if (error instanceof Response) {
    return {
      status: error.status,
      location: error.headers.get("Location"),
    };
  }
  return null;
}

async function expectLoginRedirect(load) {
  try {
    await load();
    assert.fail("expected redirect to login");
  } catch (error) {
    const redirect = redirectLocation(error);
    assert.ok(redirect, `expected Response redirect, got ${error}`);
    assert.equal(redirect.status, 302);
    assert.equal(redirect.location, "/login");
  }
}

const inspectionPage = await import("../../app/routes/inspection-page.tsx");
const inspectionLastAnswers = await import(
  "../../app/routes/inspection-last-answers.tsx"
);
const inspectionOpenActions = await import(
  "../../app/routes/inspection-open-actions.tsx"
);
const inspectionWeekStatus = await import(
  "../../app/routes/inspection-week-status.tsx"
);
const inspectionRecord = await import("../../app/routes/inspection-record.tsx");
const permitPage = await import("../../app/routes/permit-page.tsx");
const logoutRoute = await import("../../app/routes/logout.tsx");

await expectLoginRedirect(() =>
  inspectionPage.loader({
    request: new Request("http://localhost/inspections/does-not-exist"),
    params: { inspectionId: "does-not-exist" },
  }),
);

await expectLoginRedirect(() =>
  inspectionLastAnswers.loader({
    request: new Request(
      "http://localhost/inspections/does-not-exist/last-answers",
    ),
    params: { inspectionId: "does-not-exist" },
  }),
);

await expectLoginRedirect(() =>
  inspectionOpenActions.loader({
    request: new Request(
      "http://localhost/inspections/does-not-exist/open-actions",
    ),
    params: { inspectionId: "does-not-exist" },
  }),
);

await expectLoginRedirect(() =>
  inspectionWeekStatus.loader({
    request: new Request(
      "http://localhost/inspections/does-not-exist/week-status",
    ),
    params: { inspectionId: "does-not-exist" },
  }),
);

await expectLoginRedirect(() =>
  inspectionRecord.loader({
    request: new Request(
      "http://localhost/inspections/does-not-exist/records/run-1",
    ),
    params: { inspectionId: "does-not-exist", runId: "run-1" },
  }),
);

await expectLoginRedirect(() =>
  permitPage.loader({
    request: new Request("http://localhost/permits/does-not-exist"),
    params: { permitId: "does-not-exist" },
  }),
);

{
  const response = await logoutRoute.loader({
    request: new Request("http://localhost/logout"),
  });
  assert.equal(response.status, 302);
  assert.equal(response.headers.get("Location"), "/login");
  assert.equal(response.headers.get("Set-Cookie"), null);
}

console.log("auth-before-lookup integration tests passed");
