const db = require('../config/db');

async function logAudit(req, userId, action, targetTable, targetId, details) {
  try {
    const ip = req.headers['x-forwarded-for'] || req.socket?.remoteAddress || null;
    await db.query(
      'INSERT INTO audit_logs (user_id, action, target_table, target_id, details, ip_address) VALUES (?, ?, ?, ?, ?, ?)',
      [userId || null, action, targetTable, targetId || null, details || null, ip]
    );
  } catch (err) {
    console.error('Audit log error:', err.message);
  }
}

module.exports = { logAudit };