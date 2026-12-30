# MANAB-IBO — Demo Login Accounts

Phase 1 includes **18 demo accounts**: the original 13 role accounts plus five additional industry-specific Branch Managers. The existing supermarket Branch Manager covers **Retail & Supermarket**, so every one of the six business categories has a manager account. Each account signs in with the shared demo password and opens its role- and industry-specific dashboard plus the sidebar modules its permissions allow.

**Password for all demo accounts:** `123456`

> These are public development credentials for the frontend demo, Node reference backend, and Laravel seeder. They are not production credentials; change or disable them before a real-data pilot. The six-digit format applies to these demo logins only — registration and password reset still require at least eight characters. Frontend accounts are defined in `public/assets/js/config.js` (`MIBOS_DEMO_ACCOUNTS`).

## How to sign in

1. Open the app and go to `#/login`.
2. Either click any account card under **“Choose a dashboard to sign in”** (one-click sign-in), or open **Manual sign in** and type the email + `123456`. Each card shows the account holder, role, branch, email and six-digit password, plus its available modules; manual demo login accepts exactly six digits.
3. Use the filter box on the login page to find an account by name, role, branch or industry.

## Accounts

| # | Role | Demo user | Email | Branch / industry | Dashboard on sign-in |
|---|---|---|---|---|---|
| 1 | Business Owner | Chinedu Eze | `owner@demo.manabibo.com` | Ikeja Central | Owner — group sales, profit, branch performance |
| 2 | Director | Fatima Bello | `director@demo.manabibo.com` | Head Office | Director — group KPIs, approvals queue, branches |
| 3 | Branch Manager | Tunde Balogun | `branch.manager@demo.manabibo.com` | Ikeja Central / Retail & Supermarket | Retail branch sales, cash/POS collections, stock and team |
| 4 | Cashier | Funke Ade | `cashier@demo.manabibo.com` | Ikeja Central | Cashier — my sales, basket, shift target, POS shortcuts |
| 5 | Accountant | Ngozi Eze | `accountant@demo.manabibo.com` | Head Office | Accountant — income/expenses, receivables, reconciliation |
| 6 | Inventory Controller | Halima Sule | `inventory@demo.manabibo.com` | Main Warehouse | Inventory — SKUs, stock value, low-stock & expiry alerts |
| 7 | Warehouse Manager | Emeka Obi | `warehouse@demo.manabibo.com` | Main Warehouse | Warehouse — bin occupancy, receipts, transfers, warehouses |
| 8 | Procurement Officer | Ibrahim Musa | `procurement@demo.manabibo.com` | Head Office | Procurement — open POs, PO value, GRNs, suppliers |
| 9 | Marketer | Bisi Adeyemi | `marketer@demo.manabibo.com` | Ikeja Central | Marketer — target vs achieved, commission, new customers |
| 10 | Production Manager | Segun Adebayo | `production@demo.manabibo.com` | Central Production Unit (Bakery) | Production — batches running, output vs plan, wastage |
| 11 | Delivery Operator | Maryam Yusuf | `delivery@demo.manabibo.com` | Logistics Hub | Delivery — deliveries today, in transit, waybills |
| 12 | Auditor | Folake Bankole | `auditor@demo.manabibo.com` | Head Office | Auditor — read-only: reviewed transactions, exceptions, audit flags |
| 13 | Platform Super Administrator | Manab Platform Admin | `superadmin@demo.manabibo.com` | Manab Technologies (Platform) | Super Admin — tenants, active users, uptime, support tickets |
| 14 | Bakery Branch Manager | Amina Bakare | `bakery.manager@demo.manabibo.com` | Bakery Central / Bakery | Baked output, production batches, recipes and raw materials |
| 15 | Wholesale & Distribution Branch Manager | Chidi Okafor | `wholesale.manager@demo.manabibo.com` | Distribution Hub / Wholesale & Distribution | Bulk orders, customer credit and delivery dispatch |
| 16 | Boutique & Fashion Branch Manager | Zainab Bello | `boutique.manager@demo.manabibo.com` | Boutique Flagship / Boutique & Fashion | Styles, size/colour variants, returns and loyalty sales |
| 17 | Factory & Manufacturing Branch Manager | Femi Adeyemi | `factory.manager@demo.manabibo.com` | Factory Floor / Factory & Manufacturing | Production plans, material consumption and finished-goods costing |
| 18 | Pharmacy & Chemist Branch Manager | Aisha Musa | `pharmacy.manager@demo.manabibo.com` | Pharmacy Central / Pharmacy & Chemist | Dispensing, batch expiry and controlled-item controls |

The original role accounts use **Demo Enterprise Ltd**, except Super Administrator (**Manab Technologies**). The additional industry managers use their own labelled demo businesses: **Golden Crust Bakery Ltd**, **Wholesale & Distribution Ltd**, **Boutique & Fashion Ltd**, **Factory & Manufacturing Ltd**, and **Pharmacy & Chemist Ltd**. All accounts use password **`123456`**.

## Branch Manager collection cards

Every Branch Manager dashboard includes **Cash Collection** and **POS Collection** cards. The POS card represents **company/gateway collections**—money collected through Moniepoint, Paystack, Flutterwave, and other named payment providers—not terminal-level totals. Demo mode uses clearly labelled gateway and cash payment fixtures for the manager's branch. Select **View gateways** to expand or collapse the provider list; each gateway row also expands its pending-gateway and transaction breakdown. Live mode summarizes recorded payment providers, matching each payment to its transaction once. Cash remains in Cash Collection, and transactions without a payment provider are not assigned to an invented gateway.

## Notes

- Sidebar menus and route access differ per role, mirroring `MIBOS_NAV`/`MIBOS_ROLES` in `config.js`.
- Wrong passwords and unknown emails are rejected on the login form (demo adapter); account cards show the exact credentials.
- Signing out is available from the user menu in the topbar. Registering a new account (`#/register`) still works and starts onboarding as Owner.
