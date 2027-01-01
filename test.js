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

console.log('All School Management System tests passed.');
