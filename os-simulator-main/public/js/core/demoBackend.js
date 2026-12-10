/**
 * Demo backend: a localStorage-powered stand-in for the REST API.
 * Used automatically by apiClient when the real server is unreachable
 * (no MongoDB, Render server asleep, static hosting, etc).
 * Any email + password (8+ chars) works. Data stays in this browser only.
 */

const KEY = 'ossim_demo_db';
const MODULES = ['cpu', 'process', 'memory', 'disk', 'deadlock', 'filesystem'];

function fail(status, message) {
  const err = new Error(message);
  err.status = status;
  err.isDemoError = true;
  return err;
}

function uid() {
  return 'demo_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

function load() {
  try {
    const db = JSON.parse(localStorage.getItem(KEY));
    if (db && db.users) return db;
  } catch { /* ignore */ }
  return { users: [], sessionUserId: null, progress: {}, history: {}, simulations: {} };
}

function save(db) {
  try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* ignore */ }
}

function publicUser(u) {
  const { password, ...rest } = u; // eslint-disable-line no-unused-vars
  return rest;
}

function currentUser(db) {
  const u = db.users.find(x => x.id === db.sessionUserId);
  if (!u) throw fail(401, 'Not authenticated. Please sign in.');
  return u;
}

function seedDemoData(db, userId) {
  const now = Date.now();
  db.progress[userId] = MODULES.map((m, i) => ({
    _id: uid(), userId, module: m,
    completed: i < 2,
    simulationsRun: i < 2 ? 3 - i : (i === 2 ? 1 : 0),
    lastVisitedAt: i < 3 ? new Date(now - i * 86400000).toISOString() : null
  }));
  db.history[userId] = [
    { _id: uid(), userId, module: 'cpu', algorithm: 'fcfs', inputs: {}, metrics: { avgWaitingTime: 4.5, avgTurnaroundTime: 9.25 }, completedAt: new Date(now - 3600000).toISOString() },
    { _id: uid(), userId, module: 'cpu', algorithm: 'roundRobin', inputs: {}, metrics: { avgWaitingTime: 6.0, avgTurnaroundTime: 10.5 }, completedAt: new Date(now - 7200000).toISOString() },
    { _id: uid(), userId, module: 'memory', algorithm: 'bestFit', inputs: {}, metrics: {}, completedAt: new Date(now - 86400000).toISOString() }
  ];
  db.simulations[userId] = [
    { _id: uid(), userId, module: 'cpu', name: 'Demo: Round Robin Q=2', description: 'Sample saved simulation (demo data).', inputs: {}, createdAt: new Date(now - 86400000).toISOString() }
  ];
}

function startSession(db, user) {
  user.lastLoginAt = new Date().toISOString();
  db.sessionUserId = user.id;
  save(db);
}

function parseQuery(endpoint) {
  const [path, qs] = endpoint.split('?');
  return { path, query: Object.fromEntries(new URLSearchParams(qs || '')) };
}

