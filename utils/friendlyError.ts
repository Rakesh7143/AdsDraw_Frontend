// What the user reads when something goes wrong.
//
// The server already sends short, user-facing messages ("Please watch the full ad before
// continuing.", "Daily ad limit reached"). Anything else - a crash, a database/queue
// problem, a phone with no internet, an HTML error page from a proxy - must never be shown
// as-is. friendlyError() keeps the good messages and replaces the technical ones.
//
// installFriendlyFetch() wraps fetch() once for requests to our server, so even screens that
// call fetch directly get: no internet -> a clear Error; 5xx / non-JSON error pages -> a tidy
// JSON body with a professional message (res.json() never fails with "JSON Parse error").
import { BASE_URL } from '@/constants/config';

export const MESSAGES = {
  network: 'No internet connection. Please check your connection and try again.',
  server: 'Something went wrong on our side. Please try again in a moment.',
  busy: 'Our service is busy right now. Please try again in a moment.',
  session: 'Your session has expired. Please log in again.',
  generic: 'Something went wrong. Please try again.',
} as const;

// Text that must never reach a user: transport, parser, runtime and server internals.
const TECHNICAL = [
  /network request failed/i, /failed to fetch/i, /networkerror/i, /network error/i, /timed? ?out/i, /abort/i,
  /json parse/i, /unexpected (token|character|end)/i, /syntaxerror/i, /typeerror/i, /referenceerror/i,
  /undefined is not/i, /null is not/i, /cannot read propert/i, /is not a function/i, /nonetype/i,
  /http error/i, /status:? ?\d{3}/i, /request failed \(\d{3}\)/i,
  /traceback/i, /exception/i, /operationalerror/i, /integrityerror/i, /programmingerror/i, /database/i,
  /\bsql\b/i, /postgres|psycopg|sqlite|redis|celery|gunicorn|nginx|django/i, /connection (refused|reset)/i,
  /econn|enotfound|eai_again/i, /<html|<!doctype/i, /\w\.py\b|\w\.tsx?\b|\bline \d+/i, /given token|token_not_valid/i,
  /authentication credentials/i, /SESSION_EXPIRED/,
];

const looksTechnical = (msg: string) => !msg.trim() || msg.length > 220 || TECHNICAL.some((re) => re.test(msg));

const NETWORKISH = [/network request failed/i, /failed to fetch/i, /networkerror/i, /network error/i, /timed? ?out/i,
  /connection (refused|reset)/i, /econn|enotfound|eai_again/i];

/**
 * A message safe to show the user.
 * `input` can be an Error, a server JSON body ({error|message|detail}), or a string.
 * `fallback` is what to say when the real message is technical (e.g. 'Could not load games.').
 */
export function friendlyError(input: unknown, fallback: string = MESSAGES.generic): string {
  let msg = '';
  if (typeof input === 'string') msg = input;
  else if (input instanceof Error) msg = input.message;
  else if (input && typeof input === 'object') {
    const o = input as any;
    msg = String(o.error || o.message || o.detail || '');
  }
  if (msg === 'SESSION_EXPIRED') return MESSAGES.session;
  if (NETWORKISH.some((re) => re.test(msg))) return MESSAGES.network;
  if (looksTechnical(msg)) return fallback;
  return msg;
}

/** Friendly message for an HTTP status when the body has nothing usable. */
export function statusMessage(status: number): string {
  if (status === 401) return MESSAGES.session;
  if (status === 503 || status === 502 || status === 504) return MESSAGES.busy;
  if (status >= 500) return MESSAGES.server;
  return MESSAGES.generic;
}

let installed = false;

export function installFriendlyFetch() {
  if (installed || typeof globalThis.fetch !== 'function') return;
  installed = true;
  const original = globalThis.fetch.bind(globalThis);

  const wrapped: typeof fetch = async (input: any, init?: any) => {
    const url = typeof input === 'string' ? input : input?.url || String(input);
    if (!BASE_URL || !url.startsWith(BASE_URL)) return original(input, init);

    let res: Response;
    try {
      res = await original(input, init);
    } catch (e: any) {
      if (e?.name === 'AbortError') throw e; // the caller cancelled on purpose
      throw new Error(MESSAGES.network);
    }

    if (res.status < 400) return res;
    const type = res.headers.get('content-type') || '';
    if (res.status < 500 && type.includes('application/json')) return res; // curated server message

    // 5xx, or an HTML/plain error page (proxy, crash): replace with a tidy JSON body.
    let message = statusMessage(res.status);
    if (type.includes('application/json')) {
      try {
        const body = await res.clone().json();
        message = friendlyError(body, message);
      } catch {}
    }
    return new Response(JSON.stringify({ success: false, status: 'error', error: message, message }), {
      status: res.status,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  globalThis.fetch = wrapped;
}
