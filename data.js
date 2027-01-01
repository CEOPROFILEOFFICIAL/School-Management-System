/* School Management System — core data logic (shared by browser + tests). */
(function (root) {
  'use strict';

  function seedData() {
    return {
      students: [
        { id: 'STU-001', name: 'Ayesha Khan', className: 'Grade 8-A', guardian: 'Imran Khan', phone: '0300-1112233', feeDue: 12000, feePaid: 12000 },
        { id: 'STU-002', name: 'Bilal Ahmed', className: 'Grade 8-A', guardian: 'Ahmed Raza', phone: '0301-2223344', feeDue: 12000, feePaid: 6000 },
        { id: 'STU-003', name: 'Fatima Noor', className: 'Grade 9-B', guardian: 'Noor Muhammad', phone: '0302-3334455', feeDue: 14000, feePaid: 14000 },
        { id: 'STU-004', name: 'Hamza Tariq', className: 'Grade 9-B', guardian: 'Tariq Mehmood', phone: '0303-4445566', feeDue: 14000, feePaid: 0 },
        { id: 'STU-005', name: 'Mahnoor Ali', className: 'Grade 10-A', guardian: 'Ali Hassan', phone: '0304-5556677', feeDue: 16000, feePaid: 16000 },
        { id: 'STU-006', name: 'Usman Ghani', className: 'Grade 10-A', guardian: 'Ghani Ahmad', phone: '0305-6667788', feeDue: 16000, feePaid: 8000 }
      ],
      teachers: [
        { id: 'TCH-001', name: 'Sara Malik', subject: 'Mathematics', className: 'Grade 8-A', phone: '0321-1002003' },
        { id: 'TCH-002', name: 'Omar Farooq', subject: 'Computer Science', className: 'Grade 9-B', phone: '0322-2003004' },
        { id: 'TCH-003', name: 'Hina Aslam', subject: 'English', className: 'Grade 10-A', phone: '0323-3004005' },
        { id: 'TCH-004', name: 'Kamran Shah', subject: 'Physics', className: 'Grade 10-A', phone: '0324-4005006' }
      ],
      classes: [
        { id: 'CLS-001', name: 'Grade 8-A', room: 'Room 12', capacity: 40, classTeacher: 'Sara Malik' },
        { id: 'CLS-002', name: 'Grade 9-B', room: 'Room 18', capacity: 38, classTeacher: 'Omar Farooq' },
        { id: 'CLS-003', name: 'Grade 10-A', room: 'Room 21', capacity: 36, classTeacher: 'Hina Aslam' }
      ],
      attendance: {}, // "YYYY-MM-DD" -> { studentId: "present" | "absent" | "leave" }
      results: [
        { id: 'RES-001', studentId: 'STU-001', subject: 'Mathematics', obtained: 88, total: 100 },
        { id: 'RES-002', studentId: 'STU-001', subject: 'English', obtained: 81, total: 100 },
        { id: 'RES-003', studentId: 'STU-003', subject: 'Computer Science', obtained: 94, total: 100 },
        { id: 'RES-004', studentId: 'STU-005', subject: 'Physics', obtained: 76, total: 100 },
        { id: 'RES-005', studentId: 'STU-002', subject: 'Mathematics', obtained: 57, total: 100 }
      ]
    };
  }

  function feeBalance(student) {
    return Math.max(0, Number(student.feeDue || 0) - Number(student.feePaid || 0));
  }

  function feeStatus(student) {
    var balance = feeBalance(student);
    if (balance === 0) return 'Paid';
    if (Number(student.feePaid || 0) > 0) return 'Partial';
    return 'Unpaid';
  }

  function gradeFor(obtained, total) {
    if (!total || total <= 0) return '-';
    var pct = (obtained / total) * 100;
    if (pct >= 90) return 'A+';
    if (pct >= 80) return 'A';
    if (pct >= 70) return 'B';
    if (pct >= 60) return 'C';
    if (pct >= 50) return 'D';
    return 'F';
  }

  function attendancePercent(records, studentId) {
    var days = Object.keys(records || {});
    var marked = 0, present = 0;
    days.forEach(function (day) {
      var status = records[day] && records[day][studentId];
      if (status) { marked += 1; if (status === 'present') present += 1; }
    });
    if (!marked) return null;
    return Math.round((present / marked) * 100);
  }

  function dashboardStats(data) {
    var totalDue = 0, totalPaid = 0;
    data.students.forEach(function (s) {
      totalDue += Number(s.feeDue || 0);
      totalPaid += Number(s.feePaid || 0);
    });
    var avg = null;
    if (data.results.length) {
      var sum = data.results.reduce(function (a, r) { return a + (r.total ? (r.obtained / r.total) * 100 : 0); }, 0);
      avg = Math.round(sum / data.results.length);
    }
    return {
      students: data.students.length,
      teachers: data.teachers.length,
      classes: data.classes.length,
      feeDue: totalDue,
      feePaid: totalPaid,
      feeOutstanding: Math.max(0, totalDue - totalPaid),
      feeCollectionPercent: totalDue ? Math.round((totalPaid / totalDue) * 100) : 0,
      averageResultPercent: avg,
      unpaidStudents: data.students.filter(function (s) { return feeBalance(s) > 0; }).length
    };
  }

  function searchStudents(students, query, className) {
    var q = String(query || '').trim().toLowerCase();
    return students.filter(function (s) {
      var inClass = !className || className === 'All' || s.className === className;
      var matches = !q || [s.id, s.name, s.guardian, s.className].join(' ').toLowerCase().indexOf(q) !== -1;
      return inClass && matches;
    });
  }

  function nextId(prefix, items) {
    var max = 0;
    items.forEach(function (item) {
      var n = parseInt(String(item.id || '').split('-')[1], 10);
      if (!isNaN(n) && n > max) max = n;
    });
    return prefix + '-' + String(max + 1).padStart(3, '0');
  }

  function validateStudent(student) {
    var errors = [];
    if (!String(student.name || '').trim()) errors.push('Student name is required.');
    if (!String(student.className || '').trim()) errors.push('Class is required.');
    if (Number(student.feeDue) < 0 || Number(student.feePaid) < 0) errors.push('Fees cannot be negative.');
    if (Number(student.feePaid) > Number(student.feeDue)) errors.push('Paid fee cannot be more than due fee.');
    return errors;
  }

  function toCsv(rows) {
    return rows.map(function (row) {
      return row.map(function (cell) {
        var value = String(cell == null ? '' : cell);
        return /[",\n]/.test(value) ? '"' + value.replace(/"/g, '""') + '"' : value;
      }).join(',');
    }).join('\n');
  }

  var api = { seedData, feeBalance, feeStatus, gradeFor, attendancePercent, dashboardStats, searchStudents, nextId, validateStudent, toCsv };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.SchoolData = api;
})(typeof window !== 'undefined' ? window : globalThis);
