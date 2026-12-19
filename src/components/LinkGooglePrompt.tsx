import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { isPinAccount, hasPinLogin } from "@/lib/account";
import { linkGoogle, linkedGoogleEmail, wasCancelled } from "@/lib/googleAuth";

const SNOOZE_KEY = "sommyart-link-google-snooze";
const WEEK = 7 * 24 * 3600 * 1000;

/** Link button used on the Profile page and in the reminder below. */
export function useLinkGoogle() {
  const [busy, setBusy] = useState(false);
  const run = async (onDone?: () => void) => {
    setBusy(true);
    try {
      await linkGoogle();
      toast({ title: "Google linked", description: "You can now sign in with Google too." });
      onDone?.();
    } catch (e: any) {
      if (!wasCancelled(e)) toast({ title: "Could not link Google", description: e?.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}

/** A reminder for people who only use a username and PIN: link Google so the account can be recovered. */
export function LinkGooglePrompt() {
  const [show, setShow] = useState(false);
  const { busy, run } = useLinkGoogle();

  useEffect(() => {
    let off = false;
    const check = async () => {
      try {
        if (Number(localStorage.getItem(SNOOZE_KEY) ?? 0) > Date.now()) return setShow(false);
      } catch { /* not remembered */ }
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user;
      if (!user) return setShow(false);
      const pinOnly = isPinAccount(user.email) || (await hasPinLogin());
      if (!pinOnly || (await linkedGoogleEmail())) return setShow(false);
      if (!off) setShow(true);
    };
    check();
    const { data: sub } = supabase.auth.onAuthStateChange(() => void check());
    return () => {
      off = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  if (!show) return null;
  const later = () => {
    try { localStorage.setItem(SNOOZE_KEY, String(Date.now() + WEEK)); } catch { /* ignore */ }
    setShow(false);
  };
  return (
    <div className="fixed inset-x-3 top-3 z-50 mx-auto max-w-md rounded-lg border border-primary/40 bg-background/95 p-3 shadow-lg backdrop-blur" role="alert">
      <p className="text-sm font-medium">Link your Google account</p>
      <p className="mt-1 text-xs text-muted-foreground">
        You sign in with a username and PIN. Linking Google keeps your music, playlists and followers safe if you ever forget your PIN.
      </p>
      <div className="mt-2 flex gap-2">
        <Button size="sm" className="flex-1" disabled={busy} onClick={() => run(() => setShow(false))}>
          {busy ? "Please wait..." : "Link Google"}
        </Button>
        <Button size="sm" variant="ghost" onClick={later}>Later</Button>
      </div>
    </div>
  );
}
