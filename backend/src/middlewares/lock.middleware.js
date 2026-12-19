import { HTTP_STATUS } from '../config/constants.js';
import { AppError } from '../utils/index.util.js';

const memoryLocks = new Map();

// Stops the same action from running twice at once (double clicks, two tabs).
// The lock is released as soon as the request is answered; ttlMs is only a safety net
// for a request that never finishes. Before, the lock stayed for the whole ttl even after
// an error, so pressing the button again showed "Operation is currently in progress".
export const withLock = (getKeyFn, ttlMs = 3000) => {
  return (req, res, next) => {
    let key;
    try {
      key = getKeyFn(req);
    } catch {
      return next();
    }
    if (!key) return next();
    key = String(key).toLowerCase();

    const now = Date.now();
    const expireTime = memoryLocks.get(key);
    if (expireTime && now < expireTime) {
      return next(new AppError('errBusy', HTTP_STATUS.CONFLICT));
    }

    memoryLocks.set(key, now + ttlMs);
    const timer = setTimeout(() => memoryLocks.delete(key), ttlMs);
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      clearTimeout(timer);
      if (memoryLocks.get(key) === now + ttlMs) memoryLocks.delete(key);
    };
    res.once('finish', release);
    res.once('close', release);
    return next();
  };
};
