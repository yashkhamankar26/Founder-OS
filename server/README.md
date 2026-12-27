# Founder OS API

The Next.js client talks to this TypeScript Express API. Mongoose opens the MongoDB connection and defines the organization schema and indexes. Business records remain embedded in each workspace, so the reorganized server can use existing MongoDB data.

## Run locally

Use Node.js 22.12 or later and a running MongoDB instance. From this directory:

```powershell
npm ci
npm run dev
```

The development command creates `.env` if needed and generates a local OTP secret when `OTP_SECRET` is empty. For production, configure `OTP_SECRET` as a persistent random 64-character hexadecimal value before running `npm start`.

Running `npm run dev` again reports the existing API if it is already listening on the configured address. If another service is using that port, free the port or update both the server port and the client's API URL.

Open [API readiness](http://127.0.0.1:4000/readyz) to check the database connection. In another terminal, start the existing client from `client` with `npm run dev` and open [the login page](http://localhost:3000/login).

Set `MONGODB_URI` and `MONGODB_DATABASE` in `.env` for your deployment. The client connects through a same-origin Next.js API handler. Set `FOUNDER_API_URL` in `client/.env.local` if the Express API runs at an address other than `http://127.0.0.1:4000/api/v1`. Set `CLIENT_ORIGIN` to the browser-facing address.

## Server structure

- `src/app.ts` creates the Express app. `src/server.ts` starts the listener and the scheduled transfer and report worker.
- `src/config` loads environment settings and opens the database. `src/common` contains shared middleware, validation, error handling, and utilities.
- `src/routes` registers Express endpoints and their middleware, including health checks, auth, and organization routes. `/api/v1/workspaces/:orgId` remains available to the existing client.
- `src/controller` contains the request handlers used by the routes.
- `src/modules` contains the domain services, models, and validation schemas.
- `src/infrastructure/email` provides SMTP and local outbox delivery. Private file storage has a reserved directory.

See [the OpenAPI description](docs/openapi.yaml) for the implemented endpoints. Accounts are embedded in organization state, and the business-record API uses resource versions for writes.

To add a sample customer to an existing development workspace, run `npm run seed -- <workspace-slug>` from `server`. Repeating the command leaves existing records intact.

## Email and roles

Local development uses Nodemailer's file delivery. Find verification and reset codes in `server/.local/mail`. Enter the registration code in the same browser used to sign up. Codes expire after ten minutes and can be used once.

To deliver actual email, set `MAIL_MODE=smtp`, `SMTP_URL`, and `MAIL_FROM`. With `NODE_ENV=production`, the API requires SMTP and an HTTPS client origin. [Nodemailer SMTP configuration](https://nodemailer.com/smtp)

The first verified sign-in creates an Owner workspace unless the email has an active invitation. Use the existing Team page to invite another address as Admin, Finance, or Employee. Sign in with that verified address to activate the invitation and open its workspace role. The Finance Viewer role can browse financial pages with read access. Employees can see their own expenses. Owners manage workspace settings and can grant Admin access.

The API stores HTTP-only sessions, applies permissions to each workspace request, and keeps related payments and ledger postings together. Internal transfers record movements between cash accounts. The API processes due transfers and report schedules while it is running. Report CSVs reflect the workspace's records and selected period.

Workspace writes use optimistic concurrency so simultaneous edits cannot silently overwrite each other. The current workspace limit is 12 MiB of persisted data and 5,000 records per list.

## Verification

### Founder AI

Use the existing backend `GOOGLE_API_KEY` or `GEMINI_API_KEY` in `server/.env`. The app uses the official Google SDK. `GEMINI_MODEL` is configurable and defaults to `gemini-2.5-flash`. The configured model must be available to your Google project. No keys belong in the client environment.

From the repository root, run these commands in separate PowerShell terminals:

```powershell
Set-Location .\server
npm install
npm run dev
```

```powershell
Set-Location .\client
npm install
npm run dev
```

Open **Owner → AI Settings**, enable Gemini, allow the relevant role and data areas, enable drafts and company data, then save. Each member must consent in AI Assistant before sending a prompt or receipt. Run `npm run worker:automation` in the server directory to execute confirmed rules.

Try this in a test workspace with a new customer email.

> Create a customer called ABC Technologies, contact Asha Rao, email asha@example.test. Prepare a ₹25,000 website development invoice dated 2026-12-01 and due 2026-12-31.

Review the customer and confirm. If Gemini requested both actions, the invoice card appears after the customer is saved. Otherwise ask for the invoice using the returned customer ID. Confirm the draft separately. Editing creates a new preview. Cancelling or letting a preview expire after ten minutes prevents execution.

The existing conversation document stores record proposals under the requesting member's workspace and permission scope. The proposal UUID is the confirmation key. Successful writes record an entry in the workspace's optional `aiAudit` array. No new collection, index or migration is required. Automation confirmations use the existing rule history.

| Area | Available actions |
| --- | --- |
| Customers | Search, inspect, create, update and archive as inactive |
| Invoices | Create and update drafts, preview sending and draft a payment reminder |
| Expenses | Suggest categories, read, create, update and submit a personal employee draft |
| Team | Invite employees, change employee names, complete assigned onboarding items |
| Automation | Propose, update and pause existing templates |
| Reports | Create a dated transaction report for CSV download |

General project and task management, vendor records, bills, budgets, payment tasks, leave, attendance corrections and announcement drafts have no connected AI handlers. The onboarding template creates its checklist through the existing worker.

MongoDB creates conversation-scope and usage-expiry indexes at startup. Workspace chat history is private to its creator and current permission scope. The server limits input size, tool rounds, conversation context and requests per member per day. Token totals are recorded from Gemini usage metadata. Requests discarded due to timeout may lack final provider usage metadata. The monthly limit counts requests and is not a rupee-denominated budget.

### Founder AI read tools

The registry checks the current membership, role permissions and AI settings before declaring or executing each tool. Directory counts include all workspace members. Active is the current headcount, pending means invited, and inactive means suspended. HR Manager uses the Employee AI policy with the additional HR directory entitlement. Ordinary employees have personal expense and onboarding access only.

| Area | Read tools |
| --- | --- |
| Directory | get_employee_count, list_employees, search_employees, get_employee_details, get_employee_summary, get_department_summary, get_recent_joiners |
| HR Manager | get_daily_attendance, get_attendance_summary, get_employees_on_leave, get_pending_leave_requests, get_leave_balances, get_shift_summary, get_payroll_summary, get_onboarding_status, get_recruitment_summary, get_pending_hr_requests, get_missing_employee_documents |
| Customers | get_customer_count, list_customers, search_customers, get_customer_details, get_customer_summary |
| Finance | get_financial_summary, get_total_revenue, get_total_expenses, get_revenue_summary, get_cash_balance, get_cash_forecast, get_upcoming_payments, get_budget_summary |
| Invoices | get_invoice_count, list_invoices, get_invoice_details, get_overdue_invoices, get_outstanding_invoices, get_collection_followups |
| Expenses | list_expenses, get_expense_summary, get_pending_expenses, get_approved_unpaid_expenses, get_my_expenses, get_expense_details, get_expense_draft, suggest_expense_category |
| Automation | get_automation_rules, get_automation_history, get_failed_automations, get_pending_automation_tasks, get_my_tasks |

Cash totals use completed transactions. Payroll summaries cover exception records only. Document checks report missing records and pending verification. There is no mandatory document checklist, notice-period field, project database or general task service. Project and general task tools are therefore unavailable.

### Connected automations

With MongoDB running, start the API and client with their usual PowerShell commands in separate terminals. Use the same server environment for the worker.

```powershell
Set-Location '.\server'
npm install
npm run dev
```

```powershell
Set-Location '.\server'
npm run worker:automation
```

```powershell
Set-Location '.\client'
npm install
npm run dev
```

Run each block from the repository root. The worker uses the existing MongoDB settings in `.env.example`. It requires no Redis, replica set, added secrets, or migration. The workspace index is created at startup. Workspaces without automation settings stay disabled.

Open **Owner → Automation Centre**, select a template, choose the working window, optional assignees and thresholds, then click **Preview**. Preview can include historical records and does not write records. Set the rule to **Enabled** and save to activate it. Use one weekday for the weekly cash report. Team members open **Automation Inbox** from their own workspace navigation. Review approvals, contact customers, and record actual payments through the existing record pages. Cash report links use the authenticated report download route. Automated cash report definitions expire from report storage after 90 days when the weekly job next runs. CSV data is generated from the current source records for the recorded reporting window.

Automation uses a single-document MongoDB outbox. Business updates and their queued events commit together where events are hooked. Rule edits and pauses cancel active jobs for the old version. Existing expense and onboarding records must fall after activation. Collections use the activation date in the configured timezone. Past scheduled days are skipped. Workers claim jobs with a version check and recover expired 60-second leases. Execution rechecks the current rule, creator, and relevant permissions. In-app items are keyed by their source and reconciled on rerun. The workspace retains at most 100 active jobs, roughly 200 finished jobs, and up to 100 inbox items per template. All new templates use in-app delivery. The existing Collections send workflow handles external reminders.

The commitment template uses scheduled payments already present in Cash Planning. It does not create a vendor bills ledger. The employee onboarding template uses a standard two-step checklist. It does not collect documents or change permissions.

### Finance expense payments

Start the existing API and Next.js client using their normal development commands. No database migration or additional environment variables are required. In a workspace with an active cash account, open **Finance → Expenses**, select an approved reimbursable expense, then use **Record payment** with the amount, payment date, account, and reference. The action records a payment already made externally.

The API writes the linked expense transaction and account movement in the same workspace update. A partial payment leaves a balance on the expense and in the forecast. Existing reimbursement markers remain valid. Approved expenses with neither a marker nor a linked completed payment start unpaid. Finance Activity shows recent records available under the current member’s permissions.

Run `npm run typecheck` and `npm test` from `server`. The integration suites use local MongoDB by default, or the server specified by `MONGODB_TEST_URI`. They create and remove unique test databases and use Nodemailer's local outbox. The tests cover organization access, account transfers, statement import records, reconciliation, invoice payments, and expense approvals.
