import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "demo_user";

/** "/" is the public landing page (with the role picker). Everything else needs a demo session. */
export function middleware(req: NextRequest) {
	const { pathname } = req.nextUrl;

	// Old links to the role picker land on the demo section of the landing page.
	if (pathname === "/login") {
		const url = new URL("/", req.url);
		const next = req.nextUrl.searchParams.get("next");
		if (next) url.searchParams.set("next", next);
		url.hash = "demo";
		return NextResponse.redirect(url);
	}
	if (pathname === "/") return NextResponse.next();

	if (!req.cookies.has(SESSION_COOKIE)) {
		const url = new URL("/", req.url);
		url.searchParams.set("next", pathname + req.nextUrl.search);
		url.hash = "demo";
		return NextResponse.redirect(url);
	}
	return NextResponse.next();
}

export const config = {
	matcher: ["/((?!api|_next|favicon.ico|.*\\..*).*)"],
};
