import { neon } from '@neondatabase/serverless';
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import {
  canManageFacilities1414,
  canManageMonthEndItems,
  sanitizeMonthEndItems,
  sanitizePettyCashState,
  sanitizeQuickLinks,
  sanitizeWidgetPreferences,
  validateMonthEndTransition
} from '../src/appSecurity.js';
import {
  authorizeAppDataChannel,
  getPusherStatus,
  publishAppDataUpdate
} from './pusher-realtime.mjs';

const SESSION_COOKIE = 'fli_session';
const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_JSON_BYTES = 5 * 1024 * 1024;
const PASSWORD_MIN_LENGTH = 8;
const DEFAULT_INITIAL_PASSWORD = '1234';
const APP_DATA_KEYS = new Set([
  'pettyCashState',
  'monthEndItems',
  'financeGpsActivities',
  'financeGpsMonthlyActivities',
  'financeGpsSettings',
  'financeGpsManagerNotes',
  'avatarGenders',
  'quickLinks',
  'dashboardPreferences'
]);
const SHARED_APP_DATA_KEYS = new Set([
  'pettyCashState',
  'monthEndItems',
  'financeGpsActivities',
  'financeGpsMonthlyActivities',
  'financeGpsSettings',
  'financeGpsManagerNotes',
  'avatarGenders',
  'quickLinks'
]);
const ACCOUNTS = [
  { id: 'rangika', empCode: 'FLI-FIN-001', email: 'rangikae@fli.lk' },
  { id: 'mahasen', empCode: 'FLI-FIN-002', email: 'mahasenw@fli.lk' },
  { id: 'kanishka', empCode: 'FLI-FIN-003', email: 'kanishkac@fli.lk' },
  { id: 'hansi', empCode: 'FLI-FIN-004', email: 'thamashah@fli.lk' },
  { id: 'nayomi', empCode: 'FLI-FIN-005', email: 'nayomie@fli.lk' },
  { id: 'dilshan', empCode: 'FLI-FIN-006', email: 'dilshank@fli.lk' },
  { id: 'nikeshala', empCode: 'FLI-FIN-007', email: 'nikeshalac@fli.lk' },
  { id: 'shani', empCode: 'FLI-FIN-008', email: 'shanip@fli.lk' },
  { id: 'dinithi', empCode: 'FLI-FIN-009', email: 'dinithip@fli.lk' },
  { id: 'charuka', empCode: 'FLI-FIN-010', email: 'charukaw@fli.lk' },
  { id: 'gayodya', empCode: 'FLI-FIN-011', email: 'gayodhyaa@fli.lk' },
  { id: 'nelka', empCode: 'FLI-FIN-012', email: 'dilshann@fli.lk' },
  { id: 'dhanushka', empCode: 'FLI-FIN-013', email: 'dhanushkac@fli.lk' }
];

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const databases = new Map();

function getDatabaseConnection() {
  const connectionString = process.env.POSTGRES_URL ||
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL_NON_POOLING;
  if (!connectionString) {
    throw new ApiError(
      503,
      'Persistent login storage is not configured. Connect a Neon Postgres database in Vercel Storage and redeploy.'
    );
  }
  if (!databases.has(connectionString)) {
    databases.set(connectionString, {
      sql: neon(connectionString),
      initialization: null
    });
  }
  return databases.get(connectionString);
}

function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  return {
    salt,
    hash: scryptSync(password, salt, 64).toString('hex')
  };
}

const DUMMY_CREDENTIAL = hashPassword('invalid-login-attempt');

function passwordMatches(password, salt, storedHash) {
  const actualHash = scryptSync(password, salt, 64);
  const expectedHash = Buffer.from(storedHash, 'hex');
  return actualHash.length === expectedHash.length && timingSafeEqual(actualHash, expectedHash);
}

function hashSessionToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function hashAttemptKey(value) {
  return createHash('sha256').update(value).digest('hex');
}

function parseCookies(request) {
  const cookies = {};
  for (const cookie of String(request.headers.cookie || '').split(';')) {
    const separator = cookie.indexOf('=');
    if (separator === -1) continue;
    try {
      cookies[cookie.slice(0, separator).trim()] = decodeURIComponent(cookie.slice(separator + 1).trim());
    } catch {
      continue;
    }
  }
  return cookies;
}

