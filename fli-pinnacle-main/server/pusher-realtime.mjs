import Pusher from 'pusher';

const APP_DATA_CHANNEL = 'private-app-data';
const APP_DATA_EVENT = 'app-data.updated';
const CONFIGURATION_KEYS = [
  'PUSHER_APP_ID',
  'PUSHER_KEY',
  'PUSHER_SECRET',
  'PUSHER_CLUSTER'
];

export class PusherConfigurationError extends Error {
  constructor(missingKeys) {
    super(`Pusher is not configured. Missing: ${missingKeys.join(', ')}.`);
    this.status = 503;
    this.missingKeys = missingKeys;
  }
}

function getConfiguration() {
  const missingKeys = CONFIGURATION_KEYS.filter(key => !process.env[key]);
  return {
    missingKeys,
    isConfigured: missingKeys.length === 0,
    hasAnyValues: CONFIGURATION_KEYS.some(key => process.env[key])
  };
}

function createPusherClient() {
  const { missingKeys } = getConfiguration();
  if (missingKeys.length > 0) throw new PusherConfigurationError(missingKeys);

  return new Pusher({
    appId: process.env.PUSHER_APP_ID,
    key: process.env.PUSHER_KEY,
    secret: process.env.PUSHER_SECRET,
    cluster: process.env.PUSHER_CLUSTER,
    useTLS: true
  });
}

export function getPusherStatus() {
  const { missingKeys, isConfigured, hasAnyValues } = getConfiguration();
  return {
    status: isConfigured ? 'configured' : hasAnyValues ? 'misconfigured' : 'not_configured',
    missingKeys
  };
}

export async function publishAppDataUpdate({ key, actorId, updatedAt }) {
  const status = getPusherStatus();
  if (status.status !== 'configured') return status;

  try {
    await createPusherClient().trigger(APP_DATA_CHANNEL, APP_DATA_EVENT, {
      key,
      actorId,
      updatedAt
    });
    return { status: 'published' };
  } catch (error) {
    console.error('Pusher could not publish an application data update:', error);
    return { status: 'failed' };
  }
}

export function authorizeAppDataChannel(socketId, channelName) {
  if (channelName !== APP_DATA_CHANNEL || !/^\d+\.\d+$/.test(socketId || '')) {
    const error = new Error('Invalid Pusher channel authorization request.');
    error.status = 400;
    throw error;
  }

  return createPusherClient().authorizeChannel(socketId, channelName);
}
