import Link from "next/link";
import { Chip, Panel, StatusDot } from "@parallax/ui";
import { KeyCreate } from "@/components/mod/KeyCreate";
import { Denied, Flash, Hidden, ModuleHeader } from "@/components/mod/Module";
import { keyRevoke, memberToggle, resetDemo } from "@/lib/actions";
import { ROLE_PRIVILEGES } from "@/lib/session";
import { fmtDate, fmtTime, pageCtx } from "@/lib/page";
import { one, type SearchParams } from "@/lib/flash";
import type { Role } from "@/lib/types";

const TABS = [{ id: "members", label: "Members and roles" }, { id: "keys", label: "API keys" }, { id: "audit", label: "Audit log" }, { id: "data", label: "Data and session" }] as const;

export default async function Admin({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: SearchParams }) {
  const ctx = await pageCtx(params);
  const sp = await searchParams;
  const tab = TABS.find((t) => t.id === one(sp.tab))?.id ?? "members";
  const base = `/org/${ctx.org.slug}/admin`;
  const back = `${base}?tab=${tab}`;
  const q = (one(sp.q) ?? "").toLowerCase();
  const audit = ctx.db.audit.filter((e) => !q || `${e.action} ${e.object} ${ctx.nameOf(e.actorId)} ${e.result}`.toLowerCase().includes(q));
  return (
    <div className="mod">
      <ModuleHeader ctx={ctx} icon="gear" title="Admin" back={back} sub={`Organization ${ctx.org.name} · tenant ${ctx.org.id}. Every change below is authorized on the server and audited.`} />
      <Flash sp={sp} />
      <nav className="px-seg px-seg--outline mod__tabs" aria-label="Admin sections">
        {TABS.map((t) => <Link key={t.id} href={`${base}?tab=${t.id}`} className={`px-seg__item${t.id === tab ? " is-on" : ""}`} aria-current={t.id === tab ? "page" : undefined}>{t.label}</Link>)}
      </nav>

      {tab === "members" && (
        <div className="mod__grid mod__grid--side">
          <Panel title="Members" icon="fleet">
            <table className="px-table">
              <caption className="px-sr-only">Organization members</caption>
              <thead><tr><th scope="col">Member</th><th scope="col">Roles</th><th scope="col">Status</th><th scope="col"><span className="px-sr-only">Action</span></th></tr></thead>
              <tbody>
                {ctx.db.users.map((u) => (
                  <tr key={u.id} className="px-row">
                    <th scope="row">{u.name} <span className="px-cell-muted">· {u.title}</span>{u.id === ctx.user.id && <Chip tone="info">You</Chip>}</th>
                    <td>{u.roles.map((r) => <Chip key={r} tone="neutral">{r.replace("_", " ")}</Chip>)}</td>
                    <td><StatusDot tone={u.active ? "success" : "neutral"} label={u.active ? "Active" : "Deactivated"} /></td>
                    <td>{ctx.can("administer") && u.id !== ctx.user.id && (
                      <form action={memberToggle}><Hidden ctx={ctx} back={back} id={u.id} extra={{ active: u.active ? "0" : "1" }} /><button className="px-btn px-btn--quiet" type="submit">{u.active ? "Deactivate" : "Reactivate"}</button></form>
                    )}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!ctx.can("administer") && <Denied why="Viewing only. Administrators manage memberships." />}
          </Panel>
          <Panel title="Role permissions" icon="shield">
            <table className="px-table perm">
              <caption className="px-sr-only">Permissions granted by each role</caption>
              <thead><tr><th scope="col">Role</th><th scope="col">Permissions</th></tr></thead>
              <tbody>
                {(Object.keys(ROLE_PRIVILEGES) as Role[]).map((r) => (
                  <tr key={r} className="px-row"><th scope="row">{r.replace("_", " ")}</th><td className="perm__list">{ROLE_PRIVILEGES[r].join(", ").replaceAll("_", " ")}</td></tr>
                ))}
              </tbody>
            </table>
          </Panel>
        </div>
      )}

      {tab === "keys" && (
        <div className="mod__grid mod__grid--side">
          <Panel title="API keys" icon="shield">
            <table className="px-table">
              <caption className="px-sr-only">API keys</caption>
              <thead><tr><th scope="col">Name</th><th scope="col">Prefix</th><th scope="col">Scopes</th><th scope="col">Expires</th><th scope="col">Status</th><th scope="col"><span className="px-sr-only">Action</span></th></tr></thead>
              <tbody>
                {ctx.db.apiKeys.map((k) => {
                  const expired = Date.parse(k.expiresAt) < ctx.now;
                  return (
                    <tr key={k.id} className="px-row">
                      <th scope="row">{k.name}<br /><span className="px-cell-muted">created {fmtDate(k.createdAt)}</span></th>
                      <td className="mono">{k.prefix}…</td>
                      <td>{k.scopes.map((s) => <Chip key={s} tone="neutral">{s}</Chip>)}</td>
                      <td>{fmtDate(k.expiresAt)}</td>
                      <td><StatusDot tone={k.revokedAt || expired ? "alert" : "success"} label={k.revokedAt ? `Revoked ${fmtDate(k.revokedAt)}` : expired ? "Expired" : "Active"} /></td>
                      <td>{!k.revokedAt && ctx.can("administer") && (
                        <form action={keyRevoke}><Hidden ctx={ctx} back={back} id={k.id} /><button className="px-btn px-btn--danger" type="submit">Revoke</button></form>
                      )}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="px-cell-muted mod__note">Only the prefix and a SHA-256 hash are stored. Secrets are never shown after creation.</p>
          </Panel>
          <Panel title="Create key" icon="sparkle">
            {ctx.can("administer") ? <KeyCreate org={ctx.org.slug} back={back} idem={ctx.idem()} /> : <Denied why="Administrators create API keys." />}
          </Panel>
        </div>
      )}

      {tab === "audit" && (
        <Panel title={`Audit log · ${audit.length} events`} icon="logs" action={
          <form role="search" className="mod__search" action={base}>
            <input type="hidden" name="tab" value="audit" />
            <label htmlFor="aq" className="px-sr-only">Filter audit events</label>
            <input id="aq" name="q" defaultValue={q} placeholder="Filter by action, object, member, denied" />
          </form>
        }>
          {ctx.can("audit_read") ? (
            <table className="px-table">
              <caption className="px-sr-only">Audit events, newest first</caption>
              <thead><tr><th scope="col">Time (UTC)</th><th scope="col">Member</th><th scope="col">Action</th><th scope="col">Object</th><th scope="col">Result</th><th scope="col">Detail</th></tr></thead>
              <tbody>
                {audit.slice(0, 200).map((e) => (
                  <tr key={e.id} className={`px-row${e.result === "denied" ? " px-row--alert" : ""}`}>
                    <td className="mono">{fmtTime(e.at)}</td>
                    <td>{ctx.nameOf(e.actorId)} <span className="px-cell-muted">· {e.role.replaceAll("+", ", ").replaceAll("_", " ")}</span></td>
                    <td className="mono">{e.action}</td>
                    <td>{e.object}</td>
                    <td><StatusDot tone={e.result === "ok" ? "success" : "alert"} label={e.result} /></td>
                    <td className="audit__detail">{e.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <Denied why="Only owners and administrators can read the audit log." />}
        </Panel>
      )}

      {tab === "data" && (
        <div className="mod__grid mod__grid--side">
          <Panel title="Development session" icon="eye">
            <p>You are acting as <strong>{ctx.user.name}</strong> ({ctx.user.roles.join(", ").replaceAll("_", " ")}). Use “Act as” in the header to switch members and check what each role can do.</p>
            <p className="px-cell-muted">Production sign-in uses the organization&apos;s identity provider; this switcher exists only in development builds.</p>
          </Panel>
          <Panel title="Demo data" icon="refresh">
            <p className="px-cell-muted">Restore every record, document, import and key for both organizations to the fixture seed. Fixture time stamps are fixed.</p>
            {ctx.can("administer") ? (
              <form action={resetDemo}><Hidden ctx={ctx} back={back} /><button className="px-btn px-btn--danger" type="submit">Reset demo data</button></form>
            ) : <Denied why="Administrators can reset demo data." />}
            <p className="px-cell-muted">Store last read {fmtTime(new Date(ctx.now).toISOString())}.</p>
          </Panel>
        </div>
      )}
    </div>
  );
}
