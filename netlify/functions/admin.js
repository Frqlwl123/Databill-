
import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

let auth;

function getFirebaseAuth() {
  if (auth) return auth;

  const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT;

  if (!serviceAccount) {
    throw new Error("Firebase credentials are not configured");
  }

  const credentials = JSON.parse(serviceAccount);

  const app = getApps().length
    ? getApps()[0]
    : initializeApp({ credential: cert(credentials) });

  auth = getAuth(app);
  return auth;
}

export const handler = async (event) => {
  if (event.httpMethod !== "GET") {
    return {
      statusCode: 405,
      body: JSON.stringify({ error: "Method not allowed" })
    };
  }

  try {
    const header = event.headers.authorization || "";
    const token = header.startsWith("Bearer ")
      ? header.slice(7)
      : "";

    if (!token) {
      return {
        statusCode: 401,
        body: JSON.stringify({ error: "Login required" })
      };
    }

    const decoded = await getFirebaseAuth().verifyIdToken(token);

    if (decoded.admin !== true) {
      return {
        statusCode: 403,
        body: JSON.stringify({ error: "Admin access denied" })
      };
    }

    return {
      statusCode: 200,
      body: JSON.stringify({
        success: true,
        message: "Admin authorization verified"
      })
    };
  } catch (error) {
    return {
      statusCode: 401,
      body: JSON.stringify({ error: "Authentication failed" })
    };
  }
};
