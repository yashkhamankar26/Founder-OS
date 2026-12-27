"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { readTeam, subscribeToTeam, type TeamMember } from "@/app/(workspace)/[orgSlug]/owner/team-store";
import { OwnerNavbar } from "@/components/layouts/owner-workspace-navigation";
import { accessLabels, roleModules as modules, type CustomRole, type RoleAccessLevel as Access, type RoleGrants as Grants, type RoleModule as ModuleId, type WorkspaceRoleDefinition } from "@/config/roles";
import { getEmptyRoleCatalog, getRoleCatalog, getWorkspaceError, readResource, saveResource, subscribe } from "@/lib/workspace-state";
import styles from "./manage-roles-page.module.css";

const icons = {
  add: 0xea60,
  person: 0xea67,
  search: 0xea6d,
  edit: 0xea73,
  lock: 0xea75,
  close: 0xea76,
  file: 0xea7b,
  team: 0xea7e,
  back: 0xea9b,
  briefcase: 0xeaac,
  check: 0xeab2,
  down: 0xeab4,
  database: 0xeace,
  gear: 0xeaf8,
  graph: 0xeb03,
  shield: 0xeb53,
  owner: 0xeb59,
  bank: 0xeb9c,
  receipt: 0xebaf,
  layers: 0xebd2,
} as const;
type IconName = keyof typeof icons;

function Icon({ name, className = "" }: { name: IconName; className?: string }) {
  return <span aria-hidden="true" className={`${styles.icon} ${className}`}>{String.fromCharCode(icons[name])}</span>;
}

type Tone = "green" | "blue" | "purple" | "gold";
type Role = WorkspaceRoleDefinition & { icon: IconName; tone: Tone };
const roleVisuals: Record<string, Pick<Role, "icon" | "tone">> = {
  owner: { icon: "owner", tone: "gold" },
  admin: { icon: "team", tone: "green" },
  finance: { icon: "database", tone: "gold" },
  finance_viewer: { icon: "shield", tone: "blue" },
  employee: { icon: "person", tone: "purple" },
};
const emptyTeam: TeamMember[] = [];
const panel = "rounded-xl border border-white/10 bg-[linear-gradient(145deg,#171818,#131415)]";
const secondary = "inline-flex h-9 items-center justify-center gap-2 rounded-[9px] border border-white/[0.07] bg-white/[0.04] px-3 text-[13px] font-medium transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-emerald-400";
const primary = "inline-flex h-10 items-center justify-center gap-2 rounded-[9px] bg-[#17b38a] px-4 text-sm font-semibold text-white transition hover:bg-[#20c39a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400";
const field = "w-full rounded-lg border border-white/10 bg-[#202122] px-3 py-2 text-sm outline-none focus:border-emerald-400";
const badge = "whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold leading-4";
const tones: Record<Tone, string> = {
  green: "bg-[#163027] text-[#43c69a]",
  blue: "bg-[#1c2c3f] text-[#66a6fa]",
  purple: "bg-[#2d2238] text-[#bd88f2]",
  gold: "bg-[#302916] text-[#f1b928]",
};
const accessStyles: Record<Access, string> = {
  full: "bg-[#12392d] text-[#62e4bb]",
  limited: "bg-[#342b19] text-[#ecc378]",
  none: "bg-white/[0.07] text-white/60",
};
const tabs = [
  { id: "permissions", text: "Permissions", icon: "shield" },
  { id: "members", text: "Members", icon: "team" },
  { id: "settings", text: "Role Settings", icon: "gear" },
] as const;

function Tile({ icon, tone, className = "" }: { icon: IconName; tone: Tone; className?: string }) {
  return <span className={`grid shrink-0 place-items-center rounded-[11px] ${tones[tone]} ${className}`}><Icon name={icon} /></span>;
}

