"use client";

import PunchClock from "@/components/layouts/punch-clock";
import {
  ArrowsLeftRightIcon,
  BellIcon,
  CaretDownIcon,
  FileTextIcon,
  HouseIcon,
  MagnifyingGlassIcon,
  QuestionIcon,
  SignOutIcon,
  UserIcon,
  WalletIcon,
  XIcon,
} from "@phosphor-icons/react";
import Link from "next/link";
import { expenseReceiptHref } from "@/lib/expense-receipt";
import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  readExpenses,
  subscribeToExpenses,
  type StoredExpense,
} from "@/app/(workspace)/[orgSlug]/owner/expenses/expense-store";
import { WorkspaceBrand } from "@/components/layouts/workspace-brand";
import {
  Avatar,
  WorkspaceAvatar,
  useSavedProfilePhoto,
} from "@/components/ui/avatar";
import { useImageUpload } from "@/hooks/use-image-upload";
import { workspaceHome, type Session } from "@/lib/api";
import {
  getAccount,
  getWorkspace,
  logoutWorkspace,
  readResource,
  saveResource,
  subscribe,
} from "@/lib/workspace-state";
import {
  employeeDate,
  employeeExpenseActivity,
  employeeMoney,
  latestExpenseDecision,
} from "./employee-dashboard-metrics";
import {
  ActivityList,
  ExpenseTable,
  StatusBadge,
} from "./employee-expense-views";
import {
  employeeChevronClass,
  employeeLinkClass,
  employeeSelectClass,
} from "./employee-styles";

const emptyExpenses: StoredExpense[] = [];
const noSnapshot = () => undefined;
const noExpenses = () => emptyExpenses;
const profileDefaults = {};
const navGroupClass = "mt-[18px] max-[641px]:contents";
const navLabelClass =
  "mx-2 mb-1 block text-[11px] text-[#b9bdbd] uppercase max-[641px]:hidden";
const navItemClass =
  "flex min-h-[31px] w-full items-center gap-2 rounded-[7px] px-2 py-1.5 text-left text-white hover:bg-[#232829] aria-[current=page]:bg-[#137358] aria-[current=page]:font-[650] aria-[current=page]:hover:bg-[#137358] max-[641px]:min-h-[29px] max-[641px]:w-auto max-[641px]:shrink-0 max-[641px]:px-[7px] max-[641px]:py-[3px] max-[641px]:whitespace-nowrap [&_svg]:size-4 [&_svg]:shrink-0";
const toolbarButtonClass =
  "grid min-h-[27px] min-w-[23px] place-items-center rounded-md hover:bg-[#25292a]";
const avatarClass = "bg-[#243d3c] text-[10px] font-[650] text-white";
const primaryButtonClass =
  "inline-block rounded-md bg-[#137358] px-3 py-[7px] font-[650] text-white disabled:opacity-50";
type WorkspacePanel = "reimbursements" | "notifications" | "profile" | "help";
type Panel = WorkspacePanel | "expense";

const EmployeeWorkspaceContext = createContext<{
  base: string;
  name: string;
  query: string;
  selectedExpense?: StoredExpense;
  openExpense: (expense: StoredExpense) => void;
  openPanel: (panel: WorkspacePanel) => void;
} | null>(null);

export function useEmployeeWorkspace() {
  const workspace = useContext(EmployeeWorkspaceContext);
  if (!workspace)
    throw new Error("Employee pages require the employee workspace layout.");
  return workspace;
}

