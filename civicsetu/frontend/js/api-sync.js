(() => {
  const API = '/api';
  let hydrated = false;
  let syncTimer = null;
  let syncing = false;

  function setDbBadge(connected, detail = '') {
    const notice = document.querySelector('#sidebar > div:last-child');
    if (!notice) return;
    if (connected) {
      notice.className = 'm-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900';
      notice.innerHTML = '<b>● Live PostgreSQL Connected</b><br>All complaints, photos, and SHA-256 ledger entries sync to your database.';
    } else {
      notice.className = 'm-3 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900';
      notice.innerHTML = `<b>Offline / Demo Mode</b><br>${detail || 'Backend DB not reachable — changes stay in this browser.'}`;
    }
  }

  function serializeState() {
    return {
      tickets: S.tickets,
      ledger: S.ledger,
      review: S.review || [],
      slaRules: { Critical: SLA.Critical, High: SLA.High, Medium: SLA.Medium }
    };
  }

  async function pushStateNow()const user = (await supabase.auth.getUser()).data.user; {
    if (!hydrated || syncing) return;
    syncing = true;
    try {
      const res = await fetch(`${API}/state/sync`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ state: serializeState(), user_id: user?.id }),
      });
      if (res.ok) setDbBadge(true);
    } catch (err) {
      console.warn('[CivicSetu] Sync skipped:', err.message);
    } finally {
      syncing = false;
    }
  }

  function scheduleSync() {
    if (!hydrated) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(pushStateNow, 500);
  }

  async function hydrateFromBackend() {
    try {
      const res = await fetch(`${API}/state`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      if (Array.isArray(data.tickets) && data.tickets.length > 0) {
        S.tickets = data.tickets;
        if (!S.tickets.some((t) => t.id === S.trackId)) S.trackId = S.tickets[0].id;
        if (!S.tickets.some((t) => t.id === S.cmdId)) S.cmdId = S.tickets[0].id;
      }
      if (Array.isArray(data.ledger) && data.ledger.length > 0) {
        S.ledger = data.ledger;
      }
      if (Array.isArray(data.review)) {
        S.review = data.review;
      }
      if (data.slaRules) {
        if (data.slaRules.Critical) SLA.Critical = data.slaRules.Critical;
        if (data.slaRules.High) SLA.High = data.slaRules.High;
        if (data.slaRules.Medium) SLA.Medium = data.slaRules.Medium;
      }

      hydrated = true;
      setDbBadge(true);
      if (typeof renderAll === 'function') renderAll();

      // If database was empty on first boot, seed it with the prototype's initial records
      if (!data.tickets || data.tickets.length === 0) {
        await pushStateNow();
      }
    } catch (err) {
      console.warn('[CivicSetu] Running without backend DB:', err.message);
      setDbBadge(false, 'Connect DATABASE_URL on Render to enable live PostgreSQL sync.');
    }
  }

  // Wrap renderAll so every ticket/officer/citizen update persists automatically
  if (typeof renderAll === 'function') {
    const _origRenderAll = renderAll;
    renderAll = function () {
      const out = _origRenderAll.apply(this, arguments);
      scheduleSync();
      return out;
    };
  }

  // Wrap review() so human-review queue items persist immediately
  if (typeof review === 'function') {
    const _origReview = review;
    review = function () {
      const out = _origReview.apply(this, arguments);
      scheduleSync();
      return out;
    };
  }

  // Sync SLA rule edits
  document.addEventListener('change', (e) => {
    if (e.target && e.target.dataset && e.target.dataset.sla) {
      scheduleSync();
    }
  });

  // Override Reset Demo Data button so it also resets PostgreSQL
  const resetBtn = document.getElementById('s-reset');
  if (resetBtn) {
    resetBtn.onclick = async () => {
      if (!confirm('Reset all demo data in the database and reload?')) return;
      try {
        await fetch(`${API}/reset`, { method: 'POST' });
      } catch (_e) {}
      location.reload();
    };
  }

  hydrateFromBackend();
})();
