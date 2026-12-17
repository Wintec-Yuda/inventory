"use client";

import { useEffect } from "react";

/** Entering the app from the long landing page should start at the top, not keep its scroll position. */
export function ScrollToTop() {
	useEffect(() => {
		window.scrollTo(0, 0);
	}, []);
	return null;
}
