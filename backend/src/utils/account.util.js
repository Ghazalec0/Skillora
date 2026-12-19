import { User, Service, JobPost } from '../models/index.model.js';
import { revokeUserSessions } from '../redis/jwtService.js';
import logger from './logger.util.js';

// A blocked or deleted user must lose access immediately, so every active session is revoked
export const revokeSessions = async (userId) => {
  try {
    await revokeUserSessions(userId);
  } catch (error) {
    logger.error({ message: 'Failed to revoke user sessions', userId: userId.toString(), error: error.message });
  }
};

// While a user is blocked or deleted, the services / job posts they published are hidden from the public.
// Their data stays untouched and everything comes back as soon as the user is unblocked or restored.
export const setUserContentHidden = async (userIds, hidden) => {
  const ids = Array.isArray(userIds) ? userIds : [userIds];
  const from = hidden ? { $ne: true } : true;

  try {
    await Promise.all([
      Service.updateMany({ owner: { $in: ids }, hiddenByBan: from }, { hiddenByBan: hidden }).exec(),
      JobPost.updateMany({ client: { $in: ids }, hiddenByBan: from }, { hiddenByBan: hidden }).exec(),
    ]);
  } catch (error) {
    logger.error({ message: 'Failed to update user content visibility', hidden, error: error.message });
  }
};

// A timed ban opens by itself when its date passes: the account and its posts come back
export const liftExpiredBan = async (user) => {
  if (!user.banExpired()) return false;
  user.unblock();
  await user.save({ validateBeforeSave: false });
  await setUserContentHidden(user._id, false);
  logger.info(`[Account] The timed ban of User (${user._id}) ended and the account was opened again.`);
  return true;
};

// Runs every few minutes so posts of a user whose ban ended are shown again even if the user never logs in
export const liftAllExpiredBans = async () => {
  const users = await User.find({ isActive: false, deletedAt: null, blockedUntil: { $ne: null, $lte: new Date() } }).exec();
  for (const user of users) await liftExpiredBan(user);
  return users.length;
};