function RoleEditor({ role, roles, close, save }: {
  role: Role | null;
  roles: Role[];
  close: () => void;
  save: (role: CustomRole) => Promise<boolean>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(role?.name ?? "");
  const [description, setDescription] = useState(role?.description ?? "");
  const [access, setAccess] = useState<Grants>(role?.access ?? {});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    return () => element?.close();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const trimmedName = name.trim();
    if (!trimmedName || !description.trim()) {
      setError("Enter a role name and description.");
      return;
    }
    if (roles.some((item) => item.id !== role?.id && item.name.toLowerCase() === trimmedName.toLowerCase())) {
      setError("A role with that name already exists.");
      return;
    }
    setSaving(true);
    setError("");
    const success = await save({
      id: role?.id ?? crypto.randomUUID(),
      name: trimmedName,
      description: description.trim(),
      access,
    });
    if (!success) {
      setError(getWorkspaceError() || "The role could not be saved.");
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      onCancel={(event) => { event.preventDefault(); if (!saving) close(); }}
      aria-labelledby="role-editor-title"
      className="m-auto max-h-[90dvh] w-[min(540px,calc(100%-2rem))] overflow-y-auto rounded-xl border border-white/15 bg-[#181919] p-5 text-white shadow-xl backdrop:bg-black/70"
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 id="role-editor-title" className="text-lg font-semibold">{role ? "Edit Role" : "Create Role"}</h2>
          <button type="button" className={secondary} aria-label="Close" disabled={saving} onClick={close}><Icon name="close" /></button>
        </div>
        <label className="grid gap-1.5 text-sm">Role name
          <input required maxLength={50} className={field} value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <label className="grid gap-1.5 text-sm">Description
          <textarea required maxLength={180} rows={2} className={field} value={description} onChange={(event) => setDescription(event.target.value)} />
        </label>
        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-semibold">Module Permissions</legend>
          {modules.map(({ id, title }) => (
            <label key={id} className="flex items-center justify-between gap-3 rounded-lg border border-white/10 px-3 py-2 text-sm">
              {title}
              <select className={`${field} max-w-40`} value={access[id] ?? "none"} onChange={(event) => setAccess({ ...access, [id]: event.target.value as Access })}>
                {Object.entries(accessLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          ))}
        </fieldset>
        <p className="text-xs text-white/65">Limited Access allows viewing. Full Access also allows changes. Only the owner can manage roles or assign custom roles.</p>
        {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className={secondary} disabled={saving} onClick={close}>Cancel</button>
          <button type="submit" className={primary} disabled={saving}>{saving ? "Saving…" : role ? "Save Changes" : "Create Role"}</button>
        </div>
      </form>
    </dialog>
  );
}

export default function ManageRolesPage() {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const teamHref = `/${encodeURIComponent(orgSlug)}/owner/team`;
  const members = useSyncExternalStore(subscribeToTeam, readTeam, () => emptyTeam);
  const catalog = useSyncExternalStore(subscribe, getRoleCatalog, getEmptyRoleCatalog);
  const [selectedId, setSelectedId] = useState("owner");
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<(typeof tabs)[number]["id"]>("permissions");
  const [expanded, setExpanded] = useState<ModuleId[]>([]);
  const [editor, setEditor] = useState<Role | null | undefined>(undefined);

  const roles: Role[] = catalog.map((role) => ({ ...role, ...(roleVisuals[role.id] ?? { icon: "briefcase", tone: "purple" }) }));
  const customCount = roles.filter((role) => !role.system).length;
  const selected = roles.find(({ id }) => id === selectedId) ?? roles[0];
  if (!selected) return <p role="status" className="p-4 text-sm text-white/70">Workspace roles are unavailable.</p>;
  const query = search.trim().toLowerCase();
  const filteredRoles = roles.filter(({ name, description }) => `${name} ${description}`.toLowerCase().includes(query));
  const activeMembers = members.filter(({ status }) => status === "Active");
  const membersByRole = new Map<string, TeamMember[]>();
  for (const member of activeMembers) {
    const id = member.roleId;
    if (!id) continue;
    const list = membersByRole.get(id) ?? [];
    list.push(member);
    membersByRole.set(id, list);
  }
  const roleMembers = membersByRole.get(selected.id) ?? emptyTeam;
  const allExpanded = expanded.length === modules.length;
  const metrics = [
    { title: "Total Roles", value: roles.length, icon: "layers", tone: "green", note: null },
    { title: "System Roles", value: roles.length - customCount, icon: "shield", tone: "blue", note: "Default workspace roles" },
    { title: "Custom Roles", value: customCount, icon: "team", tone: "purple", note: "Roles created by your workspace" },
    { title: "Active Assignments", value: activeMembers.length, icon: "team", tone: "gold", note: "Team members with assigned roles" },
  ] as const;

  async function saveRole(role: CustomRole) {
    const current = readResource<CustomRole[]>("roles", []);
    const next = current.some(({ id }) => id === role.id)
      ? current.map((item) => item.id === role.id ? role : item)
      : [...current, role];
    if (!(await saveResource("roles", next))) return false;
    setSearch("");
    setSelectedId(role.id);
    setTab("permissions");
    setExpanded([]);
    setEditor(undefined);
    return true;
  }

  return (
    <section className="min-w-0 px-4 pb-6 pt-2.5">
      <OwnerNavbar activePage="Team" activePageHref={teamHref} breadcrumbExtra="Manage Roles" title={null} searchValue={search} onSearchChange={setSearch} />
      <div className="mb-[22px] flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 items-start gap-4">
          <Link href={teamHref} aria-label="Back to Team" className="grid h-[50px] w-[50px] shrink-0 place-items-center rounded-[20px] border border-white/10 text-[24px] transition hover:bg-white/[0.06] focus-visible:outline-2 focus-visible:outline-emerald-400">
            <Icon name="back" />
          </Link>
          <div>
            <h1 className="text-[25px] font-bold leading-tight tracking-[-0.025em]">Manage Roles</h1>
            <p className="mt-1 text-sm text-white/70">Create and manage workspace roles, permissions, and access levels for your team.</p>
          </div>
        </div>
        <button type="button" onClick={() => setEditor(null)} className={primary}><Icon name="add" />Create Role</button>
      </div>

      <div className="mb-[18px] grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(({ title, value, note, icon, tone }) => (
          <article key={title} className={`${panel} flex min-h-[106px] items-start justify-between gap-2 px-4 py-3.5`}>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold">{title}</h2>
              <div className="mt-1 flex flex-wrap items-center gap-3">
                <p className="text-[29px] font-bold leading-8">{value}</p>
                {title === "Total Roles" && customCount > 0 && <span className={`${badge} ${accessStyles.full}`}>{customCount} custom</span>}
              </div>
              {note && <p className="mt-1 text-xs leading-4 text-white/70">{note}</p>}
            </div>
            <Tile icon={icon} tone={tone} className="h-[54px] w-[54px] text-[30px]" />
          </article>
        ))}
      </div>

      <div className="grid min-w-0 items-stretch gap-4 lg:grid-cols-[minmax(265px,1fr)_minmax(0,2fr)]">
        <section className={`${panel} min-w-0 p-[15px]`} aria-labelledby="role-list-heading">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 id="role-list-heading" className="text-xl font-semibold">Roles</h2>
            <label className="flex h-9 w-full items-center gap-2 rounded-[9px] border border-white/[0.07] bg-white/[0.035] px-3 text-sm text-white/60 focus-within:border-emerald-400/60 min-[1500px]:w-[58%]">
              <Icon name="search" />
              <input aria-label="Search roles" placeholder="Search roles..." value={search} onChange={(event) => setSearch(event.target.value)} className="min-w-0 flex-1 bg-transparent text-white outline-none placeholder:text-white/60" />
            </label>
          </div>
          <ul className="space-y-1.5">
            {filteredRoles.map((role) => {
              const count = membersByRole.get(role.id)?.length ?? 0;
              const isSelected = role.id === selected.id;
              return (
                <li key={role.id}>
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => { setSelectedId(role.id); setExpanded([]); }}
                    className={`flex min-h-[70px] w-full flex-wrap items-center gap-2.5 rounded-[9px] border p-2 text-left transition focus-visible:outline-2 focus-visible:outline-emerald-400 min-[1500px]:flex-nowrap ${isSelected ? "border-[#19c198] bg-[#112922] shadow-[inset_0_0_0_1px_#19c19838]" : "border-white/[0.06] bg-white/[0.015] hover:bg-white/[0.06]"}`}
                  >
                    <Tile icon={role.icon} tone={role.tone} className="h-[50px] w-[50px] text-[27px]" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">{role.name}</span>
                      <span className="mt-1 block text-xs leading-4 text-white/75">{role.description}</span>
                    </span>
                    <span className="ml-auto flex items-center gap-2">
                      <span className={`${badge} bg-white/[0.08]`}>{count} {count === 1 ? "member" : "members"}</span>
                      <span className={`${badge} ${isSelected ? accessStyles.full : role.system ? "bg-white/[0.08]" : tones.purple}`}>{role.system ? "System" : "Custom"}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {!filteredRoles.length && <p className="py-8 text-center text-sm text-white/60">No roles match your search.</p>}
        </section>

        <section className={`${panel} min-w-0`} aria-labelledby="role-details-heading">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] px-[15px] py-3">
            <div>
              <h2 id="role-details-heading" className="text-xl font-semibold leading-tight">Role Details</h2>
              <p className="text-xs text-white/70">View and configure permissions for the selected role.</p>
            </div>
            <button type="button" className={secondary} onClick={() => selected.system ? setTab("settings") : setEditor(selected)}>
              <Icon name="edit" />Edit Role
            </button>
          </header>
          <div className="flex items-center gap-[18px] border-b border-white/[0.07] px-[15px] py-2">
            <Tile icon={selected.icon} tone={selected.tone} className="h-16 w-16 text-[34px]" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-xl font-semibold">{selected.name}</h3>
                <span className={`${badge} ${selected.system ? accessStyles.full : tones.purple}`}>{selected.system ? "System Role" : "Custom Role"}</span>
              </div>
              <p className="mt-1 break-words text-[13px] text-white/70">{selected.description}</p>
            </div>
          </div>
          <div role="group" aria-label="Role details views" className="flex flex-wrap gap-1.5 border-b border-white/[0.07] px-[15px] py-1.5 sm:gap-3">
            {tabs.map(({ id, text, icon }) => (
              <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)} className={`inline-flex h-[34px] items-center gap-2 rounded-[8px] px-3 text-sm transition focus-visible:outline-2 focus-visible:outline-emerald-400 sm:px-5 ${tab === id ? "bg-[#143d31] font-semibold text-[#8af6dc]" : "text-white/70 hover:bg-white/[0.05] hover:text-white"}`}>
                <Icon name={icon} />{text}{id === "members" && ` (${roleMembers.length})`}
              </button>
            ))}
          </div>
          <div className="px-[15px] pb-[15px] pt-3">
            {tab === "permissions" && (
              <>
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-[15px] font-semibold">Module Permissions</h3>
                    <p className="text-xs text-white/70">Configure what this role can access and do across all modules.</p>
                  </div>
                  <button type="button" className={secondary} onClick={() => setExpanded(allExpanded ? [] : modules.map(({ id }) => id))}>
                    {allExpanded ? "Collapse All" : "Expand All"}<Icon name="down" className={allExpanded ? "rotate-180" : ""} />
                  </button>
                </div>
                <div className="overflow-hidden rounded-[9px] border border-white/[0.08] divide-y divide-white/[0.08]">
                  {modules.map(({ id, title, description, icon }) => {
                    const open = expanded.includes(id);
                    const access = selected.access[id] ?? "none";
                    return (
                      <div key={id}>
                        <button
                          type="button" aria-expanded={open} aria-controls={`role-module-${id}`}
                          onClick={() => setExpanded((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id])}
                          className="flex min-h-[46px] w-full items-center gap-2.5 px-2 py-1 text-left transition hover:bg-white/[0.04] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-400"
                        >
                          <span className="grid h-9 w-12 shrink-0 place-items-center rounded-[9px] bg-white/[0.045] text-[25px] text-white/75"><Icon name={icon} /></span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-semibold">{title}</span>
                            <span className="hidden text-xs text-white/65 sm:block">{description}</span>
                          </span>
                          <span className={`${badge} ${accessStyles[access]}`}>{accessLabels[access]}</span>
                          <Icon name="down" className={`mx-1.5 text-base transition-transform ${open ? "rotate-180" : ""}`} />
                        </button>
                        <div id={`role-module-${id}`} hidden={!open} className="border-t border-white/[0.06] px-4 py-3">
                          <p className="text-sm text-white/65">
                            {access === "none" ? "This role has no access to this module."
                              : selected.id === "employee" ? "Submit expenses and view your own claims."
                              : id === "team" && access === "full" ? "View the team and manage invitations for roles you can assign."
                              : access === "full" ? "View and manage records in this module." : "View records in this module."}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
            {tab === "members" && (
              <>
                <h3 className="mb-2 text-[15px] font-semibold">Assigned Members</h3>
                {roleMembers.length ? (
                  <ul className="divide-y divide-white/[0.08] rounded-lg border border-white/10">
                    {roleMembers.map((member) => <li key={member.id}><Link href={`${teamHref}/${encodeURIComponent(member.id)}`} className="flex items-center gap-3 px-3 py-2.5 hover:bg-white/[0.05]"><Icon name="person" className="text-lg text-white/65" /><span><span className="block text-sm font-medium">{member.name}</span><span className="break-all text-xs text-white/60">{member.email}</span></span></Link></li>)}
                  </ul>
                ) : <p className="rounded-lg border border-white/10 p-4 text-sm text-white/60">No active members are assigned to this role.</p>}
              </>
            )}
            {tab === "settings" && (
              <>
                <h3 className="mb-3 text-[15px] font-semibold">Role Settings</h3>
                <dl className="grid gap-3 rounded-lg border border-white/10 p-4 text-sm">
                  <div><dt className="text-xs text-white/55">Role name</dt><dd>{selected.name}</dd></div>
                  <div><dt className="text-xs text-white/55">Description</dt><dd>{selected.description}</dd></div>
                  <div><dt className="text-xs text-white/55">Role type</dt><dd>{selected.system ? "System role" : "Custom role"}</dd></div>
                </dl>
                {selected.system && <p className="mt-3 flex items-center gap-2 text-sm text-white/60"><Icon name="lock" />System roles are managed by Founder OS.</p>}
              </>
            )}
          </div>
        </section>
      </div>

      {editor !== undefined && <RoleEditor role={editor} roles={roles} close={() => setEditor(undefined)} save={saveRole} />}
    </section>
  );
}
