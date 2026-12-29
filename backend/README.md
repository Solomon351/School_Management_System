# School Management System API

## Setup

1. Open a terminal in the project root and install root and backend dependencies:
   `npm install` and `npm --prefix backend install`.
2. Copy `backend/.env.example` to `backend/.env`.
3. Set `MONGODB_URI` in `.env` to your MongoDB connection string. Keep the real value private.
4. Set `JWT_SECRET` to a long, random value before using login.
5. To create or update the seeded admin, set `SEED_ADMIN_NAME` and `SEED_ADMIN_PASSWORD` in `.env`. `SEED_ADMIN_EMAIL` is optional and identifies the account on later runs. `SEED_ADMIN_LOGIN_ID` is also optional; when set, it must be 3–30 letters, digits, dots, underscores, or hyphens and is stored uppercase. At least one of the email or login ID is needed to sign in to a newly created account. Run `npm --prefix backend run seed:admin`. Existing accounts keep their name and password; the seed only updates a different login ID. The command never prints the password.
6. Inside backend: `npm run dev` (server only). In the project's top folder: `npm run dev:all` (CSS watcher and server together).
7. Run `npm run build` for a one-time CSS build.

The server listens on port `5000` by default. Set `PORT` in `.env` to use another port.
Open the application at `http://localhost:5000/` or go directly to `http://localhost:5000/html/login.html`.

## Health check

Once the server is running, request `http://localhost:5000/api/v1/health`. The response reports whether the API is up and whether its MongoDB connection is connected.

In development, CORS allows requests from any origin so the frontend can run from disk or a local server. Restrict allowed origins before launch.

## Authentication

- `POST /api/v1/auth/login` accepts `{ "identifier": "ID, email, phone, or username", "password": "..." }`. It also accepts `email` or `loginId` instead of `identifier`. The identifier is trimmed; email and login ID matching is case-insensitive. Failed attempts are limited to 100 per IP and 10 per normalized identifier per 15 minutes; successful logins do not count. A blocked request returns `429`, a `Retry-After` header, and `Too many attempts. Try again later.` The temporary memory store resets on restart; use a database-backed store before launch.
- `GET /api/v1/auth/me` requires `Authorization: Bearer <token>` and returns the signed-in user's public details.
- `POST /api/v1/auth/change-password` requires `Authorization: Bearer <token>` and accepts `{ "currentPassword": "...", "newPassword": "..." }`. Passwords must be 8–64 characters, not consist only of spaces, not match a common-password blocklist, fit bcrypt's 72-byte limit, differ from the current password, and not match the user's login ID or email. Passwords are validated and stored without trimming. A successful password change returns a replacement token for this device and invalidates every prior token.
- `POST /api/v1/auth/logout` requires `Authorization: Bearer <token>` and invalidates all tokens for that user.
- Access tokens contain a token version. Tokens from before token-version enforcement (which have no version claim) must be replaced by logging in again. Password changes, admin password resets, account deactivation, and logout invalidate prior tokens.
- Users whose `mustChangePassword` flag is true may use only `GET /api/v1/auth/me`, `POST /api/v1/auth/change-password`, and `POST /api/v1/auth/logout`; other protected requests return `403` with `mustChangePassword: true`.
- `GET /api/v1/admin/ping` requires an admin Bearer token and checks that the protected admin API is reachable.
- Protected routes use the `authenticate` and `requireRole` middleware in `src/middleware/auth.js`.
- Opening `/api/v1/auth/login` in a browser sends a `GET`; login must be tested with a `POST` request and a JSON body. A GET request to that URL returns `405 Method Not Allowed` with this guidance.

## Students, teachers, and parents

Every endpoint in this section requires an admin Bearer token. Responses use
`{ "success": true, "data": ... }`; errors use
`{ "success": false, "message": "..." }`. Profile responses never include
password hashes. When an account is created, its one-time
`temporaryPassword` is returned in `data`.

### Students

