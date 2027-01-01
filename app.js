'use strict';
const D = window.SchoolData;
const KEY = 'school-management-system-v1';
let data = load();
let view = 'dashboard';
let studentQuery = '', studentClass = 'All';
let attendanceDate = new Date().toISOString().slice(0, 10);

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { const parsed = JSON.parse(raw); if (parsed && parsed.students) return parsed; }
  } catch (e) { /* fall through to seed */ }
  return D.seedData();
}
function save() { localStorage.setItem(KEY, JSON.stringify(data)); }
function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function money(n) { return 'Rs ' + Number(n || 0).toLocaleString('en-PK'); }
const content = document.getElementById('content');
const titles = {
  dashboard: ['Dashboard', 'School overview at a glance'],
  students: ['Students', 'Admissions, guardians and fee status'],
  teachers: ['Teachers', 'Faculty and subject assignments'],
  classes: ['Classes', 'Sections, rooms and class teachers'],
  attendance: ['Attendance', 'Mark daily student attendance'],
  fees: ['Fees', 'Collection, balances and payments'],
  results: ['Results', 'Marks, percentages and grades']
};

document.getElementById('nav').addEventListener('click', e => {
  const btn = e.target.closest('button[data-view]');
  if (!btn) return;
  view = btn.dataset.view;
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('active', b === btn));
  render();
});
document.getElementById('resetData').addEventListener('click', () => {
  if (confirm('Reset all demo data to the original sample records?')) { data = D.seedData(); save(); render(); }
});

function render() {
  document.getElementById('viewTitle').textContent = titles[view][0];
  document.getElementById('viewSubtitle').textContent = titles[view][1];
  ({ dashboard, students, teachers, classes, attendance, fees, results })[view]();
}

function statCard(label, value, hint) {
  return `<div class="card"><div class="label">${label}</div><div class="value">${value}</div><div class="hint">${hint}</div></div>`;
}

function dashboard() {
  const s = D.dashboardStats(data);
  const byClass = data.classes.map(c => {
    const count = data.students.filter(st => st.className === c.name).length;
    const pct = c.capacity ? Math.min(100, Math.round(count / c.capacity * 100)) : 0;
    return `<tr><td>${esc(c.name)}</td><td>${esc(c.room)}</td><td>${count} / ${c.capacity}</td><td style="min-width:140px"><div class="bar"><span style="width:${pct}%"></span></div></td></tr>`;
  }).join('');
  const defaulters = data.students.filter(st => D.feeBalance(st) > 0)
    .map(st => `<tr><td>${esc(st.name)}</td><td>${esc(st.className)}</td><td>${money(D.feeBalance(st))}</td><td><span class="pill ${D.feeStatus(st).toLowerCase()}">${D.feeStatus(st)}</span></td></tr>`).join('')
    || '<tr><td colspan="4" class="muted">All fees are fully paid. 🎉</td></tr>';
  content.innerHTML = `
    <div class="cards">
      ${statCard('Students', s.students, s.unpaidStudents + ' with pending fees')}
      ${statCard('Teachers', s.teachers, 'across ' + s.classes + ' classes')}
      ${statCard('Fee collection', s.feeCollectionPercent + '%', money(s.feePaid) + ' of ' + money(s.feeDue))}
      ${statCard('Average result', (s.averageResultPercent == null ? '—' : s.averageResultPercent + '%'), data.results.length + ' recorded results')}
    </div>
    <div class="panel"><h2>Fee collection progress</h2>
      <div class="bar"><span style="width:${s.feeCollectionPercent}%"></span></div>
      <p class="muted">${money(s.feeOutstanding)} still outstanding.</p></div>
    <div class="grid2">
      <div class="panel"><h2>Class strength</h2><div class="table-wrap"><table>
        <tr><th>Class</th><th>Room</th><th>Students</th><th>Capacity used</th></tr>${byClass}</table></div></div>
      <div class="panel"><h2>Pending fees</h2><div class="table-wrap"><table>
        <tr><th>Student</th><th>Class</th><th>Balance</th><th>Status</th></tr>${defaulters}</table></div></div>
    </div>`;
}

