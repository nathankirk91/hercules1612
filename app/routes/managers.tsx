import { redirect } from "react-router";

import type { Route } from "./+types/managers";

import { requireUser } from "~/lib/auth.server";

/** Legacy path — managers management moved to Users. */
export async function loader({ request }: Route.LoaderArgs) {
  await requireUser(request, "/managers");
  throw redirect("/users");
}

export default function ManagersRedirect() {
  return null;
}
