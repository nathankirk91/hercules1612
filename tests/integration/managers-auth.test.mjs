import assert from "node:assert/strict";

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

const managersRoute = await import("../../app/routes/managers.tsx");

try {
  await managersRoute.loader({
    request: new Request("http://localhost/managers"),
  });
  assert.fail("expected /managers to require auth");
} catch (error) {
  const redirect = redirectLocation(error);
  assert.ok(redirect, `expected Response redirect, got ${error}`);
  assert.equal(redirect.status, 302);
  assert.equal(redirect.location, "/login");
}

console.log("managers-auth integration tests passed");
