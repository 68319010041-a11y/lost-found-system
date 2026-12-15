const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { authenticateToken, JWT_SECRET } = require('../middlewares/auth');
const { logAudit } = require('../utils/auditLogger');

const router = express.Router();

// สมัครสมาชิก (รองรับ customer และ staff)
router.post('/register', async (req, res) => {
  try {
    const { username, email, password, full_name, phone, role } = req.body;
    if (!username || !email || !password || !full_name) {
      return res.status(400).json({ message: 'กรุณากรอกข้อมูลที่จำเป็นให้ครบถ้วน' });
    }

    // อนุญาตเฉพาะ customer หรือ staff เท่านั้นในหน้าสมัครปกติ (ป้องกันการส่ง Admin/SuperAdmin)
    const assignedRole = ['customer', 'staff'].includes(role) ? role : 'customer';

    const [exists] = await db.query('SELECT id FROM users WHERE username = ? OR email = ?', [username.trim(), email.trim()]);
    if (exists.length) {
      return res.status(400).json({ message: 'ชื่อผู้ใช้หรืออีเมลนี้ถูกใช้งานแล้ว' });
    }

    const password_hash = await bcrypt.hash(password, 10);
    const [result] = await db.query(
      'INSERT INTO users (username, email, password_hash, full_name, phone, role) VALUES (?, ?, ?, ?, ?, ?)',
      [username.trim(), email.trim(), password_hash, full_name.trim(), phone || null, assignedRole]
    );

    await logAudit(req, result.insertId, 'REGISTER', 'users', result.insertId, `สมัครสมาชิกใหม่ (${assignedRole}): ${username}`);
    res.status(201).json({ message: 'สมัครสมาชิกสำเร็จ กรุณาเข้าสู่ระบบ' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// สมัครสมาชิกเฉพาะผู้ดูแลระบบ (Admin Only - ต้องใช้ Invite Code)
router.post('/register-admin', async (req, res) => {
  try {
    const { username, email, password, full_name, phone, invite_code } = req.body;
    if (!username || !email || !password || !full_name || !invite_code) {
      return res.status(400).json({ message: 'กรุณากรอกข้อมูลและรหัสยืนยันสิทธิ์ให้ครบถ้วน' });
    }

    const validCode = process.env.ADMIN_INVITE_CODE || 'ADMIN2026';
    if (invite_code.trim() !== validCode) {
      return res.status(403).json({ message: 'รหัสยืนยันสิทธิ์ผู้ดูแลระบบ (Admin Invite Code) ไม่ถูกต้อง' });
    }

    const [exists] = await db.query('SELECT id FROM users WHERE username = ? OR email = ?', [username.trim(), email.trim()]);
    if (exists.length) {
      return res.status(400).json({ message: 'ชื่อผู้ใช้หรืออีเมลนี้ถูกใช้งานแล้ว' });
    }

    const password_hash = await bcrypt.hash(password, 10);
    const [result] = await db.query(
      'INSERT INTO users (username, email, password_hash, full_name, phone, role) VALUES (?, ?, ?, ?, ?, ?)',
      [username.trim(), email.trim(), password_hash, full_name.trim(), phone || null, 'Admin']
    );

    await logAudit(req, result.insertId, 'REGISTER_ADMIN', 'users', result.insertId, `ลงทะเบียนบัญชี Admin ใหม่: ${username}`);
    res.status(201).json({ message: 'ลงทะเบียนบัญชีผู้ดูแลระบบ (Admin) สำเร็จ กรุณาเข้าสู่ระบบ' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ message: 'กรุณากรอกชื่อผู้ใช้และรหัสผ่าน' });
    }

    const [rows] = await db.query(
      'SELECT * FROM users WHERE username = ? OR email = ? LIMIT 1',
      [username.trim(), username.trim()]
    );
    if (!rows.length) {
      return res.status(401).json({ message: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });
    }

    const user = rows[0];
    if (!user.is_active) {
      return res.status(403).json({ message: 'บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ' });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ message: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });
    }

    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role },
      JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '1d' }
    );

    await logAudit(req, user.id, 'LOGIN', 'users', user.id, `เข้าสู่ระบบ (${user.role})`);

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        full_name: user.full_name,
        phone: user.phone,
        role: user.role
      }
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.get('/me', authenticateToken, (req, res) => {
  res.json({ user: req.user });
});

// แก้ไขข้อมูลบัญชีส่วนตัว
router.put('/profile', authenticateToken, async (req, res) => {
  try {
    const { full_name, email, phone, current_password, new_password } = req.body;
    if (!full_name || !email) {
      return res.status(400).json({ message: 'กรุณาระบุชื่อ-นามสกุล และอีเมลให้ครบถ้วน' });
    }

    const [userRows] = await db.query('SELECT * FROM users WHERE id = ?', [req.user.id]);
    if (!userRows.length) return res.status(404).json({ message: 'ไม่พบข้อมูลผู้ใช้งาน' });
    const currentUser = userRows[0];

    const trimmedEmail = email.trim();
    if (trimmedEmail !== currentUser.email) {
      const [emailDup] = await db.query('SELECT id FROM users WHERE email = ? AND id != ?', [trimmedEmail, req.user.id]);
      if (emailDup.length) {
        return res.status(400).json({ message: 'อีเมลนี้ถูกใช้งานโดยบัญชีอื่นแล้ว' });
      }
    }

    if (new_password) {
      if (new_password.length < 6) {
        return res.status(400).json({ message: 'รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 6 ตัวอักษร' });
      }
      if (!current_password) {
        return res.status(400).json({ message: 'กรุณากรอกรหัสผ่านเดิมเพื่อยืนยันการเปลี่ยนรหัสผ่าน' });
      }
      const isOldMatch = await bcrypt.compare(current_password, currentUser.password_hash);
      if (!isOldMatch) {
        return res.status(400).json({ message: 'รหัสผ่านเดิมไม่ถูกต้อง' });
      }

      const hash = await bcrypt.hash(new_password, 10);
      await db.query(
        'UPDATE users SET full_name = ?, email = ?, phone = ?, password_hash = ? WHERE id = ?',
        [full_name.trim(), trimmedEmail, phone ? phone.trim() : null, hash, req.user.id]
      );
      await logAudit(req, req.user.id, 'UPDATE_PROFILE_PASSWORD', 'users', req.user.id, 'แก้ไขข้อมูลส่วนตัวและเปลี่ยนรหัสผ่าน');
    } else {
      await db.query(
        'UPDATE users SET full_name = ?, email = ?, phone = ? WHERE id = ?',
        [full_name.trim(), trimmedEmail, phone ? phone.trim() : null, req.user.id]
      );
      await logAudit(req, req.user.id, 'UPDATE_PROFILE', 'users', req.user.id, 'แก้ไขข้อมูลส่วนตัว');
    }

    const [updated] = await db.query(
      'SELECT id, username, email, full_name, phone, role, created_at FROM users WHERE id = ?',
      [req.user.id]
    );
    res.json({ message: 'บันทึกการแก้ไขข้อมูลบัญชีเรียบร้อยแล้ว', user: updated[0] });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
