EDUCANIZE BACKEND PLAN (read this before every backend task)

STACK
- Node.js + Express + Mongoose (MongoDB Atlas), CommonJS (require)
- Base URL: /api/v1 (the frontend already uses http://localhost:5000/api/v1)
- Folders: backend/src/{config,models,routes,controllers,middleware,utils,seed}
- Secrets only in backend/.env (never committed). .env.example lists names only.

RULES FOR EVERY ROUTE
- Success: {"success":true,"data":...}. Error: {"success":false,"message":"..."} with the right HTTP status.
- Validate all input on the server. Never trust the browser.
- Never return passwordHash or store temporary passwords in plaintext. Never log passwords, tokens or PINs.
- Normalize all phone inputs through `backend/src/utils/normalizePhone.js` before checks or saves: remove spaces, dashes and brackets; store local `0` numbers and `234` numbers as `+234` plus 10 digits, and preserve valid `+234` numbers. Empty optional phone fields are stored as missing; all other invalid values return 400.
- Student phone and email are optional and unique among students, enforced by partial unique indexes that exclude empty strings; student email is trimmed, lowercased, and compared case-insensitively. `parentPhone` is a validated guardian contact and may be shared by siblings. Teacher and parent phone/email values are unique both among users and within their own profile collection; email comparisons are case-insensitive.
- Student phone and email are profile contacts only, never copied to User or used as login identifiers. Students log in only with Student ID. If an identifier matches multiple active users, reject with generic `401 Invalid login details` and log only a non-identifying warning.
- Login-account create responses include `createdLogin`, `temporaryPassword`, and `passwordShownOnce` inside `data`. Return a generated password only once; when an admin supplied it, return `temporaryPassword: null` and `passwordShownOnce: false`; when no login is requested, return `createdLogin: false`, `temporaryPassword: null`, and `passwordShownOnce: false`. GET and PATCH responses never include temporary passwords.
- Access tokens include the user's tokenVersion; reject tokens with a missing or stale version. Increment it atomically on password changes, password resets, deactivation, role changes, and logout. Password changes invalidate existing tokens and return a replacement token for the current device.
- Use one shared `validatePassword` check for password changes, admin-supplied student/teacher/parent account passwords, and admin password resets: require a string of 8–64 characters, not only spaces, not a common password, within bcrypt's 72-byte limit, different from the current password, and not equal to the user's login ID or email. Never trim or alter the password; return clear 400 validation errors.
- Login limits count failed attempts only: 100 per IP and 10 per trimmed, lowercased identifier per 15 minutes. Return 429 with `Retry-After` and a generic message that does not reveal whether the account exists. Replace the in-memory limiter store before launch.
- When `mustChangePassword` is true, allow only `GET /auth/me`, `POST /auth/change-password`, and `POST /auth/logout`; every other protected request returns 403 with `mustChangePassword: true`.
- Every route except login and health needs a valid token and a role check.
- The SERVER does all real calculations: balances, fee status, arrears, totals,
  grades, positions, averages, promotion suggestions, PINs and IDs. Port the logic
  of the frontend files js/results-engine.js and js/fees-demo-data.js so the
  results match.
- Money is stored as whole numbers in kobo. Dates as ISO dates.
- Deactivate instead of delete (status active or inactive).
- Add createdAt and updatedAt to every collection.

ROLES
admin, teacher, parent, student (later: bursar, registrar)
- admin: everything in the admin area
- teacher: only own classes and subjects (attendance, scores, assignments)
- parent: only own linked children (results with scratch card, fees, notices)
- student: only self

COLLECTIONS
users          name, email (optional; unique sparse, case-insensitive), phone (optional; unique sparse), loginId (Student ID or Staff ID; unique sparse), passwordHash, role, mustChangePassword, status, lastLoginAt
students       user, studentId (automatic), registrationNumber (optional), names, gender, dateOfBirth, email (optional), phoneNumber (optional), parentPhone, address, state, lga, parents, status (active, promoted, repeated, graduated, transferred, withdrawn)
teachers       user, staffId, names, phone, email, status
parents        user, names, relationship, phone, email, address, children
sessions       name (2026/2027), terms (First, Second, Third with dates), isCurrent
classes        name (SS1), arm (A), level (primary, junior, senior), formTeacher, session
subjects       name, code (optional), status. No level: a subject is taught at a level through its class assignments.
classSubjects  class + subject + teacher, per session
enrolments     student + session + class + status. This is how promotion works: records are stamped with session, term and class. Nothing is copied or moved.
settings       school profile, student ID format (prefix, includeYear, digits, separator), grading per level (scoreParts, gradingScale, passMark, promotionAverage, thirdTermRule, reportOptions)
counters       named counters for sequential numbers (student IDs, staff IDs, receipts), increased atomically
feeItems       name, amount per class + session + term, dueDate
bills          one per student per session and term: lines, amountDue, amountPaid, dueDate. Status (unpaid, partial, paid, overdue) is worked out by the server.
payments       bill, amount, method (cash, transfer, pos, card, ussd), date, receiptNo, recordedBy
attendance     class + date + records (student, present, absent or late), takenBy
exams          name, class, subject, date, status
scores         student + session + term + class + subject + parts (CA1, CA2, Exam), enteredBy, status (draft, submitted, published), submittedBy and At, publishedBy and At
scratchCards   cardNo, pinHash, session, term, status (available, used), student, usedAt, batch, createdBy. PINs are created and checked by the server only, and shown once.
assignments    title, class, subject, due, status (draft, published, closed, marked), submissions
notices        title, body, audience, createdBy
timetable      class + day + period + subject + teacher
auditLogs      who, what, when (logins, publishing results, payments, promotions)

STUDENT ID: automatic and in order (prefix + year + counter, format from settings). Never reused. registrationNumber is optional and separate.
LOGIN: one login for everyone. For staff and parents, the identifier may match email, phone or loginId. Students authenticate with Student ID only; student profile email/phone are never User identifiers. Ambiguous active-user matches fail generically rather than selecting a user.

EXISTING STUDENT PHONE DATA: `npm run check:phones` is read-only. It groups equivalent normalized student phones and prints Student IDs, names, and masked numbers (last three digits only).

BUILD STAGES (one branch each, test before the next)
[x] 1 Setup: /api/v1/health works
[x] 2 Users, login, roles, first admin seed, change password
[x] 3 Students, teachers, parents: create, list, edit, deactivate, automatic Student ID, temporary passwords
[x] 4 Sessions, terms, classes, subjects, class-subject assignments, enrolments
[ ] 5 Connect frontend pages one at a time and remove the demo blocks (search: TEMPORARY: remove before final merge)
[ ] 6 Fees: fee items, bills, payments, arrears, receipts
[ ] 7 Attendance, exams, scores (draft, submit, publish), broadsheet and report card calculations
[ ] 8 Scratch cards and result checking, payment company, Buy Result Card
[ ] 9 Assignments, timetable, notices, reports, settings
[ ] 10 Promotion, teacher and parent and student portals, bulk import, audit logs

Stage 4 sessions/terms routes implemented under `/api/v1/sessions` (admin only):
`GET /sessions`, `POST /sessions`, `GET /sessions/:id`,
`PATCH /sessions/:id`, and `POST /sessions/:id/current`. There is no delete
route; making a session current atomically switches off the previous one.
[] Scratch card rules: one use only. A card stays "available" until a result has been successfully delivered. Wrong PIN, wrong serial number, wrong Student ID, unpublished results and server or network errors do NOT use the card. The card is marked "used" in the same atomic step that returns the result, and is then tied to that student, session and term. Failed attempts are limited per serial number and per IP address. PINs are 12 random digits made by the server, shown once and stored only as a hash.