function Sidebar({
  base,
  pathname,
  name,
  initials,
  workspace,
  workspaces,
  onOpen,
}: {
  base: string;
  pathname: string;
  name: string;
  initials: string;
  workspace: string;
  workspaces: Session["workspaces"];
  onOpen: (panel: WorkspacePanel) => void;
}) {
  const router = useRouter();
  const active = workspaces.find(
    (entry) => workspaceHome(entry) === base + "/dashboard",
  );
  const isCurrent = (page: string) => pathname === base + "/" + page;
  return (
    <aside className="flex min-h-0 flex-col overflow-auto border-r border-[#313638] bg-[#101212] px-[9px] pt-[7px] pb-[5px] max-[641px]:grid max-[641px]:grid-cols-2 max-[641px]:items-center max-[641px]:gap-[7px] max-[641px]:border-r-0 max-[641px]:border-b max-[641px]:border-[#383f41] max-[641px]:px-3 max-[641px]:py-2">
      <WorkspaceBrand
        href={base + "/dashboard"}
        showTagline
        className="mx-1.5 mb-[18px] min-h-9 max-[641px]:m-0 [&>span>span:first-child]:text-[16px]"
      />
      <label className={navLabelClass} htmlFor="employee-workspace">
        Organization
      </label>
      <div className="relative min-w-0">
        <select
          id="employee-workspace"
          className={`pl-[9px] ${employeeSelectClass}`}
          aria-label="Organization"
          value={active?.slug ?? ""}
          title={workspace}
          onChange={(event) => {
            const destination = workspaces.find(
              (entry) => entry.slug === event.target.value,
            );
            if (destination) router.push(workspaceHome(destination));
          }}
        >
          {!active && <option value="">{workspace}</option>}
          {workspaces.map((entry) => (
            <option key={entry.slug} value={entry.slug}>
              {entry.slug === active?.slug ? workspace : entry.name}
            </option>
          ))}
        </select>
        <CaretDownIcon aria-hidden className={employeeChevronClass} />
      </div>
      <nav
        aria-label="Employee workspace"
        className="max-[641px]:col-span-full max-[641px]:flex max-[641px]:gap-[3px] max-[641px]:overflow-x-auto"
      >
        <div className={navGroupClass}>
          <p className={navLabelClass}>Overview</p>
          <Link
            href={base + "/dashboard"}
            className={navItemClass}
            aria-current={isCurrent("dashboard") ? "page" : undefined}
          >
            <HouseIcon />
            My Dashboard
          </Link>
        </div>
        <div className={navGroupClass}>
          <p className={navLabelClass}>My Activities</p>
          <Link
            href={base + "/raise-expense"}
            className={navItemClass}
            aria-current={isCurrent("raise-expense") ? "page" : undefined}
          >
            <ArrowsLeftRightIcon />
            Submit Expense
          </Link>
          <Link
            href={base + "/my-expenses"}
            className={navItemClass}
            aria-current={isCurrent("my-expenses") ? "page" : undefined}
          >
            <FileTextIcon />
            My Expenses
          </Link>
          <Link
            href={base + "/my-reimbursements"}
            className={navItemClass}
            aria-current={isCurrent("my-reimbursements") ? "page" : undefined}
          >
            <WalletIcon />
            Reimbursements
          </Link>
        </div>
        <div className={navGroupClass}>
          <p className={navLabelClass}>Personal</p>
          <Link href={base + "/automations"} className={navItemClass} aria-current={isCurrent("automations") ? "page" : undefined}>
            <span>Automation Inbox</span>
          </Link>
          <Link href={base + "/ai"} className={navItemClass} aria-current={isCurrent("ai") ? "page" : undefined}>
            <span>Founder AI</span>
          </Link>
          <Link href={base + "/profile"} className={navItemClass} aria-current={isCurrent("profile") ? "page" : undefined}>
            <UserIcon />
            My Profile
          </Link>
        </div>
        <div className={navGroupClass}>
          <p className={navLabelClass}>Account</p>
          <button
            type="button"
            className={navItemClass}
            onClick={() => void logoutWorkspace()}
          >
            <SignOutIcon />
            Logout
          </button>
        </div>
      </nav>
      <div className="mt-auto rounded-lg border border-[#323738] bg-[#191d1e] p-[7px] max-[641px]:hidden">
        <button
          type="button"
          className="flex w-full min-w-0 items-center gap-[7px] text-left"
          onClick={() => onOpen("profile")}
        >
          <WorkspaceAvatar size={30} className={avatarClass}>
            {initials}
          </WorkspaceAvatar>
          <span className="min-w-0">
            <strong className="block truncate">{name}</strong>
            <small className="block truncate text-[9px]" title={workspace}>
              Employee, {workspace}
            </small>
          </span>
        </button>
        <button
          data-workspace-button="secondary"
          type="button"
          className="mt-[7px] h-[26px] w-full rounded-[5px] border border-[#353b3d] bg-[#15191a] hover:bg-[#2b3032]"
          onClick={() => void logoutWorkspace()}
        >
          Logout
        </button>
      </div>
    </aside>
  );
}

function EmployeeDialog({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="m-auto max-h-[min(75dvh,650px)] w-[min(660px,calc(100%-30px))] overflow-auto rounded-[10px] border border-[#414a4d] bg-[#191e20] p-[17px] text-[#f3f4f4] backdrop:bg-[#050808bb]"
      aria-labelledby={id}
      onClose={onClose}
    >
      <div className="mb-3 flex items-center justify-between gap-2.5 border-b border-[#383f41] pb-2.5">
        <h2
          id={id}
          className="text-[19px] leading-tight font-[590] tracking-[-0.022em]"
        >
          {title}
        </h2>
        <button
          type="button"
          aria-label="Close"
          className="grid size-7 place-items-center rounded-[5px] border border-[#3a4546]"
          onClick={() => dialog.current?.close()}
        >
          <XIcon size={19} />
        </button>
      </div>
      {children}
    </dialog>
  );
}