function cookieHeader(request, token, maxAge) {
  const forwardedProto = String(request.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  const secure = forwardedProto === 'https' || process.env.VERCEL === '1';
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}

function jsonResponse(response, status, value, headers = {}) {
  response.writeHead(status, {
    'Cache-Control': 'no-store',
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    ...headers
  });
  response.end(JSON.stringify(value));
}

function requestBody(request) {
  if (request.body && typeof request.body === 'object' && !Array.isArray(request.body)) {
    if (Buffer.byteLength(JSON.stringify(request.body), 'utf8') > MAX_JSON_BYTES) {
      throw new ApiError(413, 'Request is too large.');
    }
    return request.body;
  }
  if (typeof request.body === 'string') {
    if (Buffer.byteLength(request.body, 'utf8') > MAX_JSON_BYTES) {
      throw new ApiError(413, 'Request is too large.');
    }
    if (String(request.headers['content-type'] || '').includes('application/x-www-form-urlencoded')) {
      return Object.fromEntries(new URLSearchParams(request.body));
    }
    try {
      return JSON.parse(request.body || '{}');
    } catch {
      throw new ApiError(400, 'Request body must be valid JSON.');
    }
  }
  return {};
}

async function initializeDatabase(connection) {
  const { sql } = connection;
  await sql`
    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY,
      emp_code TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      password_salt TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      must_change_password BOOLEAN NOT NULL DEFAULT TRUE,
      is_superuser BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `;
  await sql`
    ALTER TABLE accounts
    ADD COLUMN IF NOT EXISTS is_superuser BOOLEAN NOT NULL DEFAULT FALSE
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      expires_at BIGINT NOT NULL,
      created_at TEXT NOT NULL
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS password_reset_audit (
      id BIGSERIAL PRIMARY KEY,
      actor_id TEXT NOT NULL REFERENCES accounts(id),
      target_user_id TEXT NOT NULL REFERENCES accounts(id),
      created_at TEXT NOT NULL
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS app_data (
      scope TEXT NOT NULL,
      data_key TEXT NOT NULL,
      value_json TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (scope, data_key)
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS login_attempts (
      attempt_key TEXT NOT NULL,
      attempted_at BIGINT NOT NULL
    )
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS login_attempts_window_idx
    ON login_attempts (attempt_key, attempted_at)
  `;

  const now = new Date().toISOString();
  const initialPassword = process.env.INITIAL_ACCOUNT_PASSWORD || DEFAULT_INITIAL_PASSWORD;
  if (Array.from(initialPassword).length < 4 || Array.from(initialPassword).length > 128) {
    throw new Error('INITIAL_ACCOUNT_PASSWORD must be between 4 and 128 characters.');
  }
  const parameters = [];
  const values = ACCOUNTS.map((account, index) => {
    const credential = hashPassword(initialPassword);
    const offset = index * 6;
    parameters.push(account.id, account.empCode, account.email, credential.salt, credential.hash, now);
    return `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5}, TRUE, FALSE, $${offset + 6}, $${offset + 6})`;
  });
  await sql.query(
    `INSERT INTO accounts
      (id, emp_code, email, password_salt, password_hash, must_change_password, is_superuser, created_at, updated_at)
     VALUES ${values.join(', ')}
     ON CONFLICT (id) DO NOTHING`,
    parameters
  );

  const superuserInitialPassword = process.env.SUPERUSER_INITIAL_PASSWORD;
  if (superuserInitialPassword) {
    const length = Array.from(superuserInitialPassword).length;
    if (length < PASSWORD_MIN_LENGTH || length > 128) {
      throw new Error('SUPERUSER_INITIAL_PASSWORD must be between 8 and 128 characters.');
    }
    const credential = hashPassword(superuserInitialPassword);
    await sql`
      INSERT INTO accounts
        (id, emp_code, email, password_salt, password_hash, must_change_password, is_superuser, created_at, updated_at)
      VALUES ('superuser', 'FLI-SUPER-001', 'superuser@fli.lk', ${credential.salt}, ${credential.hash}, TRUE, TRUE, ${now}, ${now})
      ON CONFLICT (id) DO NOTHING
    `;
  }
  await sql`DELETE FROM sessions WHERE expires_at <= ${Date.now()}`;
}

async function databaseForRequest() {
  const connection = getDatabaseConnection();
  if (!connection.initialization) {
    connection.initialization = initializeDatabase(connection).catch(error => {
      connection.initialization = null;
      throw error;
    });
  }
  await connection.initialization;
  return connection.sql;
}

async function getSession(sql, request) {
  const token = parseCookies(request)[SESSION_COOKIE];
  if (!token || token.length > 200) return null;
  const tokenHash = hashSessionToken(token);
  const rows = await sql`
    SELECT sessions.token_hash, sessions.expires_at, accounts.id,
      accounts.must_change_password, accounts.is_superuser
    FROM sessions
    JOIN accounts ON accounts.id = sessions.user_id
    WHERE sessions.token_hash = ${tokenHash} AND sessions.expires_at > ${Date.now()}
    LIMIT 1
  `;
  const row = rows[0];
  if (!row) return null;
  return {
    tokenHash,
    userId: row.id,
    mustChangePassword: Boolean(row.must_change_password),
    isSuperUser: Boolean(row.is_superuser)
  };
}

function normalizeAppDataValue(key, value, userId) {
  if (key === 'pettyCashState') {
    if (userId !== 'dinithi') {
      throw new ApiError(403, 'You are not authorized to access this private data.');
    }
    return sanitizePettyCashState(value);
  }
  if (key === 'monthEndItems') {
    if (!Array.isArray(value)) throw new ApiError(400, 'Month-end data must be a list.');
    return sanitizeMonthEndItems(value);
  }
  if (key === 'financeGpsActivities') {
    if (!Array.isArray(value)) throw new ApiError(400, 'Finance GPS activities must be a list.');
    return value;
  }
  if (key === 'financeGpsMonthlyActivities') {
    const priorities = ['P1', 'P2', 'P3', 'P4'];
    const statuses = ['Not started', 'On track', 'At risk', 'Delayed', 'Completed'];
    const frequencies = ['Daily', 'Weekly', 'Monthly', 'One-off', 'As per LRA schedule'];
    const isNullableNumber = item => item === null || Number.isFinite(item);
    if (!Array.isArray(value) || !value.every(activity =>
      activity &&
      typeof activity.ref === 'string' &&
      priorities.includes(activity.p) &&
      typeof activity.strategy === 'string' &&
      typeof activity.activity === 'string' &&
      typeof activity.owner === 'string' &&
      (activity.ownerDetail === undefined || typeof activity.ownerDetail === 'string') &&
      frequencies.includes(activity.freq) &&
      typeof activity.due === 'string' &&
      typeof activity.kpi === 'string' &&
      typeof activity.evidence === 'string' &&
      Number.isFinite(activity.target) &&
      ['%', 'LKR Mn', 'Count'].includes(activity.unit) &&
      ['latest', 'cumulative', 'average'].includes(activity.calcMode) &&
      ['dec', 'jan', 'feb', 'mar'].every(month => isNullableNumber(activity[month])) &&
      (activity.verified === undefined || typeof activity.verified === 'boolean') &&
      statuses.includes(activity.status)
    )) {
      throw new ApiError(400, 'Finance GPS monthly activities have an invalid shape.');
    }
    return value;
  }
  if (key === 'financeGpsSettings') {
    const priorities = ['P1', 'P2', 'P3', 'P4'];
    if (
      !value ||
      typeof value !== 'object' ||
      Array.isArray(value) ||
      !Array.isArray(value.customEmployees) ||
      !value.customEmployees.every(name => typeof name === 'string') ||
      !value.customStrategies ||
      typeof value.customStrategies !== 'object' ||
      Array.isArray(value.customStrategies) ||
      (value.planVersion !== undefined &&
        value.planVersion !== null &&
        typeof value.planVersion !== 'string') ||
      !priorities.every(priority =>
        Array.isArray(value.customStrategies[priority]) &&
        value.customStrategies[priority].every(strategy => typeof strategy === 'string')
      )
    ) {
      throw new ApiError(400, 'Finance GPS settings have an invalid shape.');
    }
    return value;
  }
  if (key === 'financeGpsManagerNotes') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new ApiError(400, 'Finance GPS review notes must be an object.');
    }
    return Object.fromEntries(
      Object.entries(value).filter(([id, note]) =>
        typeof id === 'string' && typeof note === 'string' && note.length <= 5000
      )
    );
  }
  if (key === 'avatarGenders') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new ApiError(400, 'Avatar preferences must be an object.');
    }
    const allowed = new Set(['unspecified', 'female', 'male', 'prefer-not-to-say']);
    return Object.fromEntries(
      Object.entries(value).filter(([id, gender]) =>
        typeof id === 'string' && allowed.has(gender)
      )
    );
  }
  if (key === 'quickLinks') {
    try {
      return sanitizeQuickLinks(value);
    } catch (error) {
      throw new ApiError(400, error.message);
    }
  }
  if (key === 'dashboardPreferences') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new ApiError(400, 'Dashboard preferences must be an object.');
    }
    return sanitizeWidgetPreferences({ id: userId }, value);
  }
  throw new ApiError(400, 'Unsupported application data.');
}

