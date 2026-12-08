const express = require('express');
const cors = require('cors');
const path = require('path');
const bcrypt = require('bcryptjs');
const db = require('./config/db');

const authRoutes = require('./routes/auth');
const categoryRoutes = require('./routes/categories');
const itemRoutes = require('./routes/items');
const claimRoutes = require('./routes/claims');
const adminRoutes = require('./routes/admin');

const app = express();
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

async function ensureSchemaAndSeed(retries = 15) {
  while (retries > 0) {
    try {
      await db.query('SELECT 1');

      const alterQueries = [
        "ALTER TABLE items ADD COLUMN secret_details TEXT NULL AFTER description",
        "ALTER TABLE items ADD COLUMN handover_to_name VARCHAR(150) NULL AFTER handled_by",
        "ALTER TABLE items ADD COLUMN handover_note TEXT NULL AFTER handover_to_name",
        "ALTER TABLE items ADD COLUMN handover_at DATETIME NULL AFTER handover_note"
      ];
      for (const q of alterQueries) {
        try { await db.query(q); } catch (e) {}
      }

      const [rows] = await db.query('SELECT COUNT(*) AS count FROM users');
      if (rows[0].count === 0) {
        const hash = await bcrypt.hash('123456', 10);
        const users = [
          ['superadmin', 'superadmin@lostfound.local', hash, 'ผู้ดูแลระบบสูงสุด', '0800000001', 'SuperAdmin'],
          ['admin', 'admin@lostfound.local', hash, 'ผู้จัดการระบบ', '0800000002', 'Admin'],
          ['staff01', 'staff01@lostfound.local', hash, 'เจ้าหน้าที่จุดบริการ 1', '0800000003', 'staff'],
          ['customer01', 'customer01@lostfound.local', hash, 'สมชาย ใจดี', '0812345678', 'customer']
        ];
        await db.query(
          'INSERT INTO users (username, email, password_hash, full_name, phone, role) VALUES ?',
          [users]
        );
        console.log('Seeded 4 default role accounts (Password: 123456)');
      }
      console.log('Database connected and schema verified!');
      return;
    } catch (err) {
      retries--;
      console.log(`Waiting for MySQL... (${retries} retries left)`);
      await new Promise((res) => setTimeout(res, 3000));
    }
  }
  console.error('Could not connect to MySQL after multiple retries.');
}

app.get('/api/health', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT 1 AS ok');
    res.json({ status: 'ok', database: rows[0].ok === 1 ? 'connected' : 'error' });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/items', itemRoutes);
app.use('/api/claims', claimRoutes);
app.use('/api/admin', adminRoutes);

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ message: err.message || 'เกิดข้อผิดพลาดภายในเซิร์ฟเวอร์' });
});

const PORT = process.env.PORT || 5050;
app.listen(PORT, async () => {
  console.log(`Backend running on port ${PORT}`);
  await ensureSchemaAndSeed();
});