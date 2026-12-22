import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";

const googleKeys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));

/**
 * Checks a Google ID token's signature, issuer, audience and expiry, and returns the account's permanent id.
 * Throws when the token isn't genuine or was issued for another site.
 */
export async function verifyGoogleCredential(credential: string, clientId: string, keys: JWTVerifyGetKey = googleKeys): Promise<string> {
  if (!clientId) throw new Error("GOOGLE_CLIENT_ID is not set");
  const { payload } = await jwtVerify(credential, keys, {
    issuer: ["https://accounts.google.com", "accounts.google.com"],
    audience: clientId,
    algorithms: ["RS256"],
    requiredClaims: ["sub", "exp"],
  });
  if (!payload.sub) throw new Error("Google token has no account id");
  return payload.sub;
}
