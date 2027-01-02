# 🎓 School Management System

**Live demo:** https://school-management-system-cma.vercel.app

A clean, working school management dashboard built with plain HTML, CSS and JavaScript — no frameworks, no build step. It manages the everyday records of a school in one place: students, teachers, classes, daily attendance, fees and exam results, with printable fee receipts and report cards.

Built by [Chaudhary Muhammad Ahmad](https://cmaworld.vercel.app), BCS student at COMSATS University Abbottabad.

## What it does

| Module | Features |
|---|---|
| **Dashboard** | Totals, pure SVG/CSS charts (fee-collection donut, attendance-today stacked bar, class-strength bars, grade distribution), pending-fee list, empty states |
| **Students** | Add **and edit** students with validation and duplicate-ID checks, expanding search, class + fee-status filters, sorting (name / class / attendance / fee status / balance), copy-ID chip, report-card printing, CSV export |
| **Teachers** | Add **and edit** faculty with validation and duplicate-ID checks, search by name/subject/class |
| **Classes** | Sections with room, capacity, class teacher and seats-filled bar |
| **Attendance** | Mark present/absent/leave for any date, daily counts, plus an **attendance report** for any date range or month — per-class and per-student percentages with visual bars |
| **Fees** | Due/paid/balance per student, Paid/Partial/Unpaid status, record dated payments with validation, **printable fee receipts** (print stylesheet, receipt number, balance) |
| **Results** | Add marks per subject, automatic percentage, grade (A+ to F), **printable report cards** with subjects, overall grade, attendance and fee status |
| **Backup** | Export a JSON backup of everything and import it back with full validation (duplicate IDs, invalid marks/attendance are rejected with clear messages); undo is offered after import |

Data is saved in the browser with `localStorage`, so your changes stay after refreshing. Older saved data is migrated safely (new fields are added without touching existing records). A **Reset demo data** button restores the sample records — with an undo option. Nothing is sent to any server.

## Micro-interactions

Included where they genuinely fit, with `prefers-reduced-motion`, keyboard and touch fallbacks, 44px targets, and no fake progress or undo:

- **Hold to Confirm + Undo Countdown Ring** — deleting a student/teacher requires press-and-hold (keyboard: press Enter, then Enter again to confirm); the toast ring shows the exact undo window and Undo truly restores the record, its results, payments and attendance.
- **Toast Swipe & Stack** — stacked `aria-live` notifications with swipe/dismiss, pausing while hovered or focused.
- **Search Expand** — the search icon unrolls into an input on Students/Teachers.
- **Staggered List Cascade** — rows and cards enter with a short directional offset.
- **Directional Tab Slide** — views slide in matching the navigation order.
- **Copy-to-Check Morph** — copying a student ID flips the chip to “✓ Copied”.
- **Button to Progress** — only around real work: CSV/backup export generation.
- **Skeleton Handoff** — only while a chosen backup file is genuinely being read.

## How it works

```
index.html   Page layout: sidebar navigation + content area + modal + toasts + print area
styles.css   All styling (responsive, charts, toasts, print stylesheet, reduced motion)
data.js      Pure logic: seed data, fee/grade/attendance calculations, dashboard
             statistics and chart data, search, sorting, validation (incl. duplicate
             IDs), attendance reports, receipt/report-card data, delete snapshot +
             undo restore, JSON backup export/import validation, CSV export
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

- HTML5, CSS3 (grid/flexbox, responsive, SVG charts, print CSS — no libraries)
- Vanilla JavaScript (ES6), `localStorage` persistence
- Node.js only for running the logic tests
- Deployed on Vercel

## Roadmap

- [x] Printable fee receipts and report cards
- [x] Edit records, attendance reports, JSON backup import/export
- [ ] Login with admin/teacher roles
- [ ] Backend database (Supabase) so data syncs across devices
- [ ] Timetable module
- [ ] Parent notifications

## License

[MIT](LICENSE)
