"use client";

import Link from "next/link";
import {
  ArrowCounterClockwiseIcon,
  BankIcon,
  CalendarBlankIcon,
  CalendarDotsIcon,
  CaretDoubleRightIcon,
  CheckIcon,
  CoinsIcon,
  FilePlusIcon,
  FileTextIcon,
  FloppyDiskIcon,
  GearSixIcon,
  StackIcon,
  UploadSimpleIcon,
  UserPlusIcon,
  UsersThreeIcon,
  WalletIcon,
  type Icon,
} from "@phosphor-icons/react";
import { useWorkflows } from "./workflow-client";

const panel = "flex min-w-0 items-start gap-3.5 rounded-[12px] border border-white/10 bg-[linear-gradient(145deg,#161616,#111111)] p-[13px] sm:gap-5";
const control = "inline-flex min-h-8 items-center justify-center gap-2.5 rounded-[8px] border px-4 py-1.5 text-[13px] leading-4 font-semibold text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 disabled:cursor-wait disabled:opacity-60";
const primary = control + " border-[#24834b] bg-[#0b5e32] hover:bg-[#0e6e3f]";
const secondary = control + " border-white/35 bg-[#111111] hover:bg-white/10";

const steps = [
  {
    key: "preferences",
    label: "Organization preferences",
    path: "settings",
    link: "Open settings",
    icon: GearSixIcon,
    linkIcon: GearSixIcon,
  },
  {
    key: "accounts",
    label: "Bank and cash accounts with dated opening balances",
    path: "cash-planning",
    link: "Set up starting cash",
    icon: BankIcon,
    linkIcon: WalletIcon,
  },
  {
    key: "customers",
    label: "Customers",
    path: "customers/add",
    link: "Add customer",
    icon: UsersThreeIcon,
    linkIcon: UserPlusIcon,
    importable: true,
  },
  {
    key: "invoices",
    label: "Existing invoices",
    path: "invoices/create",
    link: "Add invoice",
    icon: FileTextIcon,
    linkIcon: FilePlusIcon,
    importable: true,
  },
  {
    key: "recurring",
    label: "Recurring payments",
    path: "cash-planning#scheduled",
    link: "Schedule payments",
    icon: CalendarDotsIcon,
    linkIcon: CalendarBlankIcon,
  },
] as const;

function SetupIcon({ icon: Icon }: { icon: Icon }) {
  return (
    <span className="grid size-12 shrink-0 place-items-center rounded-[11px] bg-[#242424] text-white">
      <Icon size={27} weight="bold" aria-hidden="true" />
    </span>
  );
}

export default function SetupPage() {
  const { data, workspace, error, busy, action } = useWorkflows();
  const root = workspace + "/owner";
  return (
    <section aria-labelledby="workspace-setup-title" className="@container min-h-full bg-[#0b0b0b] p-4 text-white sm:px-6">
      <header className="mb-5 flex items-center gap-3.5 sm:gap-5">
        <SetupIcon icon={StackIcon} />
        <div>
          <h1 id="workspace-setup-title" className="text-[24px] leading-[1.15] font-bold tracking-[-0.02em]">Workspace Setup</h1>
          <p className="mt-1 text-[13px] leading-5 text-white/85">
            Set up your source records. Your progress is saved in this workspace.
          </p>
        </div>
      </header>
      {error && (
        <p role="alert" className="mb-3 text-sm text-rose-300">
          {error}
        </p>
      )}
      {!data && !error && <p role="status" className="text-sm text-white/75">Loading workspace setup…</p>}
      {data?.setup && (
        <div className="grid gap-[14px] @min-[960px]:grid-cols-2">
          {steps.map((step, index) => {
            const confirmed = data.setup?.confirmations[step.key];
            const recorded = data.setup?.[step.key];
            const LinkIcon = step.linkIcon;
            const ReviewIcon = confirmed ? ArrowCounterClockwiseIcon : recorded ? CheckIcon : CaretDoubleRightIcon;
            return (
              <section
                key={step.key}
                className={panel + (step.key === "recurring" ? " @min-[960px]:col-span-2" : " min-h-[114px]")}
              >
                <SetupIcon icon={step.icon} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                    <div>
                      <h2 className="text-[17px] leading-6 font-bold">
                        {index + 1}. {step.label}
                      </h2>
                      <p className="mt-0.5 text-[13px] leading-5 text-white/77">
                        {recorded ? "Records available for review." : "Setup required."}
                      </p>
                    </div>
                    {confirmed && (
                      <span className={"inline-flex shrink-0 items-center gap-2 rounded-xl border px-3 py-1 text-[12px] leading-4 font-semibold " + (recorded ? "border-[#194b37] bg-[#103624]" : "border-white/15 bg-white/[0.07]")}>
                        {recorded ? <CheckIcon size={14} weight="bold" aria-hidden="true" /> : <CaretDoubleRightIcon size={14} weight="bold" aria-hidden="true" />}
                        {recorded ? "Reviewed" : "Skipped"}
                      </span>
                    )}
                  </div>
                  <div className="mt-[10px] flex flex-wrap gap-x-3 gap-y-2">
                    <Link
                      className={step.key === "preferences" ? secondary : primary}
                      href={root + "/" + step.path}
                    >
                      <LinkIcon size={17} weight="bold" aria-hidden="true" />
                      {step.link}
                    </Link>
                    {"importable" in step && (
                      <Link className={secondary} href={root + "/import-data?type=" + step.key}>
                        <UploadSimpleIcon size={17} weight="bold" aria-hidden="true" />
                        Import CSV
                      </Link>
                    )}
                    <button
                      type="button"
                      className={secondary}
                      disabled={busy}
                      onClick={() =>
                        void action({
                          action: "setup",
                          step: step.key,
                          confirmed: !confirmed,
                        })
                      }
                    >
                      <ReviewIcon size={17} weight="bold" aria-hidden="true" />
                      {confirmed ? "Reopen step" : recorded ? "Mark reviewed" : "Skip for now"}
                    </button>
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}
      {data?.owner && (
        <section className={panel + " mt-[14px]"}>
          <SetupIcon icon={CoinsIcon} />
          <div className="min-w-0 flex-1">
            <h2 className="text-[17px] leading-6 font-bold">Expense approval limit</h2>
            <p className="mt-0.5 text-[13px] leading-5 text-white/77">
              Maximum amount another authorized reviewer can approve. The
              workspace owner can approve amounts above the limit.
            </p>
            <form
              className="mt-2 flex flex-wrap items-end gap-x-4 gap-y-2"
              onSubmit={(event) => {
                event.preventDefault();
                const amount = new FormData(event.currentTarget).get("limit");
                void action({
                  action: "approval-limit",
                  amount: amount === "" ? null : Number(amount),
                });
              }}
            >
              <label className="block w-full max-w-[264px] text-[13px] leading-5">
                Amount in INR
                <input
                  className="mt-0.5 block h-[34px] w-full rounded-[8px] border border-white/20 bg-[#111111] px-3.5 text-[13px] text-white placeholder:text-white/68 focus:border-emerald-400 focus:outline-none"
                  name="limit"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="No limit"
                  defaultValue={data.approvalLimit ?? ""}
                />
              </label>
              <button type="submit" className={primary + " min-h-[34px] px-5"} disabled={busy}>
                <FloppyDiskIcon size={17} weight="bold" aria-hidden="true" />
                Save limit
              </button>
            </form>
          </div>
        </section>
      )}
      <Link href={root + "/dashboard"} className="mt-4 inline-block text-sm text-emerald-300 hover:underline lg:hidden">
        Return to dashboard
      </Link>
    </section>
  );
}
