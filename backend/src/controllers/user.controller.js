 
import AsyncHandler from 'express-async-handler';
import { HTTP_STATUS } from '../config/constants.js';
import { User } from '../models/User.model.js';
import { ApiResponse, AppError, getPublicId, logger } from '../utils/index.util.js';
import { mediaDeleteQueue, mediaQueue } from '../queue/index.queue.js';
import environment from '../config/environment.js';
import { getCursorPagination } from '../middlewares/Pagination.middleware.js';
import { revokeSessions, setUserContentHidden } from '../utils/account.util.js';

const getManageableUser = async (req) => {
  const { id } = req.params;

  if (req.user._id.toString() === id) {
    throw new AppError('You cannot block, delete or restore your own account.', HTTP_STATUS.BAD_REQUEST);
  }

  const user = await User.findById(id).exec();
  if (!user) throw new AppError('User not found.', HTTP_STATUS.NOT_FOUND);

  if (user.role === 'admin') {
    throw new AppError('Admin accounts cannot be blocked or deleted.', HTTP_STATUS.FORBIDDEN);
  }

  return user;
};
 
 // ------------------1- Create User---------------- 
 export const createUser = AsyncHandler(async (req, res) => {
  const { email, avatar: avatarUrlFromJson, ...userData } = req.body;

  const exists = await User.findOne({ email }).lean().exec();
  if (exists) throw new AppError('User already exists.', HTTP_STATUS.CONFLICT);

  let finalAvatarUrl;

  if (environment.isDevelopment && avatarUrlFromJson) {
    finalAvatarUrl = avatarUrlFromJson;
  } else if (req.file) {
    const job = await mediaQueue.add('upload-image', {
      fileBuffer: req.file.buffer,
      folder: 'user_avatars',
    });
    
    const result = await job.finished();
    if (result?.url) finalAvatarUrl = result.url;
  }

  const user = await User.create({
    email,
    ...userData,
    ...(finalAvatarUrl && { avatar: finalAvatarUrl }),
  });

  res.status(HTTP_STATUS.CREATED).send(ApiResponse('User created successfully.', user));
});

  // ------------------2- Get Users---------------- 

 
export const getUsers = AsyncHandler(async (req, res) => {
  const result = await getCursorPagination(User, req.query, {
    baseQuery: { deletedAt: null },
    searchFields: ['name', 'email', 'location.addressString'],  
    allowedFilters: ['role', 'isActive', 'jobType'], 
    rangeFilters: ['walletBalance'],
    
     geoSearch: {
      locationField: 'location', 
      
    }
  });

  if (!result.data || result.data.length === 0) {
    throw new AppError('No users found in the system.', HTTP_STATUS.NOT_FOUND);
  }

  res.status(HTTP_STATUS.OK).send(ApiResponse('Users retrieved successfully.', result));
});

  // ------------------2.1- Get Deleted Users---------------- 

export const getDeletedUsers = AsyncHandler(async (req, res) => {
  const result = await getCursorPagination(User, req.query, {
    baseQuery: { deletedAt: { $ne: null } },
    searchFields: ['name', 'email'],
    allowedFilters: ['role'],
  });

  if (!result.data || result.data.length === 0) {
    throw new AppError('No deleted users found.', HTTP_STATUS.NOT_FOUND);
  }

  res.status(HTTP_STATUS.OK).send(ApiResponse('Deleted users retrieved successfully.', result));
});

   // ------------------3- Get User By ID---------------- 
 
export const getUserById = AsyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).lean().exec();
  if (!user) throw new AppError('User not found.', HTTP_STATUS.NOT_FOUND);

  res.status(HTTP_STATUS.OK).send(ApiResponse('User retrieved successfully.', user));
});

    // ------------------4- Update User---------------- 
 
export const updateUser = AsyncHandler(async (req, res) => {
  const { id } = req.params;
  const isAdmin = req.user.role === 'admin';
  const isSelf = req.user._id.toString() === id;

  if (!isAdmin && !isSelf) {
    throw new AppError('Not authorized to update this user.', HTTP_STATUS.FORBIDDEN);
  }

  const user = await User.findById(id).exec();
  if (!user) throw new AppError('User not found.', HTTP_STATUS.NOT_FOUND);

  const allowedUpdates = [
    'name', 'bio', 'location', 'skills', 'phone', 'avatar',
  ];

  allowedUpdates.forEach((field) => {
    if (req.body[field] !== undefined) {
      user[field] = req.body[field];
    }
  });

  if (isAdmin) {
    if (req.body.role !== undefined) user.role = req.body.role;
    if (req.body.isEmailVerified !== undefined) user.isEmailVerified = req.body.isEmailVerified;
    if (req.body.badges !== undefined) user.badges = req.body.badges;
    if (req.body.walletBalance !== undefined) user.walletBalance = req.body.walletBalance;
  }

  if (environment.isDevelopment && req.body.avatar !== undefined) {
    user.avatar = req.body.avatar;
  } else if (req.file) {
    const oldId = getPublicId(user.avatar);
    
    if (oldId) {
      await mediaDeleteQueue.add('delete-media', { publicId: oldId }).catch(() => {});
    }

    const job = await mediaQueue.add('upload-image', {
      fileBuffer: req.file.buffer,
      folder: 'user_avatars',
    });

    const result = await job.finished();
    if (result?.url) user.avatar = result.url;
  }

  await user.save();

  res.status(HTTP_STATUS.OK).send(ApiResponse('User updated successfully.', user));
});

   // ------------------5- Delete User (Soft Delete)----------------
 