async function validateMonthEndWrite(sql, userId, items, initialize) {
  const actor = { id: userId, isSuperUser: userId === 'superuser' };
  if (canManageMonthEndItems(actor)) return;
  const rows = await sql`
    SELECT value_json FROM app_data
    WHERE scope = 'shared' AND data_key = 'monthEndItems'
    LIMIT 1
  `;
  if (!rows[0] || initialize) {
    throw new ApiError(403, 'Only an authorized manager can initialize month-end assignments.');
  }
  const previous = sanitizeMonthEndItems(JSON.parse(rows[0].value_json));
  const nextById = new Map(items.map(item => [item.id, item]));
  if (nextById.size !== previous.length || previous.length !== items.length) {
    throw new ApiError(403, 'You are not authorized to change month-end assignments.');
  }
  for (const oldItem of previous) {
    const nextItem = nextById.get(oldItem.id);
    if (!nextItem) throw new ApiError(403, 'You are not authorized to remove month-end assignments.');
    if (JSON.stringify(oldItem) === JSON.stringify(nextItem)) continue;
    const assignmentFieldsUnchanged = [
      'id',
      'title',
      'ownerId',
      'assignmentDate',
      'deadlineDate',
      'approverId',
      'dependency'
    ].every(field => oldItem[field] === nextItem[field]);
    const validSubmission = oldItem.ownerId === userId &&
      ['pending', 'rejected'].includes(oldItem.status) &&
      nextItem.status === 'submitted' &&
      assignmentFieldsUnchanged &&
      nextItem.audit.length === oldItem.audit.length + 1 &&
      oldItem.audit.every((entry, index) => JSON.stringify(entry) === JSON.stringify(nextItem.audit[index])) &&
      nextItem.audit.at(-1).actorId === userId &&
      nextItem.audit.at(-1).action === 'Submitted for review' &&
      (oldItem.status !== 'rejected' || !nextItem.rejectionReason);
    try {
      if (!validSubmission) throw new Error('Invalid month-end update');
      validateMonthEndTransition(actor, oldItem, nextItem.status);
    } catch {
      throw new ApiError(403, 'Only the assigned person may submit their duty for review.');
    }
  }
}

