const express = require('express');
const db = require('../config/db');
const { authenticateToken, optionalAuth, authorizeRoles } = require('../middlewares/auth');
const upload = require('../middlewares/upload');
const { logAudit } = require('../utils/auditLogger');

const router = express.Router();

// ขยายขนาดคอลัมน์ image_url ใน TiDB Cloud ให้รองรับรูปภาพ Base64 อัตโนมัติ
db.query('ALTER TABLE items MODIFY COLUMN image_url MEDIUMTEXT').catch(() => {});
db.query('ALTER TABLE claims MODIFY COLUMN proof_image_url MEDIUMTEXT').catch(() => {});

function canSeeSecret(user, item) {
  if (!user) return false;
  if (['SuperAdmin', 'Admin', 'staff'].includes(user.role)) return true;
  return Number(user.id) === Number(item.reported_by);
}

// รายการสิ่งของทั้งหมด + ตัวกรอง + Anti-Fraud Masking
router.get('/', optionalAuth, async (req, res) => {
  try {
    const { q, type, category_id, status, location, mine, public_only } = req.query;
    let sql = `
      SELECT i.*, c.name AS category_name, c.icon AS category_icon,
             u.full_name AS reporter_name, u.phone AS reporter_phone, u.email AS reporter_email,
             h.full_name AS handler_name,
             (SELECT COUNT(*) FROM claims cl WHERE cl.item_id = i.id AND cl.status = 'pending') AS pending_claims_count
      FROM items i
      LEFT JOIN categories c ON i.category_id = c.id
      LEFT JOIN users u ON i.reported_by = u.id
      LEFT JOIN users h ON i.handled_by = h.id
      WHERE 1=1
    `;
    const params = [];

    if (public_only === '1') {
      sql += " AND i.status IN ('open', 'pending_claim')";
    }
    if (mine === '1' && req.user) {
      sql += ' AND i.reported_by = ?';
      params.push(req.user.id);
    }
    if (type && ['lost', 'found'].includes(type)) {
      sql += ' AND i.type = ?';
      params.push(type);
    }
    if (category_id) {
      sql += ' AND i.category_id = ?';
      params.push(category_id);
    }
    if (status) {
      sql += ' AND i.status = ?';
      params.push(status);
    }
    if (location) {
      sql += ' AND i.location LIKE ?';
      params.push(`%${location}%`);
    }
    if (q) {
      sql += ' AND (i.title LIKE ? OR i.description LIKE ? OR i.tracking_code LIKE ? OR i.location LIKE ?)';
      const kw = `%${q}%`;
      params.push(kw, kw, kw, kw);
    }

    sql += ' ORDER BY i.created_at DESC';
    const [rows] = await db.query(sql, params);

    const sanitized = rows.map(item => {
      const allowed = canSeeSecret(req.user, item);
      return {
        ...item,
        has_secret_details: Boolean(item.secret_details),
        secret_details: allowed ? item.secret_details : null,
        reporter_phone: allowed ? item.reporter_phone : null,
        reporter_email: allowed ? item.reporter_email : null
      };
    });

    res.json(sanitized);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// รายละเอียดสิ่งของ + Smart Suggestion + รายการคำร้อง
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT i.*, c.name AS category_name, c.icon AS category_icon,
              u.full_name AS reporter_name, u.phone AS reporter_phone, u.email AS reporter_email,
              h.full_name AS handler_name
       FROM items i
       LEFT JOIN categories c ON i.category_id = c.id
       LEFT JOIN users u ON i.reported_by = u.id
       LEFT JOIN users h ON i.handled_by = h.id
       WHERE i.id = ? OR i.tracking_code = ?`,
      [req.params.id, req.params.id]
    );

    if (!rows.length) return res.status(404).json({ message: 'ไม่พบข้อมูลรายการสิ่งของ' });
    const item = rows[0];
    const allowed = canSeeSecret(req.user, item);

    const oppositeType = item.type === 'lost' ? 'found' : 'lost';
    let suggestions = [];
    if (item.category_id) {
      const [sugRows] = await db.query(
        `SELECT i.id, i.tracking_code, i.type, i.title, i.location, i.incident_date, i.image_url, i.status, c.name AS category_name
         FROM items i
         LEFT JOIN categories c ON i.category_id = c.id
         WHERE i.type = ? AND i.category_id = ? AND i.id != ? AND i.status IN ('open', 'pending_claim')
         ORDER BY ABS(TIMESTAMPDIFF(HOUR, i.incident_date, ?)) ASC
         LIMIT 4`,
        [oppositeType, item.category_id, item.id, item.incident_date]
      );
      suggestions = sugRows;
    }

    let claims = [];
    if (req.user) {
      if (['SuperAdmin', 'Admin', 'staff'].includes(req.user.role) || Number(req.user.id) === Number(item.reported_by)) {
        const [claimRows] = await db.query(
          `SELECT cl.*, u.full_name AS claimant_name, u.phone AS claimant_phone, u.email AS claimant_email,
                  r.full_name AS reviewer_name
           FROM claims cl
           JOIN users u ON cl.claimant_id = u.id
           LEFT JOIN users r ON cl.reviewed_by = r.id
           WHERE cl.item_id = ?
           ORDER BY cl.created_at DESC`,
          [item.id]
        );
        claims = claimRows;
      } else {
        const [myClaimRows] = await db.query(
          `SELECT cl.*, u.full_name AS claimant_name
           FROM claims cl
           JOIN users u ON cl.claimant_id = u.id
           WHERE cl.item_id = ? AND cl.claimant_id = ?`,
          [item.id, req.user.id]
        );
        claims = myClaimRows;
      }
    }

    res.json({
      item: {
        ...item,
        has_secret_details: Boolean(item.secret_details),
        secret_details: allowed ? item.secret_details : null,
        reporter_phone: allowed ? item.reporter_phone : null,
        reporter_email: allowed ? item.reporter_email : null
      },
      suggestions,
      claims
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// แจ้งของหาย / แจ้งพบของ
router.post('/', authenticateToken, upload.single('image'), async (req, res) => {
  try {
    const { type, title, description, secret_details, category_id, location, incident_date } = req.body;
    if (!type || !['lost', 'found'].includes(type) || !title || !location || !incident_date) {
      return res.status(400).json({ message: 'กรุณากรอกข้อมูลประเภท หัวข้อ สถานที่ และวันเวลาให้ครบถ้วน' });
    }

    const image_url = upload.fileToDataUrl(req.file);
    const year = new Date().getFullYear();
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const tracking_code = `LF-${year}${randomSuffix}`;
    const handled_by = ['SuperAdmin', 'Admin', 'staff'].includes(req.user.role) ? req.user.id : null;

    const [result] = await db.query(
      `INSERT INTO items (tracking_code, type, title, description, secret_details, category_id, location, incident_date, image_url, reported_by, handled_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        tracking_code,
        type,
        title.trim(),
        description || null,
        secret_details || null,
        category_id || null,
        location.trim(),
        incident_date,
        image_url,
        req.user.id,
        handled_by
      ]
    );

    await logAudit(req, req.user.id, 'CREATE_ITEM', 'items', result.insertId, `แจ้ง${type === 'lost' ? 'ของหาย' : 'พบของ'}: ${title} (${tracking_code})`);

    const oppositeType = type === 'lost' ? 'found' : 'lost';
    let suggestions = [];
    if (category_id) {
      const [sugRows] = await db.query(
        `SELECT id, tracking_code, type, title, location, incident_date, image_url
         FROM items
         WHERE type = ? AND category_id = ? AND status IN ('open', 'pending_claim')
         ORDER BY created_at DESC LIMIT 3`,
        [oppositeType, category_id]
      );
      suggestions = sugRows;
    }

    res.status(201).json({
      message: 'บันทึกรายการสำเร็จ',
      id: result.insertId,
      tracking_code,
      suggestions
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// แก้ไขรายละเอียดรายการทั้งหมด (รองรับทั้ง JSON และอัปโหลดรูปภาพใหม่)
router.put('/:id', authenticateToken, upload.single('image'), async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM items WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ message: 'ไม่พบรายการ' });
    const item = rows[0];

    const isStaffOrAdmin = ['SuperAdmin', 'Admin', 'staff'].includes(req.user.role);
    const isOwner = Number(item.reported_by) === Number(req.user.id);
    if (!isStaffOrAdmin && !isOwner) {
      return res.status(403).json({ message: 'ไม่มีสิทธิ์แก้ไขรายการนี้' });
    }

    const {
      type,
      title,
      description,
      secret_details,
      category_id,
      location,
      incident_date,
      status,
      handover_to_name,
      handover_note
    } = req.body;

    const nextType = type && ['lost', 'found'].includes(type) ? type : item.type;
    const nextCategory = category_id !== undefined ? (category_id === '' ? null : category_id) : item.category_id;
    const nextDate = incident_date || item.incident_date;
    const nextStatus = status || item.status;
    const nextImage = req.file ? upload.fileToDataUrl(req.file) : item.image_url;
    const handlerId = isStaffOrAdmin ? req.user.id : item.handled_by;
    const nextHandoverTo = handover_to_name !== undefined ? (handover_to_name || null) : item.handover_to_name;
    const nextHandoverNote = handover_note !== undefined ? (handover_note || null) : item.handover_note;
    const nextHandoverAt = nextStatus === 'claimed' && !item.handover_at ? new Date() : item.handover_at;

    await db.query(
      `UPDATE items SET
        type = ?, title = ?, description = ?, secret_details = ?, category_id = ?,
        location = ?, incident_date = ?, image_url = ?, status = ?, handled_by = ?,
        handover_to_name = ?, handover_note = ?, handover_at = ?
       WHERE id = ?`,
      [
        nextType,
        title || item.title,
        description !== undefined ? description : item.description,
        secret_details !== undefined ? secret_details : item.secret_details,
        nextCategory,
        location || item.location,
        nextDate,
        nextImage,
        nextStatus,
        handlerId,
        nextHandoverTo,
        nextHandoverNote,
        nextHandoverAt,
        item.id
      ]
    );

    await logAudit(req, req.user.id, 'UPDATE_ITEM', 'items', item.id, `แก้ไขรายการ ${item.tracking_code} (สถานะ: ${nextStatus})`);
    res.json({ message: 'อัปเดตรายละเอียดรายการเรียบร้อย' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// บันทึกการส่งมอบคืน (Handover & Receipt)
router.post('/:id/handover', authenticateToken, authorizeRoles('SuperAdmin', 'Admin', 'staff'), async (req, res) => {
  try {
    const { handover_to_name, handover_note } = req.body;
    if (!handover_to_name) {
      return res.status(400).json({ message: 'กรุณาระบุชื่อผู้รับมอบทรัพย์สิน' });
    }

    const [rows] = await db.query('SELECT * FROM items WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ message: 'ไม่พบรายการ' });

    await db.query(
      `UPDATE items SET status = 'claimed', handled_by = ?, handover_to_name = ?, handover_note = ?, handover_at = NOW() WHERE id = ?`,
      [req.user.id, handover_to_name.trim(), handover_note || null, req.params.id]
    );

    await logAudit(
      req,
      req.user.id,
      'HANDOVER_ITEM',
      'items',
      req.params.id,
      `ส่งมอบคืนรายการ ${rows[0].tracking_code} ให้แก่ ${handover_to_name}`
    );

    res.json({ message: 'บันทึกการส่งมอบคืนสำเร็จ' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ลบรายการ
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM items WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ message: 'ไม่พบรายการ' });
    const item = rows[0];

    const isAdmin = ['SuperAdmin', 'Admin'].includes(req.user.role);
    const isOwnerOpen = Number(item.reported_by) === Number(req.user.id) && item.status === 'open';
    if (!isAdmin && !isOwnerOpen) {
      return res.status(403).json({ message: 'ไม่มีสิทธิ์ลบรายการนี้' });
    }

    await db.query('DELETE FROM items WHERE id = ?', [item.id]);
    await logAudit(req, req.user.id, 'DELETE_ITEM', 'items', item.id, `ลบรายการ ${item.tracking_code}`);
    res.json({ message: 'ลบรายการสำเร็จ' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