export function demoRequest(endpoint, method = 'GET', body = {}) {
  const db = load();
  const { path, query } = parseQuery(endpoint);
  body = body || {};

  // ---------- Auth ----------
  if (path === '/auth/register' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase();
    if (!body.name || !email) throw fail(400, 'Name and email are required');
    if (!body.password || body.password.length < 8) throw fail(400, 'Password must be at least 8 characters long');
    if (db.users.some(u => u.email === email)) throw fail(409, 'A user with this email already exists');
    const now = new Date().toISOString();
    const user = { id: uid(), name: body.name.trim(), email, password: body.password, role: 'user', preferences: {}, createdAt: now, updatedAt: now };
    db.users.push(user);
    db.progress[user.id] = MODULES.map(m => ({ _id: uid(), userId: user.id, module: m, completed: false, simulationsRun: 0, lastVisitedAt: null }));
    db.history[user.id] = [];
    db.simulations[user.id] = [];
    startSession(db, user);
    return { success: true, user: publicUser(user) };
  }

  if (path === '/auth/login' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase();
    if (!email || !body.password) throw fail(400, 'Please provide email and password');
    let user = db.users.find(u => u.email === email);
    if (user && user.password !== body.password) throw fail(401, 'Invalid email or password');
    if (!user) {
      // Demo convenience: unknown email auto-creates a demo account with sample data
      const now = new Date().toISOString();
      const name = email.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) || 'Demo User';
      user = { id: uid(), name, email, password: body.password, role: 'user', preferences: {}, createdAt: now, updatedAt: now };
      db.users.push(user);
      seedDemoData(db, user.id);
    }
    startSession(db, user);
    return { success: true, user: publicUser(user) };
  }

  if (path === '/auth/logout' && method === 'POST') {
    db.sessionUserId = null;
    save(db);
    return { success: true, message: 'Logged out' };
  }

  if (path === '/auth/me' && method === 'GET') {
    const user = currentUser(db);
    return { success: true, user: publicUser(user) };
  }

  // ---------- Everything below needs a session ----------
  const user = currentUser(db);
  const uidKey = user.id;

  if (path === '/users/me' && method === 'PATCH') {
    if (body.name) user.name = String(body.name).trim();
    if (body.preferences) user.preferences = { ...user.preferences, ...body.preferences };
    user.updatedAt = new Date().toISOString();
    save(db);
    return { success: true, user: publicUser(user) };
  }
  if (path === '/users/me' && method === 'GET') return { success: true, user: publicUser(user) };

  // ---------- Progress ----------
  const progress = (db.progress[uidKey] ||= MODULES.map(m => ({ _id: uid(), userId: uidKey, module: m, completed: false, simulationsRun: 0, lastVisitedAt: null })));
  if (path === '/progress' && method === 'GET') return { success: true, data: progress };

  let m = path.match(/^\/progress\/(\w+)\/activity$/);
  if (m && method === 'POST') {
    const p = progress.find(x => x.module === m[1]);
    if (!p) throw fail(400, 'Invalid module');
    p.simulationsRun += 1;
    p.lastVisitedAt = new Date().toISOString();
    save(db);
    return { success: true, data: p };
  }
  m = path.match(/^\/progress\/(\w+)$/);
  if (m) {
    const p = progress.find(x => x.module === m[1]);
    if (!p) throw fail(400, 'Invalid module');
    if (method === 'PATCH' || method === 'PUT') {
      if (typeof body.completed === 'boolean') p.completed = body.completed;
      p.lastVisitedAt = body.lastVisitedAt || new Date().toISOString();
      save(db);
    }
    return { success: true, data: p };
  }

  // ---------- History & Simulations (same CRUD shape) ----------
  for (const [prefix, store, dateField] of [['/history', 'history', 'completedAt'], ['/simulations', 'simulations', 'createdAt']]) {
    const list = (db[store][uidKey] ||= []);
    if (path === prefix && method === 'GET') {
      let data = list;
      if (query.module) data = data.filter(x => x.module === query.module);
      data = [...data].sort((a, b) => new Date(b[dateField]) - new Date(a[dateField]));
      return { success: true, count: data.length, data };
    }
    if (path === prefix && method === 'POST') {
      if (!body.module) throw fail(400, 'Module is required');
      const item = { _id: uid(), userId: uidKey, ...body, [dateField]: new Date().toISOString() };
      list.push(item);
      save(db);
      return { success: true, data: item };
    }
    if (path === prefix && method === 'DELETE') {
      db[store][uidKey] = [];
      save(db);
      return { success: true, message: 'Cleared' };
    }
    m = path.match(new RegExp(`^${prefix}/(\\w+)$`));
    if (m) {
      const idx = list.findIndex(x => x._id === m[1]);
      if (idx === -1) throw fail(404, 'Not found');
      if (method === 'GET') return { success: true, data: list[idx] };
      if (method === 'DELETE') { list.splice(idx, 1); save(db); return { success: true }; }
      if (method === 'PUT' || method === 'PATCH') { Object.assign(list[idx], body); save(db); return { success: true, data: list[idx] }; }
    }
  }

  throw fail(404, `Demo mode: ${method} ${endpoint} is not supported`);
}
