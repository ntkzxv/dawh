import { betterAuth } from "better-auth";
import { admin } from "better-auth/plugins";

import { sendVerificationEmail } from "@/lib/auth/email";
import { dbPool } from "@/lib/core/db/pool";

const oneDay = 60 * 60 * 24;
function normalizeAuthOrigin(value: string) {
  const candidate = value.trim();
  try {
    const url = new URL(candidate);
    if (url.protocol === "http:" || url.protocol === "https:") {
      return url.origin;
    }
  } catch {
    // Keep host-only and wildcard patterns supported by Better Auth.
  }
  return candidate.replace(/\/+$/, "");
}

const baseURL = normalizeAuthOrigin(
  process.env.BETTER_AUTH_URL?.trim() || "http://localhost:3000",
);
const authEmailEnabled = process.env.AUTH_EMAIL_ENABLED === "true";
const trustedOrigins = [
  baseURL,
  // Keep the production app origin trusted even if BETTER_AUTH_URL is missing
  // or contains an auth route instead of the site origin.
  "https://dawh.vercel.app",
  ...(process.env.BETTER_AUTH_TRUSTED_ORIGINS ?? "")
    .split(",")
    .map(normalizeAuthOrigin)
    .filter(Boolean),
];

const createAuth = () =>
  betterAuth({
    appName: "DAWH",
    baseURL,
    secret: process.env.BETTER_AUTH_SECRET,
    trustedOrigins,
    database: dbPool,
    advanced: {
      cookiePrefix: "dawh",
      defaultCookieAttributes: {
        httpOnly: true,
        path: "/",
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
      },
    },
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      requireEmailVerification: authEmailEnabled,
    },
    emailVerification: {
      sendOnSignUp: authEmailEnabled,
      sendOnSignIn: false,
      autoSignInAfterVerification: true,
      ...(authEmailEnabled
        ? {
            sendVerificationEmail: ({ user, url }: { user: { email: string }; url: string }) =>
              sendVerificationEmail({ email: user.email, url }),
          }
        : {}),
    },
    user: {
      changeEmail: {
        // The application has a password-confirmed direct-change endpoint.
        // Keep Better Auth's verification-email change flow unavailable.
        enabled: false,
      },
    },
    session: {
      expiresIn: oneDay * 7,
      updateAge: oneDay,
      // Signed session cookie skips 2 DB lookups per request; revoke/ban takes effect within maxAge.
      cookieCache: { enabled: true, maxAge: 60 },
    },
    rateLimit: {
      enabled: true,
      storage: "database",
      window: 60,
      max: 100,
    },
    plugins: [admin()],
  });

type BetterAuthInstance = ReturnType<typeof createAuth>;

const globalForBetterAuth = globalThis as typeof globalThis & {
  dawhBetterAuth?: BetterAuthInstance;
};

export const auth =
  globalForBetterAuth.dawhBetterAuth ??
  createAuth();

if (process.env.NODE_ENV !== "production") {
  globalForBetterAuth.dawhBetterAuth = auth;
}
