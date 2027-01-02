const assert = require('assert');
const D = require('./data.js');

const data = D.seedData();
assert.strictEqual(data.students.length, 6);
assert.strictEqual(data.teachers.length, 4);
assert.strictEqual(data.classes.length, 3);

assert.strictEqual(D.feeBalance(data.students[1]), 6000);
assert.strictEqual(D.feeStatus(data.students[0]), 'Paid');
assert.strictEqual(D.feeStatus(data.students[1]), 'Partial');
assert.strictEqual(D.feeStatus(data.students[3]), 'Unpaid');

assert.strictEqual(D.gradeFor(94, 100), 'A+');
assert.strictEqual(D.gradeFor(76, 100), 'B');
assert.strictEqual(D.gradeFor(40, 100), 'F');
assert.strictEqual(D.gradeFor(10, 0), '-');

const attendance = {
  '2027-01-01': { 'STU-001': 'present', 'STU-002': 'absent' },
  '2027-01-02': { 'STU-001': 'present', 'STU-002': 'present' }
};
assert.strictEqual(D.attendancePercent(attendance, 'STU-001'), 100);
assert.strictEqual(D.attendancePercent(attendance, 'STU-002'), 50);
assert.strictEqual(D.attendancePercent(attendance, 'STU-999'), null);

const stats = D.dashboardStats(data);
assert.strictEqual(stats.feeDue, 84000);
assert.strictEqual(stats.feePaid, 56000);
assert.strictEqual(stats.feeOutstanding, 28000);
assert.strictEqual(stats.unpaidStudents, 3);

assert.strictEqual(D.searchStudents(data.students, 'ayesha', 'All').length, 1);
assert.strictEqual(D.searchStudents(data.students, '', 'Grade 9-B').length, 2);
assert.strictEqual(D.nextId('STU', data.students), 'STU-007');

assert.strictEqual(D.validateStudent({ name: '', className: '', feeDue: -1, feePaid: 0 }).length, 4);
assert.strictEqual(D.validateStudent({ name: 'Test', className: 'Grade 8-A', feeDue: 100, feePaid: 200 }).length, 1);

assert.strictEqual(D.toCsv([['a', 'b,c'], ['d', '"e"']]), 'a,"b,c"\nd,"""e"""');

// --- Edit validation + duplicate IDs ---
const edited = { ...data.students[0], name: 'Ayesha Khan Edited' };
assert.strictEqual(D.validateStudent(edited, data.students, 'STU-001').length, 0, 'editing own record is fine');
assert.ok(D.validateStudent({ ...edited, id: 'STU-002' }, data.students, 'STU-001')
  .some(e => e.includes('already used')), 'duplicate student ID rejected on edit');
assert.ok(D.validateStudent({ id: 'stu-001', name: 'New', className: 'Grade 8-A', feeDue: 1, feePaid: 0 }, data.students)
  .some(e => e.includes('already used')), 'duplicate check is case-insensitive');
assert.ok(D.validateStudent({ name: 'New', className: 'Grade 8-A', phone: 'call me!', feeDue: 1, feePaid: 0 }).length >= 1);
assert.strictEqual(D.validateTeacher({ ...data.teachers[0] }, data.teachers, 'TCH-001').length, 0);
assert.ok(D.validateTeacher({ ...data.teachers[0], id: 'TCH-002' }, data.teachers, 'TCH-001')
  .some(e => e.includes('already used')));
assert.ok(D.validateTeacher({ name: '', subject: '', className: '' }).length >= 3);

// --- Teacher search + student sorting ---
assert.strictEqual(D.searchTeachers(data.teachers, 'math').length, 1);
assert.strictEqual(D.searchTeachers(data.teachers, '').length, 4);
assert.deepStrictEqual(D.sortStudents(data.students, 'name').map(s => s.name),
  ['Ayesha Khan', 'Bilal Ahmed', 'Fatima Noor', 'Hamza Tariq', 'Mahnoor Ali', 'Usman Ghani']);
assert.strictEqual(D.sortStudents(data.students, 'class')[0].className, 'Grade 8-A');
assert.strictEqual(D.sortStudents(data.students, 'feeStatus')[0].id, 'STU-004', 'unpaid first');
assert.strictEqual(D.sortStudents(data.students, 'feeBalance')[0].id, 'STU-004', 'largest balance first');
const sortAtt = { '2027-01-01': { 'STU-001': 'present', 'STU-002': 'absent' } };
assert.strictEqual(D.sortStudents(data.students, 'attendance', sortAtt)[0].id, 'STU-002', 'lowest attendance first');
assert.strictEqual(D.sortStudents(data.students, 'attendance', sortAtt).at(-1).id, 'STU-006', 'unmarked last');
// sorting does not mutate the original list
assert.strictEqual(data.students[0].id, 'STU-001');