export const deleteUser = AsyncHandler(async (req, res) => {
  const user = await getManageableUser(req);

  if (user.deletedAt) {
    throw new AppError('User is already deleted.', HTTP_STATUS.CONFLICT);
  }

  user.softDelete({ adminId: req.user._id });
  await user.save({ validateBeforeSave: false });

  await revokeSessions(user._id);
  await setUserContentHidden(user._id, true);

  logger.info(`[User Controller] User (${user._id}) soft deleted by Admin (${req.user._id}).`);

  res.status(HTTP_STATUS.OK).send(ApiResponse('User deleted successfully.', user));
});

   // ------------------5.1- Block User----------------

export const blockUser = AsyncHandler(async (req, res) => {
  const user = await getManageableUser(req);

  if (user.deletedAt) {
    throw new AppError('This user is deleted. Restore the user first.', HTTP_STATUS.CONFLICT);
  }

  if (!user.isActive) {
    throw new AppError('User is already blocked.', HTTP_STATUS.CONFLICT);
  }

  user.block({ adminId: req.user._id, reason: req.body?.reason });
  await user.save({ validateBeforeSave: false });

  await revokeSessions(user._id);
  await setUserContentHidden(user._id, true);

  logger.info(`[User Controller] User (${user._id}) blocked by Admin (${req.user._id}).`);

  res.status(HTTP_STATUS.OK).send(ApiResponse('User blocked successfully.', user));
});

   // ------------------5.2- Unblock User----------------

export const unblockUser = AsyncHandler(async (req, res) => {
  const user = await getManageableUser(req);

  if (user.deletedAt) {
    throw new AppError('This user is deleted. Restore the user first.', HTTP_STATUS.CONFLICT);
  }

  if (user.isActive) {
    throw new AppError('User is not blocked.', HTTP_STATUS.CONFLICT);
  }

  user.unblock();
  await user.save({ validateBeforeSave: false });

  await setUserContentHidden(user._id, false);

  logger.info(`[User Controller] User (${user._id}) unblocked by Admin (${req.user._id}).`);

  res.status(HTTP_STATUS.OK).send(ApiResponse('User unblocked successfully.', user));
});

   // ------------------5.3- Restore Deleted User----------------

export const restoreUser = AsyncHandler(async (req, res) => {
  const user = await getManageableUser(req);

  if (!user.deletedAt) {
    throw new AppError('User is not deleted.', HTTP_STATUS.CONFLICT);
  }

  user.restore();
  await user.save({ validateBeforeSave: false });

  // A user who was blocked before being deleted stays blocked, so the content stays hidden too
  if (user.isActive) await setUserContentHidden(user._id, false);

  logger.info(`[User Controller] User (${user._id}) restored by Admin (${req.user._id}).`);

  res.status(HTTP_STATUS.OK).send(ApiResponse('User restored successfully.', user));
});

    // ------------------6- Get Profile----------------
 
export const getprofile = AsyncHandler(async (req, res) => {
  const userId = req.user._id;
  const user = await User.findById(userId).lean().exec();
  if (!user) {
    throw new AppError('User not found.', HTTP_STATUS.NOT_FOUND);
  }

  res.status(HTTP_STATUS.OK).send(ApiResponse('User profile retrieved successfully.', { user }));
});

    // ------------------7- Delete All Users (Soft Delete) ----------------

 
export const deleteAllUsers = AsyncHandler(async (req, res) => {
  const users = await User.find({ role: { $ne: 'admin' }, deletedAt: null }).select('_id').lean().exec();

  if (users.length === 0) {
    return res.status(HTTP_STATUS.NOT_FOUND).send(
    ApiResponse(` No users found in the system.`)
  );
  }

  const userIds = users.map((user) => user._id);

  await User.updateMany(
    { _id: { $in: userIds } },
    { isActive: false, deletedAt: new Date(), deletedBy: req.user._id }
  ).exec();

  await setUserContentHidden(userIds, true);

  const chunkSize = 50;
  for (let i = 0; i < userIds.length; i += chunkSize) {
    await Promise.all(userIds.slice(i, i + chunkSize).map((userId) => revokeSessions(userId)));
  }

  logger.info(`[User Controller] ${userIds.length} users soft deleted by Admin (${req.user._id}).`);

  res.status(HTTP_STATUS.OK).send(
    ApiResponse(`Successfully deleted ${userIds.length} users from the system.`)
  );
});