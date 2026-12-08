const express = require('express');
const db = require('../config/db');
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');
const upload = require('../middlewares/upload');
const { logAudit } = require('../utils/auditLogger');

const router = express.Router();

// ดึงรายการคำร้องขอรับคืน
router.get('/', authenticateToken, async (req, res) => {
  try {
    const isStaff = ['SuperAdmin', 'Admin', 'staff'].includes(req.user.role);
    let sql = `
      SELECT cl.*, i.tracking_code, i.title AS item_title, i.type AS item_type, i.image_url AS item_image,
             i.secret_details, i.status AS item_status,
             u.full_name AS claimant_name, u.phone AS claimant_phone, u.email AS claimant_email,
             r.full_name AS reviewer_name
      FROM claims cl
      JOIN items i ON cl.item_id = i.id
      JOIN users u ON cl.claimant_id = u.id
      LEFT JOIN users r ON cl.reviewed_by = r.id
    `;
    const params = [];

    if (!isStaff) {
      sql += ' WHERE cl.claimant_id = ?';
      params.push(req.user.id);
    } else if (req.query.status) {
      sql += ' WHERE cl.status = ?';
      params.push(req.query.status);
    }

    sql += ' ORDER BY cl.created_at DESC';
    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ยื่นคำร้องขอรับคืน / แจ้งเบาะแส
router.post('/', authenticateToken, upload.single('proof_image'), async (req, res) => {
  try {
    const { item_id, proof_description } = req.body;
    if (!item_id || !proof_description) {
      return res.status(400).json({ message: 'กรุณากรอกรายละเอียดหลักฐานยืนยันความเป็นเจ้าของ' });
    }

    const [items] = await db.query('SELECT * FROM items WHERE id = ?', [item_id]);
    if (!items.length) return res.status(404).json({ message: 'ไม่พบรายการสิ่งของ' });
    const item = items[0];

    if (['claimed', 'closed'].includes(item.status)) {
      return res.status(400).json({ message: 'รายการนี้ถูกส่งมอบคืนหรือปิดเคสไปแล้ว' });
    }

    const proof_image_url = req.file ? `/uploads/${req.file.filename}` : null;
    const [result] = await db.query(
      'INSERT INTO claims (item_id, claimant_id, proof_description, proof_image_url) VALUES (?, ?, ?, ?)',
      [item_id, req.user.id, proof_description.trim(), proof_image_url]
    );

    if (item.status === 'open') {
      await db.query("UPDATE items SET status = 'pending_claim' WHERE id = ?", [item_id]);
    }

    await logAudit(req, req.user.id, 'SUBMIT_CLAIM', 'claims', result.insertId, `ยื่นคำร้องขอรับคืนสำหรับ ${item.tracking_code}`);
    res.status(201).json({ message: 'ส่งคำร้องขอรับคืนเรียบร้อย เจ้าหน้าที่จะตรวจสอบข้อมูลโดยเร็วที่สุด', id: result.insertId });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// เจ้าหน้าที่ตรวจสอบและอนุมัติ/ปฏิเสธคำร้อง
router.put('/:id/review', authenticateToken, authorizeRoles('SuperAdmin', 'Admin', 'staff'), async (req, res) => {
  try {
    const { status, staff_note, complete_handover } = req.body;
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ message: 'สถานะการตรวจสอบไม่ถูกต้อง' });
    }

    const [rows] = await db.query(
      `SELECT cl.*, i.tracking_code, u.full_name AS claimant_name
       FROM claims cl
       JOIN items i ON cl.item_id = i.id
       JOIN users u ON cl.claimant_id = u.id
       WHERE cl.id = ?`,
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ message: 'ไม่พบคำร้อง' });
    const claim = rows[0];

    await db.query(
      'UPDATE claims SET status = ?, staff_note = ?, reviewed_by = ?, reviewed_at = NOW() WHERE id = ?',
      [status, staff_note || null, req.user.id, claim.id]
    );

    if (status === 'approved') {
      // ปฏิเสธคำร้องอื่นๆ ที่ค้างอยู่ของรายการเดียวกัน
      await db.query(
        "UPDATE claims SET status = 'rejected', staff_note = 'อนุมัติคำร้องอื่นแล้ว', reviewed_by = ?, reviewed_at = NOW() WHERE item_id = ? AND id != ? AND status = 'pending'",
        [req.user.id, claim.item_id, claim.id]
      );

      if (complete_handover) {
        await db.query(
          "UPDATE items SET status = 'claimed', handled_by = ?, handover_to_name = ?, handover_note = ?, handover_at = NOW() WHERE id = ?",
          [req.user.id, claim.claimant_name, staff_note || 'อนุมัติคำร้องและส่งมอบคืนเรียบร้อย', claim.item_id]
        );
      } else {
        await db.query("UPDATE items SET status = 'pending_claim', handled_by = ? WHERE id = ?", [
          req.user.id,
          claim.item_id
        ]);
      }
    } else {
      // ตรวจสอบว่ายังมีคำร้อง pending อื่นไหม ถ้าไม่มีให้กลับเป็น open
      const [pending] = await db.query(
        "SELECT COUNT(*) AS cnt FROM claims WHERE item_id = ? AND status = 'pending'",
        [claim.item_id]
      );
      if (pending[0].cnt === 0) {
        await db.query("UPDATE items SET status = 'open' WHERE id = ?", [claim.item_id]);
      }
    }

    await logAudit(
      req,
      req.user.id,
      'REVIEW_CLAIM',
      'claims',
      claim.id,
      `${status === 'approved' ? 'อนุมัติ' : 'ปฏิเสธ'}คำร้อง #${claim.id} (${claim.tracking_code})`
    );

    res.json({ message: 'บันทึกผลการตรวจสอบคำร้องเรียบร้อย' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;