'use strict';
/* School Management System — UI layer. All calculations live in data.js. */
const D = window.SchoolData;
const KEY = 'school-management-system-v1'; // unchanged: old saves keep working
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

let data = load();
let view = 'dashboard';
let navOrder = ['dashboard', 'students', 'teachers', 'classes', 'attendance', 'fees', 'results'];
let studentQuery = '', studentClass = 'All', studentSort = 'name', studentFeeFilter = 'All';
let teacherQuery = '';
let today = new Date().toISOString().slice(0, 10);
let attendanceDate = today;
let reportFrom = today.slice(0, 8) + '01', reportTo = today;
let searchOpen = { students: false, teachers: false };

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const migrated = D.migrateData(JSON.parse(raw)); // fills payments[] etc. for older saves
      if (migrated) return migrated;
    }
  } catch (e) { /* fall through to seed */ }
  return D.seedData();
}
function save() { localStorage.setItem(KEY, JSON.stringify(data)); }
function esc(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function money(n) { return 'Rs ' + Number(n || 0).toLocaleString('en-PK'); }
const content = document.getElementById('content');
const titles = {
  dashboard: ['Dashboard', 'School overview at a glance'],
  students: ['Students', 'Admissions, guardians and fee status'],
  teachers: ['Teachers', 'Faculty and subject assignments'],
  classes: ['Classes', 'Sections, rooms and class teachers'],
  attendance: ['Attendance', 'Mark daily attendance and view reports'],
  fees: ['Fees', 'Collection, balances, payments and receipts'],
  results: ['Results', 'Marks, percentages, grades and report cards']
};

/* ---------- Toast stack (aria-live) with swipe/dismiss + undo ring ---------- */
const toastBox = document.getElementById('toasts');
function toast(message, options = {}) {
  const el = document.createElement('div');
  el.className = 'toast' + (options.kind ? ' toast-' + options.kind : '');
  const ring = options.onUndo
    ? `<svg class="undo-ring" viewBox="0 0 36 36" aria-hidden="true">
         <circle class="ring-track" cx="18" cy="18" r="15.5"></circle>
         <circle class="ring-fill" cx="18" cy="18" r="15.5"></circle></svg>` : '';
  el.innerHTML = `${ring}<span class="toast-msg">${esc(message)}</span>
    ${options.onUndo ? '<button type="button" class="toast-undo">Undo</button>' : ''}
    <button type="button" class="toast-close" aria-label="Dismiss notification">×</button>`;
  toastBox.appendChild(el);
  const duration = options.duration || (options.onUndo ? 8000 : 4500);
  let timer = null, startedAt = 0, remaining = duration;
  const fill = el.querySelector('.ring-fill');
  const CIRC = 2 * Math.PI * 15.5;
  function paintRing() {
    if (!fill) return;
    const left = Math.max(0, remaining - (Date.now() - startedAt));
    fill.style.strokeDasharray = CIRC;
    fill.style.strokeDashoffset = CIRC * (1 - left / duration);
    if (left > 0 && timer) requestAnimationFrame(paintRing);
  }
  function startTimer() {
    startedAt = Date.now();
    timer = setTimeout(dismiss, remaining);
    if (fill && !reducedMotion.matches) requestAnimationFrame(paintRing);
    else if (fill) { fill.style.strokeDasharray = CIRC; fill.style.strokeDashoffset = 0; }
  }
  function pauseTimer() {
    if (!timer) return;
    clearTimeout(timer); timer = null;
    remaining -= Date.now() - startedAt;
  }
  function dismiss() {
    pauseTimer();
    el.classList.add('toast-out');
    setTimeout(() => el.remove(), reducedMotion.matches ? 0 : 220);
  }
  el.querySelector('.toast-close').addEventListener('click', dismiss);
  if (options.onUndo) {
    el.querySelector('.toast-undo').addEventListener('click', () => { options.onUndo(); dismiss(); });
  }
  el.addEventListener('mouseenter', pauseTimer);
  el.addEventListener('mouseleave', () => { if (el.isConnected && !timer) startTimer(); });
  el.addEventListener('focusin', pauseTimer);
  el.addEventListener('focusout', () => { if (el.isConnected && !timer) startTimer(); });
  // Swipe to dismiss (pointer); buttons inside still work with a plain tap.
  let startX = null;
  el.addEventListener('pointerdown', e => { startX = e.clientX; });
  el.addEventListener('pointermove', e => {
    if (startX == null) return;
    const dx = e.clientX - startX;
    if (Math.abs(dx) > 8) el.style.transform = `translateX(${dx}px)`;
  });
  el.addEventListener('pointerup', e => {
    if (startX == null) return;
    const dx = e.clientX - startX; startX = null;
    if (Math.abs(dx) > 70) dismiss(); else el.style.transform = '';
  });
  startTimer();
  return el;
}

/* ---------- Hold-to-confirm delete (keyboard alternative: two-step) ---------- */
function deleteButton(kind, id, label) {
  return `<button type="button" class="ghost small danger hold-delete" data-del="${kind}:${esc(id)}"
    aria-label="Delete ${esc(label)}. Press and hold to confirm, or press Enter twice.">
    <span class="hold-fill" aria-hidden="true"></span><span class="hold-label">Delete</span></button>`;
}
function wireHoldDeletes(root, onDelete) {
  root.querySelectorAll('[data-del]').forEach(btn => {
    let holdTimer = null, raf = null, held = false;
    const fill = btn.querySelector('.hold-fill');
    const label = btn.querySelector('.hold-label');
    function setFill(p) { if (fill) fill.style.transform = `scaleX(${p})`; }
    function cancelHold() {
      if (holdTimer) clearTimeout(holdTimer);
      if (raf) cancelAnimationFrame(raf);
      holdTimer = raf = null; setFill(0);
    }
    btn.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      held = false;
      const start = performance.now(), HOLD_MS = 900;
      const tick = now => {
        const p = Math.min(1, (now - start) / HOLD_MS);
        setFill(reducedMotion.matches ? 1 : p);
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      holdTimer = setTimeout(() => { held = true; cancelHold(); onDelete(btn.dataset.del); }, HOLD_MS);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev =>
      btn.addEventListener(ev, () => { if (!held) cancelHold(); }));
    btn.addEventListener('click', e => {
      if (held) { held = false; return; } // the hold already deleted it
      if (e.detail !== 0) { // mouse/touch click without holding: explain, do not delete
        toast('Press and hold Delete to confirm — you can undo right after.');
        return;
      }
      // Keyboard / screen reader: first Enter arms, second Enter deletes.
      if (btn.dataset.armed) { onDelete(btn.dataset.del); return; }
      btn.dataset.armed = '1';
      label.textContent = 'Confirm delete?';
      btn.classList.add('armed');
      setTimeout(() => {
        if (btn.isConnected) { delete btn.dataset.armed; label.textContent = 'Delete'; btn.classList.remove('armed'); }
      }, 4000);
    });
  });
}
function deleteRecord(collection, id, label) {
  const removal = D.snapshotRemoval(data, collection, id);
  if (!removal) return;
  D.applyRemoval(data, removal);
  save(); render();
  toast(`${label} deleted.`, {
    onUndo: () => { D.restoreRemoval(data, removal); save(); render(); toast(`${label} restored.`); }
  });
}

/* ---------- Navigation (directional slide) ---------- */
document.getElementById('nav').addEventListener('click', e => {
  const btn = e.target.closest('button[data-view]');
  if (!btn || btn.dataset.view === view) return;
  const direction = navOrder.indexOf(btn.dataset.view) > navOrder.indexOf(view) ? 'slide-left' : 'slide-right';
  view = btn.dataset.view;
  document.querySelectorAll('#nav button').forEach(b => {
    b.classList.toggle('active', b === btn);
    if (b === btn) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  render(direction);
});
document.getElementById('resetData').addEventListener('click', () => {
  if (!confirm('Reset all demo data to the original sample records?')) return;
  const previous = data;
  data = D.seedData(); save(); render();
  toast('Demo data reset.', { onUndo: () => { data = previous; save(); render(); toast('Previous data restored.'); } });
});

function render(direction) {
  document.getElementById('viewTitle').textContent = titles[view][0];
  document.getElementById('viewSubtitle').textContent = titles[view][1];
  ({ dashboard, students, teachers, classes, attendance, fees, results })[view]();
  if (direction && !reducedMotion.matches) {
    content.classList.remove('slide-left', 'slide-right');
    void content.offsetWidth; // restart the animation
    content.classList.add(direction);
  }
}
function statCard(label, value, hint, i) {
  return `<div class="card cascade" style="--i:${i || 0}"><div class="label">${label}</div>
    <div class="value">${value}</div><div class="hint">${hint}</div></div>`;
}
function emptyState(title, hint) {
  return `<div class="empty-state"><p><strong>${esc(title)}</strong></p><p class="muted">${esc(hint)}</p></div>`;
}
function bar(pct, label) {
  const safe = Math.max(0, Math.min(100, pct || 0));
  return `<div class="bar" role="img" aria-label="${esc(label || safe + ' percent')}"><span style="width:${safe}%"></span></div>`;
}

/* ---------- Dashboard with pure SVG/CSS charts ---------- */
function donut(percent, centreLabel, ariaLabel) {
  const r = 52, c = 2 * Math.PI * r;
  const filled = c * Math.max(0, Math.min(100, percent)) / 100;
  return `<svg class="donut" viewBox="0 0 128 128" role="img" aria-label="${esc(ariaLabel)}">
    <circle class="donut-track" cx="64" cy="64" r="${r}"></circle>
    <circle class="donut-fill" cx="64" cy="64" r="${r}"
      stroke-dasharray="${filled} ${c}" transform="rotate(-90 64 64)"></circle>
    <text x="64" y="70" text-anchor="middle" class="donut-text">${esc(centreLabel)}</text></svg>`;
}
function dashboard() {
  const s = D.dashboardStats(data);
  const charts = D.dashboardCharts(data, today);
  const att = charts.attendanceToday;
  const attTotal = Math.max(1, data.students.length);
  const attSeg = (n, cls, label) => n
    ? `<span class="stack-seg ${cls}" style="width:${(n / attTotal) * 100}%" title="${label}: ${n}"></span>` : '';
  const classBars = charts.classStrength.map((c, i) => `
    <div class="chart-row cascade" style="--i:${i}"><span class="chart-label">${esc(c.name)}</span>
      ${bar(c.percent, `${c.name}: ${c.count} of ${c.capacity} seats`)}
      <span class="chart-value">${c.count}/${c.capacity}</span></div>`).join('')
    || emptyState('No classes yet', 'Add a class from the Classes tab.');
  const gradeMax = Math.max(1, ...Object.values(charts.gradeDistribution));
  const gradeBars = Object.entries(charts.gradeDistribution).map(([g, n], i) => `
    <div class="grade-col cascade" style="--i:${i}">
      <span class="grade-count">${n}</span>
      <div class="grade-bar" style="height:${Math.max(4, (n / gradeMax) * 100)}%"
        role="img" aria-label="Grade ${g}: ${n} result${n === 1 ? '' : 's'}"></div>
      <span class="grade-name">${g}</span></div>`).join('');
  const defaulters = data.students.filter(st => D.feeBalance(st) > 0)
    .map((st, i) => `<tr class="cascade" style="--i:${i}"><td>${esc(st.name)}</td><td>${esc(st.className)}</td>
      <td>${money(D.feeBalance(st))}</td>
      <td><span class="pill ${D.feeStatus(st).toLowerCase()}">${D.feeStatus(st)}</span></td></tr>`).join('');
  content.innerHTML = `
    <div class="cards">
      ${statCard('Students', s.students, s.unpaidStudents + ' with pending fees', 0)}
      ${statCard('Teachers', s.teachers, 'across ' + s.classes + ' classes', 1)}
      ${statCard('Fee collection', s.feeCollectionPercent + '%', money(s.feePaid) + ' of ' + money(s.feeDue), 2)}
      ${statCard('Average result', (s.averageResultPercent == null ? '—' : s.averageResultPercent + '%'),
        data.results.length + ' recorded results', 3)}
    </div>
    <div class="grid2">
      <div class="panel"><h2>Fee collection</h2>
        <div class="chart-flex">${donut(charts.fee.percent, charts.fee.percent + '%',
          `Fee collection ${charts.fee.percent} percent`)}
          <ul class="legend">
            <li><span class="dot dot-ok"></span>Collected: <strong>${money(charts.fee.paid)}</strong></li>
            <li><span class="dot dot-bad"></span>Outstanding: <strong>${money(charts.fee.outstanding)}</strong></li>
            <li class="muted">Total due: ${money(charts.fee.due)}</li>
          </ul></div></div>
      <div class="panel"><h2>Attendance today (${esc(today)})</h2>
        ${data.students.length ? `
        <div class="stack-bar" role="img" aria-label="Today: ${att.present} present, ${att.absent} absent, ${att.leave} on leave, ${att.unmarked} not marked">
          ${attSeg(att.present, 'seg-present', 'Present')}${attSeg(att.absent, 'seg-absent', 'Absent')}
          ${attSeg(att.leave, 'seg-leave', 'Leave')}${attSeg(att.unmarked, 'seg-unmarked', 'Not marked')}
        </div>
        <ul class="legend legend-row">
          <li><span class="dot dot-ok"></span>${att.present} present</li>
          <li><span class="dot dot-bad"></span>${att.absent} absent</li>
          <li><span class="dot dot-warn"></span>${att.leave} on leave</li>
          <li><span class="dot dot-muted"></span>${att.unmarked} not marked</li>
        </ul>` : emptyState('No students yet', 'Add students, then mark attendance.')}</div>
    </div>
    <div class="grid2">
      <div class="panel"><h2>Class strength</h2>${classBars}</div>
      <div class="panel"><h2>Grade distribution</h2>
        ${data.results.length ? `<div class="grade-chart">${gradeBars}</div>`
          : emptyState('No results yet', 'Add marks from the Results tab to see grades here.')}</div>
    </div>
    <div class="panel"><h2>Pending fees</h2>
      ${defaulters ? `<div class="table-wrap"><table>
        <tr><th>Student</th><th>Class</th><th>Balance</th><th>Status</th></tr>${defaulters}</table></div>`
        : emptyState('All fees are fully paid', 'Nothing outstanding right now.')}</div>`;
}

/* ---------- Shared form helpers ---------- */
function classOptions(selected) {
  return data.classes.map(c =>
    `<option ${c.name === selected ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
}
let lastOpener = null;
function openModal(title, fieldsHtml, onSave, saveLabel) {
  const modal = document.getElementById('modal');
  lastOpener = document.activeElement;
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalFields').innerHTML = fieldsHtml;
  document.getElementById('modalError').textContent = '';
  const saveBtn = document.getElementById('modalSave');
  saveBtn.textContent = saveLabel || 'Save';
  modal.showModal();
  const first = modal.querySelector('input, select');
  if (first) { first.focus(); if (first.select) first.select(); }
  saveBtn.onclick = e => {
    e.preventDefault();
    const values = {};
    modal.querySelectorAll('[name]').forEach(el => { values[el.name] = el.value; });
    const error = onSave(values);
    if (error) { document.getElementById('modalError').textContent = error; return; }
    save(); modal.close(); render();
    if (lastOpener && lastOpener.isConnected) lastOpener.focus();
  };
  modal.onclose = () => { if (lastOpener && lastOpener.isConnected) lastOpener.focus(); };
}
const field = (name, label, type = 'text', value = '', attrs = '') =>
  `<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${attrs}></label>`;

/* Search-expand control: icon button unrolls the input; neighbours shift. */
function searchBox(id, query, placeholder, label) {
  const open = searchOpen[id] || query;
  return `<div class="search-expand ${open ? 'open' : ''}" data-search="${id}">
    <button type="button" class="ghost search-toggle" aria-expanded="${open ? 'true' : 'false'}"
      aria-label="${esc(label)}">
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"
        fill="none" stroke="currentColor" stroke-width="2"/><line x1="15.5" y1="15.5" x2="21" y2="21"
        stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>
    <input type="search" id="${id}Query" placeholder="${esc(placeholder)}" value="${esc(query)}"
      aria-label="${esc(label)}" ${open ? '' : 'tabindex="-1" aria-hidden="true"'}></div>`;
}
function wireSearch(id, onInput) {
  const wrap = content.querySelector(`[data-search="${id}"]`);
  const input = document.getElementById(id + 'Query');
  wrap.querySelector('.search-toggle').addEventListener('click', () => {
    searchOpen[id] = !wrap.classList.contains('open');
    wrap.classList.toggle('open', searchOpen[id]);
    wrap.querySelector('.search-toggle').setAttribute('aria-expanded', String(searchOpen[id]));
    if (searchOpen[id]) { input.removeAttribute('tabindex'); input.removeAttribute('aria-hidden'); input.focus(); }
    else if (input.value) { input.value = ''; onInput(''); }
  });
  input.addEventListener('input', e => {
    const pos = e.target.selectionStart;
    onInput(e.target.value);
    const again = document.getElementById(id + 'Query');
    if (again) { again.focus(); try { again.setSelectionRange(pos, pos); } catch (err) { /* search inputs */ } }
  });
}

/* Copy-to-check morph for IDs / receipt numbers. */
function wireCopyButtons(root) {
  root.querySelectorAll('[data-copy]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const original = btn.innerHTML;
      try {
        await navigator.clipboard.writeText(btn.dataset.copy);
        btn.innerHTML = '✓ Copied';
        btn.classList.add('copied');
        toast(`Copied ${btn.dataset.copy}.`);
      } catch (e) {
        toast('Copy was blocked by the browser.', { kind: 'error' });
      }
      setTimeout(() => { btn.innerHTML = original; btn.classList.remove('copied'); }, 1600);
    });
  });
}

/* ---------- Students: search, filter, sort, edit, delete+undo ---------- */
function students() {
  let list = D.searchStudents(data.students, studentQuery, studentClass);
  if (studentFeeFilter !== 'All') list = list.filter(st => D.feeStatus(st) === studentFeeFilter);
  list = D.sortStudents(list, studentSort, data.attendance);
  const rows = list.map((st, i) => {
    const att = D.attendancePercent(data.attendance, st.id);
    return `<tr class="cascade" style="--i:${Math.min(i, 12)}">
      <td><button type="button" class="copy-chip" data-copy="${esc(st.id)}"
        aria-label="Copy student ID ${esc(st.id)}">${esc(st.id)}</button></td>
      <td><strong>${esc(st.name)}</strong><br><span class="muted">${esc(st.guardian)} · ${esc(st.phone)}</span></td>
      <td>${esc(st.className)}</td><td>${att == null ? '—' : att + '%'}</td>
      <td>${money(D.feeBalance(st))}</td>
      <td><span class="pill ${D.feeStatus(st).toLowerCase()}">${D.feeStatus(st)}</span></td>
      <td class="row-actions">
        <button type="button" class="ghost small" data-edit-student="${esc(st.id)}">Edit</button>
        <button type="button" class="ghost small" data-report-card="${esc(st.id)}">Report card</button>
        ${deleteButton('students', st.id, st.name)}
      </td></tr>`;
  }).join('');
  content.innerHTML = `<div class="panel">
    <div class="toolbar">
      ${searchBox('students', studentQuery, 'Search name, ID or guardian…', 'Search students')}
      <label class="toolbar-label">Class
        <select id="classFilter"><option>All</option>${classOptions(studentClass)}</select></label>
      <label class="toolbar-label">Fee status
        <select id="feeFilter">${['All', 'Paid', 'Partial', 'Unpaid'].map(v =>
          `<option ${v === studentFeeFilter ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <label class="toolbar-label">Sort by
        <select id="sortStudents">${[['name', 'Name'], ['class', 'Class'],
          ['attendance', 'Attendance (lowest first)'], ['feeStatus', 'Fee status'],
          ['feeBalance', 'Fee balance (highest first)']].map(([v, l]) =>
          `<option value="${v}" ${v === studentSort ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <span class="spacer"></span>
      <button type="button" class="ghost" id="exportCsv">Export CSV</button>
      <button type="button" class="primary" id="addStudent">+ Add student</button>
    </div>
    <p class="muted count-line" role="status">${list.length} of ${data.students.length} students shown</p>
    ${rows ? `<div class="table-wrap"><table>
      <tr><th>ID</th><th>Student</th><th>Class</th><th>Attendance</th><th>Fee balance</th><th>Status</th><th>Actions</th></tr>
      ${rows}</table></div>`
      : emptyState(data.students.length ? 'No students match' : 'No students yet',
          data.students.length ? 'Try a different search, class or fee-status filter.'
                               : 'Use “Add student” to create the first record.')}
  </div>`;
  wireSearch('students', q => { studentQuery = q; students(); });
  document.getElementById('classFilter').addEventListener('change', e => { studentClass = e.target.value; students(); });
  document.getElementById('feeFilter').addEventListener('change', e => { studentFeeFilter = e.target.value; students(); });
  document.getElementById('sortStudents').addEventListener('change', e => { studentSort = e.target.value; students(); });
  document.getElementById('exportCsv').addEventListener('click', e => withProgress(e.currentTarget, exportStudentsCsv));
  document.getElementById('addStudent').addEventListener('click', () => studentForm(null));
  content.querySelectorAll('[data-edit-student]').forEach(b =>
    b.addEventListener('click', () => studentForm(b.dataset.editStudent)));
  content.querySelectorAll('[data-report-card]').forEach(b =>
    b.addEventListener('click', () => printReportCard(b.dataset.reportCard)));
  wireHoldDeletes(content, key => {
    const id = key.split(':').slice(1).join(':');
    const st = data.students.find(s => s.id === id);
    deleteRecord('students', id, st ? st.name : id);
  });
  wireCopyButtons(content);
}

function studentForm(editId) {
  const existing = editId ? data.students.find(s => s.id === editId) : null;
  const st = existing || { id: D.nextId('STU', data.students), name: '', className: (data.classes[0] || {}).name || '',
    guardian: '', phone: '', feeDue: 12000, feePaid: 0 };
  openModal(existing ? 'Edit student' : 'Add student', `
    ${field('id', 'Student ID', 'text', st.id, 'required autocomplete="off"')}
    ${field('name', 'Student name', 'text', st.name, 'required autocomplete="off"')}
    <label>Class<select name="className">${classOptions(st.className)}</select></label>
    ${field('guardian', 'Guardian name', 'text', st.guardian)}
    ${field('phone', 'Guardian phone', 'tel', st.phone, 'inputmode="tel"')}
    ${field('feeDue', 'Fee due (Rs)', 'number', st.feeDue, 'min="0" step="1" required')}
    ${field('feePaid', 'Fee paid (Rs)', 'number', st.feePaid, 'min="0" step="1" required')}`,
  v => {
    const student = { id: v.id.trim(), name: v.name.trim(), className: v.className,
      guardian: v.guardian.trim(), phone: v.phone.trim(),
      feeDue: Number(v.feeDue), feePaid: Number(v.feePaid) };
    if (!student.id) return 'Student ID is required.';
    const errors = D.validateStudent(student, data.students, existing ? existing.id : null);
    if (errors.length) return errors.join(' ');
    if (existing) {
      if (student.id !== existing.id) { // keep results, payments and attendance attached
        data.results.forEach(r => { if (r.studentId === existing.id) r.studentId = student.id; });
        data.payments.forEach(p => { if (p.studentId === existing.id) p.studentId = student.id; });
        Object.values(data.attendance).forEach(day => {
          if (day[existing.id]) { day[student.id] = day[existing.id]; delete day[existing.id]; }
        });
      }
      Object.assign(existing, student);
      toast(`${student.name} updated.`);
    } else {
      data.students.push(student);
      toast(`${student.name} added.`);
    }
  }, existing ? 'Save changes' : 'Add student');
}

function download(filename, text, type) {
  const blob = new Blob([text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function exportStudentsCsv() {
  const rows = [['ID', 'Name', 'Class', 'Guardian', 'Phone', 'Fee Due', 'Fee Paid', 'Balance', 'Status']]
    .concat(data.students.map(s => [s.id, s.name, s.className, s.guardian, s.phone,
      s.feeDue, s.feePaid, D.feeBalance(s), D.feeStatus(s)]));
  download('students.csv', D.toCsv(rows), 'text/csv');
  toast('Students CSV exported.');
}

/* Button-to-progress: only around real work (file generation / reading). */
function withProgress(btn, work) {
  if (!btn || btn.disabled) return;
  const original = btn.innerHTML;
  btn.disabled = true;
  btn.setAttribute('aria-busy', 'true');
  btn.classList.add('btn-progress');
  btn.innerHTML = '<span class="btn-progress-fill"></span><span class="btn-progress-label">Working…</span>';
  requestAnimationFrame(() => requestAnimationFrame(() => {
    try { work(); } finally {
      btn.innerHTML = '<span class="btn-progress-label">✓ Done</span>';
      setTimeout(() => {
        btn.innerHTML = original; btn.disabled = false;
        btn.removeAttribute('aria-busy'); btn.classList.remove('btn-progress');
      }, 900);
    }
  }));
}

/* ---------- Teachers: search + edit ---------- */
function teachers() {
  const list = D.searchTeachers(data.teachers, teacherQuery);
  const rows = list.map((t, i) => `<tr class="cascade" style="--i:${Math.min(i, 12)}">
    <td>${esc(t.id)}</td><td><strong>${esc(t.name)}</strong></td><td>${esc(t.subject)}</td>
    <td>${esc(t.className)}</td><td>${esc(t.phone)}</td>
    <td class="row-actions">
      <button type="button" class="ghost small" data-edit-teacher="${esc(t.id)}">Edit</button>
      ${deleteButton('teachers', t.id, t.name)}
    </td></tr>`).join('');
  content.innerHTML = `<div class="panel">
    <div class="toolbar">
      ${searchBox('teachers', teacherQuery, 'Search name, subject or class…', 'Search teachers')}
      <span class="spacer"></span>
      <button type="button" class="primary" id="addTeacher">+ Add teacher</button>
    </div>
    <p class="muted count-line" role="status">${list.length} of ${data.teachers.length} faculty members shown</p>
    ${rows ? `<div class="table-wrap"><table>
      <tr><th>ID</th><th>Name</th><th>Subject</th><th>Class</th><th>Phone</th><th>Actions</th></tr>${rows}</table></div>`
      : emptyState(data.teachers.length ? 'No teachers match' : 'No teachers yet',
          data.teachers.length ? 'Try a different search.' : 'Use “Add teacher” to create the first record.')}
  </div>`;
  wireSearch('teachers', q => { teacherQuery = q; teachers(); });
  document.getElementById('addTeacher').addEventListener('click', () => teacherForm(null));
  content.querySelectorAll('[data-edit-teacher]').forEach(b =>
    b.addEventListener('click', () => teacherForm(b.dataset.editTeacher)));
  wireHoldDeletes(content, key => {
    const id = key.split(':').slice(1).join(':');
    const t = data.teachers.find(x => x.id === id);
    deleteRecord('teachers', id, t ? t.name : id);
  });
}
function teacherForm(editId) {
  const existing = editId ? data.teachers.find(t => t.id === editId) : null;
  const t = existing || { id: D.nextId('TCH', data.teachers), name: '', subject: '',
    className: (data.classes[0] || {}).name || '', phone: '' };
  openModal(existing ? 'Edit teacher' : 'Add teacher', `
    ${field('id', 'Teacher ID', 'text', t.id, 'required autocomplete="off"')}
    ${field('name', 'Teacher name', 'text', t.name, 'required autocomplete="off"')}
    ${field('subject', 'Subject', 'text', t.subject, 'required')}
    <label>Class<select name="className">${classOptions(t.className)}</select></label>
    ${field('phone', 'Phone', 'tel', t.phone, 'inputmode="tel"')}`,
  v => {
    const teacher = { id: v.id.trim(), name: v.name.trim(), subject: v.subject.trim(),
      className: v.className, phone: v.phone.trim() };
    if (!teacher.id) return 'Teacher ID is required.';
    const errors = D.validateTeacher(teacher, data.teachers, existing ? existing.id : null);
    if (errors.length) return errors.join(' ');
    if (existing) { Object.assign(existing, teacher); toast(`${teacher.name} updated.`); }
    else { data.teachers.push(teacher); toast(`${teacher.name} added.`); }
  }, existing ? 'Save changes' : 'Add teacher');
}

/* ---------- Classes ---------- */
function classes() {
  const cards = data.classes.map((c, i) => {
    const count = data.students.filter(s => s.className === c.name).length;
    const pct = c.capacity ? Math.min(100, Math.round(count / c.capacity * 100)) : 0;
    return `<div class="card cascade" style="--i:${i}"><div class="label">${esc(c.room)}</div>
      <div class="value value-sm">${esc(c.name)}</div>
      <p class="hint">Class teacher: ${esc(c.classTeacher)}<br>${count} of ${c.capacity} seats filled</p>
      ${bar(pct, `${c.name}: ${count} of ${c.capacity} seats filled`)}</div>`;
  }).join('');
  content.innerHTML = `<div class="toolbar">
      <span class="muted" role="status">${data.classes.length} sections</span><span class="spacer"></span>
      <button type="button" class="primary" id="addClass">+ Add class</button></div>
    ${cards ? `<div class="cards">${cards}</div>`
      : `<div class="panel">${emptyState('No classes yet', 'Use “Add class” to create the first section.')}</div>`}`;
  document.getElementById('addClass').addEventListener('click', () => {
    openModal('Add class',
      `${field('name', 'Class name (e.g. Grade 7-C)', 'text', '', 'required')}
       ${field('room', 'Room')}${field('capacity', 'Capacity', 'number', '40', 'min="1" step="1"')}
       ${field('classTeacher', 'Class teacher')}`, v => {
        if (!v.name.trim()) return 'Class name is required.';
        if (data.classes.some(c => c.name.toLowerCase() === v.name.trim().toLowerCase())) {
          return 'That class already exists.';
        }
        if (!(Number(v.capacity) > 0)) return 'Capacity must be at least 1.';
        data.classes.push({ id: D.nextId('CLS', data.classes), name: v.name.trim(),
          room: v.room.trim(), capacity: Number(v.capacity), classTeacher: v.classTeacher.trim() });
        toast(`${v.name.trim()} added.`);
      }, 'Add class');
  });
}

/* ---------- Attendance marking + report ---------- */
function attendance() {
  const day = data.attendance[attendanceDate] || {};
  const counts = { present: 0, absent: 0, leave: 0 };
  Object.values(day).forEach(v => { if (counts[v] != null) counts[v]++; });
  const rows = data.students.map((st, i) => {
    const status = day[st.id] || '';
    const btn = (value, label) =>
      `<button type="button" class="att-btn ${status === value ? 'sel-' + value : ''}"
        data-att="${esc(st.id)}:${value}" aria-pressed="${status === value}">${label}</button>`;
    const pct = D.attendancePercent(data.attendance, st.id);
    return `<tr class="cascade" style="--i:${Math.min(i, 12)}">
      <td><strong>${esc(st.name)}</strong><br><span class="muted">${esc(st.className)}</span></td>
      <td><div class="att-group" role="group" aria-label="Attendance for ${esc(st.name)}">
        ${btn('present', 'Present')} ${btn('absent', 'Absent')} ${btn('leave', 'Leave')}</div></td>
      <td>${pct == null ? '—' : pct + '% overall'}</td></tr>`;
  }).join('');
  const report = D.attendanceReport(data, reportFrom, reportTo);
  const reportRow = (name, sub, r, i) => `<tr class="cascade" style="--i:${Math.min(i, 12)}">
    <td><strong>${esc(name)}</strong>${sub ? `<br><span class="muted">${esc(sub)}</span>` : ''}</td>
    <td>${r.present}</td><td>${r.absent}</td><td>${r.leave}</td>
    <td class="report-bar-cell">${r.percent == null ? '<span class="muted">Not marked</span>'
      : `${bar(r.percent, `${name}: ${r.percent} percent present`)}<span>${r.percent}%</span>`}</td></tr>`;
  content.innerHTML = `
  <div class="panel"><div class="toolbar">
      <label class="toolbar-label">Date
        <input type="date" id="attDate" value="${attendanceDate}"></label>
      <span class="pill present">${counts.present} present</span>
      <span class="pill absent">${counts.absent} absent</span>
      <span class="pill leave">${counts.leave} on leave</span>
    </div>
    ${rows ? `<div class="table-wrap"><table>
      <tr><th>Student</th><th>Mark attendance</th><th>Record</th></tr>${rows}</table></div>`
      : emptyState('No students yet', 'Add students before marking attendance.')}
  </div>
  <div class="panel"><h2>Attendance report</h2>
    <div class="toolbar">
      <label class="toolbar-label">From <input type="date" id="reportFrom" value="${reportFrom}"></label>
      <label class="toolbar-label">To <input type="date" id="reportTo" value="${reportTo}"></label>
      <button type="button" class="ghost" id="reportMonth">This month</button>
      <span class="muted" role="status">${report.days} marked day${report.days === 1 ? '' : 's'} in range</span>
    </div>
    ${report.days === 0
      ? emptyState('No attendance in this range', 'Mark attendance above, or widen the date range.')
      : `<h3>By class</h3>
         <div class="table-wrap"><table>
           <tr><th>Class</th><th>Present</th><th>Absent</th><th>Leave</th><th>Attendance</th></tr>
           ${report.perClass.map((c, i) => reportRow(c.className, '', c, i)).join('')}</table></div>
         <h3>By student</h3>
         <div class="table-wrap"><table>
           <tr><th>Student</th><th>Present</th><th>Absent</th><th>Leave</th><th>Attendance</th></tr>
           ${report.perStudent.map((r, i) => reportRow(r.name, r.className, r, i)).join('')}</table></div>`}
  </div>`;
  document.getElementById('attDate').addEventListener('change', e => {
    if (e.target.value) { attendanceDate = e.target.value; attendance(); }
  });
  content.querySelectorAll('[data-att]').forEach(b => b.addEventListener('click', () => {
    const idx = b.dataset.att.lastIndexOf(':');
    const id = b.dataset.att.slice(0, idx), status = b.dataset.att.slice(idx + 1);
    if (!data.attendance[attendanceDate]) data.attendance[attendanceDate] = {};
    data.attendance[attendanceDate][id] = status;
    save(); attendance();
  }));
  const rangeChanged = () => {
    const from = document.getElementById('reportFrom').value;
    const to = document.getElementById('reportTo').value;
    if (!from || !to) return;
    if (from > to) { toast('Report start date must be before the end date.', { kind: 'error' }); attendance(); return; }
    reportFrom = from; reportTo = to; attendance();
  };
  document.getElementById('reportFrom').addEventListener('change', rangeChanged);
  document.getElementById('reportTo').addEventListener('change', rangeChanged);
  document.getElementById('reportMonth').addEventListener('click', () => {
    const range = D.monthRange(today.slice(0, 7));
    reportFrom = range.from; reportTo = range.to; attendance();
  });
}

/* ---------- Fees, payments and printable receipts ---------- */
function fees() {
  const s = D.dashboardStats(data);
  const rows = data.students.map((st, i) => `<tr class="cascade" style="--i:${Math.min(i, 12)}">
    <td><strong>${esc(st.name)}</strong><br><span class="muted">${esc(st.className)} · ${esc(st.id)}</span></td>
    <td>${money(st.feeDue)}</td><td>${money(st.feePaid)}</td><td>${money(D.feeBalance(st))}</td>
    <td><span class="pill ${D.feeStatus(st).toLowerCase()}">${D.feeStatus(st)}</span></td>
    <td class="row-actions">
      ${D.feeBalance(st) > 0 ? `<button type="button" class="ghost small" data-pay="${esc(st.id)}">Record payment</button>` : ''}
      <button type="button" class="ghost small" data-receipt="${esc(st.id)}">Print receipt</button>
    </td></tr>`).join('');
  content.innerHTML = `
    <div class="cards">
      ${statCard('Total due', money(s.feeDue), 'this term', 0)}
      ${statCard('Collected', money(s.feePaid), s.feeCollectionPercent + '% of due', 1)}
      ${statCard('Outstanding', money(s.feeOutstanding), s.unpaidStudents + ' students pending', 2)}
    </div>
    <div class="panel">
      ${rows ? `<div class="table-wrap"><table>
        <tr><th>Student</th><th>Due</th><th>Paid</th><th>Balance</th><th>Status</th><th>Actions</th></tr>${rows}</table></div>`
        : emptyState('No students yet', 'Fee records appear here once students are added.')}
    </div>`;
  content.querySelectorAll('[data-pay]').forEach(b => b.addEventListener('click', () => {
    const st = data.students.find(x => x.id === b.dataset.pay);
    openModal('Record payment — ' + st.name,
      field('amount', 'Amount received (Rs)', 'number', String(D.feeBalance(st)),
        `min="1" max="${D.feeBalance(st)}" step="1" required`) +
      field('date', 'Payment date', 'date', today, 'required'), v => {
        const amount = Number(v.amount);
        if (!(amount > 0)) return 'Enter an amount greater than zero.';
        if (amount > D.feeBalance(st)) return 'Amount is more than the remaining balance of ' + money(D.feeBalance(st)) + '.';
        if (!v.date) return 'Payment date is required.';
        st.feePaid = Number(st.feePaid) + amount;
        const payment = { id: D.nextId('PAY', data.payments), studentId: st.id, amount, date: v.date };
        data.payments.push(payment);
        setTimeout(() => toast(`Payment of ${money(amount)} recorded for ${st.name}.`), 0);
        setTimeout(() => printReceipt(st.id, payment.id), 350);
      }, 'Record payment');
  }));
  content.querySelectorAll('[data-receipt]').forEach(b =>
    b.addEventListener('click', () => printReceipt(b.dataset.receipt)));
}

/* ---------- Results + printable report cards ---------- */
function results() {
  const nameOf = id => (data.students.find(s => s.id === id) || {}).name || id;
  const rows = data.results.map((r, i) => {
    const pct = r.total ? Math.round(r.obtained / r.total * 100) : 0;
    return `<tr class="cascade" style="--i:${Math.min(i, 12)}">
      <td><strong>${esc(nameOf(r.studentId))}</strong></td><td>${esc(r.subject)}</td>
      <td>${r.obtained} / ${r.total}</td>
      <td class="report-bar-cell">${bar(pct, `${esc(r.subject)}: ${pct} percent`)}</td>
      <td>${pct}%</td><td><strong>${D.gradeFor(r.obtained, r.total)}</strong></td></tr>`;
  }).join('');
  const options = data.students.map(s =>
    `<option value="${esc(s.id)}">${esc(s.name)} (${esc(s.className)})</option>`).join('');
  content.innerHTML = `<div class="panel">
    <div class="toolbar">
      <span class="muted" role="status">${data.results.length} result entries</span>
      <span class="spacer"></span>
      <label class="toolbar-label">Report card for
        <select id="cardStudent" ${data.students.length ? '' : 'disabled'}>${options}</select></label>
      <button type="button" class="ghost" id="printCard" ${data.students.length ? '' : 'disabled'}>Print report card</button>
      <button type="button" class="primary" id="addResult" ${data.students.length ? '' : 'disabled'}>+ Add result</button>
    </div>
    ${rows ? `<div class="table-wrap"><table>
      <tr><th>Student</th><th>Subject</th><th>Marks</th><th></th><th>Percent</th><th>Grade</th></tr>${rows}</table></div>`
      : emptyState('No results yet', data.students.length
          ? 'Use “Add result” to record the first marks.'
          : 'Add students first, then record their marks.')}
  </div>`;
  document.getElementById('printCard').addEventListener('click', () =>
    printReportCard(document.getElementById('cardStudent').value));
  document.getElementById('addResult').addEventListener('click', () => {
    openModal('Add result',
      `<label>Student<select name="studentId">${options}</select></label>
       ${field('subject', 'Subject', 'text', '', 'required')}
       ${field('obtained', 'Marks obtained', 'number', '', 'min="0" step="1" required')}
       ${field('total', 'Total marks', 'number', '100', 'min="1" step="1" required')}`, v => {
        const obtained = Number(v.obtained), total = Number(v.total);
        if (!v.subject.trim()) return 'Subject is required.';
        if (!(total > 0) || obtained < 0 || obtained > total) return 'Marks must be between 0 and the total.';
        data.results.push({ id: D.nextId('RES', data.results), studentId: v.studentId,
          subject: v.subject.trim(), obtained, total });
        toast('Result added.');
      }, 'Add result');
  });
}

/* ---------- Print views (receipt + report card) ---------- */
function printHtml(html) {
  const area = document.getElementById('printArea');
  area.innerHTML = html;
  window.print();
}
function printReceipt(studentId, paymentId) {
  const st = data.students.find(s => s.id === studentId);
  if (!st) return;
  const payment = paymentId
    ? data.payments.find(p => p.id === paymentId)
    : data.payments.filter(p => p.studentId === studentId).slice(-1)[0];
  const r = D.receiptData(st, payment, today);
  printHtml(`<div class="print-doc">
    <header class="print-head"><div><h1>School Manager</h1><p>Fee receipt</p></div>
      <div class="print-meta"><p>Receipt No: <strong>${esc(r.receiptNo)}</strong></p>
      <p>Date: ${esc(r.date || today)}</p></div></header>
    <table class="print-table">
      <tr><th>Student</th><td>${esc(r.studentName)} (${esc(r.studentId)})</td></tr>
      <tr><th>Class</th><td>${esc(r.className)}</td></tr>
      <tr><th>Guardian</th><td>${esc(r.guardian || '—')}</td></tr>
      <tr><th>${payment ? 'Amount received' : 'Total received so far'}</th><td><strong>${money(r.amountReceived)}</strong></td></tr>
      <tr><th>Fee due</th><td>${money(r.feeDue)}</td></tr>
      <tr><th>Total paid</th><td>${money(r.feePaid)}</td></tr>
      <tr><th>Balance remaining</th><td>${money(r.balance)} (${esc(r.status)})</td></tr>
    </table>
    <p class="print-sign">Received by: ______________________</p>
    <p class="print-foot">Generated by School Management System · Academic Year 2026–27</p>
  </div>`);
}
function printReportCard(studentId) {
  const card = D.reportCardData(data, studentId);
  if (!card) { toast('Student not found.', { kind: 'error' }); return; }
  const subjectRows = card.subjects.map(s => `<tr><td>${esc(s.subject)}</td>
    <td>${s.obtained}</td><td>${s.total}</td><td>${s.percent}%</td><td><strong>${esc(s.grade)}</strong></td></tr>`).join('')
    || '<tr><td colspan="5">No results recorded yet.</td></tr>';
  printHtml(`<div class="print-doc">
    <header class="print-head"><div><h1>School Manager</h1><p>Student report card</p></div>
      <div class="print-meta"><p>Academic Year 2026–27</p><p>Date: ${esc(today)}</p></div></header>
    <table class="print-table">
      <tr><th>Student</th><td>${esc(card.student.name)} (${esc(card.student.id)})</td></tr>
      <tr><th>Class</th><td>${esc(card.student.className)}</td></tr>
      <tr><th>Guardian</th><td>${esc(card.student.guardian || '—')}</td></tr>
      <tr><th>Attendance</th><td>${card.attendancePercent == null ? 'Not marked yet' : card.attendancePercent + '%'}</td></tr>
      <tr><th>Fee status</th><td>${esc(card.feeStatus)}${card.feeBalance ? ' — ' + money(card.feeBalance) + ' remaining' : ''}</td></tr>
    </table>
    <table class="print-table print-results">
      <tr><th>Subject</th><th>Obtained</th><th>Total</th><th>Percent</th><th>Grade</th></tr>
      ${subjectRows}
      ${card.subjects.length ? `<tr class="print-total"><td>Overall</td><td>${card.obtained}</td>
        <td>${card.total}</td><td>${card.percent}%</td><td>${esc(card.grade)}</td></tr>` : ''}
    </table>
    <p class="print-sign">Class teacher: ______________________&nbsp;&nbsp;&nbsp;Principal: ______________________</p>
    <p class="print-foot">Generated by School Management System</p>
  </div>`);
}

/* ---------- JSON backup export / import ---------- */
document.getElementById('exportBackup').addEventListener('click', e => {
  withProgress(e.currentTarget, () => {
    download(`school-backup-${today}.json`,
      JSON.stringify(D.exportBackup(data, new Date().toISOString()), null, 2), 'application/json');
    toast('Backup exported. Keep the JSON file somewhere safe.');
  });
});
const importFile = document.getElementById('importFile');
document.getElementById('importBackup').addEventListener('click', () => importFile.click());
importFile.addEventListener('change', () => {
  const file = importFile.files[0];
  importFile.value = '';
  if (!file) return;
  // Honest skeleton: shown only while the chosen file is really being read.
  const previousHtml = content.innerHTML;
  content.innerHTML = `<div class="panel" aria-busy="true"><h2>Reading backup…</h2>
    <div class="skeleton skeleton-line"></div><div class="skeleton skeleton-line short"></div>
    <div class="skeleton skeleton-line"></div></div>`;
  const reader = new FileReader();
  reader.onerror = () => { content.innerHTML = previousHtml; render(); toast('That file could not be read.', { kind: 'error' }); };
  reader.onload = () => {
    let payload;
    try { payload = JSON.parse(String(reader.result)); }
    catch (e) {
      render();
      toast('Import failed: the file is not valid JSON.', { kind: 'error', duration: 7000 });
      return;
    }
    const checked = D.validateImport(payload);
    if (!checked.ok) {
      render();
      toast('Import failed: ' + checked.errors.slice(0, 3).join(' '), { kind: 'error', duration: 9000 });
      return;
    }
    render();
    const summary = `${checked.data.students.length} students, ${checked.data.teachers.length} teachers, ` +
      `${checked.data.classes.length} classes`;
    if (!confirm(`Replace current data with this backup (${summary})? You can undo right after.`)) return;
    const previous = data;
    data = checked.data; save(); render();
    toast(`Backup imported (${summary}).`, {
      onUndo: () => { data = previous; save(); render(); toast('Import undone — previous data restored.'); }
    });
  };
  reader.readAsText(file);
});

render();
