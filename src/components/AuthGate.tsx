import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { toast } from "@/hooks/use-toast";
import { useOnline } from "@/hooks/useOnline";
import { Copy, Download, ShieldCheck } from "lucide-react";
import { GoogleButton } from "@/components/GoogleButton";
import { EmailAuthForm, EMAIL_AUTH_START } from "@/components/EmailAuthForm";

type Mode = "signin" | "signup" | "forgot";
type Method = "email" | "pin";

const METHOD_KEY = "sommyart-signin-method";
const savedMethod = (): Method => {
  try {
    return localStorage.getItem(METHOD_KEY) === "pin" ? "pin" : "email";
  } catch {
    return "email";
  }
};

export function AuthGate() {
  const online = useOnline();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("signin");
  // People can sign in with an email and password, or with the older username and PIN.
  const [method, setMethodRaw] = useState<Method>(savedMethod);
  const [emailHeading, setEmailHeading] = useState(EMAIL_AUTH_START);
  const setMethod = (m: Method) => {
    setMethodRaw(m);
    setEmailHeading(EMAIL_AUTH_START);
    try {
      localStorage.setItem(METHOD_KEY, m);
    } catch {
      /* private mode: the choice just isn't remembered */
    }
  };
  const [username, setUsername] = useState("");
  const [pin, setPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Codes shown after successful signup — must be acknowledged before closing.
  const [issuedCodes, setIssuedCodes] = useState<string[] | null>(null);

  useEffect(() => {
    // A login that is still saved on the phone counts as signed in, even when it
    // cannot be renewed right now (no internet, or a connection that is up but
    // not carrying data). Only a login that is really gone brings up the window.
    const hasSavedLogin = () => {
      try {
        return Object.keys(localStorage).some((k) => /^sb-.*-auth-token$/.test(k) && !!localStorage.getItem(k));
      } catch {
        return false;
      }
    };

    supabase.auth.getSession().then(({ data }) => {
      if (!data.session && !hasSavedLogin()) setOpen(true);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      // Don't auto-close while we're showing recovery codes the user must save.
      if (!session) {
        if (event === "SIGNED_OUT" || !hasSavedLogin()) setOpen(true);
      } else if (!issuedCodes) setOpen(false);
    });
    return () => sub.subscription.unsubscribe();
  }, [issuedCodes]);

  const resetForm = () => {
    setPin("");
    setNewPin("");
    setRecoveryCode("");
  };

  const validateUsername = (u: string) => {
    if (u.length < 3) {
      toast({ title: "Username too short", description: "Use at least 3 characters.", variant: "destructive" });
      return false;
    }
    if (!/^[a-zA-Z0-9_]+$/.test(u)) {
      toast({ title: "Invalid username", description: "Letters, numbers, and underscores only.", variant: "destructive" });
      return false;
    }
    return true;
  };

  const callAuthFn = async (
    action: "signup" | "login" | "reset_pin",
    payload: Record<string, string>,
  ) => {
    const { data, error } = await supabase.functions.invoke("auth-pin", {
      body: { action, ...payload },
    });
    if (error) {
      // A refusal carries its own wording (wrong PIN, or too many wrong tries).
      const body = await (error as any)?.context?.json?.().catch(() => null);
      throw new Error(body?.error || error.message);
    }
    if (data?.error) throw new Error(data.error);
    return data;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedUser = username.trim().toLowerCase();
    if (!validateUsername(trimmedUser)) return;

    setSubmitting(true);
    try {
      if (mode === "signup") {
        if (!/^\d{4}$/.test(pin)) {
          toast({ title: "Invalid PIN", description: "PIN must be exactly 4 digits.", variant: "destructive" });
          return;
        }
        const data = await callAuthFn("signup", { username: trimmedUser, pin });
        if (data?.session) {
          await supabase.auth.setSession({
            access_token: data.session.access_token,
            refresh_token: data.session.refresh_token,
          });
        }
        setIssuedCodes(data?.recoveryCodes ?? []);
        toast({ title: `Welcome, ${trimmedUser}!`, description: "Save your recovery codes." });
      } else if (mode === "signin") {
        if (!/^\d{4}$/.test(pin)) {
          toast({ title: "Invalid PIN", description: "PIN must be exactly 4 digits.", variant: "destructive" });
          return;
        }
        const data = await callAuthFn("login", { username: trimmedUser, pin });
        if (data?.session) {
          await supabase.auth.setSession({
            access_token: data.session.access_token,
            refresh_token: data.session.refresh_token,
          });
        }
        toast({ title: `Welcome back, ${trimmedUser}!` });
      } else if (mode === "forgot") {
        if (!/^\d{4}$/.test(newPin)) {
          toast({ title: "Invalid new PIN", description: "PIN must be exactly 4 digits.", variant: "destructive" });
          return;
        }
        if (!recoveryCode.trim()) {
          toast({ title: "Recovery code required", description: "Enter one of your saved codes.", variant: "destructive" });
          return;
        }
        await callAuthFn("reset_pin", {
          username: trimmedUser,
          pin: "0000",
          newPin,
          recoveryCode: recoveryCode.trim(),
        });
        toast({ title: "PIN reset", description: "Sign in with your new PIN." });
        setMode("signin");
        resetForm();
      }
    } catch (err: any) {
      toast({ title: "Something went wrong", description: err.message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const copyCodes = async () => {
    if (!issuedCodes) return;
    await navigator.clipboard.writeText(issuedCodes.join("\n"));
    toast({ title: "Copied", description: "Recovery codes copied to clipboard." });
  };

  const downloadCodes = () => {
    if (!issuedCodes) return;
    const blob = new Blob(
      [`Sommyart Music — Recovery Codes for ${username.trim().toLowerCase()}\n\n${issuedCodes.join("\n")}\n\nKeep these somewhere safe. Each code can only be used once.\n`],
      { type: "text/plain" },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sommyart-recovery-codes-${username.trim().toLowerCase()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const acknowledgeCodes = () => {
    setIssuedCodes(null);
    setOpen(false);
    resetForm();
  };

  // Recovery-codes screen (shown right after signup)
  if (issuedCodes) {
    return (
      <Dialog open={true} onOpenChange={() => { /* gated */ }}>
        <DialogContent
          className="sm:max-w-md border-primary/30 bg-background/95 backdrop-blur"
          onInteractOutside={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => e.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle className="font-display tracking-wider neon-text flex items-center gap-2">
              <ShieldCheck className="h-5 w-5" /> Save Your Recovery Codes
            </DialogTitle>
            <DialogDescription>
              These codes are the <strong>only</strong> way to reset your PIN if you forget it.
              Save them somewhere safe — each code works only once.
            </DialogDescription>
          </DialogHeader>

          <div className="selectable grid grid-cols-2 gap-2 rounded-md border border-primary/30 bg-secondary/40 p-3 font-mono text-sm">
            {issuedCodes.map((c) => (
              <div key={c} className="tracking-wider">{c}</div>
            ))}
          </div>

          <div className="flex gap-2">
            <Button type="button" variant="outline" className="flex-1" onClick={copyCodes}>
              <Copy className="mr-2 h-4 w-4" /> Copy
            </Button>
            <Button type="button" variant="outline" className="flex-1" onClick={downloadCodes}>
              <Download className="mr-2 h-4 w-4" /> Download
            </Button>
          </div>

          <Button type="button" className="w-full" onClick={acknowledgeCodes}>
            I've saved them — Continue
          </Button>
        </DialogContent>
      </Dialog>
    );
  }

  const titles: Record<Mode, string> = {
    signin: "Sign In",
    signup: "Create Account",
    forgot: "Reset Your PIN",
  };
  const descriptions: Record<Mode, string> = {
    signin: "Enter your username and 4-digit PIN.",
    signup: "Pick a unique username and a 4-digit PIN. You'll receive recovery codes.",
    forgot: "Enter your username, a recovery code, and a new 4-digit PIN.",
  };

  // With no internet the sign-in window stays out of the way, so downloaded music
  // can still be played and controlled. It returns when the connection does.
  return (
    <Dialog open={open && online} onOpenChange={() => { /* gated */ }}>
      <DialogContent
        className="sm:max-w-sm border-primary/30 bg-background/95 backdrop-blur"
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="font-display tracking-wider neon-text">
            {method === "email" ? emailHeading.title : titles[mode]}
          </DialogTitle>
          <DialogDescription>{method === "email" ? emailHeading.hint : descriptions[mode]}</DialogDescription>
        </DialogHeader>

        <GoogleButton />

        <div role="tablist" aria-label="How to sign in" className="grid grid-cols-2 gap-1 rounded-md border border-primary/30 p-1 text-xs">
          {(["email", "pin"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={method === m}
              onClick={() => setMethod(m)}
              className={`rounded px-2 py-1.5 transition-colors ${method === m ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              {m === "email" ? "Email" : "Username & PIN"}
            </button>
          ))}
        </div>

        {method === "email" ? (
          <EmailAuthForm onHeading={(title, hint) => setEmailHeading({ title, hint })} />
        ) : (
        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <Input
            autoFocus
            placeholder="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            maxLength={20}
            className="bg-secondary/50 border-primary/30"
          />

          {mode !== "forgot" && (
            <div className="flex justify-center">
              <InputOTP maxLength={4} value={pin} onChange={setPin}>
                <InputOTPGroup>
                  <InputOTPSlot index={0} />
                  <InputOTPSlot index={1} />
                  <InputOTPSlot index={2} />
                  <InputOTPSlot index={3} />
                </InputOTPGroup>
              </InputOTP>
            </div>
          )}

          {mode === "forgot" && (
            <>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Recovery code</p>
                <Input
                  placeholder="XXXX-XXXX-XXXX-XXXX"
                  value={recoveryCode}
                  onChange={(e) => setRecoveryCode(e.target.value)}
                  className="bg-secondary/50 border-primary/30 font-mono tracking-wider uppercase"
                />
              </div>
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground text-center">New 4-digit PIN</p>
                <div className="flex justify-center">
                  <InputOTP maxLength={4} value={newPin} onChange={setNewPin}>
                    <InputOTPGroup>
                      <InputOTPSlot index={0} />
                      <InputOTPSlot index={1} />
                      <InputOTPSlot index={2} />
                      <InputOTPSlot index={3} />
                    </InputOTPGroup>
                  </InputOTP>
                </div>
              </div>
            </>
          )}

          <Button
            type="submit"
            disabled={submitting || !username.trim()}
            className="w-full"
          >
            {submitting
              ? "Please wait..."
              : mode === "signup"
              ? "Create Account"
              : mode === "signin"
              ? "Sign In"
              : "Reset PIN"}
          </Button>

          <div className="flex flex-col gap-2 text-center text-xs">
            {mode === "signin" && (
              <>
                <button
                  type="button"
                  onClick={() => { setMode("signup"); resetForm(); }}
                  className="text-primary hover:underline"
                >
                  Don't have an account? Sign up
                </button>
                <button
                  type="button"
                  onClick={() => { setMode("forgot"); resetForm(); }}
                  className="text-muted-foreground hover:text-primary hover:underline"
                >
                  Forgot your PIN?
                </button>
              </>
            )}
            {mode === "signup" && (
              <button
                type="button"
                onClick={() => { setMode("signin"); resetForm(); }}
                className="text-primary hover:underline"
              >
                Already have an account? Sign in
              </button>
            )}
            {mode === "forgot" && (
              <button
                type="button"
                onClick={() => { setMode("signin"); resetForm(); }}
                className="text-primary hover:underline"
              >
                Back to sign in
              </button>
            )}
          </div>
        </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