- `POST /api/v1/students` creates a student. The server generates `studentId`
  from the `studentIdFormat` setting (or `EDU/2026/0001` defaults), ignores
  any submitted `studentId`, and stores the optional registration number as
  `registrationNumber`. Requests may still use the legacy `regNo` alias, but
  responses contain only `registrationNumber`. Empty values are stored as
  missing. Example:

  ```json
  {
    "firstName": "Amara",
    "lastName": "Okafor",
    "gender": "Female",
    "dateOfBirth": "2012-04-18",
    "className": "JSS1A",
    "registrationNumber": "REG-001",
    "email": "amara@example.edu",
    "phoneNumber": "08012345678",
    "stateOfOrigin": "Anambra",
    "localGovernment": "Awka South",
    "parentName": "Chidi Okafor",
    "parentPhone": "08021112233",
    "createLoginAccount": true,
    "password": "optional-password"
  }
  ```

- Student email is optional and is stored only on the Student profile. When
  supplied, it is trimmed, lowercased, and unique among students
  case-insensitively by a partial unique index that excludes empty values. A
  duplicate returns `409` and identifies the existing Student ID. PATCH accepts
  an empty email to clear it and applies the same uniqueness rule while
  ignoring the student being edited.
- A student's own phone is optional and may be sent as `phoneNumber` (or `phone`
  as an alias). It is unique among students; duplicates return HTTP `409` and
  identify the existing Student ID and name.
- `parentPhone` is required and validated, but may be shared by siblings.
- Students log in only with their Student ID. Student phone and email stay on
  the student profile and are not copied to the `users` collection or used for
  login.
- Create responses include `createdLogin`, `temporaryPassword`, and
  `passwordShownOnce` in `data`. A generated password is returned once with
  `createdLogin: true` and `passwordShownOnce: true`. Admin-supplied passwords
  are returned as `temporaryPassword: null` with `passwordShownOnce: false`;
  when no login is requested, `createdLogin` is `false`.
- `GET /api/v1/students?search=Amara&status=active&page=1&limit=10` returns
  `{ "items": [], "page": 1, "limit": 10, "total": 0 }` under `data`.
  Search matches names, Student ID, registration number, and parent name.
  `classId` can also be supplied when available.
- `GET /api/v1/students/:id` returns `{ "student": { ... } }` under `data`.
- `PATCH /api/v1/students/:id` edits profile fields, including the student's
  own phone as `phoneNumber` (or `phone`). `studentId` is immutable;
  update the optional `registrationNumber` to change the registration number
  (`regNo` is accepted as a request-only legacy alias). Duplicate values return
  `409` with `This registration number is already used`.
- `PATCH /api/v1/students/:id/status` accepts `{ "status": "active" }` or
  `{ "status": "inactive" }` and synchronizes the linked login's status.
- `POST /api/v1/students/:id/login-account` creates an account for a student
  without one. The generated password and one-time flags follow the create
  response rules above.

Existing student documents can be migrated from the old `regNo` storage field
with `npm run fix:regno`. The migration checks for duplicate values before
writing, removes the old field and index, and creates the unique sparse
`registrationNumber` index. Back up the database before running it; it has not
been run by this change.

### Teachers

- `POST /api/v1/teachers` accepts `firstName`, `lastName`, `gender`, `email`,
  `phoneNumber`, `subjects` (array), `assignedClass`, optional `formTeacherOf`,
  `createLoginAccount`, and optional `password`. The server generates `staffId`
  using the `staffIdFormat` setting or the `TCH-0001` default, ignoring any
  submitted `staffId`.
- `GET /api/v1/teachers?search=Grace&status=active&page=1&limit=10` returns the
  paginated list shape described above.
- `GET /api/v1/teachers/:id` returns `{ "teacher": { ... } }` under `data`.
- `PATCH /api/v1/teachers/:id` edits teacher details without changing `staffId`.
- `PATCH /api/v1/teachers/:id/status` changes `active`/`inactive` status.
- `POST /api/v1/teachers/:id/login-account` creates a login account when one
  does not already exist.

### Parents

