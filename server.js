const express = require('express');
const path = require('path');
const fs = require('fs');
const session = require('express-session');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const XLSX = require('xlsx');
const db = require('./database');

// Create necessary directories
const dirs = ['data', 'uploads', 'uploads/pending', 'uploads/approved'];
dirs.forEach(dir => {
    const fullPath = path.join(__dirname, dir);
    if (!fs.existsSync(fullPath)) {
        fs.mkdirSync(fullPath, { recursive: true });
    }
});

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
    secret: 'committee-secret-key-2024',
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 24 * 60 * 60 * 1000 }
}));

// File upload configuration
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, path.join(__dirname, 'uploads', 'pending'));
    },
    filename: (req, file, cb) => {
        const uniqueName = Date.now() + '-' + file.originalname;
        cb(null, uniqueName);
    }
});

const upload = multer({
    storage,
    limits: { fileSize: 50 * 1024 * 1024 } // 50MB limit
});

// Serve main HTML
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ============ PUBLIC API ENDPOINTS ============

// Get all colleges
app.get('/api/colleges', (req, res) => {
    const colleges = [
        { id: 1, name: 'كلية الطب البشري', icon: 'medicine' },
        { id: 2, name: 'كلية طب الأسنان', icon: 'dentist' },
        { id: 3, name: 'كلية الصيدلة السريرية', icon: 'pharmacy' },
        { id: 4, name: 'كلية العلوم الطبية والتطبيقية', icon: 'science' },
        { id: 5, name: 'كلية الهندسة والحاسوب', icon: 'engineering' },
        { id: 6, name: 'كلية التمريض العالي', icon: 'nursing' },
        { id: 7, name: 'كلية المختبرات الطبية', icon: 'lab' },
        { id: 8, name: 'كلية الإدارة الطبية', icon: 'admin' },
        { id: 9, name: 'عمادة البيئة وخدمة المجتمع', icon: 'environment' }
    ];
    res.json(colleges);
});

// Get levels
app.get('/api/levels', (req, res) => {
    const levels = [
        { id: 1, name: 'المستوى الأول' },
        { id: 2, name: 'المستوى الثاني' },
        { id: 3, name: 'المستوى الثالث' },
        { id: 4, name: 'المستوى الرابع' },
        { id: 5, name: 'المستوى الخامس' }
    ];
    res.json(levels);
});

// Get semesters
app.get('/api/semesters', (req, res) => {
    res.json([
        { id: 1, name: 'الترم الأول' },
        { id: 2, name: 'الترم الثاني' }
    ]);
});

