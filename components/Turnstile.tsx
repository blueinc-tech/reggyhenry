"use client";

import { useEffect, useRef } from "react";

/**
 * Cloudflare Turnstile widget for the admin's sign-in and setup forms. The page
 * passes the site key (TURNSTILE_SITE_KEY); with no key nothing is shown. The
 * widget adds a hidden "cf-turnstile-response" field to the form it sits in.
 * Public pages use the same widget through public/legacy/rhagf.js.
 */

type TurnstileApi = {
	render: (el: HTMLElement, opts: Record<string, unknown>) => string;
	reset: (id: string) => void;
	remove: (id: string) => void;
};

declare global {
	interface Window {
		turnstile?: TurnstileApi;
	}
}

const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let loading: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
	if (window.turnstile) return Promise.resolve(window.turnstile);
	loading ??= new Promise<TurnstileApi>((resolve, reject) => {
		const s = document.createElement("script");
		s.src = SCRIPT;
		s.async = true;
		s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("Turnstile failed to load")));
		s.onerror = () => {
			loading = null;
			reject(new Error("Turnstile failed to load"));
		};
		document.head.appendChild(s);
	});
	return loading;
}

/** `resetSignal`: a new value resets the widget, since each token works only once. */
export function Turnstile({ siteKey, resetSignal }: { siteKey: string; resetSignal?: unknown }) {
	const box = useRef<HTMLDivElement>(null);
	const widget = useRef<string | null>(null);
	const firstSignal = useRef(true);

	useEffect(() => {
		if (!siteKey || !box.current) return;
		let cancelled = false;
		const el = box.current;
		loadTurnstile()
			.then((api) => {
				if (!cancelled) widget.current = api.render(el, { sitekey: siteKey, theme: "light", size: "flexible" });
			})
			.catch(() => undefined);
		return () => {
			cancelled = true;
			if (widget.current && window.turnstile) window.turnstile.remove(widget.current);
			widget.current = null;
		};
	}, [siteKey]);

	useEffect(() => {
		if (firstSignal.current) {
			firstSignal.current = false;
			return;
		}
		if (widget.current && window.turnstile) window.turnstile.reset(widget.current);
	}, [resetSignal]);

	if (!siteKey) return null;
	return <div ref={box} className="adm-turnstile" />;
}