function EmployeeProfile({
  name,
  email,
  initials,
}: {
  name: string;
  email: string;
  initials: string;
}) {
  const savedPhoto = useSavedProfilePhoto();
  const [photo, setPhoto] = useState(savedPhoto);
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const upload = useImageUpload((image) => {
    setPhoto(image);
    setNotice("");
  }, setNotice);
  return (
    <form
      className="grid justify-items-start gap-3"
      onSubmit={async (event) => {
        event.preventDefault();
        setSaving(true);
        try {
          if (
            await saveResource("profile", {
              ...readResource("profile", profileDefaults),
              avatar: photo,
            })
          )
            setNotice("Profile photo saved.");
        } finally {
          setSaving(false);
        }
      }}
    >
      <div className="flex items-center gap-2.5">
        <Avatar src={photo} size={48} className={avatarClass}>
          {initials}
        </Avatar>
        <span>
          <strong className="block">{name}</strong>
          <small className="block text-[#bdc5c6]">{email}</small>
        </span>
      </div>
      <label className="block">
        Profile photo{" "}
        <input
          type="file"
          className="mt-1 block max-w-full"
          accept="image/png,image/jpeg,image/webp,image/gif"
          onChange={upload.uploadImage}
        />
      </label>
      <button
        data-workspace-button="primary"
        type="submit"
        disabled={saving || upload.isReading}
        className={primaryButtonClass}
      >
        {saving ? "Saving…" : "Save Profile"}
      </button>
      {notice && <p role="status">{notice}</p>}
    </form>
  );
}

