export const PETTY_CASH_FLOAT = 75000;
export const PETTY_CASH_LOW_BALANCE_THRESHOLD = 10000;

export const PETTY_CASH_JOB = {
  id: 't-din-2',
  ownerId: 'dinithi',
  approverId: 'hansi',
  title: 'Petty Cash Float Count, Sheet Checking & Pass Entries',
  floatLimit: PETTY_CASH_FLOAT,
  balance: PETTY_CASH_FLOAT,
  transactions: [
    { id: 'pc-1', date: '2026-11-30', description: 'Office stationery reimbursement', type: 'expense', amount: 2450 },
    { id: 'pc-2', date: '2026-11-29', description: 'Branch transport allowance', type: 'expense', amount: 1800 },
    { id: 'pc-3', date: '2026-11-28', description: 'Monthly petty-cash replenishment', type: 'top-up', amount: 15000 },
    { id: 'pc-4', date: '2026-11-27', description: 'Courier charges', type: 'expense', amount: 1750 },
    { id: 'pc-5', date: '2026-11-26', description: 'Tea and meeting refreshments', type: 'expense', amount: 1225 }
  ]
};

export function canViewPettyCash(actor) {
  return Boolean(actor && actor.id === PETTY_CASH_JOB.ownerId);
}

export function isPettyCashLowBalance(job) {
  return Boolean(
    job &&
    Number.isSafeInteger(job.balance) &&
    job.balance < PETTY_CASH_LOW_BALANCE_THRESHOLD
  );
}

export function canRequestPettyCashTopUp(actor) {
  return Boolean(actor && actor.id === 'mahasen');
}

export function canApprovePettyCashTopUp(actor, request) {
  return Boolean(
    actor &&
    request &&
    actor.id === PETTY_CASH_JOB.approverId &&
    request.approverId === PETTY_CASH_JOB.approverId &&
    request.requesterId === 'mahasen' &&
    request.jobId === PETTY_CASH_JOB.id &&
    request.targetBalance === PETTY_CASH_FLOAT
  );
}

export function getPettyCashFor(actor, job = PETTY_CASH_JOB) {
  if (!canViewPettyCash(actor) || !job || job.id !== PETTY_CASH_JOB.id) {
    const error = new Error('Forbidden: this petty-cash job is private');
    error.status = 403;
    throw error;
  }
  return { ...job, transactions: [...job.transactions] };
}

export function createInitialPettyCashState() {
  return {
    job: {
      ...PETTY_CASH_JOB,
      transactions: PETTY_CASH_JOB.transactions.map(transaction => ({ ...transaction }))
    },
    topUpRequests: []
  };
}