function classOptions(selected) {
  return data.classes.map(c => `<option ${c.name === selected ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
}

function students() {
  const rows = D.searchStudents(data.students, studentQuery, studentClass).map(st => {
    const att = D.attendancePercent(data.attendance, st.id);
    return `<tr><td>${esc(st.id)}</td><td><strong>${esc(st.name)}</strong><br><span class="muted">${esc(st.guardian)} · ${esc(st.phone)}</span></td>
      <td>${esc(st.className)}</td><td>${att == null ? '—' : att + '%'}</td>
      <td>${money(D.feeBalance(st))}</td><td><span class="pill ${D.feeStatus(st).toLowerCase()}">${D.feeStatus(st)}</span></td>
      <td><button class="ghost small" data-del-student="${esc(st.id)}">Delete</button></td></tr>`;
  }).join('') || '<tr><td colspan="7" class="muted">No students match your search.</td></tr>';
  content.innerHTML = `<div class="panel">
    <div class="toolbar">
      <input type="search" id="q" placeholder="Search name, ID or guardian…" value="${esc(studentQuery)}">
      <select id="classFilter"><option>All</option>${classOptions(studentClass)}</select>
      <button class="ghost" id="exportCsv">Export CSV</button>
      <button class="primary" id="addStudent">+ Add student</button>
    </div>
    <div class="table-wrap"><table><tr><th>ID</th><th>Student</th><th>Class</th><th>Attendance</th><th>Fee balance</th><th>Status</th><th></th></tr>${rows}</table></div></div>`;
  document.getElementById('q').addEventListener('input', e => { studentQuery = e.target.value; students(); const q = document.getElementById('q'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); });
  document.getElementById('classFilter').addEventListener('change', e => { studentClass = e.target.value; students(); });
  document.getElementById('exportCsv').addEventListener('click', exportStudentsCsv);
  document.getElementById('addStudent').addEventListener('click', addStudent);
  content.querySelectorAll('[data-del-student]').forEach(b => b.addEventListener('click', () => {
    if (confirm('Delete this student record?')) { data.students = data.students.filter(s => s.id !== b.dataset.delStudent); save(); students(); }
  }));
}

function exportStudentsCsv() {
  const rows = [['ID', 'Name', 'Class', 'Guardian', 'Phone', 'Fee Due', 'Fee Paid', 'Balance', 'Status']]
    .concat(data.students.map(s => [s.id, s.name, s.className, s.guardian, s.phone, s.feeDue, s.feePaid, D.feeBalance(s), D.feeStatus(s)]));
  const blob = new Blob([D.toCsv(rows)], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'students.csv'; a.click();
  URL.revokeObjectURL(a.href);
}

function openModal(title, fieldsHtml, onSave) {
  const modal = document.getElementById('modal');
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalFields').innerHTML = fieldsHtml;
  document.getElementById('modalError').textContent = '';
  modal.showModal();
  document.getElementById('modalSave').onclick = e => {
    e.preventDefault();
    const values = {};
    modal.querySelectorAll('[name]').forEach(el => { values[el.name] = el.value; });
    const error = onSave(values);
    if (error) { document.getElementById('modalError').textContent = error; return; }
    save(); modal.close(); render();
  };
}
const field = (name, label, type = 'text', value = '') =>
  `<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" required></label>`;

function addStudent() {
  openModal('Add student', `
    ${field('name', 'Student name')}
    <label>Class<select name="className">${classOptions()}</select></label>
    ${field('guardian', 'Guardian name')}
    ${field('phone', 'Guardian phone')}
    ${field('feeDue', 'Fee due (Rs)', 'number', '12000')}
    ${field('feePaid', 'Fee paid (Rs)', 'number', '0')}`, v => {
    const student = { id: D.nextId('STU', data.students), name: v.name.trim(), className: v.className, guardian: v.guardian.trim(), phone: v.phone.trim(), feeDue: Number(v.feeDue), feePaid: Number(v.feePaid) };
    const errors = D.validateStudent(student);
    if (errors.length) return errors[0];
    data.students.push(student);
  });
}

function teachers() {
  const rows = data.teachers.map(t => `<tr><td>${esc(t.id)}</td><td><strong>${esc(t.name)}</strong></td><td>${esc(t.subject)}</td><td>${esc(t.className)}</td><td>${esc(t.phone)}</td>
    <td><button class="ghost small" data-del-teacher="${esc(t.id)}">Delete</button></td></tr>`).join('');
  content.innerHTML = `<div class="panel"><div class="toolbar"><span class="muted">${data.teachers.length} faculty members</span><span style="flex:1"></span>
    <button class="primary" id="addTeacher">+ Add teacher</button></div>
    <div class="table-wrap"><table><tr><th>ID</th><th>Name</th><th>Subject</th><th>Class</th><th>Phone</th><th></th></tr>${rows}</table></div></div>`;
  document.getElementById('addTeacher').addEventListener('click', () => {
    openModal('Add teacher', `${field('name', 'Teacher name')}${field('subject', 'Subject')}
      <label>Class<select name="className">${classOptions()}</select></label>${field('phone', 'Phone')}`, v => {
      if (!v.name.trim() || !v.subject.trim()) return 'Name and subject are required.';
      data.teachers.push({ id: D.nextId('TCH', data.teachers), name: v.name.trim(), subject: v.subject.trim(), className: v.className, phone: v.phone.trim() });
    });
  });
  content.querySelectorAll('[data-del-teacher]').forEach(b => b.addEventListener('click', () => {
    if (confirm('Delete this teacher record?')) { data.teachers = data.teachers.filter(t => t.id !== b.dataset.delTeacher); save(); teachers(); }
  }));
}

function classes() {
  const cards = data.classes.map(c => {
    const count = data.students.filter(s => s.className === c.name).length;
    const pct = c.capacity ? Math.min(100, Math.round(count / c.capacity * 100)) : 0;
    return `<div class="card"><div class="label">${esc(c.room)}</div><div class="value" style="font-size:24px">${esc(c.name)}</div>
      <p class="hint">Class teacher: ${esc(c.classTeacher)}<br>${count} of ${c.capacity} seats filled</p>
      <div class="bar"><span style="width:${pct}%"></span></div></div>`;
  }).join('');
  content.innerHTML = `<div class="toolbar"><span class="muted">${data.classes.length} sections</span><span style="flex:1"></span>
    <button class="primary" id="addClass">+ Add class</button></div><div class="cards">${cards}</div>`;
  document.getElementById('addClass').addEventListener('click', () => {
    openModal('Add class', `${field('name', 'Class name (e.g. Grade 7-C)')}${field('room', 'Room')}${field('capacity', 'Capacity', 'number', '40')}${field('classTeacher', 'Class teacher')}`, v => {
      if (!v.name.trim()) return 'Class name is required.';
      if (data.classes.some(c => c.name.toLowerCase() === v.name.trim().toLowerCase())) return 'That class already exists.';
      data.classes.push({ id: D.nextId('CLS', data.classes), name: v.name.trim(), room: v.room.trim(), capacity: Number(v.capacity) || 40, classTeacher: v.classTeacher.trim() });
    });
  });
}

function attendance() {
  const day = data.attendance[attendanceDate] || {};
  const counts = { present: 0, absent: 0, leave: 0 };
  Object.values(day).forEach(v => { if (counts[v] != null) counts[v]++; });
  const rows = data.students.map(st => {
    const status = day[st.id] || '';
    const btn = (value, label) => `<button class="att-btn ${status === value ? 'sel-' + value : ''}" data-att="${esc(st.id)}:${value}">${label}</button>`;
    const pct = D.attendancePercent(data.attendance, st.id);
    return `<tr><td><strong>${esc(st.name)}</strong><br><span class="muted">${esc(st.className)}</span></td>
      <td>${btn('present', 'Present')} ${btn('absent', 'Absent')} ${btn('leave', 'Leave')}</td>
      <td>${pct == null ? '—' : pct + '% overall'}</td></tr>`;
  }).join('');
  content.innerHTML = `<div class="panel"><div class="toolbar">
      <label class="muted">Date <input type="date" id="attDate" value="${attendanceDate}"></label>
      <span class="pill present">${counts.present} present</span><span class="pill absent">${counts.absent} absent</span><span class="pill leave">${counts.leave} on leave</span>
    </div>
    <div class="table-wrap"><table><tr><th>Student</th><th>Mark attendance</th><th>Record</th></tr>${rows}</table></div></div>`;
  document.getElementById('attDate').addEventListener('change', e => { attendanceDate = e.target.value; attendance(); });
  content.querySelectorAll('[data-att]').forEach(b => b.addEventListener('click', () => {
    const [id, status] = b.dataset.att.split(':');
    if (!data.attendance[attendanceDate]) data.attendance[attendanceDate] = {};
    data.attendance[attendanceDate][id] = status;
    save(); attendance();
  }));
}

function fees() {
  const s = D.dashboardStats(data);
  const rows = data.students.map(st => `<tr><td><strong>${esc(st.name)}</strong><br><span class="muted">${esc(st.className)}</span></td>
    <td>${money(st.feeDue)}</td><td>${money(st.feePaid)}</td><td>${money(D.feeBalance(st))}</td>
    <td><span class="pill ${D.feeStatus(st).toLowerCase()}">${D.feeStatus(st)}</span></td>
    <td>${D.feeBalance(st) > 0 ? `<button class="ghost small" data-pay="${esc(st.id)}">Record payment</button>` : ''}</td></tr>`).join('');
  content.innerHTML = `<div class="cards">
      ${statCard('Total due', money(s.feeDue), 'this term')}
      ${statCard('Collected', money(s.feePaid), s.feeCollectionPercent + '% of due')}
      ${statCard('Outstanding', money(s.feeOutstanding), s.unpaidStudents + ' students pending')}
    </div>
    <div class="panel"><div class="table-wrap"><table><tr><th>Student</th><th>Due</th><th>Paid</th><th>Balance</th><th>Status</th><th></th></tr>${rows}</table></div></div>`;
  content.querySelectorAll('[data-pay]').forEach(b => b.addEventListener('click', () => {
    const st = data.students.find(x => x.id === b.dataset.pay);
    openModal('Record payment — ' + st.name, field('amount', 'Amount received (Rs)', 'number', String(D.feeBalance(st))), v => {
      const amount = Number(v.amount);
      if (!(amount > 0)) return 'Enter an amount greater than zero.';
      if (amount > D.feeBalance(st)) return 'Amount is more than the remaining balance.';
      st.feePaid = Number(st.feePaid) + amount;
    });
  }));
}

function results() {
  const nameOf = id => (data.students.find(s => s.id === id) || {}).name || id;
  const rows = data.results.map(r => {
    const pct = r.total ? Math.round(r.obtained / r.total * 100) : 0;
    return `<tr><td><strong>${esc(nameOf(r.studentId))}</strong></td><td>${esc(r.subject)}</td><td>${r.obtained} / ${r.total}</td>
      <td style="min-width:150px"><div class="bar"><span style="width:${pct}%"></span></div></td><td>${pct}%</td><td><strong>${D.gradeFor(r.obtained, r.total)}</strong></td></tr>`;
  }).join('') || '<tr><td colspan="6" class="muted">No results yet.</td></tr>';
  content.innerHTML = `<div class="panel"><div class="toolbar"><span class="muted">${data.results.length} result entries</span><span style="flex:1"></span>
    <button class="primary" id="addResult">+ Add result</button></div>
    <div class="table-wrap"><table><tr><th>Student</th><th>Subject</th><th>Marks</th><th></th><th>Percent</th><th>Grade</th></tr>${rows}</table></div></div>`;
  document.getElementById('addResult').addEventListener('click', () => {
    const options = data.students.map(s => `<option value="${esc(s.id)}">${esc(s.name)} (${esc(s.className)})</option>`).join('');
    openModal('Add result', `<label>Student<select name="studentId">${options}</select></label>
      ${field('subject', 'Subject')}${field('obtained', 'Marks obtained', 'number')}${field('total', 'Total marks', 'number', '100')}`, v => {
      const obtained = Number(v.obtained), total = Number(v.total);
      if (!v.subject.trim()) return 'Subject is required.';
      if (!(total > 0) || obtained < 0 || obtained > total) return 'Marks must be between 0 and the total.';
      data.results.push({ id: D.nextId('RES', data.results), studentId: v.studentId, subject: v.subject.trim(), obtained, total });
    });
  });
}

render();