// --- Attendance report ---
const reportData = D.seedData();
reportData.attendance = {
  '2026-12-31': { 'STU-001': 'absent' },
  '2027-01-05': { 'STU-001': 'present', 'STU-002': 'present', 'STU-003': 'leave' },
  '2027-01-06': { 'STU-001': 'absent', 'STU-002': 'present', 'STU-003': 'present' },
  '2027-02-01': { 'STU-001': 'present' }
};
const jan = D.attendanceReport(reportData, '2027-01-01', '2027-01-31');
assert.strictEqual(jan.days, 2, 'range is inclusive and excludes other months');
const janStu1 = jan.perStudent.find(r => r.studentId === 'STU-001');
assert.deepStrictEqual([janStu1.present, janStu1.absent, janStu1.marked, janStu1.percent], [1, 1, 2, 50]);
assert.strictEqual(jan.perStudent.find(r => r.studentId === 'STU-004').percent, null, 'unmarked student has no %');
const jan8A = jan.perClass.find(c => c.className === 'Grade 8-A');
assert.deepStrictEqual([jan8A.present, jan8A.marked, jan8A.percent], [3, 4, 75]);
assert.deepStrictEqual(D.monthRange('2027-01'), { from: '2027-01-01', to: '2027-01-31' });
assert.deepStrictEqual(D.monthRange('2028-02'), { from: '2028-02-01', to: '2028-02-29' }, 'leap year');
assert.strictEqual(D.monthRange('Jan 2027'), null);

// --- Charts data ---
const charts = D.dashboardCharts(reportData, '2027-01-05');
assert.deepStrictEqual([charts.fee.paid, charts.fee.outstanding, charts.fee.percent], [56000, 28000, 67]);
assert.deepStrictEqual(charts.attendanceToday, { present: 2, absent: 0, leave: 1, unmarked: 3 });
assert.strictEqual(charts.classStrength.find(c => c.name === 'Grade 8-A').count, 2);
assert.deepStrictEqual(D.gradeDistribution(data.results), { 'A+': 1, A: 2, B: 1, C: 0, D: 1, F: 0 });

// --- Receipt + report card data ---
const receipt = D.receiptData(data.students[1], { amount: 6000, date: '2027-01-02' });
assert.strictEqual(receipt.receiptNo, 'RCPT-STU-002-20270102');
assert.deepStrictEqual([receipt.amountReceived, receipt.balance, receipt.status], [6000, 6000, 'Partial']);
assert.strictEqual(D.receiptData(data.students[0]).amountReceived, 12000, 'falls back to total received');
const card = D.reportCardData(data, 'STU-001');
assert.deepStrictEqual([card.obtained, card.total, card.percent, card.grade], [169, 200, 85, 'A']);
assert.strictEqual(card.subjects.length, 2);
assert.strictEqual(D.reportCardData(data, 'STU-999'), null);
assert.strictEqual(D.reportCardData(data, 'STU-004').percent, null, 'no results yet');

// --- Delete snapshot + undo restore (student with results/attendance) ---
const undoData = D.seedData();
undoData.attendance = { '2027-01-05': { 'STU-001': 'present', 'STU-002': 'absent' } };
undoData.payments = [{ id: 'PAY-001', studentId: 'STU-001', amount: 12000, date: '2027-01-01' }];
const removal = D.snapshotRemoval(undoData, 'students', 'STU-001');
D.applyRemoval(undoData, removal);
assert.strictEqual(undoData.students.length, 5);
assert.strictEqual(undoData.results.filter(r => r.studentId === 'STU-001').length, 0);
assert.strictEqual(undoData.payments.length, 0);
assert.strictEqual(undoData.attendance['2027-01-05']['STU-001'], undefined);
assert.strictEqual(undoData.attendance['2027-01-05']['STU-002'], 'absent', 'other students untouched');
D.restoreRemoval(undoData, removal);
assert.strictEqual(undoData.students[0].id, 'STU-001', 'restored at original position');
assert.strictEqual(undoData.results.filter(r => r.studentId === 'STU-001').length, 2);
assert.strictEqual(undoData.payments.length, 1);
assert.strictEqual(undoData.attendance['2027-01-05']['STU-001'], 'present');
D.restoreRemoval(undoData, removal);
assert.strictEqual(undoData.students.length, 6, 'double restore does not duplicate');
assert.strictEqual(D.snapshotRemoval(undoData, 'students', 'STU-999'), null);

// --- Backup export / import validation + migration ---
const backup = D.exportBackup(D.seedData(), '2027-01-02T00:00:00.000Z');
const imported = D.validateImport(JSON.parse(JSON.stringify(backup)));
assert.strictEqual(imported.ok, true);
assert.strictEqual(imported.data.students.length, 6);
assert.strictEqual(D.validateImport(D.seedData()).ok, true, 'raw data object also accepted');
assert.strictEqual(D.validateImport(null).ok, false);
assert.strictEqual(D.validateImport({ students: 'nope' }).ok, false);
const dupImport = D.seedData(); dupImport.students.push({ ...dupImport.students[0] });
assert.ok(D.validateImport(dupImport).errors.some(e => e.includes('Duplicate student ID')));
const badMarks = D.seedData(); badMarks.results[0].obtained = 500;
assert.strictEqual(D.validateImport(badMarks).ok, false);
const badAtt = D.seedData(); badAtt.attendance = { '2027-01-05': { 'STU-001': 'sleeping' } };
assert.strictEqual(D.validateImport(badAtt).ok, false);
const oldSave = D.seedData(); delete oldSave.payments; // pre-upgrade localStorage shape
assert.deepStrictEqual(D.migrateData(oldSave).payments, []);
assert.strictEqual(D.migrateData({ nope: true }), null);
assert.strictEqual(D.validateImport(oldSave).ok, true, 'older backups still import');

console.log('All School Management System tests passed.');
