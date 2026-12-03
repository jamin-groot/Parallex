"use client";

import { useActionState, useState } from "react";
import { keyCreate } from "@/lib/actions";

const SCOPES = ["aircraft:read", "records:read", "records:write", "surveys:read", "reports:read"];

/** The secret exists only in this response. Reloading the page discards it; the server keeps a hash. */
export function KeyCreate({ org, back, idem }: { org: string; back: string; idem: string }) {
  const [state, action, pending] = useActionState(keyCreate, {});
  const [copied, setCopied] = useState(false);
  if (state.secret) {
    return (
      <div className="keyonce" role="status">
        <p><strong>{state.name}</strong> created. Copy the secret now; it will not be shown again.</p>
        <code className="mono">{state.secret}</code>
        <button type="button" className="px-btn px-btn--primary" onClick={() => navigator.clipboard.writeText(state.secret!).then(() => setCopied(true))}>{copied ? "Copied" : "Copy secret"}</button>
      </div>
    );
  }
  return (
    <form action={action} className="mod__form">
      <input type="hidden" name="org" value={org} />
      <input type="hidden" name="back" value={back} />
      <input type="hidden" name="idem" value={idem} />
      {state.error && <p className="flash flash--error" role="alert">{state.error}</p>}
      <div className="field"><label htmlFor="kname">Key name</label><input id="kname" name="name" required minLength={3} placeholder="Records export job" /></div>
      <fieldset className="checks"><legend>Scopes</legend>
        {SCOPES.map((s) => <label key={s}><input type="checkbox" name="scope" value={s} defaultChecked={s.endsWith(":read") && s !== "reports:read"} /> <span className="mono">{s}</span></label>)}
      </fieldset>
      <div className="field"><label htmlFor="kdays">Expires after (days)</label><input id="kdays" name="days" type="number" min={1} max={365} defaultValue={90} /></div>
      <div className="mod__actions"><button className="px-btn px-btn--primary" type="submit" disabled={pending}>{pending ? "Creating…" : "Create key"}</button></div>
    </form>
  );
}
