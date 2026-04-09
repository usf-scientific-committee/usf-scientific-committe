const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');

// Ensure data directory exists
const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'committee.db');
const db = new Database(dbPath);

// Enable foreign keys
db.pragma('journal_mode = WAL');

// Create tables
db.exec(`
    -- Members table for committee registration
    CREATE TABLE IF NOT EXISTS members (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        full_name TEXT NOT NULL,
        college TEXT NOT NULL,
        level TEXT NOT NULL,
        gender TEXT NOT NULL,
        phone TEXT,
        role TEXT,
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(full_name)
    );

    -- Uploads table for library files
    CREATE TABLE IF NOT EXISTS uploads (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        college TEXT NOT NULL,
        level TEXT NOT NULL,
        semester TEXT,
        subject TEXT NOT NULL,
        doctor_name TEXT NOT NULL,
        file_type TEXT NOT NULL,
        specialization TEXT,
        student_name TEXT,
        file_path TEXT NOT NULL,
        original_name TEXT,
        status TEXT DEFAULT 'pending',
        uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Contacts table for messages
    CREATE TABLE IF NOT EXISTS contacts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        full_name TEXT NOT NULL,
        college TEXT NOT NULL,
        level TEXT NOT NULL,
        specialization TEXT,
        phone TEXT,
        message TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Admins table
    CREATE TABLE IF NOT EXISTS admins (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        full_name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        assigned_college TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Channel links table
    CREATE TABLE IF NOT EXISTS channel_links (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        college TEXT NOT NULL,
        level TEXT NOT NULL,
        specialization TEXT,
        channel_url TEXT NOT NULL,
        channel_name TEXT NOT NULL
    );
`);

// Initialize main admin if not exists
const mainAdmin = db.prepare('SELECT * FROM admins WHERE email = ?').get('Wjhb29ytsbvk.wo@gmail.com');
if (!mainAdmin) {
    const hashedPassword = bcrypt.hashSync('MOHAMMED774665526', 10);
    db.prepare(`
        INSERT INTO admins (full_name, email, password_hash, assigned_college)
        VALUES (?, ?, ?, ?)
    `).run('المشرف العام', 'Wjhb29ytsbvk.wo@gmail.com', hashedPassword, null);
}

// Initialize channel links for each college
const colleges = [
    'كلية الطب البشري',
    'كلية طب الأسنان',
    'كلية الصيدلة السريرية',
    'كلية العلوم الطبية والتطبيقية',
    'كلية الهندسة والحاسوب',
    'كلية التمريض العالي',
    'كلية المختبرات الطبية',
    'كلية الإدارة الطبية',
    'عمادة البيئة وخدمة المجتمع'
];

const channelLinks = db.prepare('SELECT COUNT(*) as count FROM channel_links').get().count;
if (channelLinks === 0) {
    const insertChannel = db.prepare(`
        INSERT INTO channel_links (college, level, channel_url, channel_name)
        VALUES (?, ?, ?, ?)
    `);
    
    colleges.forEach(college => {
        for (let level = 1; level <= 5; level++) {
            insertChannel.run(
                college,
                `المستوى ${level}`,
                `https://t.me/${college.replace(/\s/g, '_')}_level${level}`,
                `قناة ${college} - ${level}`
            );
        }
    });
}

module.exports = db;
