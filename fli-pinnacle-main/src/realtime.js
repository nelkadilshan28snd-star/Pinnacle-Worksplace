import Pusher from 'pusher-js';

export function createAppDataRealtimeClient() {
  const missingKeys = [];
  if (!import.meta.env.VITE_PUSHER_KEY) missingKeys.push('VITE_PUSHER_KEY');
  if (!import.meta.env.VITE_PUSHER_CLUSTER) missingKeys.push('VITE_PUSHER_CLUSTER');
  if (missingKeys.length > 0) return { client: null, missingKeys };

  return {
    client: new Pusher(import.meta.env.VITE_PUSHER_KEY, {
      cluster: import.meta.env.VITE_PUSHER_CLUSTER,
      channelAuthorization: {
        endpoint: '/api/realtime/auth',
        transport: 'ajax'
      }
    }),
    missingKeys
  };
}
