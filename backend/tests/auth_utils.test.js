import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getAuthCookieOptions, getJwtSecret, normalizeEmail, pickOnboardingFields, sanitizeUser } from "../src/lib/authUtils.js";

describe("Streamify auth & sanitization hardening", () => {
  it("normalizes email casing and whitespace consistently across signup and login", () => {
    assert.equal(normalizeEmail("  Ansh.Tiwari@Example.COM  "), "ansh.tiwari@example.com");
    assert.equal(normalizeEmail(null), "");
  });

  it("matches set-cookie and clear-cookie attributes for same-origin production logout", () => {
    const setOpts = getAuthCookieOptions(true);
    const clearOpts = getAuthCookieOptions(false);
    assert.equal(setOpts.httpOnly, true);
    assert.equal(setOpts.sameSite, "lax");
    assert.equal(clearOpts.sameSite, setOpts.sameSite);
    assert.equal(clearOpts.path, setOpts.path);
    assert.equal("maxAge" in clearOpts, false);
  });

  it("strips mass-assignment and sensitive fields cleanly", () => {
    const clean = pickOnboardingFields({
      fullName: " Ansh ",
      bio: " Builder ",
      nativeLanguage: "hindi",
      learningLanguage: "english",
      location: "Lucknow",
      friends: ["hacked_id"],
      password: "plaintext_override",
      isOnboarded: false,
    });
    assert.equal("friends" in clean, false);
    assert.equal("password" in clean, false);
    assert.equal(clean.isOnboarded, true);

    const safeUser = sanitizeUser({ _id: "1", email: "a@b.com", password: "hashed_secret" });
    assert.equal("password" in safeUser, false);
    assert.ok(getJwtSecret().length > 10);
  });
});
