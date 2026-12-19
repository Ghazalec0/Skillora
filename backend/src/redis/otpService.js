import crypto from 'crypto'
import { HTTP_STATUS, environment } from '../config/index.config.js';
import { AppError } from '../utils/AppError.util.js';
import { createOtpSchema, verifyOtpSchema } from '../validation/auth.schema.js'
import redisClient from './redisClient.js'

/////////////////////////////////////////////////////////////////////

// Codes live in Redis. If Redis is down or slow the code is kept in this server's memory instead,
// so sign up and password reset still work (and never hang) instead of failing with a Redis timeout.
const memoryStore = new Map()
const REDIS_WAIT_MS = 2500

const withTimeout = (promise) => {
  let timer
  return Promise.race([
    promise,
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Redis timeout')), REDIS_WAIT_MS) }),
  ]).finally(() => clearTimeout(timer))
}

const store = {
  async get(key) {
    if (redisClient.isReady) {
      try { const v = await withTimeout(redisClient.get(key)); if (v) return v } catch { /* fall back to memory */ }
    }
    const item = memoryStore.get(key)
    if (!item) return null
    if (Date.now() > item.expires) { memoryStore.delete(key); return null }
    return item.value
  },
  async set(key, value, ttlSeconds) {
    if (redisClient.isReady) {
      try { await withTimeout(redisClient.setEx(key, ttlSeconds, value)); memoryStore.delete(key); return } catch { /* fall back to memory */ }
    }
    memoryStore.set(key, { value, expires: Date.now() + ttlSeconds * 1000 })
  },
  async keep(key, value) {
    const item = memoryStore.get(key)
    if (item) { item.value = value; return }
    if (redisClient.isReady) {
      try { await withTimeout(redisClient.set(key, value, { KEEPTTL: true })) } catch { /* nothing else to update */ }
    }
  },
  async del(key) {
    memoryStore.delete(key)
    if (redisClient.isReady) {
      try { await withTimeout(redisClient.del(key)) } catch { /* the code expires by itself */ }
    }
  },
}

const hashOtp = (otp) => crypto.createHash('sha256').update(otp).digest('hex')

export const generateSecureOtp = () => {
   return crypto.randomInt(100000, 1000000).toString()
}

/////////////////////////////////////////////////////////////////////

export const saveOtp = async (schemaPayload) => {
  const { value, error: schemaError } = createOtpSchema.validate(schemaPayload)
  if (schemaError) {
    throw new AppError(
      `Schema validation failed: ${schemaError.message}`,
      HTTP_STATUS.UNPROCESSABLE_ENTITY,
      { cause: schemaError },
    )
  }

  const { email, otp, userData } = value

  const data = JSON.stringify({
    otp: hashOtp(otp),
    attempts: 5,
    userData,
  })

  await store.set(`otp:${email}`, data, environment.OTP_TTL)
}

/////////////////////////////////////////////////////////////////////

export const verifyOtp = async (schemaPayload) => {
  const { value, error: schemaError } = verifyOtpSchema.validate(schemaPayload)
  if (schemaError) {
    throw new AppError(
      `Schema validation failed: ${schemaError.message}`,
      HTTP_STATUS.UNPROCESSABLE_ENTITY,
      { cause: schemaError },
    )
  }

  const { email, otp } = value
  const key = `otp:${email}`

  const dataString = await store.get(key)
  if (!dataString) {
    throw new AppError('OTP expired or not found', HTTP_STATUS.NOT_FOUND)
  }

  const data = JSON.parse(dataString)
  const { otp: storedOtp, attempts, userData } = data

  if (attempts <= 0) {
    await store.del(key)
    throw new AppError('Maximum attempts reached', HTTP_STATUS.TOO_MANY_REQUESTS)
  }

  const isValid = hashOtp(otp) === storedOtp

  if (!isValid) {
    data.attempts -= 1
    await store.keep(key, JSON.stringify(data))
    throw new AppError(`Invalid OTP. ${data.attempts} attempts left.`, HTTP_STATUS.FORBIDDEN)
  }

  await store.del(key)

  return userData
}