import { Capacitor } from "@capacitor/core";
import { SocialLogin } from "@capgo/capacitor-social-login";
import { supabase } from "@/integrations/supabase/client";

/** Public identifier of the "Sommyart Music Web" client in Google Cloud (not a secret). */
export const GOOGLE_WEB_CLIENT_ID = "11202798235-ibp90hgeddg9nv0d6juddmqh3t8hiu74.apps.googleusercontent.com";

const isNative = () => Capacitor.isNativePlatform();

let ready: Promise<void> | null = null;
function initNative() {
  ready ??= SocialLogin.initialize({ google: { webClientId: GOOGLE_WEB_CLIENT_ID } }).catch((e) => {
    ready = null;
    throw e;
  });
  return ready;
}

/** Asks Android for a Google ID token (the phone's own account picker). */
async function nativeIdToken(): Promise<string> {
  await initNative();
  const res = await SocialLogin.login({
    provider: "google",
    options: { scopes: ["email", "profile"], filterByAuthorizedAccounts: false },
  });
  const result: any = res.result;
  if (!result?.idToken) throw new Error("Google did not return a sign-in token. Please try again.");
  return result.idToken as string;
}

/** True when the person closed the Google window on purpose. */
export const wasCancelled = (e: any) => /cancel|dismiss|closed|user.*(abort|denied)|no credential/i.test(String(e?.message ?? e));

/** Sign in, or sign up, with Google. On the web the page leaves and comes back signed in. */
export async function signInWithGoogle() {
  if (isNative()) {
    const token = await nativeIdToken();
    const { error } = await supabase.auth.signInWithIdToken({ provider: "google", token });
    if (error) throw new Error(error.message);
    return;
  }
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: window.location.origin, queryParams: { prompt: "select_account" } },
  });
  if (error) throw new Error(error.message);
}

/** Adds Google to the account that is signed in now (so a username-and-PIN account keeps all its data). */
export async function linkGoogle() {
  if (isNative()) {
    const token = await nativeIdToken();
    const { error } = await supabase.auth.linkIdentity({ provider: "google", token });
    if (error) throw new Error(error.message);
    return;
  }
  const { error } = await supabase.auth.linkIdentity({
    provider: "google",
    options: { redirectTo: `${window.location.origin}/profile` },
  });
  if (error) throw new Error(error.message);
}

/** The Google address linked to the signed-in account, if there is one. */
export async function linkedGoogleEmail(): Promise<string | null> {
  const { data } = await supabase.auth.getUserIdentities();
  const g = data?.identities?.find((i) => i.provider === "google");
  return g ? ((g.identity_data as any)?.email ?? "Google") : null;
}
