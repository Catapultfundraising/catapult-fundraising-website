"use client";
import { useEffect, useRef, useState } from "react";
export function CampaignAccountRecovery() {
  const [email, setEmail] = useState(""), [password, setPassword] = useState(""), [token, setToken] = useState(""),
    [purpose, setPurpose] = useState<"verify" | "reset">("verify"), [message, setMessage] = useState(""), [busy, setBusy] = useState(false);
  const generation = useRef(0), mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    const w = window as Window & { __catapultLaunchAccount?: { purpose: "verify" | "reset"; token: string } };
    function intake() {
      if (w.__catapultLaunchAccount) {
        generation.current++; setBusy(false); setMessage(""); setPassword("");
        setPurpose(w.__catapultLaunchAccount.purpose); setToken(w.__catapultLaunchAccount.token); delete w.__catapultLaunchAccount;
      }
    }
    intake(); window.addEventListener("catapult-launch-account", intake);
    return () => { mounted.current = false; generation.current++; window.removeEventListener("catapult-launch-account", intake); };
  }, []);
  async function submit() {
    const ticket = ++generation.current; setBusy(true); setMessage("");
    const body = token ? { op: "complete", purpose, token, ...(purpose === "reset" ? { password } : {}) } : { op: "request", purpose, email };
    try {
      const r = await fetch("/api/campaign-platform/account", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store" });
      if (!mounted.current || ticket !== generation.current) return;
      const j = await r.json();
      if (!mounted.current || ticket !== generation.current) return;
      setMessage(j.message ?? j.error ?? "Account request could not be confirmed.");
      if (r.ok && token) { setToken(""); setPassword(""); }
    } catch { if (mounted.current && ticket === generation.current) setMessage("Account request could not be confirmed. Check your inbox before trying again."); }
    finally { if (mounted.current && ticket === generation.current) setBusy(false); }
  }
  return <section className="rounded-lg border bg-white p-4 text-sm space-y-3" aria-label="Account recovery">
    <h2 className="font-semibold">{token ? purpose === "verify" ? "Verify your account email" : "Choose a new password" : "Account email and password help"}</h2>
    {!token && <><label className="block">Account email <input type="email" autoComplete="email" value={email} disabled={busy} onChange={e => setEmail(e.target.value)} className="rounded border p-2" /></label>
      <label className="block"><select aria-label="Account help" disabled={busy} value={purpose} onChange={e => setPurpose(e.target.value as "verify" | "reset")} className="rounded border p-2"><option value="verify">Verify account email</option><option value="reset">Reset password</option></select></label></>}
    {token && purpose === "reset" && <label className="block">New password <input type="password" autoComplete="new-password" minLength={10} maxLength={200} disabled={busy} value={password} onChange={e => setPassword(e.target.value)} className="rounded border p-2" /></label>}
    <button type="button" disabled={busy || !!token && purpose === "reset" && password.length < 10} className="rounded border px-3 py-2 disabled:opacity-50" onClick={() => void submit()}>{busy ? "Please wait" : token ? "Confirm" : "Email private link"}</button>
    {message && <p role="status">{message}</p>}
    <p><a className="underline" href="/campaign-platform-preview">Return to Catapult Launch to sign in</a></p>
  </section>;
}
