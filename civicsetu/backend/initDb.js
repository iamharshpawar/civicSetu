const fs = require('fs');
const path = require('path');
const { pool } = require('./db');

async function initDatabase({ closePool = true } = {}) {
  const client = await pool.connect();
  try {
    const schemaSql = fs.readFileSync(path.join(__dirname, '../database/schema.sql'), 'utf8');
    await client.query(schemaSql);
    console.log('[CivicSetu] PostgreSQL schema ready.');
  } finally {
    client.release();
    if (closePool) await pool.end();
  }
}

if (require.main === module) {
  initDatabase({ closePool: true }).catch((err) => {
    console.error('[CivicSetu] Schema init failed:', err);
    process.exit(1);
  });
}

module.exports = { initDatabase };
