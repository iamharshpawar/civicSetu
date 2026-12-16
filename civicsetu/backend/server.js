const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const { pool } = require('./db');
const { initDatabase } = require('./initDb');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));

// Serve the exact CivicSetu frontend prototype
app.use(express.static(path.join(__dirname, '../frontend')));

function rowToTicket(r) {
  return {
    id: r.id,
    hash: r.hash,
    summary: r.summary,
    originalText: r.original_text,
    department: r.department,
    officer: r.officer,
    ward: r.ward,
    priority: r.priority,
    status: r.status,
    corroborations: r.corroborations,
    slaTotalSec: r.sla_total_sec,
    origSla: r.orig_sla || r.sla_total_sec,
    level: r.level || 0,
    breaches: r.breaches || 0,
    createdAt: Number(r.created_at_epoch),
    resolvedAt: r.resolved_at_epoch ? Number(r.resolved_at_epoch) : undefined,
    assignedAt: r.assigned_at_epoch ? Number(r.assigned_at_epoch) : undefined,
    resAt: r.res_at_epoch ? Number(r.res_at_epoch) : undefined,
    escalated: Boolean(r.escalated),
    accepted: Boolean(r.accepted),
    started: Boolean(r.started),
    strikes: r.strikes || 0,
    reopens: r.reopens || 0,
    score: r.score,
    note: r.note || undefined,
    resNotes: r.res_notes || undefined,
    beforeLabel: r.before_label || undefined,
    afterLabel: r.after_label || undefined,
    timeline: Array.isArray(r.timeline) ? r.timeline : [],
    proofs: Array.isArray(r.proofs) ? r.proofs : [],
    resProof: r.res_proof || undefined,
    resProofs: r.res_proofs || undefined,
    resHistory: Array.isArray(r.res_history) ? r.res_history : [user_id: r.user_id,],
    gps: r.gps || undefined,
    extReq: r.ext_req || undefined
  };
}

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (err) {
    res.status(500).json({ status: 'error', database: 'disconnected', error: err.message });
  }
});

