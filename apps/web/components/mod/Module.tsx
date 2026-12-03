import type { ReactNode } from "react";
import Link from "next/link";
import { scopeQuery } from "@/lib/assistantScope";
import type { AssistantScope } from "@/lib/types";
import { Icon, type IconName } from "@parallax/ui";
import { switchUser } from "@/lib/actions";
import type { PageCtx } from "@/lib/page";
import { one } from "@/lib/flash";

/** Hidden routing fields every mutating form carries. The server re-derives tenant and actor from them. */
export function Hidden({ ctx, back, id, idem, extra }: { ctx: PageCtx; back: string; id?: string; idem?: boolean; extra?: Record<string, string> }) {
  return (
    <>
      <input type="hidden" name="org" value={ctx.org.slug} />
      <input type="hidden" name="back" value={back} />
      {id && <input type="hidden" name="id" value={id} />}
      {idem && <input type="hidden" name="idem" value={ctx.idem()} />}
      {extra && Object.entries(extra).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
    </>
  );
}

export function ModuleHeader({ ctx, icon, title, sub, back, crumbs, actions, ask }: { ctx: PageCtx; icon: IconName; title: string; sub?: ReactNode; back: string; crumbs?: Array<{ href: string; label: string }>; actions?: ReactNode; ask?: AssistantScope }) {
  return (
    <header className="mod__head">
      <div className="mod__title">
        {crumbs && (
          <nav aria-label="Breadcrumb" className="mod__crumbs">
            {crumbs.map((c) => <a key={c.href} href={c.href}>{c.label}</a>)}
          </nav>
        )}
        <h1><Icon name={icon} size={24} />{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      <div className="mod__tools">
        {ask && (
          <Link className="px-btn px-btn--secondary" href={`/org/${ctx.org.slug}/assistant${scopeQuery(ask) ? `?${scopeQuery(ask)}` : ""}`}>
            <Icon name="sparkle" size={16} />Ask assistant
          </Link>
        )}
        {actions}
        <form action={switchUser} className="persona" aria-label="Acting member (development session)">
          <Hidden ctx={ctx} back={back} />
          <label htmlFor="persona" className="px-sr-only">Act as</label>
          <span className="persona__org">{ctx.org.name}</span>
          <select id="persona" name="user" defaultValue={ctx.user.id}>
            {ctx.db.users.filter((u) => u.active).map((u) => <option key={u.id} value={u.id}>{u.name} · {u.roles.join(", ").replaceAll("_", " ")}</option>)}
          </select>
          <button className="px-btn px-btn--secondary" type="submit">Act as</button>
        </form>
      </div>
    </header>
  );
}

export function Flash({ sp }: { sp: Record<string, string | string[] | undefined> }) {
  const ok = one(sp.ok), err = one(sp.error);
  if (!ok && !err) return null;
  return (
    <p className={`flash ${err ? "flash--error" : "flash--ok"}`} role={err ? "alert" : "status"}>
      <Icon name={err ? "warning" : "check"} size={16} />
      {err ?? ok}
    </p>
  );
}

export const statusTone = (s: string) =>
  ({ draft: "neutral", submitted: "info", in_review: "info", returned: "alert", accepted: "success", approved: "success", closed: "neutral", superseded: "neutral", published: "success" } as const)[s] ?? "neutral";
export const label = (s: string) => s.replace("_", " ").replace(/^\w/, (c) => c.toUpperCase());

export function Field({ label: l, htmlFor, children, hint }: { label: string; htmlFor: string; children: ReactNode; hint?: string }) {
  return (
    <div className="field">
      <label htmlFor={htmlFor}>{l}</label>
      {children}
      {hint && <small id={`${htmlFor}-hint`}>{hint}</small>}
    </div>
  );
}

export function Denied({ why }: { why: string }) {
  return <p className="mod__denied"><Icon name="shield" size={16} />{why}</p>;
}
