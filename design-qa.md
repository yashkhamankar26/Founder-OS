# Organization Details design QA

The visual source is the Organization Details screenshot attached to the request. The reference and the desktop capture both measure 1680 × 938 at one pixel per CSS pixel. The [desktop capture](server/.local/onboarding-qa/desktop.png) shows the initial form state. The [mobile capture](server/.local/onboarding-qa/mobile.png) covers the full 430 × 1255 page at a 430 × 932 viewport.

## Findings

- The desktop form and brand column match the reference proportions, with the card at x672 and y47 and the same field grouping, defaults, and button order. The final two-column field boundaries and upload panel were checked at the reference width.
- The hierarchy follows the reference through the heading, labels, helper text, and quote. The form uses the app's existing font, dark field surfaces, and mint primary action. The existing Founder OS mark and library icons differ slightly in outline from the reference.
- The raster grid uses the reference's faint perspective treatment. The final capture shows the grid blending into the brand column without a hard boundary.
- The mobile form stacks the fields. The full-width capture shows the complete default time-zone label, upload control, and both actions with no horizontal overflow.
- Chrome rejected the empty required fields, previewed an SVG as a raster image, submitted the populated form to a test response, and reached sign-in without console errors. The server integration test verified real persistence and owner sign-in separately.

## Comparison history

The first comparison showed a hard edge around the grid, a roughly five-pixel drift in the form's right edge, and a narrow capture that cropped the form. The final iteration blended the grid, adjusted the grid tracks and right inset, and verified the narrow layout using viewport emulation. It also reduced the time-zone text size on narrow screens so the selected value remains readable. No blocking differences remained. The development indicator visible in the captures belongs to the local Next.js runtime.

final result: passed

# Owner Collections design QA

The visual target is the 1832 × 858 Collections screenshot attached to the request. The comparison scope is the page content, with the existing owner sidebar and navbar reused. The target shows an outstanding filter with zero matching invoices.

The browser access host was unavailable and the signed-in local Chrome window was minimized. A rendered comparison capture could not be obtained. TypeScript and ESLint checked the implementation, and a source diff confirmed the shared owner navigation files match their original versions.

final result: blocked

# Owner Import CSV design QA

The target is the 1630 × 965 Import CSV screenshot attached to the request. It shows a selected invoice CSV, mapped columns, and a completed validation preview with rejected rows. The comparison scope covers the import panels inside the existing owner sidebar and navbar.

The browser access host was unavailable and the signed-in Chrome window was minimized, so a matching preview capture was unavailable. TypeScript, ESLint, and the existing workflow and statement-import integration tests passed.

final result: blocked

# Owner Cash Planning design QA

The target is the 1536 × 1024 Cash Planning screenshot attached to the request. It shows the base forecast with no starting account, scheduled payments, or saved scenario selected. The comparison scope covers the Cash Planning content inside the existing owner sidebar and navbar.

The browser access host was unavailable and the signed-in Chrome window was minimized, so a rendered comparison was unavailable. TypeScript, ESLint, and the existing workflow integration tests passed.

final result: blocked

# Employee My Expenses design QA

The target is the 1376 × 768 screenshot attached to the request. The page uses actual workspace claims and the saved draft to populate its tabs and table. A signed-in browser capture was unavailable in this session. The integration test verified private drafts, employee-only withdrawal of pending claims, and protection of approved claims.

final result: blocked

# Employee Reimbursements design QA

The visual target is the 1376 × 768 screenshot attached to the request. The implemented page derives totals and payment status from recorded claims. The existing workflow stores payout amounts and dates. Verified bank details and transfer references are unavailable in those records.

A signed-in browser capture was unavailable. The API integration test verified claim visibility and employee-only access.

final result: blocked

# Employee Notifications design QA

The target is the 1678 × 937 screenshot attached to the request. The page uses the shared employee shell. Live events come from expense submissions, decisions, and reimbursements. The browser was unavailable for a rendered comparison. The integration test verified notification isolation and saved read status.

final result: blocked

# Employee My Profile design QA

The visual target is the 1376 × 768 screenshot attached to the request. The page uses real employee and workspace data in the shared navigation shell. Reporting manager, verified payout details, and authenticator enrollment are unavailable in existing employee records. A signed-in browser capture was unavailable for visual comparison.

final result: blocked
