import crypto from "crypto";

let fallbackDevSecret = null;

export function getJwtSecret() {
  const configured = (process.env.jwt_key || process.env.JWT_SECRET || "").trim();
  if (configured) return configured;

  if (process.env.NODE_ENV === "production") {
    console.warn("[Security Warning] JWT_SECRET / jwt_key is not set in production environment.");
  }
  if (!fallbackDevSecret) {
    fallbackDevSecret = process.env.DEV_JWT_FALLBACK || crypto.randomBytes(32).toString("hex");
  }
  return fallbackDevSecret;
}

export function getAuthCookieOptions(includeMaxAge = true) {
  const isProd = process.env.NODE_ENV === "production";
  const opts = {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
  };
  if (includeMaxAge) {
    opts.maxAge = 7 * 24 * 60 * 60 * 1000;
  }
  return opts;
}

export function normalizeEmail(email) {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

export function pickOnboardingFields(body) {
  const { fullName, bio, nativeLanguage, learningLanguage, location, profilePic } = body || {};
  const payload = {
    fullName: typeof fullName === "string" ? fullName.trim() : "",
    bio: typeof bio === "string" ? bio.trim() : "",
    nativeLanguage: typeof nativeLanguage === "string" ? nativeLanguage.trim() : "",
    learningLanguage: typeof learningLanguage === "string" ? learningLanguage.trim() : "",
    location: typeof location === "string" ? location.trim() : "",
    isOnboarded: true,
  };
  if (typeof profilePic === "string" && profilePic.trim()) {
    payload.profilePic = profilePic.trim();
  }
  return payload;
}

export function sanitizeUser(userDoc) {
  if (!userDoc) return null;
  const obj = typeof userDoc.toObject === "function" ? userDoc.toObject() : { ...userDoc };
  delete obj.password;
  return obj;
}
