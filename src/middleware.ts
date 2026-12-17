import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "demo_user";

export function middleware(req: NextRequest) {
	const signedIn = req.cookies.has(SESSION_COOKIE);
	const { pathname } = req.nextUrl;

	if (pathname === "/login") {
		return signedIn ? NextResponse.redirect(new URL("/dashboard", req.url)) : NextResponse.next();
	}
	if (!signedIn) {
		const url = new URL("/login", req.url);
		if (pathname !== "/") url.searchParams.set("next", pathname + req.nextUrl.search);
		return NextResponse.redirect(url);
	}
	return NextResponse.next();
}

export const config = {
	matcher: ["/((?!api|_next|favicon.ico|.*\\..*).*)"],
};
