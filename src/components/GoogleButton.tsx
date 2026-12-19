import { useState } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { signInWithGoogle, wasCancelled } from "@/lib/googleAuth";

const GoogleMark = () => (
  <svg viewBox="0 0 24 24" className="mr-2 h-4 w-4" aria-hidden="true">
    <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.4-1.7 4.1-5.5 4.1-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.5 14.6 2.5 12 2.5 6.8 2.5 2.6 6.7 2.6 12s4.2 9.5 9.4 9.5c5.4 0 9-3.8 9-9.2 0-.6-.1-1.1-.2-1.6H12z" />
  </svg>
);

/** "Continue with Google": signs in existing people and creates an account for new ones. */
export function GoogleButton() {
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (e: any) {
      if (!wasCancelled(e)) toast({ title: "Google sign-in failed", description: e?.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-3">
      <Button type="button" variant="outline" className="w-full border-primary/40" onClick={go} disabled={busy}>
        <GoogleMark />
        {busy ? "Please wait..." : "Continue with Google"}
      </Button>
      <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
        <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
      </div>
    </div>
  );
}
