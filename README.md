# دليل نشر تطبيق اللجنة العلمية على Render.com

## المتطلبات
- حساب على GitHub
- حساب على Render.com (مجاني)

## الخطوات

### 1. رفع الملفات على GitHub

1. اذهب إلى GitHub وأنشئ مستودع جديد:
   - اذهب إلى https://github.com/new
   - اكتب اسم المستودع: `usf-scientific-committe`
   - اختر Private أو Public
   - اضغط "Create repository"

2. ارفع الملفات من مجلد `deployment`:
   ```bash
   cd /workspace/deployment
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/usf-scientific-committe.git
   git push -u origin main
   ```

### 2. إنشاء Web Service على Render

1. اذهب إلى https://render.com وسجل الدخول

2. اضغط على "New +" واختر "Web Service"

3. اربط حساب GitHub:
   - اضغط "Connect GitHub"
   - اختر المستودع `usf-scientific-committe`

4. إعداد الخدمة:
   - **Name**: `usf-scientific-committe`
   - **Region**: Frankfurt (أو الأقرب لك)
   - **Branch**: `main`
   - **Root Directory**: (اتركه فارغاً)
   - **Runtime**: Node
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Plan**: Free

5. اضغط "Create Web Service"

6. انتظر حتى يتم البناء والنشر (2-5 دقائق)

### 3. استيراد بيانات القنوات

بعد اكتمال النشر، ستحتاج إلى استيراد بيانات القنوات من ملف Excel:

1. اذهب إلى https://github.com/YOUR_USERNAME/usf-scientific-committe
2. أنشئ ملف جديد `import_channels.js`
3. انسخ المحتوى التالي:

```javascript
const Database = require('better-sqlite3');
const path = require('path');
const XLSX = require('xlsx');

const dbPath = path.join(__dirname, 'data', 'committee.db');
const db = new Database(dbPath);

// Read Excel file
const workbook = XLSX.readFile('روابط_قنوات_اللجنة_العلمية_المركزية.xlsx');
const sheetName = workbook.SheetNames[0];
const worksheet = workbook.Sheets[sheetName];
const data = XLSX.utils.sheet_to_json(worksheet);

// Insert data
const insertChannel = db.prepare(`
    INSERT INTO channel_links (college, level, specialization, channel_url, channel_name)
    VALUES (?, ?, ?, ?, ?)
`);

data.forEach(row => {
    insertChannel.run(
        row['الكلية'],
        row['المستوى'],
        row['التخصص'] || '',
        row['رابط القناة'],
        row['اسم القناة']
    );
});

console.log('تم استيراد ' + data.length + ' قناة بنجاح');
db.close();
```

4. احفظ الملف وارفعه إلى GitHub
5. اذهب إلى Render Dashboard > your service > Shell
6. اكتب الأوامر التالية:
```bash
npm install xlsx
node import_channels.js
```

## بيانات الدخول للوحة التحكم

- **البريد الإلكتروني**: `Wjhb29ytsbvk.wo@gmail.com`
- **كلمة المرور**: `MOHAMMED774665526`

## ملاحظات مهمة

1. **النسخة المجانية**: 
   - الخدمة تنام بعد 15 دقيقة من عدم النشاط
   - قد تأخذ第一次请求 30-60 ثانية للاستيقاظ

2. **قاعدة البيانات**: 
   - مخزنة محلياً في مجلد `data`
   - ستُحتفظ بالبيانات حتى عند إعادة النشر

3. **رفع الملفات**:
   - الملفات المرفوعة تُخزّن في `uploads/pending`
   - عند الموافقة عليها تنتقل إلى `uploads/approved`

## حل المشاكل

### خطأ "Connection refused"
- تأكد من أن Service Status = Active
- تحقق من Logs في Render Dashboard

### خطأ "ENOENT"
- تأكد من إنشاء مجلدات `data` و `uploads` و `uploads/pending` و `uploads/approved`