app.get('/api/tickets', async (_req, res) => {
  try {
    const r = await pool.query('SELECT * FROM tickets ORDER BY created_at_epoch DESC');
    res.json(r.rows.map(rowToTicket));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/ledger', async (_req, res) => {
  try {
    const r = await pool.query('SELECT * FROM ledger_entries ORDER BY id ASC');
    res.json(r.rows.map((e) => ({
      ref: e.ref,
      id: e.ticket_id,
      time: e.time_label,
      event: e.event,
      tone: e.tone,
      hash: e.hash,
      ts: Number(e.ts)
    })));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/state', async (_req, res) => {
  try {
    const [tRes, lRes, rRes, sRes] = await Promise.all([
      pool.query('SELECT * FROM tickets ORDER BY created_at_epoch DESC'),
      pool.query('SELECT * FROM ledger_entries ORDER BY id ASC'),
      pool.query('SELECT * FROM review_queue ORDER BY id DESC'),
      pool.query('SELECT priority, hours FROM sla_rules')
    ]);

    const slaRules = { Critical: 4, High: 12, Medium: 24 };
    for (const row of sRes.rows) {
      slaRules[row.priority] = row.hours;
    }

    res.json({
      tickets: tRes.rows.map(rowToTicket),
      ledger: lRes.rows.map((e) => ({
        ref: e.ref,
        id: e.ticket_id,
        time: e.time_label,
        event: e.event,
        tone: e.tone,
        hash: e.hash,
        ts: Number(e.ts)
      })),
      review: rRes.rows.map((x) => ({ text: x.text, why: x.why, time: x.time_label })),
      slaRules
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/state/sync', async (req, res) => {
  const { tickets = [], ledger = [], review = [], slaRules = {} } = req.body || {};
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    for (const t of tickets) {
      await client.query(
        `INSERT INTO tickets (
          id, hash, summary, original_text, department, officer, ward, priority, status,
          corroborations, sla_total_sec, orig_sla, level, breaches,
          created_at_epoch, resolved_at_epoch, assigned_at_epoch, res_at_epoch,
          escalated, accepted, started, strikes, reopens, score,
          note, res_notes, before_label, after_label,
          timeline, proofs, res_proof, res_proofs, res_history, gps, ext_req, updated_at,user_id
        ) VALUES (
          $1,$2,$3,$4,$5,$6,$7,$8,$9,
          $10,$11,$12,$13,$14,
          $15,$16,$17,$18,
          $19,$20,$21,$22,$23,$24,
          $25,$26,$27,$28,
          $29::jsonb,$30::jsonb,$31::jsonb,$32::jsonb,$33::jsonb,$34::jsonb,$35::jsonb,NOW(),$36
        )
        ON CONFLICT (id) DO UPDATE SET
          hash = EXCLUDED.hash,
          summary = EXCLUDED.summary,
          original_text = EXCLUDED.original_text,
          department = EXCLUDED.department,
          officer = EXCLUDED.officer,
          ward = EXCLUDED.ward,
          priority = EXCLUDED.priority,
          status = EXCLUDED.status,
          corroborations = EXCLUDED.corroborations,
          sla_total_sec = EXCLUDED.sla_total_sec,
          orig_sla = EXCLUDED.orig_sla,
          level = EXCLUDED.level,
          breaches = EXCLUDED.breaches,
          resolved_at_epoch = EXCLUDED.resolved_at_epoch,
          assigned_at_epoch = EXCLUDED.assigned_at_epoch,
          res_at_epoch = EXCLUDED.res_at_epoch,
          escalated = EXCLUDED.escalated,
          accepted = EXCLUDED.accepted,
          started = EXCLUDED.started,
          strikes = EXCLUDED.strikes,
          reopens = EXCLUDED.reopens,
          score = EXCLUDED.score,
          note = EXCLUDED.note,
          res_notes = EXCLUDED.res_notes,
          before_label = EXCLUDED.before_label,
          after_label = EXCLUDED.after_label,
          timeline = EXCLUDED.timeline,
          proofs = EXCLUDED.proofs,
          res_proof = EXCLUDED.res_proof,
          res_proofs = EXCLUDED.res_proofs,
          res_history = EXCLUDED.res_history,
          gps = EXCLUDED.gps,
          ext_req = EXCLUDED.ext_req,
          updated_at = NOW()`,
        [
          t.id, t.hash || '', t.summary || '', t.originalText || '', t.department || '',
          t.officer || '', t.ward || '', t.priority || 'Medium', t.status || 'Assigned',
          Number(t.corroborations) || 1, Number(t.slaTotalSec) || 43200,
          Number(t.origSla || t.slaTotalSec) || 43200, Number(t.level) || 0, Number(t.breaches) || 0,
          Number(t.createdAt) || Math.floor(Date.now() / 1000),
          t.resolvedAt ? Number(t.resolvedAt) : null,
          t.assignedAt ? Number(t.assignedAt) : null,
          t.resAt ? Number(t.resAt) : null,
          Boolean(t.escalated), Boolean(t.accepted), Boolean(t.started),
          Number(t.strikes) || 0, Number(t.reopens) || 0,
          t.score !== undefined && t.score !== null ? Number(t.score) : null,
          t.note || null, t.resNotes || null, t.beforeLabel || null, t.afterLabel || null,
          JSON.stringify(t.timeline || []),
          JSON.stringify(t.proofs || []),
          t.resProof ? JSON.stringify(t.resProof) : null,
          t.resProofs ? JSON.stringify(t.resProofs) : null,
          JSON.stringify(t.resHistory || []),
          t.gps ? JSON.stringify(t.gps) : null,
          t.extReq ? JSON.stringify(t.extReq) : null
        ]
      );
    }

    if (Array.isArray(ledger) && ledger.length > 0) {
      await client.query('TRUNCATE ledger_entries RESTART IDENTITY');
      for (const e of ledger) {
        await client.query(
          `INSERT INTO ledger_entries (ticket_id, ref, time_label, event, tone, hash, ts)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [e.id || 'SYS', e.ref || '—', e.time || 'Just now', e.event || '', e.tone || 'emerald', e.hash || null, Number(e.ts) || Date.now()]
        );
      }
    }

    if (Array.isArray(review)) {
      await client.query('TRUNCATE review_queue RESTART IDENTITY');
      for (const item of review) {
        await client.query(
          'INSERT INTO review_queue (text, why, time_label) VALUES ($1, $2, $3)',
          [item.text || '', item.why || '', item.time || '']
        );
      }
    }

    for (const [priority, hours] of Object.entries(slaRules)) {
      if (['Critical', 'High', 'Medium'].includes(priority) && Number(hours) >= 1) {
        await client.query(
          `INSERT INTO sla_rules (priority, hours) VALUES ($1, $2)
           ON CONFLICT (priority) DO UPDATE SET hours = EXCLUDED.hours`,
          [priority, Number(hours)]
        );
      }
    }

    await client.query('COMMIT');
    res.json({ ok: true, ticketsSaved: tickets.length, ledgerSaved: ledger.length });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

app.post('/api/reset', async (_req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('TRUNCATE tickets, ledger_entries, review_queue RESTART IDENTITY');
    await client.query("UPDATE sla_rules SET hours = CASE priority WHEN 'Critical' THEN 4 WHEN 'High' THEN 12 ELSE 24 END");
    await client.query('COMMIT');
    res.json({ ok: true });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

async function start() {
  if (process.env.DATABASE_URL) {
    try {
      await initDatabase({ closePool: false });
    } catch (err) {
      console.error('[CivicSetu] Startup DB init warning:', err.message);
    }
  }
  app.listen(PORT, () => {
    console.log(`[CivicSetu] Server running on http://localhost:${PORT}`);
  });
}

start();
