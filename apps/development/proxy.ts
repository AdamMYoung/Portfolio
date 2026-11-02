import { type NextRequest, NextResponse } from "next/server";
import { routeOf } from "./app/routes";

/** Content negotiation: `Accept: text/markdown` gets app/md/[id] instead of
 *  the HTML desktop. The matcher's `has` keeps browsers from ever hitting this. */
export function proxy(request: NextRequest) {
  const route = routeOf(request.nextUrl.pathname);
  if (!route) return;
  return NextResponse.rewrite(new URL(`/md/${route.id}`, request.url));
}

export const config = {
  matcher: [
    {
      source: "/((?!_next|ingest|md/).*)",
      has: [{ type: "header", key: "accept", value: "(.*)text/markdown(.*)" }],
    },
  ],
};
