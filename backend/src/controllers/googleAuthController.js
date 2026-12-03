import crypto from "crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { OAuth2Client } from "google-auth-library";
import { pool } from "../config/db.js";

const STATE_COOKIE = "g_oauth_state";

const isProd = () => process.env.NODE_ENV === "production";

const getClient = () => {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI } = process.env;
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !GOOGLE_REDIRECT_URI) {
    throw new Error("Google OAuth env vars are not configured.");
  }
  return new OAuth2Client(GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI);
};

const frontendUrl = () => process.env.FRONTEND_URL || "http://localhost:5173";

const failRedirect = (res, role, reason) => {
  const page = role === "doctor" ? "/doctor-auth" : "/auth";
  return res.redirect(`${frontendUrl()}${page}?error=${encodeURIComponent(reason)}`);
};

// Step 1: send the browser to Google. `role` is bound into the signed state.
export const startGoogleAuth = (role) => (req, res) => {
  try {
    const client = getClient();
    const nonce = crypto.randomBytes(24).toString("hex");
    const state = `${role}.${nonce}`;

    // SameSite=lax is enough: the callback is a top-level GET navigation from Google.
    res.cookie(STATE_COOKIE, state, {
      httpOnly: true,
      secure: isProd(),
      sameSite: "lax",
      maxAge: 10 * 60 * 1000,
    });

    const url = client.generateAuthUrl({
      scope: ["openid", "email", "profile"],
      state,
      prompt: "select_account",
    });
    return res.redirect(url);
  } catch (error) {
    console.error("Google auth start error:", error);
    return failRedirect(res, role, "google_not_configured");
  }
};

// Step 2: Google redirects back here with ?code&state.
export const googleCallback = async (req, res) => {
  const { code, state, error } = req.query;
  const cookieState = req.cookies?.[STATE_COOKIE];
  res.clearCookie(STATE_COOKIE, { httpOnly: true, secure: isProd(), sameSite: "lax" });

  const role = typeof state === "string" && state.startsWith("doctor.") ? "doctor" : "user";

  if (error) return failRedirect(res, role, "google_denied");

  // CSRF check: state must match the cookie we set in step 1.
  const a = Buffer.from(String(state || ""));
  const b = Buffer.from(String(cookieState || ""));
  if (!code || a.length === 0 || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return failRedirect(res, role, "invalid_state");
  }

  try {
    const client = getClient();
    const { tokens } = await client.getToken(String(code));
    const ticket = await client.verifyIdToken({
      idToken: tokens.id_token,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const profile = ticket.getPayload();

    if (!profile?.email || !profile.email_verified) {
      return failRedirect(res, role, "email_not_verified");
    }

    const email = profile.email.toLowerCase();
    const name = (profile.name || email.split("@")[0]).slice(0, 100);
    const table = role === "doctor" ? '"Doctor"' : '"User"';

    let result = await pool.query(
      `SELECT id FROM ${table} WHERE LOWER(email) = LOWER($1)`,
      [email]
    );

    if (result.rows.length === 0) {
      // Password column is NOT NULL; store an unguessable hash so password login can't be used.
      const placeholder = await bcrypt.hash(crypto.randomBytes(32).toString("hex"), 10);
      result = await pool.query(
        `INSERT INTO ${table} (name, email, password) VALUES ($1, $2, $3) RETURNING id`,
        [name, email, placeholder]
      );
    }

    const id = result.rows[0].id;
    const token = jwt.sign({ id, role }, process.env.JWT_SECRET, { expiresIn: "7d" });

    res.cookie("token", token, {
      httpOnly: true,
      secure: isProd(),
      sameSite: isProd() ? "none" : "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    // Token goes in the URL fragment so it is never sent to a server or logged.
    return res.redirect(`${frontendUrl()}/auth/google/success#token=${token}&role=${role}`);
  } catch (err) {
    console.error("Google callback error:", err);
    return failRedirect(res, role, "google_failed");
  }
};
