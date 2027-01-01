# 🎓 School Management System

**Live demo:** https://school-management-system-cma.vercel.app

A clean, working school management dashboard built with plain HTML, CSS and JavaScript — no frameworks, no build step. It manages the everyday records of a school in one place: students, teachers, classes, daily attendance, fees and exam results.

Built by [Chaudhary Muhammad Ahmad](https://cmaworld.vercel.app), BCS student at COMSATS University Abbottabad.

## What it does

| Module | Features |
|---|---|
| **Dashboard** | Total students/teachers/classes, fee-collection percentage with progress bar, average result, class-strength table, pending-fee list |
| **Students** | Add/delete students, search by name/ID/guardian, filter by class, attendance %, fee status, export to CSV |
| **Teachers** | Add/delete faculty, subject and class assignment |
| **Classes** | Sections with room, capacity, class teacher and seats-filled bar |
| **Attendance** | Mark present/absent/leave for any date, daily counts, per-student attendance record |
| **Fees** | Due/paid/balance per student, Paid/Partial/Unpaid status, record payments with validation |
| **Results** | Add marks per subject, automatic percentage, grade (A+ to F) and progress bar |

Data is saved in the browser with `localStorage`, so your changes stay after refreshing. A **Reset demo data** button restores the sample records. Nothing is sent to any server.

## How it works

```
index.html   Page layout: sidebar navigation + content area + modal dialog
styles.css   All styling (responsive: sidebar becomes top navigation on mobile)
data.js      Pure logic: seed data, fee/grade/attendance calculations,
             dashboard statistics, search, validation, CSV export
app.js       UI rendering and interactions; reads/writes localStorage
test.js      Node test suite for the logic in data.js
```

The logic in `data.js` is deliberately separated from the UI, so the same functions run in the browser and in the Node tests.

## Run it locally

No installation needed:

```bash
git clone https://github.com/CEOPROFILEOFFICIAL/School-Management-System.git
cd School-Management-System
# open index.html in your browser, or serve it:
npx serve .
```

## Run the tests

```bash
node test.js
# All School Management System tests passed.
```

## Tech stack

- HTML5, CSS3 (grid/flexbox, responsive)
- Vanilla JavaScript (ES6), `localStorage` persistence
- Node.js only for running the logic tests
- Deployed on Vercel

## Roadmap

- [ ] Login with admin/teacher roles
- [ ] Backend database (Supabase) so data syncs across devices
- [ ] Timetable module
- [ ] Printable fee receipts and report cards
- [ ] Parent notifications

## License

[MIT](LICENSE)
