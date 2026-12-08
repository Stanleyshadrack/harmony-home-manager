# Expenses and payment plans — frontend foundation

Base release: 5d4846e055c1cf971c6c447b1bc55be7f04aaf0d.

Routes /expenses and /payment-centre appear only to landlords when enabled. Backend ownership checks remain mandatory. Configuration: NEXT_PUBLIC_FINANCE_EXPENSES_ENABLED=false; NEXT_PUBLIC_FINANCE_PAYMENT_PLANS_ENABLED=false (both false by default). Payment planning requires both flags. Set these only in isolated development until release gates pass.

Expense register uses real authenticated backend API results, scoped by landlord and date range. The creation wizard supports property/unit, category, supplier, amount, expense/invoice/due dates, operating/capital classification, optional file and draft/submit actions. Category/supplier inline creation, history and evidence downloads are supported. The register does not claim income, paid balances, profitability, or operating profit. Payment plans store and cancel non-executable draft records only. No authorization or payment execution UI is exposed.

The dialog uses a nonshrinking header/footer and a scrollable central region, existing theme tokens, and searchable popovers. Automated test script scripts/test-responsive-finance.mjs uses localhost only, intercepted fixture APIs, synthetic credentials, 8 viewport widths and both color schemes; it does not test a live payment provider. CI publishes representative screenshots when captured. It must pass before rollout. Mock browser tests do not replace authenticated real-backend end-to-end tests.

Outstanding: full accounting and report pages, detailed filters, shared expenses, category editing and subcategories, expense editing/reapproval, recurring expenses, budgets, reimbursements, salary and maintenance workflows, supplier statements, provider verification, MFA authorization, confirmed manual payments, sandbox processing, scheduling, bulk payments, reconciliation, exports, receipt extraction and production security review.

Do not point a finance-enabled preview at a live database or use production accounts in tests. Existing Vercel production deployment must remain on its prior verified commit until coordinated backend migration and release gates pass.

## Super Admin oversight
`NEXT_PUBLIC_FINANCE_OVERSIGHT_ENABLED=true` (default false) requires the expense flag. The Super Admin navigation opens `/finance-oversight/expenses` and `/finance-oversight/payment-centre`, not the landlord write routes. The scope selector displays landlord and company names. Only status and audit metadata are displayed; no payment, approval, salary, amount or attachment actions exist. Enable the matching backend flag first after migration and release validation.
