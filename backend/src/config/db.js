const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'db',
  port: Number(process.env.DB_PORT) || 4000,
  user: process.env.DB_USER || 'lostfound_user',
  password: process.env.DB_PASSWORD || 'lostfound_pass',
  database: process.env.DB_NAME || 'rproduct_db',
  ssl: {
    minVersion: 'TLSv1.2',
    rejectUnauthorized: true
  },
  charset: 'utf8mb4',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

module.exports = pool;