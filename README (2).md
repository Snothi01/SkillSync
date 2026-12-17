# SkillSync v2: browser edition

Open **index.html** and it runs. No Node, no `npm install`, no terminal.

In VS Code you can right-click `index.html` and choose **Open with Live Server**, or double-click the file in File Explorer. Both work.

## What is different from the Node edition

| | Node edition | Browser edition (this one) |
|---|---|---|
| Server | Express on port 4000 | A small Express-style router that runs inside the page |
| Database | SQLite file via better-sqlite3 | The same SQLite, compiled to WebAssembly (sql.js) |
| Data is saved | `data/skillsync.db` on disk | In this browser (IndexedDB) |
| Passwords | scrypt | PBKDF2 (WebCrypto) |
| Session | HttpOnly cookie | Token in localStorage |

The SQL schema (13 tables, 3 views, 2 triggers, indexes), the seed data, the roadmap engine (topological sort, hour packing, transactions), and every API route are the same code as the Node edition. The screens are the same too.

Honest limit: the "server" lives in the visitor's own browser, so nothing here is a real security boundary and data is not shared between people or devices. For that, use the Node edition. Use this one for demos, for a portfolio, and for hosting as a static site (GitHub Pages or S3 both work).

## Files

- `index.html`, `theme.js`, `css/styles.css`: the page
- `app.js`: **generated**, the whole app bundled into one script (this is why double-clicking works)
- `src/js/`: the screens (what you edit for the front end)
- `src/backend/`: the in-page server: `schema.js` (SQL), `seed.js`, `roadmap-engine.js`, `routes/`, `auth.js`, `db.js`, `mini-express.js`, `server.js`
- `tests/backend.test.js`: 15 tests of the API and the database

## Changing the code

Edit files in `src/`, then rebuild `app.js`:

```
npm install
npm run build
```

Run the tests with `npm test` (Node 18 or newer).

## Hosting

Upload `index.html`, `theme.js`, `app.js` and the `css` folder to GitHub Pages or an S3 static website bucket. Nothing else is needed.

## Starting again

Click **Reset data** in the sidebar to delete the accounts and progress saved in this browser and restore the sample data. Demo account: `demo@skillsync.dev` / `demo1234`.
