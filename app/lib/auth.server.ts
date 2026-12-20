import { redirect } from "react-router";
import { Authenticator } from "remix-auth";
import { FormStrategy } from "remix-auth-form";

import {
  commitSession,
  cookieSessionVersion,
  getSession,
  isAbsoluteSessionExpired,
  SESSION_CREATED_AT_KEY,
  SESSION_TOUCHED_AT_KEY,
  SESSION_VERSION_KEY,
  sessionStorage,
} from "~/lib/session.server";
import {
  canManageOperators,
  canManageUsers,
  canReviewRuns,
  type UserRole,
} from "~/lib/roles";
import {
  findAuthSessionUserById,
  verifyLogin,
  type AuthUser,
} from "~/lib/user.server";

export const authenticator = new Authenticator<AuthUser>();

authenticator.use(
  new FormStrategy(async ({ form }) => {
    const email = String(form.get("email") ?? "");
    const password = String(form.get("password") ?? "");

    if (!email || !password) {
      throw new Error("Email and password are required.");
    }

    return verifyLogin(email, password);
  }),
  "user-pass",
);

export { sessionStorage };

export async function getUser(request: Request): Promise<AuthUser | null> {
  const session = await getSession(request.headers.get("Cookie"));
  const sessionUser = session.get("user") as AuthUser | undefined;
  if (!sessionUser?.id) {
    return null;
  }

  if (isAbsoluteSessionExpired(session.get(SESSION_CREATED_AT_KEY))) {
    return null;
  }

  const live = await findAuthSessionUserById(sessionUser.id);
  if (!live) {
    return null;
  }

  if (
    live.sessionVersion !==
    cookieSessionVersion(session.get(SESSION_VERSION_KEY))
  ) {
    return null;
  }

  return {
    id: live.id,
    email: live.email,
    name: live.name,
    role: live.role,
    roles: live.roles,
  };
}

export async function requireUser(
  request: Request,
  returnTo?: string,
): Promise<AuthUser> {
  const user = await getUser(request);
  if (user) {
    return user;
  }

  const session = await getSession(request.headers.get("Cookie"));
  const hadSessionUser = Boolean(
    (session.get("user") as AuthUser | undefined)?.id,
  );
  if (hadSessionUser) {
    throw redirect("/login", {
      headers: {
        "Set-Cookie": await sessionStorage.destroySession(session),
      },
    });
  }

  if (returnTo) {
    session.set("returnTo", returnTo);
  }

  throw redirect("/login", {
    headers: {
      "Set-Cookie": await commitSession(session),
    },
  });
}

export async function requireRole(
  request: Request,
  roles: UserRole[],
  returnTo?: string,
): Promise<AuthUser> {
  const user = await requireUser(request, returnTo);
  if (!roles.includes(user.role)) {
    throw redirect("/");
  }
  return user;
}

export async function requireReviewer(
  request: Request,
  returnTo = "/approvals",
): Promise<AuthUser> {
  const user = await requireUser(request, returnTo);
  if (!canReviewRuns(user.role)) {
    throw redirect("/");
  }
  return user;
}

export async function requireOperatorManager(
  request: Request,
  returnTo = "/inspections/manage",
): Promise<AuthUser> {
  const user = await requireUser(request, returnTo);
  if (!canManageOperators(user.role)) {
    throw redirect("/");
  }
  return user;
}

export async function requireAdmin(
  request: Request,
  returnTo = "/users",
): Promise<AuthUser> {
  const user = await requireUser(request, returnTo);
  if (!canManageUsers(user.role)) {
    throw redirect("/");
  }
  return user;
}

export async function createUserSession(request: Request, user: AuthUser) {
  const session = await getSession(request.headers.get("Cookie"));
  const returnTo = (session.get("returnTo") as string | undefined) ?? "/";
  const live = await findAuthSessionUserById(user.id);
  const now = Date.now();
  session.unset("returnTo");
  session.set(
    "user",
    live
      ? {
          id: live.id,
          email: live.email,
          name: live.name,
          role: live.role,
          roles: live.roles,
        }
      : user,
  );
  session.set(SESSION_TOUCHED_AT_KEY, now);
  session.set(SESSION_CREATED_AT_KEY, now);
  session.set(SESSION_VERSION_KEY, live?.sessionVersion ?? 0);

  return redirect(returnTo, {
    headers: {
      "Set-Cookie": await commitSession(session),
    },
  });
}

export async function logout(request: Request) {
  const session = await getSession(request.headers.get("Cookie"));
  return redirect("/login", {
    headers: {
      "Set-Cookie": await sessionStorage.destroySession(session),
    },
  });
}