- `POST /api/v1/parents` accepts `firstName`, `lastName`, `relationship`,
  `phoneNumber`, optional `email`, `stateOfOrigin`, `localGovernment`,
  `linkChild` (student name, Student ID, or registration number),
  `createLoginAccount`, and optional `password`. A parent login requires at
  least one of email or phone.
- `GET /api/v1/parents?search=Chidi&status=active&page=1&limit=10` returns the
  paginated list shape described above.
- `GET /api/v1/parents/:id` returns `{ "parent": { ... } }` under `data`, with
  linked children containing their name, class, and Student ID.
- `PATCH /api/v1/parents/:id` edits parent details.
- `PATCH /api/v1/parents/:id/status` changes `active`/`inactive` status.
- `POST /api/v1/parents/:id/login-account` creates a login account when one
  does not already exist.
- `POST /api/v1/parents/:id/children` accepts
  `{ "studentId": "EDU/2026/0001" }` to link a student.
- `DELETE /api/v1/parents/:id/children/:studentId` unlinks a student.

All phone inputs use the shared normalizer: spaces, dashes, and brackets are
removed; `08012345678` is stored as `+2348012345678`, and `2348012345678` is
stored as `+2348012345678`. Invalid formats return HTTP `400`. Teacher and
parent phone/email values must be unique among their own profiles and users;
email uniqueness is case-insensitive. Phone/email values on student profiles
are not login credentials; student login uses Student ID only. Student email
is also unique among student profiles, case-insensitively.

`npm run check:phones` reads existing student phone numbers, normalizes them,
and prints duplicate groups with only the final three phone digits visible.
It does not modify data.

## Password reset

`POST /api/v1/users/:id/reset-password` requires an admin Bearer token. It
generates a one-time 10-character password, sets `mustChangePassword`, and
returns `{ "temporaryPassword": "..." }` under `data`. An audit log records
the admin, target user, and time, but never the password.

The shared password validator in `src/utils/passwords.js` also applies to
admin-supplied passwords when creating student, teacher, and parent accounts.

## Sessions and terms

All session routes require an admin Bearer token and use the standard success
and error response envelopes. `GET /api/v1/sessions` lists sessions newest
first; `POST /api/v1/sessions` creates one; `GET /api/v1/sessions/:id` reads
one; and `PATCH /api/v1/sessions/:id` edits its name and terms.
`POST /api/v1/sessions/:id/current` makes a session current and switches off
the previous current session atomically. Session names and the three ordered
term date ranges are validated by the server. Sessions are not deleted.

API errors use `{ "success": false, "message": "..." }`. Internal errors are reported without exposing stack traces.

## Subjects

All subject routes require an admin Bearer token. `GET /api/v1/subjects`
lists subjects alphabetically and optionally filters by `?status=active` or
`?status=inactive`; `POST /api/v1/subjects` creates one;
`GET /api/v1/subjects/:id` reads one; `PATCH /api/v1/subjects/:id` edits its
name; unrelated fields in create and name-update requests are ignored.
Subject names are trimmed, uppercased, and unique case-insensitively;
`PATCH /api/v1/subjects/:id/status` activates or deactivates them. Subjects
are deactivated rather than deleted.

## Classes

All class routes require an admin Bearer token. `GET /api/v1/classes` lists
classes alphabetically and optionally filters by `?status=active`,
`?status=inactive`, or `?level=JSS1`; `POST /api/v1/classes` creates one;
`GET /api/v1/classes/:id` reads one; `PATCH /api/v1/classes/:id` edits its
name or level; and `PATCH /api/v1/classes/:id/status` activates or deactivates
it. Class names are trimmed, uppercased, and unique case-insensitively.
Classes are deactivated rather than deleted.

## Class-Subject Assignments

All class-subject routes require an admin Bearer token. `POST
/api/v1/class-subjects` assigns an active class and subject; `GET
/api/v1/class-subjects` lists assignments with optional class, subject, and
status filters; `GET /api/v1/class-subjects/:id` reads one; and `PATCH
/api/v1/class-subjects/:id/status` activates or deactivates an assignment.
Class-subject pairs are unique; inactive assignments should be reactivated
rather than recreated.
