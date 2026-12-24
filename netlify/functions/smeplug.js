import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

const ALLOWED_ORIGIN = "https://transcendent-dragon-a49926.netlify.app";
const SMEPLUG_BASE_URL = "https://smeplug.ng/api/v1";

let auth;

function getFirebaseAuth() {
  if (auth) return auth;

  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!serviceAccountJson) {
    throw new Error("Firebase service credentials are not configured");
  }

  const credentials = JSON.parse(serviceAccountJson);
  const app = getApps().length
    ? getApps()[0]
    : initializeApp({ credential: cert(credentials) });

  auth = getAuth(app);
  return auth;
}

function response(statusCode, payload, origin = "") {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": origin === ALLOWED_ORIGIN ? ALLOWED_ORIGIN : ALLOWED_ORIGIN,
      "Access-Control-Allow-Headers": "Authorization, Content-Type",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Vary": "Origin"
    },
    body: JSON.stringify(payload)
  };
}

async function verifyCustomer(event) {
  const authorization = event.headers?.authorization || event.headers?.Authorization || "";
  const idToken = authorization.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length)
    : "";

  if (!idToken) {
    const error = new Error("Login required");
    error.statusCode = 401;
    throw error;
  }

  return getFirebaseAuth().verifyIdToken(idToken);
}

async function callSmeplug(path) {
  const privateKey = process.env.SMEPLUG_PRIVATE_KEY;
  if (!privateKey) {
    throw new Error("SMEPlug server key is not configured");
  }

  const upstream = await fetch(`${SMEPLUG_BASE_URL}${path}`, {
    method: "GET",
    headers: {
      "Authorization": `Bearer ${privateKey}`,
      "Accept": "application/json"
    },
    signal: AbortSignal.timeout(12000)
  });

  const raw = await upstream.text();
  let data;
  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    throw new Error("SMEPlug returned an unreadable response");
  }

  if (!upstream.ok) {
    const error = new Error("SMEPlug request failed");
    error.statusCode = upstream.status === 429 ? 503 : 502;
    throw error;
  }

  return data;
}

export const handler = async (event) => {
  const origin = event.headers?.origin || event.headers?.Origin || "";

  if (event.httpMethod === "OPTIONS") {
    return response(204, {}, origin);
  }

  if (event.httpMethod !== "GET") {
    return response(405, { error: "Method not allowed" }, origin);
  }

  try {
    const user = await verifyCustomer(event);
    const resource = event.queryStringParameters?.resource;

    if (resource === "networks") {
      const result = await callSmeplug("/networks");
      return response(200, result, origin);
    }

    if (resource === "plans") {
      const result = await callSmeplug("/data/plans");
      return response(200, result, origin);
    }

    if (resource === "wallet") {
      if (user.admin !== true) {
        return response(403, { error: "Admin access required" }, origin);
      }
      const result = await callSmeplug("/account/balance");
      return response(200, result, origin);
    }

    return response(400, {
      error: "Unknown resource. Use networks, plans, or wallet."
    }, origin);
  } catch (error) {
    const statusCode = error.statusCode || 503;
    const safeMessage = statusCode === 401
      ? "Please sign in again."
      : statusCode === 403
        ? "Admin access required."
        : "Service is temporarily unavailable.";

    return response(statusCode, { error: safeMessage }, origin);
  }
};