export default function EmployeeWorkspaceShell({
  orgSlug,
  children,
}: {
  orgSlug: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const base = `/${encodeURIComponent(orgSlug)}/employee`;
  const account = useSyncExternalStore(subscribe, getAccount, noSnapshot);
  const workspace = useSyncExternalStore(subscribe, getWorkspace, noSnapshot);
  const expenses = useSyncExternalStore(
    subscribeToExpenses,
    readExpenses,
    noExpenses,
  );
  const [query, setQuery] = useState("");
  const [panel, setPanel] = useState<Panel | null>(null);
  const [selectedId, setSelectedId] = useState<string>();
  const selectedExpense =
    selectedId === undefined
      ? undefined
      : expenses.find((expense) => String(expense.id) === selectedId);
  const name = account?.user.name || "Employee";
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  const titles = {
    reimbursements: "My Reimbursements",
    notifications: "Notifications",
    profile: "My Profile",
    help: "Expense Help",
    expense: selectedExpense?.description ?? "Expense Details",
  };

  function openExpense(expense: StoredExpense) {
    setSelectedId(String(expense.id));
    setPanel("expense");
  }

  return (
    <EmployeeWorkspaceContext.Provider
      value={{
        base,
        name,
        query,
        selectedExpense,
        openExpense,
        openPanel: setPanel,
      }}
    >
      <div className="workspace-buttons grid h-dvh grid-cols-[195px_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] overflow-hidden bg-black text-[13px] text-[#f3f4f4] [font-family:'Arial_Narrow','Roboto_Condensed',var(--font-geist-sans),Arial,sans-serif] max-[991px]:grid-cols-[168px_minmax(0,1fr)] max-[641px]:grid-cols-1 max-[641px]:grid-rows-[auto_minmax(0,1fr)] [&_button]:cursor-pointer [&_option]:bg-[#202426] [&_option]:text-white [&_:is(button,a,select,input):focus-visible]:outline-2 [&_:is(button,a,select,input):focus-visible]:outline-offset-2 [&_:is(button,a,select,input):focus-visible]:outline-[#69dfbc] xl:grid-cols-[263px_minmax(0,1fr)]">
        <a
          href="#employee-content"
          className="absolute top-1.5 left-2 z-10 -translate-y-[160%] bg-[#101212] px-2.5 py-[5px] focus:translate-y-0"
        >
          Skip to content
        </a>
        <Sidebar
          base={base}
          pathname={pathname}
          name={name}
          initials={initials}
          workspace={workspace?.name ?? "Founder OS"}
          workspaces={account?.workspaces ?? []}
          onOpen={setPanel}
        />
        <div className="grid min-h-0 min-w-0 grid-rows-[auto_minmax(0,1fr)]">
          <header
            className="flex min-h-[68px] flex-wrap items-center gap-3 py-2 border-b border-white/15 bg-[#121518] px-4 sm:px-6"
            aria-label="Employee tools"
          >
            <form
              role="search"
              className="flex min-w-0 items-center gap-[7px] rounded-[7px] border border-[#373d40] bg-[#1e2225] px-2 text-[#b2babc] focus-within:outline focus-within:outline-[#69dfbc] mr-auto h-10 flex-1 max-w-[434px]"
              onSubmit={(event) => {
                event.preventDefault();
                if (pathname !== base + "/my-expenses")
                  router.push(base + "/my-expenses");
              }}
            >
              <MagnifyingGlassIcon
                aria-hidden
                className="size-[15px] shrink-0"
              />
              <input
                type="search"
                className="w-full min-w-0 bg-transparent text-[#f2f4f4] placeholder:text-[#b5bbbe] focus-visible:outline-none!"
                aria-label="Search my expenses"
                placeholder="Search My Expenses…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </form>
            <div className="order-last flex justify-center sm:w-full md:order-none md:w-auto"><PunchClock /></div>
        <button
              type="button"
              className={toolbarButtonClass}
              aria-label="Notifications"
              onClick={() => router.push(base + "/notifications")}
            >
              <BellIcon size={18} />
            </button>
            <button
              type="button"
              className={toolbarButtonClass}
              aria-label="Help"
              onClick={() => setPanel("help")}
            >
              <QuestionIcon size={19} />
            </button>
            <button
              type="button"
              className={toolbarButtonClass}
              aria-label="My profile"
              onClick={() => router.push(base + "/profile")}
            >
              <WorkspaceAvatar size={28} className={avatarClass}>
                {initials}
              </WorkspaceAvatar>
            </button>
          </header>
          <main
            key={pathname}
            id="employee-content"
            tabIndex={-1}
            className="min-h-0 min-w-0 overflow-auto overscroll-y-contain px-[15px] pb-3 max-[641px]:px-[11px] max-[641px]:pb-2"
          >
            {children}
          </main>
        </div>
        {panel && (
          <EmployeeDialog
            key={panel}
            title={titles[panel]}
            onClose={() =>
              setPanel((current) => (current === panel ? null : current))
            }
          >
            {panel === "notifications" && (
              <ActivityList
                rows={employeeExpenseActivity(expenses)}
                onView={openExpense}
              />
            )}
            {panel === "reimbursements" && (
              <ExpenseTable
                expenses={expenses.filter(
                  (expense) =>
                    expense.status === "Approved" && expense.reimbursable,
                )}
                view={openExpense}
              />
            )}
            {panel === "profile" && (
              <EmployeeProfile
                name={name}
                email={account?.user.email ?? ""}
                initials={initials}
              />
            )}
            {panel === "help" && (
              <p>
                Submit a claim with its receipt, then follow its approval and
                reimbursement from My Expenses. Use the date controls to review
                earlier claims.
              </p>
            )}
            {panel === "expense" && selectedExpense && (
              <ExpenseDetails
                expense={selectedExpense}
                base={base}
                orgSlug={orgSlug}
                onNavigate={() => setPanel(null)}
              />
            )}
          </EmployeeDialog>
        )}
      </div>
    </EmployeeWorkspaceContext.Provider>
  );
}

function ExpenseDetails({
  expense,
  base,
  orgSlug,
  onNavigate,
}: {
  expense: StoredExpense;
  base: string;
  orgSlug: string;
  onNavigate: () => void;
}) {
  const details = [
    { label: "Status", value: <StatusBadge expense={expense} /> },
    { label: "Amount", value: employeeMoney(expense.amount) },
    { label: "Expense date", value: employeeDate(expense.date) },
    { label: "Category", value: expense.category },
    { label: "Payment method", value: expense.method },
  ];
  if (expense.project) details.push({ label: "Project", value: expense.project });
  if (expense.reimbursement)
    details.push({
      label: "Paid on",
      value: employeeDate(expense.reimbursement.paidAt),
    });
  return (
    <div className="[&_:is(a,button)]:mr-2 [&_dl>div]:flex [&_dl>div]:justify-between [&_dl>div]:border-b [&_dl>div]:border-[#30393a] [&_dl>div]:py-1 [&_p]:my-[9px] [&_p]:[overflow-wrap:anywhere]">
      <dl>
        {details.map(({ label, value }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {expense.notes && <p>{expense.notes}</p>}
      {expense.status === "Rejected" && (
        <>
          <p>
            {latestExpenseDecision(expense)?.event ??
              "This expense was rejected."}
          </p>
          <Link
            data-workspace-button="primary"
            className={primaryButtonClass}
            href={
              base +
              "/raise-expense?" +
              new URLSearchParams({ resubmit: String(expense.id) })
            }
            onNavigate={onNavigate}
          >
            Resubmit Expense
          </Link>
        </>
      )}
      {(expense.receiptId || expense.receiptDataUrl) && (
          <a
            data-workspace-button="plain"
            className={employeeLinkClass}
            href={expenseReceiptHref(orgSlug, expense.id)}
            download={expense.receiptName || "receipt"}
          >
            Download Receipt
          </a>
        )}
    </div>
  );
}
