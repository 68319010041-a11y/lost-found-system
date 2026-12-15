const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');
const { logAudit } = require('../utils/auditLogger');

const router = express.Router();

// Dashboard & Analytics (Admin, SuperAdmin, staff)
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

    if (req.user.role === 'Admin' && role === 'SuperAdmin') {
      return res.status(403).json({ message: 'Admin ไม่สามารถสร้างบัญชีระดับ SuperAdmin ได้' });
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

// แก้ไขข้อมูล / สิทธิ์ / สถานะผู้ใช้งาน
router.put('/users/:id', authenticateToken, authorizeRoles('SuperAdmin', 'Admin'), async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM users WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ message: 'ไม่พบผู้ใช้งาน' });
    const target = rows[0];

    // ป้องกัน Admin ทั่วไปแก้ไขบัญชี SuperAdmin
    if (req.user.role === 'Admin' && target.role === 'SuperAdmin') {
      return res.status(403).json({ message: 'Admin ไม่สามารถแก้ไขบัญชีระดับ SuperAdmin ได้' });
    }

    const { username, email, full_name, phone, role, is_active, new_password } = req.body;

    // ตรวจสอบ Username หรือ Email ซ้ำกับบัญชีอื่น
    const nextUsername = username ? username.trim() : target.username;
    const nextEmail = email ? email.trim() : target.email;

    if (nextUsername !== target.username || nextEmail !== target.email) {
      const [dup] = await db.query(
        'SELECT id FROM users WHERE (username = ? OR email = ?) AND id != ?',
        [nextUsername, nextEmail, target.id]
      );
      if (dup.length) {
        return res.status(400).json({ message: 'ชื่อผู้ใช้หรืออีเมลนี้ถูกใช้งานโดยบัญชีอื่นแล้ว' });
      }
    }

    // กำหนดสิทธิ์ใหม่ (Admin สามารถตั้งสิทธิ์ได้สูงสุดถึง Admin)
    let nextRole = target.role;
    if (role) {
      if (req.user.role === 'SuperAdmin') {
        nextRole = role;
      } else if (req.user.role === 'Admin' && role !== 'SuperAdmin') {
        nextRole = role;
      }
    }

    const nextActive = is_active !== undefined ? (is_active ? 1 : 0) : target.is_active;
    const nextFullName = full_name ? full_name.trim() : target.full_name;
    const nextPhone = phone !== undefined ? (phone ? phone.trim() : null) : target.phone;

    if (new_password) {
      if (new_password.length < 6) {
        return res.status(400).json({ message: 'รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร' });
      }
      const hash = await bcrypt.hash(new_password, 10);
      await db.query(
        'UPDATE users SET username = ?, email = ?, full_name = ?, phone = ?, role = ?, is_active = ?, password_hash = ? WHERE id = ?',
        [nextUsername, nextEmail, nextFullName, nextPhone, nextRole, nextActive, hash, target.id]
      );
    } else {
      await db.query(
        'UPDATE users SET username = ?, email = ?, full_name = ?, phone = ?, role = ?, is_active = ? WHERE id = ?',
        [nextUsername, nextEmail, nextFullName, nextPhone, nextRole, nextActive, target.id]
      );
    }

    await logAudit(
      req,
      req.user.id,
      'UPDATE_USER',
      'users',
      target.id,
      `อัปเดตผู้ใช้ ${nextUsername} (Role: ${nextRole}, Active: ${nextActive})`
    );
    res.json({ message: 'อัปเดตข้อมูลผู้ใช้งานสำเร็จ' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ลบบัญชีผู้ใช้งาน
router.delete('/users/:id', authenticateToken, authorizeRoles('SuperAdmin', 'Admin'), async (req, res) => {
  try {
    if (Number(req.params.id) === Number(req.user.id)) {
      return res.status(400).json({ message: 'ไม่สามารถลบบัญชีของตัวเองที่กำลังใช้งานอยู่ได้' });
    }

    const [rows] = await db.query('SELECT * FROM users WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ message: 'ไม่พบผู้ใช้งาน' });
    const target = rows[0];

    if (req.user.role === 'Admin' && target.role === 'SuperAdmin') {
      return res.status(403).json({ message: 'Admin ไม่สามารถลบบัญชีระดับ SuperAdmin ได้' });
    }

    await db.query('DELETE FROM users WHERE id = ?', [target.id]);
    await logAudit(req, req.user.id, 'DELETE_USER', 'users', target.id, `ลบบัญชีผู้ใช้ ${target.username} (${target.role})`);
    res.json({ message: `ลบบัญชี ${target.username} เรียบร้อยแล้ว` });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(400).json({ message: 'ไม่สามารถลบบัญชีนี้ได้เนื่องจากมีประวัติรายการของหายหรือคำร้องผูกอยู่ (แนะนำให้ใช้ปุ่มระงับบัญชีแทน)' });
    }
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
