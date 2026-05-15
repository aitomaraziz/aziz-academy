const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

function findWritableDbPath() {
  if (process.env.DB_PATH) return process.env.DB_PATH;
  const candidates = [
    path.join(process.cwd(), 'data', 'aziz_academy.db'),
    path.join(__dirname, '..', 'aziz_academy.db'),
    path.join(require('os').tmpdir(), 'aziz-academy', 'aziz_academy.db'),
  ];
  for (const p of candidates) {
    try {
      const dir = path.dirname(p);
      require('fs').mkdirSync(dir, { recursive: true });
      // Try writing a test file
      const testFile = path.join(dir, '.write-test');
      require('fs').writeFileSync(testFile, 'test');
      require('fs').unlinkSync(testFile);
      return p;
    } catch (e) { continue; }
  }
  return path.join(require('os').tmpdir(), 'aziz-academy.db');
}

const DB_PATH = findWritableDbPath();

// Locate sql.js WASM file (works in both dev and pkg-compiled modes)
function getWasmPath() {
  const possiblePaths = [
    path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'),
    path.join(__dirname, '..', '..', '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'),
    path.join(__dirname, '..', '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'),
    path.join(process.cwd(), 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'),
  ];
  for (const p of possiblePaths) {
    if (fs.existsSync(p)) return p;
  }
  // Fallback: let sql.js find it via require
  return null;
}

class Database {
  constructor(sqlDb) {
    this.db = sqlDb;
  }

  prepare(sql) {
    const self = this;
    return {
      run(...params) {
        self.db.run(sql, params);
        self._save();
        return { lastInsertRowid: self.db.exec("SELECT last_insert_rowid() as id")[0]?.values[0]?.[0] };
      },
      get(...params) {
        const stmt = self.db.prepare(sql);
        if (params.length > 0) stmt.bind(params);
        if (stmt.step()) {
          const cols = stmt.getColumnNames();
          const vals = stmt.get();
          stmt.free();
          const obj = {};
          cols.forEach((c, i) => obj[c] = vals[i]);
          return obj;
        }
        stmt.free();
        return undefined;
      },
      all(...params) {
        const stmt = self.db.prepare(sql);
        if (params.length > 0) stmt.bind(params);
        const results = [];
        const cols = stmt.getColumnNames();
        while (stmt.step()) {
          const vals = stmt.get();
          const obj = {};
          cols.forEach((c, i) => obj[c] = vals[i]);
          results.push(obj);
        }
        stmt.free();
        return results;
      },
      transaction(fn) {
        self.db.run('BEGIN TRANSACTION');
        try {
          fn();
          self.db.run('COMMIT');
          self._save();
        } catch (e) {
          self.db.run('ROLLBACK');
          throw e;
        }
      },
    };
  }

  exec(sql) {
    const result = this.db.exec(sql);
    this._save();
    return result;
  }

  run(sql, params = []) {
    this.db.run(sql, params);
    this._save();
  }

  _save() {
    const data = this.db.export();
    try {
      const dir = path.dirname(DB_PATH);
      fs.mkdirSync(dir, { recursive: true });
    } catch(e) {}
    fs.writeFileSync(DB_PATH, Buffer.from(data));
  }
}

let db = null;

function getDatabase() {
  return db;
}

async function initializeDatabase() {
  const wasmPath = getWasmPath();
  const initOptions = wasmPath ? { locateFile: () => wasmPath } : {};
  const SQL = await initSqlJs(initOptions);

  let sqlDb;
  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    sqlDb = new SQL.Database(buffer);
  } else {
    sqlDb = new SQL.Database();
  }

  sqlDb.run('PRAGMA foreign_keys = ON');
  db = new Database(sqlDb);

  // Create tables
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL,
    role TEXT CHECK(role IN ('admin','teacher','student','parent')) NOT NULL,
    phone TEXT,
    avatar_url TEXT,
    is_active INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS departments (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, description TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS classes (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, department_id INTEGER REFERENCES departments(id),
    teacher_id INTEGER REFERENCES users(id), description TEXT, schedule TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS class_enrollments (
    id INTEGER PRIMARY KEY AUTOINCREMENT, class_id INTEGER REFERENCES classes(id),
    student_id INTEGER REFERENCES users(id), enrolled_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(class_id, student_id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS virtual_rooms (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, class_id INTEGER REFERENCES classes(id),
    teacher_id INTEGER REFERENCES users(id), room_type TEXT DEFAULT 'class',
    is_active INTEGER DEFAULT 0, started_at DATETIME, ended_at DATETIME,
    recording_url TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS lessons (
    id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, description TEXT,
    class_id INTEGER REFERENCES classes(id), teacher_id INTEGER REFERENCES users(id),
    content_type TEXT, content_url TEXT, duration INTEGER,
    is_published INTEGER DEFAULT 0, created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS attendance (
    id INTEGER PRIMARY KEY AUTOINCREMENT, class_id INTEGER REFERENCES classes(id),
    student_id INTEGER REFERENCES users(id), date DATE NOT NULL,
    status TEXT CHECK(status IN ('present','absent','late','excused')) DEFAULT 'present',
    check_in_time DATETIME, method TEXT DEFAULT 'auto', notes TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS exams (
    id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, description TEXT,
    class_id INTEGER REFERENCES classes(id), teacher_id INTEGER REFERENCES users(id),
    duration_minutes INTEGER, passing_score INTEGER DEFAULT 50, is_active INTEGER DEFAULT 0,
    start_time DATETIME, end_time DATETIME, created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS exam_questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT, exam_id INTEGER REFERENCES exams(id),
    question_text TEXT NOT NULL, question_type TEXT, options TEXT,
    correct_answer TEXT, points INTEGER DEFAULT 1, order_num INTEGER, created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS exam_submissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT, exam_id INTEGER REFERENCES exams(id),
    student_id INTEGER REFERENCES users(id), answers TEXT, score INTEGER,
    is_graded INTEGER DEFAULT 0, started_at DATETIME, submitted_at DATETIME, created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT, sender_id INTEGER REFERENCES users(id),
    receiver_id INTEGER REFERENCES users(id), group_id INTEGER,
    message_type TEXT DEFAULT 'private', content TEXT, file_url TEXT,
    is_read INTEGER DEFAULT 0, created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS chat_groups (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, type TEXT,
    created_by INTEGER REFERENCES users(id), created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS chat_group_members (
    id INTEGER PRIMARY KEY AUTOINCREMENT, group_id INTEGER REFERENCES chat_groups(id),
    user_id INTEGER REFERENCES users(id), joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(group_id, user_id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS assignments (
    id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, description TEXT,
    class_id INTEGER REFERENCES classes(id), teacher_id INTEGER REFERENCES users(id),
    due_date DATETIME, file_url TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS assignment_submissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT, assignment_id INTEGER REFERENCES assignments(id),
    student_id INTEGER REFERENCES users(id), file_url TEXT, grade INTEGER,
    feedback TEXT, submitted_at DATETIME DEFAULT CURRENT_TIMESTAMP, graded_at DATETIME
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER REFERENCES users(id),
    title TEXT NOT NULL, body TEXT, type TEXT, is_read INTEGER DEFAULT 0, created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER REFERENCES users(id),
    amount REAL NOT NULL, type TEXT, status TEXT DEFAULT 'pending',
    payment_method TEXT, transaction_id TEXT, due_date DATE,
    paid_at DATETIME, created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS activity_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER REFERENCES users(id),
    action TEXT NOT NULL, details TEXT, ip_address TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS quran_tracking (
    id INTEGER PRIMARY KEY AUTOINCREMENT, student_id INTEGER REFERENCES users(id),
    surah_name TEXT NOT NULL, ayah_start INTEGER, ayah_end INTEGER,
    juz_number INTEGER, hizb_number INTEGER, status TEXT DEFAULT 'new',
    evaluation TEXT, recitation_score INTEGER, teacher_notes TEXT,
    teacher_id INTEGER REFERENCES users(id), recorded_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS quran_sanad (
    id INTEGER PRIMARY KEY AUTOINCREMENT, student_id INTEGER REFERENCES users(id),
    teacher_id INTEGER REFERENCES users(id), sanad_type TEXT,
    certificate_url TEXT, granted_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // Seed data
  const count = db.prepare("SELECT COUNT(*) as count FROM users").get()?.count || 0;
  if (count === 0) {
    const hash = (pwd) => crypto.createHash('sha256').update(pwd).digest('hex');

    db.prepare("INSERT INTO users (username, email, password_hash, full_name, role, phone) VALUES (?,?,?,?,?,?)")
      .run('admin','admin@azizacademy.com',hash('admin123'),'المدير العام','admin','0500000001');
    db.prepare("INSERT INTO users (username, email, password_hash, full_name, role, phone) VALUES (?,?,?,?,?,?)")
      .run('teacher1','teacher1@azizacademy.com',hash('teacher123'),'أحمد محمد','teacher','0500000002');
    db.prepare("INSERT INTO users (username, email, password_hash, full_name, role, phone) VALUES (?,?,?,?,?,?)")
      .run('student1','student1@azizacademy.com',hash('student123'),'خالد علي','student','0500000003');
    db.prepare("INSERT INTO users (username, email, password_hash, full_name, role, phone) VALUES (?,?,?,?,?,?)")
      .run('student2','student2@azizacademy.com',hash('student123'),'سارة أحمد','student','0500000004');
    db.prepare("INSERT INTO users (username, email, password_hash, full_name, role, phone) VALUES (?,?,?,?,?,?)")
      .run('parent1','parent1@azizacademy.com',hash('teacher123'),'محمد خالد','parent','0500000005');

    db.prepare("INSERT INTO departments (name, description) VALUES (?,?)").run('العلوم الشرعية','قسم العلوم الشرعية والدراسات الإسلامية');
    db.prepare("INSERT INTO departments (name, description) VALUES (?,?)").run('اللغة العربية','قسم اللغة العربية وآدابها');
    db.prepare("INSERT INTO departments (name, description) VALUES (?,?)").run('العلوم العامة','قسم العلوم العامة والرياضيات');
    db.prepare("INSERT INTO departments (name, description) VALUES (?,?)").run('تحفيظ القرآن','قسم تحفيظ القرآن الكريم');

    db.prepare("INSERT INTO classes (name, department_id, teacher_id, description) VALUES (?,?,?,?)")
      .run('الفقه المستوى الأول',1,2,'دراسة أحكام الطهارة والصلاة');
    db.prepare("INSERT INTO classes (name, department_id, teacher_id, description) VALUES (?,?,?,?)")
      .run('النحو المستوى الأول',2,2,'قواعد النحو العربي');
    db.prepare("INSERT INTO classes (name, department_id, teacher_id, description) VALUES (?,?,?,?)")
      .run('حفظ جزء عم',4,2,'برنامج حفظ جزء عم للأطفال');

    db.prepare("INSERT INTO class_enrollments (class_id, student_id) VALUES (?,?)").run(1,3);
    db.prepare("INSERT INTO class_enrollments (class_id, student_id) VALUES (?,?)").run(1,4);
    db.prepare("INSERT INTO class_enrollments (class_id, student_id) VALUES (?,?)").run(2,3);
    db.prepare("INSERT INTO class_enrollments (class_id, student_id) VALUES (?,?)").run(3,3);
    db.prepare("INSERT INTO class_enrollments (class_id, student_id) VALUES (?,?)").run(3,4);

    console.log('Database seeded with initial data');
  }

  db._save();
  console.log('Database initialized at', DB_PATH);
  return db;
}

function closeDatabase() {
  if (db) { db._save(); db.db.close(); db = null; }
}

module.exports = { getDatabase, initializeDatabase, closeDatabase };
