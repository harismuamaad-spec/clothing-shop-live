# Clothing Shop Stock and Sales Record

A web app for a small clothing shop: inventory, sales, low-stock alerts and reports, in Pakistani Rupees.
The shop name and products that load on first run are sample data for demonstration.

## Run it

Open `dist/index.html` in Chrome, Edge, Firefox or Safari. No server or installation is needed.
(Without internet the page uses your computer's own fonts. Everything else works the same.)

To change the code you need Node.js 20 or newer:

    npm install
    npm run build     # rebuilds dist/index.html
    npm test          # logic tests

`tests/e2e.py` runs the browser tests (needs Python with Playwright):

    python3 tests/e2e.py

## Using Supabase (optional)

While `src/supabaseConfig.js` is empty, data is saved in the browser. To use a Supabase database:

1. Create a project at https://supabase.com.
2. Open SQL Editor, paste all of `supabase/schema.sql` and press Run (once, on a new project).
3. For a class demo, turn off "Confirm email" in the Authentication settings for the Email provider.
4. Copy the project URL and the publishable (or anon public) key into `src/supabaseConfig.js`.
   Never use the secret or service_role key.
5. Run `npm run build`, open `dist/index.html` and create an account. A new account starts with the demo data.

To move records saved in the browser: before step 4, use Settings > Download backup. After signing in, use Restore from backup.

How it is protected: you must sign in; row-level security lets each user read only their own shop; the browser
cannot write to the tables directly; every change goes through a database function that checks stock and prices.

## Deploy on Vercel

1. Upload this folder's contents to a GitHub repository (without `node_modules`).
2. On https://vercel.com choose Add New > Project, import the repository and press Deploy. `vercel.json` holds the build settings.

This copy is already configured for the Supabase project `clothing-shop` (zkhfrqhqjtdnfvgnhimd), where `schema.sql` has been applied.

## Technology

React 19 with plain JavaScript (JSX) and plain CSS. `react` and `react-dom` are the only libraries in the app. The optional Supabase connection uses the browser's own `fetch`.
Icons and charts are SVG components written for this project. esbuild is used only to build the files,
because browsers cannot read JSX directly.

## Folder structure

    src/
      constants.js          categories and sizes
      lib/calculations.js   formulas, stock status, totals
      lib/shop.js           add, edit, delete, restock, record sale
      lib/validation.js     input rules
      lib/storage.js        saving and loading
      lib/seed.js           demonstration data
      lib/supabase.js       sign in and database calls
      lib/actions.js        each change, for both kinds of storage
      lib/dates.js, format.js, csv.js
      store/ShopStore.jsx   shared app state
      components/           ui, charts, forms, layout
      pages/                Dashboard, Inventory, Sales, LowStock, Reports, Settings
    tests/                  logic tests and browser tests

## Formulas

| Value | Rule |
|---|---|
| Remaining stock | Initial stock - total quantity sold |
| Sale total | Selling price at the time of sale x quantity |
| Sale profit | (Selling price - buying price, both at the time of sale) x quantity |
| Product total sales and profit | Sum over that product's sales |
| Shop revenue and profit | Sum over all sales |
| Status | 0 remaining: Out of Stock. Below the threshold (default 5): Reorder. Otherwise: OK |

## ICT concepts from the original Excel proposal

| Concept | Where to see it |
|---|---|
| Data entry | Add Product, Record Sale and Settings forms |
| Data organisation | Products, sales and settings stored as separate tables |
| Automatic calculations | Shaded columns and fields |
| IF logic | `stockStatus` in `lib/calculations.js` |
| SUM aggregation | `totals` in `lib/calculations.js`; the Total row in Reports |
| Sorting and filtering | Inventory, Sales, Low Stock, Reports date range |
| Charts and reports | Dashboard and Reports, with CSV export |
| Data protection | Validation, confirmation before deleting, read-only calculated values, backup and restore |

## Design decisions to explain in a viva

* Sold and remaining quantities are never stored. They are worked out from the sales records, so they cannot disagree.
* Each sale copies the product name, category and both prices. Changing a price later does not alter old sales.
* Deleting a product keeps its sales, so past revenue stays the same.
* A sale is checked against the newest saved stock and written in one step. A request ID stops it being saved twice.
* "Quantity in Stock" is the total number of units ever stocked. Restock adds to it. "Remaining Stock" is what is on the shelf.
* Best and lowest-selling category are ranked by units sold, with revenue breaking ties.

## Limitations (browser storage mode)

* Data is kept in the browser's localStorage. It stays after closing the page, but it belongs to one browser on one device. Clearing site data deletes it, so use Settings > Download backup.
* There is no login. Anyone using that browser can edit the records.
* localStorage holds about 5 MB, enough for thousands of sales but not unlimited.
* A recorded sale cannot be edited or cancelled from the app, and there is no returns feature.
* A real multi-user shop would need a server database such as Supabase, with accounts.

## Test results

The 14 quality-check scenarios in the brief are automated in `tests/e2e.py` and passed in Chromium,
including layout checks at 390, 768 and 1024 pixels wide. Other browsers and physical phones were not tested.
There is no TypeScript in this version, so nothing is type-checked.

Supabase mode was tested against a local PostgreSQL 16 running `supabase/schema.sql`, with stand-ins for
Supabase's sign-in and web API. The database functions were also checked on the real project in a rolled-back transaction. Sign-in from the browser against the real project has not been tested.
