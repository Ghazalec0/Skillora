import environment from '../config/environment.js';

// BullMQ only works with ioredis, never with the node-redis client used elsewhere in the app.
// Passing it the node-redis client (or { url } to ioredis, which ioredis ignores) made every
// queue.add() hang, which is what broke sign up ("Command timed out ... waiting to be sent").
// Here the REDIS_URL is turned into proper ioredis options (Upstash "rediss://" gets TLS).
const parse = () => {
  const u = new URL(environment.redisUrl || 'redis://127.0.0.1:6379');
  return {
    host: u.hostname,
    port: Number(u.port || 6379),
    ...(u.username && { username: decodeURIComponent(u.username) }),
    ...(u.password && { password: decodeURIComponent(u.password) }),
    ...(u.pathname && u.pathname.length > 1 && { db: Number(u.pathname.slice(1)) || 0 }),
    ...(u.protocol === 'rediss:' && { tls: { servername: u.hostname } }),
  };
};

// Workers: wait for Redis as long as needed (BullMQ requires maxRetriesPerRequest: null)
export const workerConnection = () => ({ ...parse(), maxRetriesPerRequest: null, enableReadyCheck: false });

// Queues (producers): fail fast when Redis is down, so a request never hangs; the caller falls back
export const queueConnection = () => ({ ...parse(), maxRetriesPerRequest: 1, enableOfflineQueue: false, connectTimeout: 5000 });
