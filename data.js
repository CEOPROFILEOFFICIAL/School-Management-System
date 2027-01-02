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
      ],
      payments: [] // recorded fee payments: { id, studentId, amount, date }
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

  var PHONE_RE = /^[+0-9][0-9\s-]{6,17}$/;

  // existing/originalId are optional: pass them when adding or editing so a
  // duplicate ID (other than the record being edited) is rejected.
  function validateStudent(student, existing, originalId) {
    var errors = [];
    if (!String(student.name || '').trim()) errors.push('Student name is required.');
    if (!String(student.className || '').trim()) errors.push('Class is required.');
    if (Number(student.feeDue) < 0 || Number(student.feePaid) < 0) errors.push('Fees cannot be negative.');
    if (Number(student.feePaid) > Number(student.feeDue)) errors.push('Paid fee cannot be more than due fee.');
    if (!isFinite(Number(student.feeDue)) || !isFinite(Number(student.feePaid))) errors.push('Fees must be numbers.');
    if (student.phone && !PHONE_RE.test(String(student.phone).trim())) errors.push('Guardian phone looks invalid (digits, spaces, dashes or a leading +).');
    if (existing && student.id) {
      var id = String(student.id).trim().toLowerCase();
      var dup = existing.some(function (s) {
        return String(s.id).toLowerCase() === id && String(s.id) !== String(originalId || '');
      });
      if (dup) errors.push('Student ID ' + student.id + ' is already used by another student.');
    }
    return errors;
  }

  function validateTeacher(teacher, existing, originalId) {
    var errors = [];
    if (!String(teacher.name || '').trim()) errors.push('Teacher name is required.');
    if (!String(teacher.subject || '').trim()) errors.push('Subject is required.');
    if (!String(teacher.className || '').trim()) errors.push('Class is required.');
    if (teacher.phone && !PHONE_RE.test(String(teacher.phone).trim())) errors.push('Phone looks invalid (digits, spaces, dashes or a leading +).');
    if (existing && teacher.id) {
      var id = String(teacher.id).trim().toLowerCase();
      var dup = existing.some(function (t) {
        return String(t.id).toLowerCase() === id && String(t.id) !== String(originalId || '');
      });
      if (dup) errors.push('Teacher ID ' + teacher.id + ' is already used by another teacher.');
    }
    return errors;
  }

  function searchTeachers(teachers, query) {
    var q = String(query || '').trim().toLowerCase();
    if (!q) return teachers.slice();
    return teachers.filter(function (t) {
      return [t.id, t.name, t.subject, t.className].join(' ').toLowerCase().indexOf(q) !== -1;
    });
  }

  var FEE_ORDER = { Unpaid: 0, Partial: 1, Paid: 2 };

  // sortBy: 'name' | 'class' | 'attendance' (lowest first, unmarked last)
  //         | 'feeStatus' (Unpaid, then Partial, then Paid) | 'feeBalance'
  function sortStudents(students, sortBy, attendance) {
    var list = students.slice();
    var byName = function (a, b) { return String(a.name).localeCompare(String(b.name), undefined, { numeric: true }); };
    if (sortBy === 'class') {
      list.sort(function (a, b) { return String(a.className).localeCompare(String(b.className), undefined, { numeric: true }) || byName(a, b); });
    } else if (sortBy === 'attendance') {
      list.sort(function (a, b) {
        var pa = attendancePercent(attendance, a.id), pb = attendancePercent(attendance, b.id);
        if (pa == null && pb == null) return byName(a, b);
        if (pa == null) return 1;
        if (pb == null) return -1;
        return pa - pb || byName(a, b);
      });
    } else if (sortBy === 'feeStatus') {
      list.sort(function (a, b) { return FEE_ORDER[feeStatus(a)] - FEE_ORDER[feeStatus(b)] || feeBalance(b) - feeBalance(a) || byName(a, b); });
    } else if (sortBy === 'feeBalance') {
      list.sort(function (a, b) { return feeBalance(b) - feeBalance(a) || byName(a, b); });
    } else {
      list.sort(byName);
    }
    return list;
  }

  // Inclusive date-range attendance summary, per student and per class.
  function attendanceReport(data, from, to) {
    var days = Object.keys(data.attendance || {}).filter(function (d) {
      return (!from || d >= from) && (!to || d <= to);
    }).sort();
    function blank() { return { present: 0, absent: 0, leave: 0, marked: 0, percent: null }; }
    function finish(row) {
      row.percent = row.marked ? Math.round((row.present / row.marked) * 100) : null;
      return row;
    }
    var perStudent = data.students.map(function (s) {
      var row = blank();
      row.studentId = s.id; row.name = s.name; row.className = s.className;
      days.forEach(function (d) {
        var status = data.attendance[d] && data.attendance[d][s.id];
        if (status && row[status] != null) { row[status] += 1; row.marked += 1; }
      });
      return finish(row);
    });
    var classMap = {};
    perStudent.forEach(function (row) {
      if (!classMap[row.className]) { classMap[row.className] = blank(); classMap[row.className].className = row.className; }
      var c = classMap[row.className];
      c.present += row.present; c.absent += row.absent; c.leave += row.leave; c.marked += row.marked;
    });
    var perClass = Object.keys(classMap).sort().map(function (k) { return finish(classMap[k]); });
    return { from: from || null, to: to || null, days: days.length, perStudent: perStudent, perClass: perClass };
  }

  // 'YYYY-MM' -> { from: 'YYYY-MM-01', to: 'YYYY-MM-<last day>' }
  function monthRange(month) {
    var m = /^(\d{4})-(\d{2})$/.exec(String(month || ''));
    if (!m) return null;
    var last = new Date(Number(m[1]), Number(m[2]), 0).getDate();
    return { from: month + '-01', to: month + '-' + String(last).padStart(2, '0') };
  }

  function gradeDistribution(results) {
    var dist = { 'A+': 0, A: 0, B: 0, C: 0, D: 0, F: 0 };
    (results || []).forEach(function (r) {
      var g = gradeFor(r.obtained, r.total);
      if (dist[g] != null) dist[g] += 1;
    });
    return dist;
  }

  // Everything the dashboard charts need, computed from real records only.
  function dashboardCharts(data, today) {
    var stats = dashboardStats(data);
    var day = (data.attendance && data.attendance[today]) || {};
    var att = { present: 0, absent: 0, leave: 0, unmarked: 0 };
    data.students.forEach(function (s) {
      if (day[s.id] && att[day[s.id]] != null) att[day[s.id]] += 1;
      else att.unmarked += 1;
    });
    var classStrength = data.classes.map(function (c) {
      var count = data.students.filter(function (s) { return s.className === c.name; }).length;
      return { name: c.name, count: count, capacity: Number(c.capacity) || 0,
               percent: c.capacity ? Math.min(100, Math.round((count / c.capacity) * 100)) : 0 };
    });
    return {
      fee: { paid: stats.feePaid, outstanding: stats.feeOutstanding, due: stats.feeDue, percent: stats.feeCollectionPercent },
      attendanceToday: att,
      classStrength: classStrength,
      gradeDistribution: gradeDistribution(data.results)
    };
  }

  // Data for a printable fee receipt. `payment` (optional) is the payment
  // being receipted; without it the receipt shows the total received so far.
  function receiptData(student, payment, date) {
    var amount = payment ? Number(payment.amount) : Number(student.feePaid || 0);
    var when = (payment && payment.date) || date || '';
    return {
      receiptNo: 'RCPT-' + student.id + (when ? '-' + String(when).replace(/-/g, '') : ''),
      date: when,
      studentId: student.id, studentName: student.name, className: student.className,
      guardian: student.guardian || '',
      amountReceived: amount,
      feeDue: Number(student.feeDue || 0), feePaid: Number(student.feePaid || 0),
      balance: feeBalance(student), status: feeStatus(student)
    };
  }

  // Data for a printable report card, or null if the student does not exist.
  function reportCardData(data, studentId) {
    var student = data.students.filter(function (s) { return s.id === studentId; })[0];
    if (!student) return null;
    var subjects = (data.results || []).filter(function (r) { return r.studentId === studentId; })
      .map(function (r) {
        return { subject: r.subject, obtained: Number(r.obtained), total: Number(r.total),
                 percent: r.total ? Math.round((r.obtained / r.total) * 100) : 0,
                 grade: gradeFor(r.obtained, r.total) };
      });
    var obtained = subjects.reduce(function (a, r) { return a + r.obtained; }, 0);
    var total = subjects.reduce(function (a, r) { return a + r.total; }, 0);
    return {
      student: { id: student.id, name: student.name, className: student.className, guardian: student.guardian || '' },
      subjects: subjects,
      obtained: obtained, total: total,
      percent: total ? Math.round((obtained / total) * 100) : null,
      grade: total ? gradeFor(obtained, total) : '-',
      attendancePercent: attendancePercent(data.attendance, studentId),
      feeStatus: feeStatus(student), feeBalance: feeBalance(student)
    };
  }

  // --- Safe delete + real undo -------------------------------------------
  // snapshotRemoval describes everything a delete removes (for a student:
  // the record, their results, payments and attendance entries) so
  // restoreRemoval can put it all back exactly where it was.
  function snapshotRemoval(data, collection, id) {
    var items = data[collection] || [];
    var index = -1;
    items.forEach(function (item, i) { if (item.id === id) index = i; });
    if (index === -1) return null;
    var removal = { collection: collection, index: index, item: items[index], results: [], payments: [], attendance: [] };
    if (collection === 'students') {
      (data.results || []).forEach(function (r, i) { if (r.studentId === id) removal.results.push({ index: i, item: r }); });
      (data.payments || []).forEach(function (p, i) { if (p.studentId === id) removal.payments.push({ index: i, item: p }); });
      Object.keys(data.attendance || {}).forEach(function (day) {
        if (data.attendance[day][id]) removal.attendance.push({ day: day, status: data.attendance[day][id] });
      });
    }
    return removal;
  }

  function applyRemoval(data, removal) {
    if (!removal) return data;
    data[removal.collection] = data[removal.collection].filter(function (i) { return i.id !== removal.item.id; });
    if (removal.collection === 'students') {
      data.results = (data.results || []).filter(function (r) { return r.studentId !== removal.item.id; });
      data.payments = (data.payments || []).filter(function (p) { return p.studentId !== removal.item.id; });
      Object.keys(data.attendance || {}).forEach(function (day) { delete data.attendance[day][removal.item.id]; });
    }
    return data;
  }

  function restoreRemoval(data, removal) {
    if (!removal) return data;
    var items = data[removal.collection];
    if (!items.some(function (i) { return i.id === removal.item.id; })) {
      items.splice(Math.min(removal.index, items.length), 0, removal.item);
    }
    removal.results.forEach(function (r) {
      if (!data.results.some(function (x) { return x.id === r.item.id; })) {
        data.results.splice(Math.min(r.index, data.results.length), 0, r.item);
      }
    });
    removal.payments.forEach(function (p) {
      if (!data.payments.some(function (x) { return x.id === p.item.id; })) {
        data.payments.splice(Math.min(p.index, data.payments.length), 0, p.item);
      }
    });
    removal.attendance.forEach(function (a) {
      if (!data.attendance[a.day]) data.attendance[a.day] = {};
      data.attendance[a.day][removal.item.id] = a.status;
    });
    return data;
  }

  // --- Backup export / import --------------------------------------------
  function exportBackup(data, exportedAt) {
    return { app: 'school-management-system', version: 2, exportedAt: exportedAt || null, data: data };
  }

  function isPlainObject(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }

  // Fill in anything an older saved copy may be missing, without touching
  // existing records. Returns null when the shape is unusable.
  function migrateData(raw) {
    if (!isPlainObject(raw) || !Array.isArray(raw.students)) return null;
    return {
      students: raw.students,
      teachers: Array.isArray(raw.teachers) ? raw.teachers : [],
      classes: Array.isArray(raw.classes) ? raw.classes : [],
      attendance: isPlainObject(raw.attendance) ? raw.attendance : {},
      results: Array.isArray(raw.results) ? raw.results : [],
      payments: Array.isArray(raw.payments) ? raw.payments : []
    };
  }

  // Validate an imported backup (wrapped export or raw data object).
  // Returns { ok, errors, data } — data is a normalised copy when ok.
  function validateImport(payload) {
    var errors = [];
    var raw = isPlainObject(payload) && isPlainObject(payload.data) ? payload.data : payload;
    if (!isPlainObject(raw)) return { ok: false, errors: ['File does not contain school data.'], data: null };
    ['students', 'teachers', 'classes'].forEach(function (key) {
      if (!Array.isArray(raw[key])) errors.push('Missing or invalid "' + key + '" list.');
    });
    if (errors.length) return { ok: false, errors: errors, data: null };
    var data = migrateData(raw);
    function checkDuplicates(items, label) {
      var seen = {};
      items.forEach(function (item) {
        if (!isPlainObject(item) || !item.id) { errors.push(label + ' record without an ID.'); return; }
        if (seen[item.id]) errors.push('Duplicate ' + label + ' ID: ' + item.id);
        seen[item.id] = true;
      });
    }
    checkDuplicates(data.students, 'student');
    checkDuplicates(data.teachers, 'teacher');
    checkDuplicates(data.classes, 'class');
    data.students.forEach(function (s) {
      if (!isPlainObject(s)) return;
      s.feeDue = Number(s.feeDue) || 0; s.feePaid = Number(s.feePaid) || 0;
      validateStudent(s).forEach(function (e) { errors.push('Student ' + (s.id || '?') + ': ' + e); });
    });
    data.teachers.forEach(function (t) {
      if (!isPlainObject(t)) return;
      validateTeacher(t).forEach(function (e) { errors.push('Teacher ' + (t.id || '?') + ': ' + e); });
    });
    var studentIds = {};
    data.students.forEach(function (s) { studentIds[s.id] = true; });
    data.results.forEach(function (r) {
      if (!isPlainObject(r) || !studentIds[r.studentId]) errors.push('Result ' + ((r && r.id) || '?') + ' belongs to an unknown student.');
      else if (!(Number(r.total) > 0) || Number(r.obtained) < 0 || Number(r.obtained) > Number(r.total)) {
        errors.push('Result ' + r.id + ' has invalid marks.');
      }
    });
    Object.keys(data.attendance).forEach(function (day) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !isPlainObject(data.attendance[day])) {
        errors.push('Invalid attendance entry for "' + day + '".'); return;
      }
      Object.keys(data.attendance[day]).forEach(function (id) {
        if (['present', 'absent', 'leave'].indexOf(data.attendance[day][id]) === -1) {
          errors.push('Invalid attendance status for ' + id + ' on ' + day + '.');
        }
      });
    });
    data.payments = data.payments.filter(function (p) {
      return isPlainObject(p) && studentIds[p.studentId] && Number(p.amount) > 0;
    });
    return { ok: errors.length === 0, errors: errors, data: errors.length === 0 ? data : null };
  }

  function toCsv(rows) {
    return rows.map(function (row) {
      return row.map(function (cell) {
        var value = String(cell == null ? '' : cell);
        return /[",\n]/.test(value) ? '"' + value.replace(/"/g, '""') + '"' : value;
      }).join(',');
    }).join('\n');
  }

  var api = { seedData, feeBalance, feeStatus, gradeFor, attendancePercent, dashboardStats,
    searchStudents, searchTeachers, sortStudents, nextId, validateStudent, validateTeacher,
    attendanceReport, monthRange, gradeDistribution, dashboardCharts, receiptData,
    reportCardData, snapshotRemoval, applyRemoval, restoreRemoval, exportBackup,
    migrateData, validateImport, toCsv };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.SchoolData = api;
})(typeof window !== 'undefined' ? window : globalThis);
