const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');
const { logAudit } = require('../utils/auditLogger');

const router = express.Router();

// Dashboard & Analytics (Admin, SuperAdmin)
router.get('/stats', authenticateToken, authorizeRoles('SuperAdmin', 'Admin', 'staff'), async (req, res) => {
  try {
    const [[counts]] = await db.query(`
      SELECT
        COUNT(*) AS total_items,
        SUM(CASE WHEN type = 'lost' THEN 1 ELSE 0 END) AS total_lost,
        SUM(CASE WHEN type = 'found' THEN 1 ELSE 0 END) AS total_found,
        SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) AS open_items,
        SUM(CASE WHEN status = 'pending_claim' THEN 1 ELSE 0 END) AS pending_claim_items,
        SUM(CASE WHEN status = 'claimed' THEN 1 ELSE 0 END) AS claimed_items
      FROM items
    `);

    const [[claimStats]] = await db.query(`
      SELECT
        COUNT(*) AS total_claims,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending_claims
      FROM claims
    `);

    const [[userStats]] = await db.query(`SELECT COUNT(*) AS total_users FROM users`);

    const [byCategory] = await db.query(`
      SELECT c.id, c.name, c.icon, COUNT(i.id) AS count
      FROM categories c
      LEFT JOIN items i ON c.id = i.category_id
      GROUP BY c.id
      ORDER BY count DESC
    `);

    const [monthlyRows] = await db.query(`
      SELECT
        DATE_FORMAT(created_at, '%b') AS month_label,
        YEAR(created_at) AS y,
        MONTH(created_at) AS m,
        SUM(CASE WHEN type = 'found' THEN 1 ELSE 0 END) AS found_count,
        SUM(CASE WHEN type = 'lost' THEN 1 ELSE 0 END) AS lost_count
      FROM items
      GROUP BY y, m, month_label
      ORDER BY y ASC, m ASC
      LIMIT 6
    `);

    const total = Number(counts.total_items) || 0;
    const claimed = Number(counts.claimed_items) || 0;
    const returnRate = total > 0 ? Math.round((claimed / total) * 100) : 0;

    res.json({
      counts,
      claimStats,
      totalUsers: Number(userStats.total_users) || 0,
      returnRate,
      byCategory,
      monthlyRows
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// รายชื่อผู้ใช้งาน (Admin, SuperAdmin)
router.get('/users', authenticateToken, authorizeRoles('SuperAdmin', 'Admin'), async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT id, username, email, full_name, phone, role, is_active, created_at FROM users ORDER BY id ASC'
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// สร้างผู้ใช้งานใหม่
router.post('/users', authenticateToken, authorizeRoles('SuperAdmin', 'Admin'), async (req, res) => {
  try {
    const { username, email, password, full_name, phone, role } = req.body;
    if (!username || !email || !password || !full_name || !role) {
      return res.status(400).json({ message: 'กรุณากรอกข้อมูลให้ครบถ้วน' });
    }

    if (req.user.role === 'Admin' && ['SuperAdmin', 'Admin'].includes(role)) {
      return res.status(403).json({ message: 'Admin สามารถสร้างได้เฉพาะบัญชี staff หรือ customer เท่านั้น' });
    }

    const password_hash = await bcrypt.hash(password, 10);
    const [result] = await db.query(
      'INSERT INTO users (username, email, password_hash, full_name, phone, role) VALUES (?, ?, ?, ?, ?, ?)',
      [username.trim(), email.trim(), password_hash, full_name.trim(), phone || null, role]
    );

    await logAudit(req, req.user.id, 'CREATE_USER', 'users', result.insertId, `สร้างบัญชี ${username} (${role})`);
    res.status(201).json({ message: 'สร้างผู้ใช้งานสำเร็จ', id: result.insertId });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// แก้ไขสิทธิ์ / สถานะผู้ใช้งาน
router.put('/users/:id', authenticateToken, authorizeRoles('SuperAdmin', 'Admin'), async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM users WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ message: 'ไม่พบผู้ใช้งาน' });
    const target = rows[0];

    if (req.user.role === 'Admin' && ['SuperAdmin', 'Admin'].includes(target.role)) {
      return res.status(403).json({ message: 'Admin ไม่สามารถแก้ไขบัญชีระดับ Admin หรือ SuperAdmin ได้' });
    }

    const { full_name, phone, role, is_active, new_password } = req.body;
    const nextRole = req.user.role === 'SuperAdmin' && role ? role : target.role;
    const nextActive = is_active !== undefined ? (is_active ? 1 : 0) : target.is_active;

    if (new_password && new_password.length >= 6) {
      const hash = await bcrypt.hash(new_password, 10);
      await db.query(
        'UPDATE users SET full_name = ?, phone = ?, role = ?, is_active = ?, password_hash = ? WHERE id = ?',
        [full_name || target.full_name, phone !== undefined ? phone : target.phone, nextRole, nextActive, hash, target.id]
      );
    } else {
      await db.query(
        'UPDATE users SET full_name = ?, phone = ?, role = ?, is_active = ? WHERE id = ?',
        [full_name || target.full_name, phone !== undefined ? phone : target.phone, nextRole, nextActive, target.id]
      );
    }

    await logAudit(
      req,
      req.user.id,
      'UPDATE_USER',
      'users',
      target.id,
      `อัปเดตผู้ใช้ ${target.username} (Role: ${nextRole}, Active: ${nextActive})`
    );
    res.json({ message: 'อัปเดตข้อมูลผู้ใช้งานสำเร็จ' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ประวัติการทำงานย้อนหลัง (Audit Logs)
router.get('/audit-logs', authenticateToken, authorizeRoles('SuperAdmin', 'Admin'), async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT l.*, u.username, u.full_name, u.role
      FROM audit_logs l
      LEFT JOIN users u ON l.user_id = u.id
      ORDER BY l.created_at DESC
      LIMIT 20
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;