function isValidPettyCashDate(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

function isValidPettyCashTransaction(transaction) {
  return Boolean(
    transaction &&
    typeof transaction.id === 'string' &&
    isValidPettyCashDate(transaction.date) &&
    typeof transaction.description === 'string' &&
    transaction.description.trim() &&
    ['expense', 'top-up'].includes(transaction.type) &&
    Number.isSafeInteger(transaction.amount) &&
    transaction.amount > 0
  );
}

function isValidPettyCashTopUpRequest(request) {
  return Boolean(
    request &&
    typeof request.id === 'string' &&
    request.jobId === PETTY_CASH_JOB.id &&
    request.requesterId === 'mahasen' &&
    request.approverId === PETTY_CASH_JOB.approverId &&
    request.targetBalance === PETTY_CASH_FLOAT &&
    ['pending', 'approved', 'rejected'].includes(request.status) &&
    typeof request.createdAt === 'string'
  );
}

export function sanitizePettyCashState(state) {
  const initial = createInitialPettyCashState();
  const job = state?.job;
  if (
    !job ||
    job.id !== PETTY_CASH_JOB.id ||
    !Number.isSafeInteger(job.balance) ||
    job.balance < 0 ||
    job.balance > PETTY_CASH_FLOAT ||
    !Array.isArray(job.transactions) ||
    !Array.isArray(state.topUpRequests)
  ) {
    return initial;
  }

  const transactions = job.transactions.filter(isValidPettyCashTransaction).map(transaction => ({
    id: transaction.id,
    date: transaction.date,
    description: transaction.description.trim(),
    type: transaction.type,
    amount: transaction.amount,
    ...(typeof transaction.reference === 'string' && transaction.reference.trim()
      ? { reference: transaction.reference.trim() }
      : {})
  }));
  const topUpRequests = state.topUpRequests
    .filter(isValidPettyCashTopUpRequest)
    .map(request => ({
      id: request.id,
      jobId: request.jobId,
      requesterId: request.requesterId,
      approverId: request.approverId,
      targetBalance: request.targetBalance,
      status: request.status,
      createdAt: request.createdAt,
      reviewedAt: typeof request.reviewedAt === 'string' ? request.reviewedAt : null,
      reviewedById: typeof request.reviewedById === 'string' ? request.reviewedById : null,
      reviewNote: typeof request.reviewNote === 'string' ? request.reviewNote : ''
    }));

  return {
    job: {
      ...initial.job,
      balance: job.balance,
      transactions
    },
    topUpRequests
  };
}

export function recordPettyCashExpense(actor, job, entry) {
  if (!canViewPettyCash(actor)) {
    throw new Error('Only Dinithi may pass entries for this private petty-cash job');
  }
  if (
    !job ||
    job.id !== PETTY_CASH_JOB.id ||
    !Number.isSafeInteger(job.balance) ||
    job.balance < 0 ||
    job.balance > PETTY_CASH_FLOAT ||
    !Array.isArray(job.transactions)
  ) {
    throw new Error('Petty-cash job was not found');
  }

  const description = String(entry?.description || '').trim();
  const amount = Number(entry?.amount);
  if (!description || description.length > 160) {
    throw new Error('Enter a description between 1 and 160 characters');
  }
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new Error('Enter a whole-number amount greater than zero');
  }
  if (amount > job.balance) {
    throw new Error('The entry amount cannot exceed the available petty-cash balance');
  }
  if (!isValidPettyCashDate(entry?.date)) {
    throw new Error('Enter a valid transaction date');
  }

  const reference = String(entry.reference || '').trim();
  if (reference.length > 80) {
    throw new Error('Reference must be 80 characters or fewer');
  }
  const transaction = {
    id: `pc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    date: entry.date,
    description,
    type: 'expense',
    amount,
    ...(reference ? { reference } : {})
  };

  return {
    ...job,
    balance: job.balance - amount,
    transactions: [transaction, ...job.transactions]
  };
}

export function createPettyCashTopUpRequest(
  actor,
  job,
  requests,
  createdAt = new Date().toISOString()
) {
  if (!canRequestPettyCashTopUp(actor)) {
    throw new Error('Only Mahasen may request petty-cash float replenishment');
  }
  if (
    !job ||
    job.id !== PETTY_CASH_JOB.id ||
    !Number.isSafeInteger(job.balance) ||
    job.balance < 0 ||
    job.balance > PETTY_CASH_FLOAT
  ) {
    throw new Error('Petty-cash job state is invalid');
  }
  if (job.balance === PETTY_CASH_FLOAT) {
    throw new Error('No replenishment is needed while the float is at its approved limit');
  }
  if (requests.some(request =>
    request.requesterId === actor.id &&
    request.approverId === PETTY_CASH_JOB.approverId &&
    request.status === 'pending'
  )) {
    throw new Error('A petty-cash replenishment request is already awaiting approval');
  }

  return {
    id: `pct-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    jobId: PETTY_CASH_JOB.id,
    requesterId: actor.id,
    approverId: PETTY_CASH_JOB.approverId,
    targetBalance: PETTY_CASH_FLOAT,
    status: 'pending',
    createdAt,
    reviewedAt: null,
    reviewedById: null,
    reviewNote: ''
  };
}

