const SCRIPT = "https://accounts.google.com/gsi/client";

interface GoogleId {
  initialize(o: { client_id: string; ux_mode: "popup"; callback: (r: { readonly credential: string }) => void }): void;
  renderButton(el: HTMLElement, o: { theme: "outline"; size: "large"; shape: "pill"; text: "signin_with" }): void;
}
type WithGoogle = Window & { readonly google?: { readonly accounts?: { readonly id?: GoogleId } } };
const googleId = (): GoogleId | undefined => (window as WithGoogle).google?.accounts?.id;

function loadScript(): Promise<void> {
  if (googleId()) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.onload = () => resolve();
    script.onerror = () => { script.remove(); reject(new Error("Google sign-in could not load")); };
    document.head.append(script);
  });
}

/** Draws Google's own button. Its script loads only now, so players who never sign in never contact Google. */
export async function showGoogleButton(el: HTMLElement, clientId: string, onCredential: (credential: string) => void): Promise<void> {
  await loadScript();
  const id = googleId();
  if (!id) throw new Error("Google sign-in could not start");
  id.initialize({ client_id: clientId, ux_mode: "popup", callback: (r) => onCredential(r.credential) });
  id.renderButton(el, { theme: "outline", size: "large", shape: "pill", text: "signin_with" });
}
