# BeChef

AI-assisted cooking learning platform. Chefs publish video courses (YouTube lessons, recipes, AI-generated quizzes),
students pay with Stripe, learn, earn badges and analyze food photos with AI, and admins manage the platform.

> Status: **Phase 0 (Foundation)** is done. Phases 1 to 4 (Admin, Chef, Student, Delivery) are in progress.
> This README is the first version; Phase 4 completes it (screenshots, links, full feature list).

## Tech stack

| Part | Technology |
|---|---|
| API | Laravel 12 (PHP 8.2+), Sanctum token auth, MySQL 8 |
| Web app | React 19, Vite, React Router, Redux Toolkit, axios, plain CSS |
| Payments | Stripe (test mode), added in Phase 3 |
| AI | AI API for quiz generation and food analysis, added in Phases 2 and 3 |

## Project structure

```
backend/    Laravel API (routes in routes/api.php, everything under /api)
frontend/   React app (src/features = Redux slices, src/components/ui = shared UI kit)
docs/       Database diagram, table explanations, Postman collection
```

## Requirements

PHP 8.2+ with `pdo_mysql`, Composer, Node 20.19+ or 22.12+ (required by Vite 8), MySQL 8 (XAMPP is fine).

## Setup

### 1. Backend

```bash
cd backend
composer install
cp .env.example .env          # on Windows PowerShell: copy .env.example .env
php artisan key:generate
```

Create an empty MySQL database named `laravel_bechef` (utf8mb4), then check the `DB_*` values in `backend/.env`
(defaults: host `127.0.0.1`, port `3306`, user `root`, empty password).

```bash
php artisan migrate:fresh --seed     # creates the 14 tables and the demo data (see "Seeded accounts")
php artisan storage:link             # makes uploaded files reachable at /storage/...
php artisan serve                    # API on http://localhost:8000
```

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env          # on Windows PowerShell: copy .env.example .env
npm run dev                   # app on http://localhost:5173
```

Both apps must run at the same time. Open http://localhost:5173.

### Environment keys

`backend/.env`

| Key | Purpose |
|---|---|
| `APP_URL` | URL of the API (default `http://localhost:8000`). Used to build file URLs. |
| `FRONTEND_URL` | Origin allowed by CORS (default `http://localhost:5173`). Comma-separate several. |
| `DB_*` | MySQL connection. |
| `FILESYSTEM_DISK` | `public` (uploads go to `storage/app/public`). |

`frontend/.env`

| Key | Purpose |
|---|---|
| `VITE_API_URL` | API base URL (default `http://localhost:8000/api`). |

Keys for Stripe and the AI API are added by the cards that need them (Phases 2 and 3). **Never commit `.env`.**

## Seeded accounts

Created by `php artisan migrate:fresh --seed`. The password of every account is `password`.

| Role | Email |
|---|---|
| Admin | `admin@bechef.test` |
| Chef (approved) | `layla@bechef.test` |
| Chef (approved) | `omar@bechef.test` |
| Student | register one at `/register` |

The seed also creates 5 categories, 4 badges, and 4 published courses (3 lessons with quizzes and 2 recipes each).
Running `migrate:fresh` **deletes everything** in the database first.

## Team conventions

- One branch per card: `feature/<card-name>`, merged into `develop` by pull request; another member reviews it.
- API routes live under `/api`, return JSON, and fail with one shape: `{ "message": "...", "errors": { "field": ["..."] } }`
  (`errors` is `{}` unless it is a 422 validation error).
- Role areas: `/api/admin/*`, `/api/chef/*`, `/api/student/*`, each behind `auth:sanctum` and `role:<role>`.
- Add every new endpoint to the Postman collection (`docs/postman/BeChef.postman_collection.json`).

## Building blocks to reuse

### Backend

| What | Where | Use |
|---|---|---|
| File uploads | `app/Services/FileUploader.php` | `$path = $uploader->store($file, 'courses', $old)` saves to `storage/app/public/courses` and deletes `$old`. Store the **path** in the database; use `FileUploader::url($path)` for the URL. |
| Upload rules | `app/Support/FileRules.php` | `['image' => ['nullable', ...FileRules::image()]]` (jpg/png/webp, 2 MB). `FileRules::certificate()` (pdf/jpg/png, 5 MB). |
| API Resources | `app/Http/Resources/` | `UserResource`, `CourseResource`, `LessonResource`: copy the pattern (comments inside). Never return `password` or quiz `correct_index`. |
| Role middleware | `app/Http/Middleware/EnsureUserHasRole.php` | `->middleware('role:admin')`, returns 403 for other roles. |
| Error format | `bootstrap/app.php` | Already handles 401, 403, 404, 405, 422, 429. Throw exceptions; do not build error responses by hand. |

`POST /api/dev/upload-test` (local only) uploads an image and returns `{ path, url }`. Remove it when it is no longer useful.

### Frontend

| What | Where | Use |
|---|---|---|
| API client | `src/api/axiosClient.js` | Adds the Bearer token, logs out on 401. Import it in `*Service.js` files only. |
| New slice | `src/features/<name>/` | Copy `features/auth`: `xService.js` (API calls), `xSlice.js` (thunks via `createApiThunk`), `xSelectors.js`. Register the reducer in `src/app/store.js`. |
| UI kit | `src/components/ui/` | `Button`, `FormInput`, `ImageUpload`, `DataTable`, `Modal`, `ConfirmDialog`, `Card`, `Loader`, `Avatar`, `notify` toasts. |
| Demo | http://localhost:5173/ui-demo | Every component in use; copy from `src/pages/public/UiDemo.jsx`. |
| Layouts | `src/layouts/` | `DashboardLayout` (sidebar links per role in `src/config/navigation.js`), `PublicLayout`. |
| New page | `src/routes/AppRoutes.jsx` | Add a `<Route>` inside the role group, before the `path="*"` route. |
| Design tokens | `src/styles/tokens.css` | Colours, fonts, spacing. Use the variables; no raw values. |

## Tests

```bash
cd backend
php artisan test        # uses an in-memory SQLite database, your MySQL data is not touched
cd ../frontend
npm run lint && npm run build
```

## Documentation

- Database diagram (open in a browser): [`docs/database-diagram.html`](docs/database-diagram.html)
- Table explanations (Arabic): [`docs/database-tables-explained.pdf`](docs/database-tables-explained.pdf)
- Postman collection: [`docs/postman/BeChef.postman_collection.json`](docs/postman/BeChef.postman_collection.json)
  (import it, run a **Login** request first; it saves the token)
- Trello board: _link added by the team_
