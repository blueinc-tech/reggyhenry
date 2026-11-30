/**
 * Cloudflare Turnstile ("I'm not a robot" check) on every public and admin form.
 * The widget needs TURNSTILE_SITE_KEY; the server check needs TURNSTILE_SECRET_KEY.
 * Without the secret the check is skipped, so the site keeps working until the
 * keys are added in Vercel (Project → Settings → Environment Variables).
 *
 * No "server-only" import, so tests can run it; nothing here reaches the browser
 * except the public site key.
 */

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/** The form field the widget adds to the form it sits in. */
export const TURNSTILE_FIELD = "cf-turnstile-response";

export const TURNSTILE_FAILED = "Please complete the security check above the button and try again.";

/** Public site key for the widget, or "" when Turnstile is not configured. */
export function turnstileSiteKey(): string {
	return process.env.TURNSTILE_SITE_KEY?.trim() ?? "";
}

/** True when the token from the widget is valid (or Turnstile is not configured). */
export async function verifyTurnstile(token: unknown, ip?: string | null): Promise<boolean> {
	const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
	if (!secret) return true;
	if (typeof token !== "string" || !token || token.length > 2048) return false;
	try {
		const body = new URLSearchParams({ secret, response: token });
		if (ip && ip !== "unknown") body.set("remoteip", ip);
		const res = await fetch(VERIFY_URL, { method: "POST", body, signal: AbortSignal.timeout(8000), cache: "no-store" });
		const data = (await res.json()) as { success?: boolean; "error-codes"?: string[] };
		if (!data.success) console.warn("[turnstile] check failed", data["error-codes"]);
		return data.success === true;
	} catch (err) {
		console.error("[turnstile] verification unavailable", err);
		return false;
	}
}
