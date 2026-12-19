 
 

import crypto from 'crypto' 
import environment from '../config/environment.js';

const ALGORITHM = 'aes-256-gcm';
const DEFAULT_KEY = environment.encryptionKey || 'mahara_pro_32_chars_key_1234567890123456'; 

const getKey = (secretkey) => {
  return crypto.createHash('sha256').update(secretkey).digest();
};

export const Encryption = async ({ value, secretkey = DEFAULT_KEY } = {}) => {
  if (!value) throw new Error('Encryption value is required');
  
  const iv = crypto.randomBytes(12);
  const key = getKey(secretkey);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  
  const stringValue = typeof value === 'string' ? value : JSON.stringify(value);
  
  let encrypted = cipher.update(stringValue, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  
  const authTag = cipher.getAuthTag().toString('hex');
  
  return `${iv.toString('hex')}:${authTag}:${encrypted}`;
};

export const Decryption = async ({ cipher, secretkey = DEFAULT_KEY } = {}) => {
  if (!cipher) throw new Error('Decryption cipher is required');
  
  try {
    const parts = cipher.split(':');
    if (parts.length !== 3) throw new Error('Invalid cipher format');
    
    const iv = Buffer.from(parts[0], 'hex');
    const authTag = Buffer.from(parts[1], 'hex');
    const encryptedText = parts[2];
    
    const key = getKey(secretkey);
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);
    
    let decrypted = decipher.update(encryptedText, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    try {
      return JSON.parse(decrypted);
    } catch {
      return decrypted;
    }
  } catch (error) {
    throw new Error(`Decryption failed: Invalid cipher or secret key.`);
  }
};