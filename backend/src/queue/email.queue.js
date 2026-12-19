import { createQueue, addWithTimeout } from './sync.queue.js';
import { sendEmail } from '../utils/sendEmail.util.js';
import logger from '../utils/logger.util.js';

export const emailQueue = createQueue('email-queue');

// Used where the person is waiting for the e-mail (sign-up code, password reset code):
// the queue is tried first; if Redis is slow or down the e-mail is sent right away instead,
// so the request never hangs and the code still arrives.
export const deliverEmail = async ({ to, subject, html }) => {
  try {
    await addWithTimeout(emailQueue, 'send-email', { to, subject, html });
  } catch (error) {
    logger.warn(`[Email] queue unavailable (${error.message}), sending directly`);
    await sendEmail({ to, subject, html });
  }
};
