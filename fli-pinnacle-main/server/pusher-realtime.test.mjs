import assert from 'node:assert/strict';
import test from 'node:test';
import {
  authorizeAppDataChannel,
  getPusherStatus
} from './pusher-realtime.mjs';

const configKeys = [
  'PUSHER_APP_ID',
  'PUSHER_KEY',
  'PUSHER_SECRET',
  'PUSHER_CLUSTER'
];

function withPusherConfiguration(values, callback) {
  const previous = Object.fromEntries(configKeys.map(key => [key, process.env[key]]));
  for (const key of configKeys) {
    if (values[key]) process.env[key] = values[key];
    else delete process.env[key];
  }
  try {
    return callback();
  } finally {
    for (const key of configKeys) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  }
}

test('Pusher status reports missing configuration without exposing credentials', () => {
  withPusherConfiguration({}, () => {
    assert.deepEqual(getPusherStatus(), {
      status: 'not_configured',
      missingKeys: configKeys
    });
  });
});

test('Pusher private channel authorization rejects other channels', () => {
  withPusherConfiguration({}, () => {
    assert.throws(
      () => authorizeAppDataChannel('123.456', 'private-unrelated'),
      error => error.status === 400
    );
  });
});

test('Pusher private channel authorization signs the app data channel', () => {
  withPusherConfiguration({
    PUSHER_APP_ID: 'test-app',
    PUSHER_KEY: 'test-key',
    PUSHER_SECRET: 'test-secret',
    PUSHER_CLUSTER: 'mt1'
  }, () => {
    const result = authorizeAppDataChannel('123.456', 'private-app-data');
    assert.equal(typeof result.auth, 'string');
    assert.match(result.auth, /^test-key:[a-f0-9]{64}$/);
  });
});
