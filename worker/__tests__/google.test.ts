import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair } from "jose";
import { beforeAll, describe, expect, it } from "vitest";
import { verifyGoogleCredential } from "../google";

const CLIENT = "sukihan.apps.googleusercontent.com";
type Keys = Awaited<ReturnType<typeof generateKeyPair>>;
let google: Keys, stranger: Keys, published: ReturnType<typeof createLocalJWKSet>;

beforeAll(async () => {
  [google, stranger] = await Promise.all([generateKeyPair("RS256"), generateKeyPair("RS256")]);
  published = createLocalJWKSet({ keys: [{ ...(await exportJWK(google.publicKey)), alg: "RS256" }] });
});

const token = (o: { audience?: string; issuer?: string; expires?: string; signer?: Keys } = {}) =>
  new SignJWT({}).setProtectedHeader({ alg: "RS256" }).setSubject("google-123").setIssuedAt()
    .setAudience(o.audience ?? CLIENT).setIssuer(o.issuer ?? "https://accounts.google.com").setExpirationTime(o.expires ?? "1h")
    .sign((o.signer ?? google).privateKey);

describe("verifyGoogleCredential", () => {
  it("returns the account id of a genuine token", async () => {
    await expect(verifyGoogleCredential(await token(), CLIENT, published)).resolves.toBe("google-123");
  });
  it("refuses a token made for another site", async () => {
    await expect(verifyGoogleCredential(await token({ audience: "someone-else" }), CLIENT, published)).rejects.toThrow();
  });
  it("refuses a token from another issuer", async () => {
    await expect(verifyGoogleCredential(await token({ issuer: "https://evil.example" }), CLIENT, published)).rejects.toThrow();
  });
  it("refuses an expired token", async () => {
    await expect(verifyGoogleCredential(await token({ expires: "-1h" }), CLIENT, published)).rejects.toThrow();
  });
  it("refuses a token Google didn't sign", async () => {
    await expect(verifyGoogleCredential(await token({ signer: stranger }), CLIENT, published)).rejects.toThrow();
  });
  it("refuses everything until a client id is set", async () => {
    await expect(verifyGoogleCredential(await token({ audience: "" }), "", published)).rejects.toThrow("GOOGLE_CLIENT_ID");
  });
});