// Get channel links by college
app.get('/api/channels/:college', (req, res) => {
    try {
        const { college } = req.params;
        const channels = db.prepare(`
            SELECT * FROM channel_links 
            WHERE college = ? 
            ORDER BY level
        `).all(college);
        res.json(channels);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Register new member
app.post('/api/register', (req, res) => {
    try {
        const { full_name, college, level, gender, phone, role, notes } = req.body;
        
        // Check if member already exists
        const existing = db.prepare('SELECT * FROM members WHERE full_name = ?').get(full_name);
        if (existing) {
            return res.status(400).json({ 
                error: 'already_registered',
                message: 'لقد قمت بالتسجيل في اللجنة العلمية سابقاً'
            });
        }
        
        // Insert new member
        const result = db.prepare(`
            INSERT INTO members (full_name, college, level, gender, phone, role, notes)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(full_name, college, level, gender, phone || '', role || '', notes || '');
        
        res.json({
            success: true,
            message: `أهلاً ${full_name} في اللجنة العلمية`,
            data: { id: result.lastInsertRowid }
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get committee members (public view)
app.get('/api/members', (req, res) => {
    try {
        const { college } = req.query;
        let query = 'SELECT * FROM members';
        let params = [];
        
        if (college) {
            query += ' WHERE college = ?';
            params.push(college);
        }
        
        query += ' ORDER BY college, level';
        const members = db.prepare(query).all(...params);
        
        // Filter phone for female members (hide)
        const filteredMembers = members.map(m => ({
            ...m,
            phone: m.gender === 'أنثى' ? '' : m.phone
        }));
        
        res.json(filteredMembers);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Submit contact form
app.post('/api/contact', (req, res) => {
    try {
        const { full_name, college, level, specialization, phone, message } = req.body;
        
        const result = db.prepare(`
            INSERT INTO contacts (full_name, college, level, specialization, phone, message)
            VALUES (?, ?, ?, ?, ?, ?)
        `).run(full_name, college, level, specialization || '', phone || '', message);
        
        res.json({
            success: true,
            message: 'تم إرسال رسالتك بنجاح'
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get library files
app.get('/api/library', (req, res) => {
    try {
        const { college, level, semester, subject } = req.query;
        
        let query = 'SELECT * FROM uploads WHERE status = "approved"';
        let params = [];
        
        if (college) {
            query += ' AND college = ?';
            params.push(college);
        }
        if (level) {
            query += ' AND level = ?';
            params.push(level);
        }
        if (semester) {
            query += ' AND semester = ?';
            params.push(semester);
        }
        if (subject) {
            query += ' AND subject LIKE ?';
            params.push(`%${subject}%`);
        }
        
        query += ' ORDER BY uploaded_at DESC';
        const files = db.prepare(query).all(...params);
        
        res.json(files);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Upload file to library
app.post('/api/upload', upload.single('file'), (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'لم يتم رفع أي ملف' });
        }
        
        const { college, level, semester, subject, doctor_name, file_type, specialization, student_name } = req.body;
        
        const result = db.prepare(`
            INSERT INTO uploads (college, level, semester, subject, doctor_name, file_type, specialization, student_name, file_path, original_name, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')
        `).run(
            college, level, semester, subject, 
            doctor_name, file_type, specialization || '', 
            student_name || '', req.file.filename, req.file.originalname
        );
        
        res.json({
            success: true,
            message: 'شكراً لك على مشاركتك لرفع المحتوى العلمي، جعلك الله من طلبة العلم والمعرفة'
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Download file
app.get('/api/download/:filename', (req, res) => {
    const { filename } = req.params;
    const filePath = path.join(__dirname, 'uploads', 'approved', filename);
    res.download(filePath);
});

// ============ ADMIN API ENDPOINTS ============

// Admin login
app.post('/api/admin/login', (req, res) => {
    try {
        const { email, password } = req.body;
        
        const admin = db.prepare('SELECT * FROM admins WHERE email = ?').get(email);
        if (!admin || !bcrypt.compareSync(password, admin.password_hash)) {
            return res.status(401).json({ error: 'بيانات الدخول غير صحيحة' });
        }
        
        req.session.adminId = admin.id;
        req.session.adminEmail = admin.email;
        req.session.adminCollege = admin.assigned_college;
        
        res.json({
            success: true,
            admin: {
                id: admin.id,
                full_name: admin.full_name,
                email: admin.email,
                assigned_college: admin.assigned_college
            }
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Admin logout
app.post('/api/admin/logout', (req, res) => {
    req.session.destroy();
    res.json({ success: true });
});

// Check admin session
app.get('/api/admin/check', (req, res) => {
    if (req.session.adminId) {
        const admin = db.prepare('SELECT * FROM admins WHERE id = ?').get(req.session.adminId);
        res.json({
            authenticated: true,
            admin: {
                id: admin.id,
                full_name: admin.full_name,
                email: admin.email,
                assigned_college: admin.assigned_college
            }
        });
    } else {
        res.json({ authenticated: false });
    }
});

// Get all members (admin only)
app.get('/api/admin/members', (req, res) => {
    if (!req.session.adminId) {
        return res.status(401).json({ error: 'غير مصرح' });
    }
    
    try {
        const members = db.prepare('SELECT * FROM members ORDER BY college, level, full_name').all();
        res.json(members);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Delete member (admin only)
app.delete('/api/admin/members/:id', (req, res) => {
    if (!req.session.adminId) {
        return res.status(401).json({ error: 'غير مصرح' });
    }
    
    try {
        db.prepare('DELETE FROM members WHERE id = ?').run(req.params.id);
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get pending uploads (admin only)
app.get('/api/admin/uploads/pending', (req, res) => {
    if (!req.session.adminId) {
        return res.status(401).json({ error: 'غير مصرح' });
    }
    
    try {
        const uploads = db.prepare(`
            SELECT * FROM uploads WHERE status = 'pending' ORDER BY uploaded_at DESC
        `).all();
        res.json(uploads);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get all uploads (admin only)
app.get('/api/admin/uploads/all', (req, res) => {
    if (!req.session.adminId) {
        return res.status(401).json({ error: 'غير مصرح' });
    }
    
    try {
        const uploads = db.prepare('SELECT * FROM uploads ORDER BY uploaded_at DESC').all();
        res.json(uploads);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Approve upload (admin only)
app.put('/api/admin/uploads/:id/approve', (req, res) => {
    if (!req.session.adminId) {
        return res.status(401).json({ error: 'غير مصرح' });
    }
    
    try {
        const upload = db.prepare('SELECT * FROM uploads WHERE id = ?').get(req.params.id);
        if (upload) {
            // Move file from pending to approved
            const fs = require('fs');
            const oldPath = path.join(__dirname, 'uploads', 'pending', upload.file_path);
            const newPath = path.join(__dirname, 'uploads', 'approved', upload.file_path);
            
            if (fs.existsSync(oldPath)) {
                fs.renameSync(oldPath, newPath);
            }
            
            db.prepare('UPDATE uploads SET status = "approved" WHERE id = ?').run(req.params.id);
        }
        
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Reject upload (admin only)
app.put('/api/admin/uploads/:id/reject', (req, res) => {
    if (!req.session.adminId) {
        return res.status(401).json({ error: 'غير مصرح' });
    }
    
    try {
        const upload = db.prepare('SELECT * FROM uploads WHERE id = ?').get(req.params.id);
        if (upload) {
            // Delete file
            const fs = require('fs');
            const filePath = path.join(__dirname, 'uploads', 'pending', upload.file_path);
            
            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
            }
            
            db.prepare('DELETE FROM uploads WHERE id = ?').run(req.params.id);
        }
        
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Export members to Excel
app.get('/api/admin/export/members', (req, res) => {
    if (!req.session.adminId) {
        return res.status(401).json({ error: 'غير مصرح' });
    }
    
    try {
        const members = db.prepare('SELECT * FROM members ORDER BY college, level, full_name').all();
        
        const data = members.map((m, i) => ({
            'الرقم': i + 1,
            'الاسم الرباعي': m.full_name,
            'الكلية': m.college,
            'المستوى': m.level,
            'الجنس': m.gender,
            'رقم الهاتف': m.gender === 'أنثى' ? '' : m.phone,
            'العمل الحالي': m.role,
            'ملاحظات': m.notes,
            'تاريخ التسجيل': m.created_at
        }));
        
        const ws = XLSX.utils.json_to_sheet(data);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'الأعضاء');
        
        const fileName = `members_${Date.now()}.xlsx`;
        const filePath = path.join(__dirname, 'data', fileName);
        XLSX.writeFile(wb, filePath);
        
        res.download(filePath);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Export uploads to Excel
app.get('/api/admin/export/uploads', (req, res) => {
    if (!req.session.adminId) {
        return res.status(401).json({ error: 'غير مصرح' });
    }
    
    try {
        const uploads = db.prepare('SELECT * FROM uploads ORDER BY college, level, subject').all();
        
        const data = uploads.map((u, i) => ({
            'الرقم': i + 1,
            'الكلية': u.college,
            'المستوى': u.level,
            'الترم': u.semester,
            'أسم المادة': u.subject,
            'أسم الدكتور': u.doctor_name,
            'نوع الملف': u.file_type,
            'التخصص': u.specialization,
            'أسم الطالب': u.student_name,
            'الحالة': u.status === 'approved' ? 'تم القبول' : u.status === 'pending' ? 'قيد المراجعة' : 'تم الرفض',
            'تاريخ الرفع': u.uploaded_at
        }));
        
        const ws = XLSX.utils.json_to_sheet(data);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'المحتويات');
        
        const fileName = `uploads_${Date.now()}.xlsx`;
        const filePath = path.join(__dirname, 'data', fileName);
        XLSX.writeFile(wb, filePath);
        
        res.download(filePath);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Add new admin (super admin only)
app.post('/api/admin/admins', (req, res) => {
    if (!req.session.adminId) {
        return res.status(401).json({ error: 'غير مصرح' });
    }
    
    try {
        const { full_name, email, password, assigned_college } = req.body;
        
        const hashedPassword = bcrypt.hashSync(password, 10);
        
        db.prepare(`
            INSERT INTO admins (full_name, email, password_hash, assigned_college)
            VALUES (?, ?, ?, ?)
        `).run(full_name, email, hashedPassword, assigned_college || null);
        
        res.json({ success: true, message: 'تم إضافة المشرف بنجاح' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get all admins (super admin only)
app.get('/api/admin/admins', (req, res) => {
    if (!req.session.adminId) {
        return res.status(401).json({ error: 'غير مصرح' });
    }
    
    try {
        const admins = db.prepare('SELECT id, full_name, email, assigned_college, created_at FROM admins ORDER BY full_name').all();
        res.json(admins);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Delete admin
app.delete('/api/admin/admins/:id', (req, res) => {
    if (!req.session.adminId) {
        return res.status(401).json({ error: 'غير مصرح' });
    }
    
    try {
        // Prevent deleting main admin
        const admin = db.prepare('SELECT * FROM admins WHERE id = ?').get(req.params.id);
        if (admin && admin.email === 'Wjhb29ytsbvk.wo@gmail.com') {
            return res.status(400).json({ error: 'لا يمكن حذف المشرف الرئيسي' });
        }
        
        db.prepare('DELETE FROM admins WHERE id = ?').run(req.params.id);
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Update channel links (admin only)
app.put('/api/admin/channels/:id', (req, res) => {
    if (!req.session.adminId) {
        return res.status(401).json({ error: 'غير مصرح' });
    }
    
    try {
        const { channel_url, channel_name } = req.body;
        db.prepare('UPDATE channel_links SET channel_url = ?, channel_name = ? WHERE id = ?')
            .run(channel_url, channel_name, req.params.id);
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get all channel links (admin only)
app.get('/api/admin/channels', (req, res) => {
    if (!req.session.adminId) {
        return res.status(401).json({ error: 'غير مصرح' });
    }
    
    try {
        const channels = db.prepare('SELECT * FROM channel_links ORDER BY college, level').all();
        res.json(channels);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Download pending file
app.get('/api/admin/download-pending/:filename', (req, res) => {
    if (!req.session.adminId) {
        return res.status(401).json({ error: 'غير مصرح' });
    }
    
    const { filename } = req.params;
    const filePath = path.join(__dirname, 'uploads', 'pending', filename);
    res.download(filePath);
});

// Start server
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