function getAttemptKey(request, identifier) {
  const forwardedFor = String(request.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const address = forwardedFor || request.socket?.remoteAddress || 'unknown';
  return hashAttemptKey(`${address}\u0000${identifier}`);
}

async function handleLogin(sql, request, response) {
  if (request.method !== 'POST') {
    jsonResponse(response, 405, { error: 'Method not allowed.' }, { Allow: 'POST' });
    return;
  }
  const body = requestBody(request);
  const identifier = typeof body.identifier === 'string' ? body.identifier.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (!identifier || identifier.length > 200 || Array.from(password).length > 128) {
    jsonResponse(response, 401, { error: 'Invalid employee ID or password.' });
    return;
  }

  const attemptKey = getAttemptKey(request, identifier);
  const now = Date.now();
  const recentAttempts = await sql`
    SELECT COUNT(*)::int AS count FROM login_attempts
    WHERE attempt_key = ${attemptKey} AND attempted_at > ${now - 15 * 60 * 1000}
  `;
  await sql`DELETE FROM login_attempts WHERE attempted_at <= ${now - 24 * 60 * 60 * 1000}`;
  if (recentAttempts[0].count >= 8) {
    jsonResponse(response, 429, { error: 'Too many sign-in attempts. Try again later.' });
    return;
  }

  const accounts = await sql`
    SELECT id, password_salt, password_hash, must_change_password, is_superuser
    FROM accounts
    WHERE lower(id) = ${identifier}
      OR lower(emp_code) = ${identifier}
      OR lower(email) = ${identifier}
    LIMIT 1
  `;
  const account = accounts[0];
  const matches = account
    ? passwordMatches(password, account.password_salt, account.password_hash)
    : passwordMatches(password, DUMMY_CREDENTIAL.salt, DUMMY_CREDENTIAL.hash);
  if (!account || !matches) {
    await sql`INSERT INTO login_attempts (attempt_key, attempted_at) VALUES (${attemptKey}, ${now})`;
    jsonResponse(response, 401, { error: 'Invalid employee ID or password.' });
    return;
  }

  await sql`DELETE FROM login_attempts WHERE attempt_key = ${attemptKey}`;
  const token = randomBytes(32).toString('base64url');
  const expiresAt = now + SESSION_DURATION_MS;
  await sql`
    INSERT INTO sessions (token_hash, user_id, expires_at, created_at)
    VALUES (${hashSessionToken(token)}, ${account.id}, ${expiresAt}, ${new Date(now).toISOString()})
  `;
  jsonResponse(response, 200, {
    userId: account.id,
    mustChangePassword: Boolean(account.must_change_password),
    isSuperUser: Boolean(account.is_superuser)
  }, { 'Set-Cookie': cookieHeader(request, token, SESSION_DURATION_MS / 1000) });
}

async function handleRequestWithDatabase(request, response, route, sql) {
  const currentSession = await getSession(sql, request);
  const passwordChangeAllowedRoutes = new Set([
    '/api/auth/login',
    '/api/auth/session',
    '/api/auth/password',
    '/api/auth/logout'
  ]);
  if (currentSession?.mustChangePassword && !passwordChangeAllowedRoutes.has(route)) {
    jsonResponse(response, 403, { error: 'Change your password before using this application feature.' });
    return;
  }

  if (route === '/api/auth/login') {
    await handleLogin(sql, request, response);
    return;
  }
  if (route === '/api/realtime/auth' && request.method === 'POST') {
    if (!currentSession) {
      jsonResponse(response, 401, { error: 'Sign in is required.' });
      return;
    }
    const body = requestBody(request);
    try {
      const authorization = authorizeAppDataChannel(body.socket_id, body.channel_name);
      jsonResponse(response, 200, authorization);
    } catch (error) {
      if (Number.isInteger(error?.status)) {
        jsonResponse(response, error.status, { error: error.message });
        return;
      }
      throw error;
    }
    return;
  }
  if (route === '/api/auth/session' && request.method === 'GET') {
    if (!currentSession) {
      jsonResponse(response, 401, { error: 'Sign in is required.' }, {
        'Set-Cookie': cookieHeader(request, '', 0)
      });
      return;
    }
    jsonResponse(response, 200, {
      userId: currentSession.userId,
      mustChangePassword: currentSession.mustChangePassword,
      isSuperUser: currentSession.isSuperUser
    });
    return;
  }
  if (route === '/api/auth/password' && request.method === 'POST') {
    if (!currentSession) {
      jsonResponse(response, 401, { error: 'Your sign-in has expired. Sign in again.' });
      return;
    }
    const body = requestBody(request);
    const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
    const accounts = await sql`
      SELECT password_salt, password_hash FROM accounts WHERE id = ${currentSession.userId} LIMIT 1
    `;
    const account = accounts[0];
    if (!passwordMatches(currentPassword, account.password_salt, account.password_hash)) {
      jsonResponse(response, 400, { error: 'Current password is incorrect.' });
      return;
    }
    const length = Array.from(newPassword).length;
    if (length < PASSWORD_MIN_LENGTH || length > 128) {
      jsonResponse(response, 400, { error: 'Choose a password between 8 and 128 characters.' });
      return;
    }
    if (newPassword === currentPassword) {
      jsonResponse(response, 400, { error: 'Your new password must be different from the current password.' });
      return;
    }
    const credential = hashPassword(newPassword);
    await sql`
      UPDATE accounts SET password_salt = ${credential.salt}, password_hash = ${credential.hash},
        must_change_password = FALSE, updated_at = ${new Date().toISOString()}
      WHERE id = ${currentSession.userId}
    `;
    await sql`
      DELETE FROM sessions
      WHERE user_id = ${currentSession.userId} AND token_hash <> ${currentSession.tokenHash}
    `;
    jsonResponse(response, 200, { changed: true, mustChangePassword: false });
    return;
  }
  if (route === '/api/auth/logout' && request.method === 'POST') {
    if (currentSession) {
      await sql`DELETE FROM sessions WHERE token_hash = ${currentSession.tokenHash}`;
    }
    jsonResponse(response, 200, { signedOut: true }, {
      'Set-Cookie': cookieHeader(request, '', 0)
    });
    return;
  }
  if (route === '/api/auth/admin-reset-password' && request.method === 'POST') {
    if (!currentSession) {
      jsonResponse(response, 401, { error: 'Sign in is required.' });
      return;
    }
    if (!currentSession.isSuperUser) {
      jsonResponse(response, 403, { error: 'Only the Super User can reset employee passwords.' });
      return;
    }
    const body = requestBody(request);
    const targetUserId = typeof body.userId === 'string' ? body.userId : '';
    const temporaryPassword = typeof body.temporaryPassword === 'string' ? body.temporaryPassword : '';
    if (!targetUserId || targetUserId === 'superuser') {
      jsonResponse(response, 400, { error: 'Choose a valid employee account to reset.' });
      return;
    }
    const length = Array.from(temporaryPassword).length;
    if (length < PASSWORD_MIN_LENGTH || length > 128) {
      jsonResponse(response, 400, { error: 'Temporary passwords must be between 8 and 128 characters.' });
      return;
    }
    const targets = await sql`
      SELECT id FROM accounts WHERE id = ${targetUserId} AND is_superuser = FALSE LIMIT 1
    `;
    if (!targets[0]) {
      jsonResponse(response, 404, { error: 'Employee account not found.' });
      return;
    }
    const credential = hashPassword(temporaryPassword);
    const resetAt = new Date().toISOString();
    await sql`
      UPDATE accounts SET password_salt = ${credential.salt}, password_hash = ${credential.hash},
        must_change_password = TRUE, updated_at = ${resetAt}
      WHERE id = ${targetUserId}
    `;
    await sql`DELETE FROM sessions WHERE user_id = ${targetUserId}`;
    await sql`
      INSERT INTO password_reset_audit (actor_id, target_user_id, created_at)
      VALUES (${currentSession.userId}, ${targetUserId}, ${resetAt})
    `;
    jsonResponse(response, 200, { reset: true, mustChangePassword: true });
    return;
  }
  if (route === '/api/app-data' && request.method === 'GET') {
    if (!currentSession) {
      jsonResponse(response, 401, { error: 'Sign in is required.' });
      return;
    }
    const rows = await sql`
      SELECT data_key, value_json FROM app_data
      WHERE scope = 'shared' OR scope = ${currentSession.userId}
    `;
    const values = {};
    for (const row of rows) {
      if (row.data_key === 'pettyCashState' && currentSession.userId !== 'dinithi') continue;
      values[row.data_key] = JSON.parse(row.value_json);
    }
    jsonResponse(response, 200, { values, realtime: getPusherStatus() });
    return;
  }
  if (route === '/api/app-data' && request.method === 'PUT') {
    if (!currentSession) {
      jsonResponse(response, 401, { error: 'Sign in is required.' });
      return;
    }
    const body = requestBody(request);
    if (typeof body.key !== 'string' || !APP_DATA_KEYS.has(body.key) || !Object.hasOwn(body, 'value')) {
      jsonResponse(response, 400, { error: 'Application data key or value is invalid.' });
      return;
    }
    if (body.key === 'pettyCashState' && currentSession.userId !== 'dinithi') {
      jsonResponse(response, 403, { error: 'You are not authorized to update this private data.' });
      return;
    }
    if (
      ['financeGpsActivities', 'financeGpsMonthlyActivities', 'financeGpsSettings', 'financeGpsManagerNotes'].includes(body.key) &&
      !canManageFacilities1414({ id: currentSession.userId, isSuperUser: currentSession.isSuperUser })
    ) {
      jsonResponse(response, 403, { error: 'You are not authorized to update Finance GPS data.' });
      return;
    }
    const initialized = Boolean(body.initialize);
    const sanitized = normalizeAppDataValue(body.key, body.value, currentSession.userId);
    const updatedAt = new Date().toISOString();
    if (body.key === 'dashboardPreferences') {
      if (initialized) {
        await sql`
          INSERT INTO app_data (scope, data_key, value_json, updated_at)
          VALUES (${currentSession.userId}, ${body.key}, ${JSON.stringify(sanitized)}, ${updatedAt})
          ON CONFLICT (scope, data_key) DO NOTHING
        `;
      } else {
        await sql`
          INSERT INTO app_data (scope, data_key, value_json, updated_at)
          VALUES (${currentSession.userId}, ${body.key}, ${JSON.stringify(sanitized)}, ${updatedAt})
          ON CONFLICT (scope, data_key) DO UPDATE
          SET value_json = EXCLUDED.value_json, updated_at = EXCLUDED.updated_at
        `;
      }
      const realtime = SHARED_APP_DATA_KEYS.has(body.key)
        ? await publishAppDataUpdate({
          key: body.key,
          actorId: currentSession.userId,
          updatedAt
        })
        : { status: 'not_applicable' };
      jsonResponse(response, 200, { saved: true, realtime });
      return;
    }
    if (!SHARED_APP_DATA_KEYS.has(body.key)) {
      jsonResponse(response, 400, { error: 'Application data key is invalid.' });
      return;
    }
    if (body.key === 'monthEndItems') {
      await validateMonthEndWrite(sql, currentSession.userId, sanitized, initialized);
    }
    let storedValue = sanitized;
    if (body.key === 'avatarGenders') {
      const previousRows = await sql`
        SELECT value_json FROM app_data WHERE scope = 'shared' AND data_key = 'avatarGenders' LIMIT 1
      `;
      const previous = previousRows[0] ? JSON.parse(previousRows[0].value_json) : {};
      storedValue = {
        ...Object.fromEntries(ACCOUNTS.map(account => [account.id, 'unspecified'])),
        ...previous,
        [currentSession.userId]: sanitized[currentSession.userId] ||
          previous[currentSession.userId] || 'unspecified'
      };
    }
    if (initialized) {
      await sql`
        INSERT INTO app_data (scope, data_key, value_json, updated_at)
        VALUES ('shared', ${body.key}, ${JSON.stringify(storedValue)}, ${updatedAt})
        ON CONFLICT (scope, data_key) DO NOTHING
      `;
    } else {
      await sql`
        INSERT INTO app_data (scope, data_key, value_json, updated_at)
        VALUES ('shared', ${body.key}, ${JSON.stringify(storedValue)}, ${updatedAt})
        ON CONFLICT (scope, data_key) DO UPDATE
        SET value_json = EXCLUDED.value_json, updated_at = EXCLUDED.updated_at
      `;
    }
    const realtime = await publishAppDataUpdate({
      key: body.key,
      actorId: currentSession.userId,
      updatedAt
    });
    jsonResponse(response, 200, { saved: true, realtime });
    return;
  }
  jsonResponse(response, 404, { error: 'Not found.' });
}

export default async function handleVercelApi(request, response) {
  const route = new URL(request.url || '/', 'https://vercel.invalid').pathname;
  if (
    !route.startsWith('/api/auth/') &&
    route !== '/api/app-data' &&
    route !== '/api/realtime/auth'
  ) {
    jsonResponse(response, 404, { error: 'Not found.' });
    return;
  }
  try {
    const sql = await databaseForRequest();
    await handleRequestWithDatabase(request, response, route, sql);
  } catch (error) {
    if (error instanceof ApiError) {
      jsonResponse(response, error.status, { error: error.message });
      return;
    }
    console.error('Vercel application database request failed:', error);
    jsonResponse(response, 500, {
      error: 'The application database request could not be completed. Check the Vercel function logs.'
    });
  }
}
