# EventFlow — Case Study 3: Event Management Application

A full-stack Event Management Application built for organizing **Weddings**, **Corporate Events**, **Birthday Parties**, and **Cultural Programs** with automated scheduling, task assignments, proactive reminders, centralized venue/vendor booking with conflict prevention, and guest/catering management.

## Case Study Phases Covered
1. **Requirement Analysis & Planning**: [`docs/01-requirements-and-planning.md`](docs/01-requirements-and-planning.md)
2. **System Design & Architecture**: [`docs/02-system-design-and-architecture.md`](docs/02-system-design-and-architecture.md)
3. **Frontend & Backend Development**:
   - Backend: Node.js HTTP REST API + built-in SQLite (`node:sqlite`) in [`src/`](src)
   - Frontend: Responsive Single-Page Application in [`public/`](public)
4. **Core Functionalities Implementation**:
   - **Automated Scheduling & Tasks**: Event-type blueprints automatically generate relative-date preparation tasks, day-of-event run-of-show timelines, and reminders (`src/automation.js`).
   - **Venue & Vendor Management**: Browse, search, filter by category, inspect availability by date, and book venues/vendors with automatic double-booking prevention (`409 Conflict`).
   - **Guest & Catering Tracking**: Manage RSVPs (`Confirmed`, `Pending`, `Declined`), party sizes, table groups, and live catering meal breakdowns by dietary preference.
   - **Reminders & Budget Dashboard**: Real-time KPIs, task completion progress, committed spend vs. budget, and actionable reminders.
5. **Testing & Debugging**: Integration & automation test suite in [`tests/app.test.js`](tests/app.test.js).

## Project Structure
```text
├── docs/
│   ├── 01-requirements-and-planning.md
│   └── 02-system-design-and-architecture.md
├── public/
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── src/
│   ├── app.js          # HTTP REST API & static file router
│   ├── automation.js   # Blueprints, auto-scheduler & reminder scanner
│   ├── db.js           # SQLite schema & connection setup
│   ├── seed.js         # Initial showcase venues, vendors & events
│   └── validation.js   # Input & domain validation helpers
├── tests/
│   └── app.test.js     # Automated test suite (node:test)
├── package.json
└── server.js           # Application entrypoint
```

## Getting Started

### Prerequisites
- **Node.js 22+** (verified on Node.js v24.15.0 using built-in `node:sqlite`, zero external npm dependencies required).

### Run the Application
```bash
npm start
```
Then open `http://localhost:3000` in your browser.

### Run Automated Tests
```bash
npm test
```
