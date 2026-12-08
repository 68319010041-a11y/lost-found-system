const express = require('express');
const db = require('../config/db');
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');
const { logAudit } = require('../utils/auditLogger');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM categories ORDER BY id ASC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post('/', authenticateToken, authorizeRoles('SuperAdmin', 'Admin'), async (req, res) => {
  try {
    const { name, icon } = req.body;
    if (!name) return res.status(400).json({ message: 'กรุณาระบุชื่อหมวดหมู่' });
    const [result] = await db.query('INSERT INTO categories (name, icon) VALUES (?, ?)', [
      name.trim(),
      icon || 'bi-box-seam'
    ]);
    await logAudit(req, req.user.id, 'CREATE_CATEGORY', 'categories', result.insertId, `เพิ่มหมวดหมู่: ${name}`);
    res.status(201).json({ id: result.insertId, name, icon: icon || 'bi-box-seam' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.put('/:id', authenticateToken, authorizeRoles('SuperAdmin', 'Admin'), async (req, res) => {
  try {
    const { name, icon } = req.body;
    await db.query('UPDATE categories SET name = ?, icon = ? WHERE id = ?', [name, icon || 'bi-box-seam', req.params.id]);
    await logAudit(req, req.user.id, 'UPDATE_CATEGORY', 'categories', req.params.id, `แก้ไขหมวดหมู่: ${name}`);
    res.json({ message: 'อัปเดตหมวดหมู่สำเร็จ' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.delete('/:id', authenticateToken, authorizeRoles('SuperAdmin', 'Admin'), async (req, res) => {
  try {
    await db.query('DELETE FROM categories WHERE id = ?', [req.params.id]);
    await logAudit(req, req.user.id, 'DELETE_CATEGORY', 'categories', req.params.id, 'ลบหมวดหมู่');
    res.json({ message: 'ลบหมวดหมู่สำเร็จ' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;