export function reviewPettyCashTopUp(actor, job, request, decision, reason = '') {
  if (!canApprovePettyCashTopUp(actor, request)) {
    throw new Error('Only Dinithi’s designated superior may review this request');
  }
  if (request.status !== 'pending') {
    throw new Error('This petty-cash replenishment request has already been reviewed');
  }
  if (!['approved', 'rejected'].includes(decision)) {
    throw new Error('Choose approve or reject for this replenishment request');
  }
  const reviewNote = String(reason || '').trim();
  if (decision === 'rejected' && !reviewNote) {
    throw new Error('Enter a reason when rejecting a replenishment request');
  }
  if (
    !job ||
    job.id !== PETTY_CASH_JOB.id ||
    !Number.isSafeInteger(job.balance) ||
    job.balance < 0 ||
    job.balance > PETTY_CASH_FLOAT ||
    !Array.isArray(job.transactions)
  ) {
    throw new Error('Petty-cash job state is invalid');
  }

  const reviewedAt = new Date().toISOString();
  let updatedJob = job;
  if (decision === 'approved') {
    const amount = PETTY_CASH_FLOAT - job.balance;
    if (amount > 0) {
      const transaction = {
        id: `pct-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        date: reviewedAt.slice(0, 10),
        description: 'Approved replenishment to LKR 75,000 float',
        type: 'top-up',
        amount
      };
      updatedJob = {
        ...job,
        balance: PETTY_CASH_FLOAT,
        transactions: [transaction, ...job.transactions]
      };
    }
  }

  return {
    job: updatedJob,
    request: {
      ...request,
      status: decision,
      reviewedAt,
      reviewedById: actor.id,
      reviewNote: decision === 'rejected' ? reviewNote : ''
    }
  };
}

export function getPettyCashTopUpRequestsFor(actor, requests) {
  if (!actor || !Array.isArray(requests)) return [];
  const visibleRequests = actor.id === PETTY_CASH_JOB.approverId
    ? requests.filter(request => request.approverId === actor.id && request.status === 'pending')
    : actor.id === 'mahasen'
      ? requests.filter(request => request.requesterId === actor.id)
      : [];

  return visibleRequests.map(request => ({
    id: request.id,
    jobId: request.jobId,
    requesterId: request.requesterId,
    approverId: request.approverId,
    targetBalance: request.targetBalance,
    status: request.status,
    createdAt: request.createdAt,
    reviewedAt: request.reviewedAt,
    reviewedById: request.reviewedById,
    reviewNote: request.reviewNote
  }));
}

export function canViewMorningReadiness(actor) {
  if (!actor) return false;
  return ['dinithi', 'shani', 'hansi'].includes(actor.id);
}

export function canManageMonthEndItems(actor) {
  return Boolean(actor && (actor.isSuperUser || ['hansi', 'rangika'].includes(actor.id)));
}

export function canManageFacilities1414(actor) {
  return Boolean(actor && (actor.isSuperUser || ['nayomi', 'mahasen', 'kanishka', 'hansi', 'rangika'].includes(actor.id)));
}

export function sanitizeMonthEndItems(items, fallback = []) {
  if (!Array.isArray(items)) return fallback;
  const statuses = ['pending', 'submitted', 'approved', 'rejected'];
  return items.filter(item =>
    item &&
    typeof item.id === 'string' &&
    typeof item.title === 'string' &&
    item.title.trim() &&
    typeof item.ownerId === 'string' &&
    typeof item.approverId === 'string' &&
    isValidPettyCashDate(item.assignmentDate) &&
    isValidPettyCashDate(item.deadlineDate) &&
    item.deadlineDate >= item.assignmentDate &&
    typeof item.dependency === 'string' &&
    statuses.includes(item.status)
  ).map(item => ({
    id: item.id,
    title: item.title.trim(),
    ownerId: item.ownerId,
    assignmentDate: item.assignmentDate,
    deadlineDate: item.deadlineDate,
    approverId: item.approverId,
    dependency: item.dependency,
    status: item.status,
    ...(typeof item.rejectionReason === 'string' ? { rejectionReason: item.rejectionReason } : {}),
    audit: Array.isArray(item.audit)
      ? item.audit.filter(entry =>
        entry &&
        typeof entry.at === 'string' &&
        typeof entry.action === 'string' &&
        typeof entry.actorId === 'string'
      ).map(entry => ({
        at: entry.at,
        action: entry.action,
        actorId: entry.actorId
      }))
      : []
  }));
}

export const MAX_QUICK_LINKS = 100;

export function sanitizeQuickLinks(links) {
  const invalid = () => {
    throw new Error('Quick links must be a valid list of up to 100 HTTP or HTTPS portals.');
  };
  if (!Array.isArray(links) || links.length > MAX_QUICK_LINKS) invalid();

  const ids = new Set();
  return links.map(link => {
    if (!link || typeof link !== 'object' || Array.isArray(link)) invalid();
    const { id, name, desc, url, tag } = link;
    if (
      typeof id !== 'string' || !id.trim() || id.trim().length > 120 ||
      typeof name !== 'string' || !name.trim() || name.trim().length > 80 ||
      typeof desc !== 'string' || !desc.trim() || desc.trim().length > 160 ||
      typeof url !== 'string' || !url.trim() || url.trim().length > 2048 ||
      typeof tag !== 'string' || !tag.trim() || tag.trim().length > 32 ||
      ids.has(id.trim())
    ) invalid();

    let parsedUrl;
    try {
      parsedUrl = new URL(url.trim());
    } catch {
      invalid();
    }
    if (!['http:', 'https:'].includes(parsedUrl.protocol) || !parsedUrl.hostname) invalid();
    ids.add(id.trim());
    return {
      id: id.trim(),
      name: name.trim(),
      desc: desc.trim(),
      url: parsedUrl.href,
      tag: tag.trim()
    };
  });
}

export function sanitizeWidgetPreferences(actor, preferences) {
  const defaults = [
    'quick-links',
    'wifi-drop',
    'staff-directory',
    'finance-gps-summary',
    'collectionpulse-summary',
    'greeting',
    'morning-readiness',
    'recognition',
    'petty-cash',
    'calendar'
  ];
  const hasSavedVisibility = Array.isArray(preferences?.visible);
  const allowed = hasSavedVisibility
    ? preferences.visible.filter(id => defaults.includes(id))
    : defaults;
  const preferenceVersion = Number(preferences?.version || 0);
  if (
    hasSavedVisibility &&
    preferenceVersion < 1 &&
    !allowed.includes('staff-directory')
  ) {
    allowed.push('staff-directory');
  }
  if (
    hasSavedVisibility &&
    preferenceVersion < 2 &&
    !allowed.includes('finance-gps-summary')
  ) {
    allowed.push('finance-gps-summary');
  }
  if (
    hasSavedVisibility &&
    preferenceVersion < 3 &&
    !allowed.includes('collectionpulse-summary')
  ) {
    allowed.push('collectionpulse-summary');
  }
  const order = preferences?.order && Array.isArray(preferences.order)
    ? [...new Set(preferences.order.filter(id => defaults.includes(id)))]
    : defaults;

  const completeOrder = [...order, ...defaults.filter(id => !order.includes(id))];

  return {
    version: 3,
    visible: [...new Set(allowed)].filter(id => id !== 'petty-cash' || canViewPettyCash(actor))
      .filter(id => id !== 'morning-readiness' || canViewMorningReadiness(actor)),
    order: completeOrder.filter(id => id !== 'petty-cash' || canViewPettyCash(actor))
      .filter(id => id !== 'morning-readiness' || canViewMorningReadiness(actor))
  };
}

export function validateMonthEndDates(assignmentDate, deadlineDate) {
  if (!isValidPettyCashDate(assignmentDate) || !isValidPettyCashDate(deadlineDate)) {
    throw new Error('Enter valid assignment and deadline dates.');
  }
  if (deadlineDate < assignmentDate) {
    throw new Error('Deadline must be on or after the assignment date.');
  }
  return true;
}

export function validateMonthEndTransition(actor, item, nextStatus) {
  if (!actor || !item) throw new Error('Unauthorized');
  validateMonthEndDates(item.assignmentDate, item.deadlineDate);

  if (nextStatus === 'submitted') {
    if (actor.id !== item.ownerId) throw new Error('Only the assigned person can submit this duty');
  }
  if (nextStatus === 'approved' || nextStatus === 'rejected') {
    if (actor.id !== item.approverId && !actor.isAdmin) {
      throw new Error('Only the designated approver or an administrator can review this duty');
    }
  }
  return true;
}

export function validateProfilePhoto(file) {
  if (!file) return { valid: false, error: 'A profile photo is required' };
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    return { valid: false, error: 'Profile photos must be JPG, PNG, or WebP' };
  }
  if (file.size > 2 * 1024 * 1024) {
    return { valid: false, error: 'Profile photo must be 2 MB or smaller' };
  }
  return { valid: true };
}

export function canEditProfile(actor, targetUserId) {
  return Boolean(actor && targetUserId && (actor.id === targetUserId || actor.isAdmin));
}

export function createPettyCashPdf(job) {
  const lines = [
    'FLi Pinnacle - Private Petty Cash Report',
    `Job: ${job.title}`,
    `Owner: Dinithi Perera`,
    `Balance: LKR ${Number(job.balance).toLocaleString()}`,
    '',
    'Recent Transactions'
  ];
  job.transactions.forEach(tx => {
    lines.push(`${tx.date} | ${tx.description} | ${tx.type} | LKR ${tx.amount.toLocaleString()}`);
  });

  const escapePdf = value => String(value).replace(/([\\()])/g, '\\$1');
  const stream = `BT\n/F1 11 Tf\n50 790 Td\n${lines.map((line, index) =>
    `${index === 0 ? '' : '0 -18 Td\n'}(${escapePdf(line)}) Tj`
  ).join('\n')}\nET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach(offset => {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return pdf;
}
