const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'aziz_academy.db');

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
        return { lastInsertRowid: self.db.exec("SELECT last_insert_rowid() as id")[0]?.values[0][0] };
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
    return { lastInsertRowid: this.db.exec("SELECT last_insert_rowid() as id")[0]?.values?.[0]?.[0] };
  }

  _save() {
    const data = this.db.export();
    fs.writeFileSync(DB_PATH, Buffer.from(data));
  }
}

let db = null;

function getDatabase() {
  return db;
}

async function initializeDatabase() {
  const SQL = await initSqlJs();

  let sqlDb;
  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    sqlDb = new SQL.Database(buffer);
  } else {
    sqlDb = new SQL.Database();
  }

  sqlDb.run('PRAGMA foreign_keys = ON');
  db = new Database(sqlDb);

  const schemaPath = path.join(__dirname, 'schema.sql');
  const schema = fs.readFileSync(schemaPath, 'utf-8');

  const statements = schema.split(';').filter(s => s.trim().length > 0);
  for (const stmt of statements) {
    try {
      db.run(stmt.trim() + ';');
    } catch (e) {
      // Ignore errors for existing objects
    }
  }

  const users = db.prepare("SELECT COUNT(*) as count FROM users").get();
  if (!users || users.count === 0) {
    seedData(db);
  }

  db._save();
  return db;
}

function seedData(db) {
  const hash = (pwd) => crypto.createHash('sha256').update(pwd).digest('hex');

  db.prepare("INSERT INTO users (username, email, password_hash, full_name, role, phone) VALUES (?, ?, ?, ?, ?, ?)")
    .run('admin', 'admin@azizacademy.com', hash('admin123'), 'المدير العام', 'admin', '0500000001');
  db.prepare("INSERT INTO users (username, email, password_hash, full_name, role, phone) VALUES (?, ?, ?, ?, ?, ?)")
    .run('teacher1', 'teacher1@azizacademy.com', hash('teacher123'), 'أحمد محمد', 'teacher', '0500000002');
  db.prepare("INSERT INTO users (username, email, password_hash, full_name, role, phone) VALUES (?, ?, ?, ?, ?, ?)")
    .run('student1', 'student1@azizacademy.com', hash('student123'), 'خالد علي', 'student', '0500000003');
  db.prepare("INSERT INTO users (username, email, password_hash, full_name, role, phone) VALUES (?, ?, ?, ?, ?, ?)")
    .run('student2', 'student2@azizacademy.com', hash('student123'), 'سارة أحمد', 'student', '0500000004');
  db.prepare("INSERT INTO users (username, email, password_hash, full_name, role, phone) VALUES (?, ?, ?, ?, ?, ?)")
    .run('parent1', 'parent1@azizacademy.com', hash('teacher123'), 'محمد خالد', 'parent', '0500000005');

  db.prepare("INSERT INTO departments (name, description) VALUES (?, ?)").run('العلوم الشرعية', 'قسم العلوم الشرعية والدراسات الإسلامية');
  db.prepare("INSERT INTO departments (name, description) VALUES (?, ?)").run('اللغة العربية', 'قسم اللغة العربية وآدابها');
  db.prepare("INSERT INTO departments (name, description) VALUES (?, ?)").run('العلوم العامة', 'قسم العلوم العامة والرياضيات');
  db.prepare("INSERT INTO departments (name, description) VALUES (?, ?)").run('تحفيظ القرآن', 'قسم تحفيظ القرآن الكريم');

  db.prepare("INSERT INTO classes (name, department_id, teacher_id, description) VALUES (?, ?, ?, ?)")
    .run('الفقه المستوى الأول', 1, 2, 'دراسة أحكام الطهارة والصلاة');
  db.prepare("INSERT INTO classes (name, department_id, teacher_id, description) VALUES (?, ?, ?, ?)")
    .run('النحو المستوى الأول', 2, 2, 'قواعد النحو العربي');
  db.prepare("INSERT INTO classes (name, department_id, teacher_id, description) VALUES (?, ?, ?, ?)")
    .run('حفظ جزء عم', 4, 2, 'برنامج حفظ جزء عم للأطفال');

  db.prepare("INSERT INTO class_enrollments (class_id, student_id) VALUES (?, ?)").run(1, 3);
  db.prepare("INSERT INTO class_enrollments (class_id, student_id) VALUES (?, ?)").run(1, 4);
  db.prepare("INSERT INTO class_enrollments (class_id, student_id) VALUES (?, ?)").run(2, 3);
  db.prepare("INSERT INTO class_enrollments (class_id, student_id) VALUES (?, ?)").run(3, 3);
  db.prepare("INSERT INTO class_enrollments (class_id, student_id) VALUES (?, ?)").run(3, 4);

  console.log('Database seeded with initial data');
}

function closeDatabase() {
  if (db) {
    db._save();
    db.db.close();
    db = null;
  }
}

module.exports = { getDatabase, initializeDatabase, closeDatabase };
