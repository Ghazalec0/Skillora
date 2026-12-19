import AsyncHandler from 'express-async-handler';
import { HTTP_STATUS,environment } from '../config/index.config.js';
import { JobPost } from '../models/JobPost.model.js';
import { ApiResponse, AppError,logger } from '../utils/index.util.js';
import { mediaQueue, mediaDeleteQueue, notificationQueue } from '../queue/index.queue.js';
 
 import { getCursorPagination } from '../middlewares/Pagination.middleware.js';

 // 1----- Create Job Post------------
 export const createJob = AsyncHandler(async (req, res) => {
  if (req.user.role === 'provider') {
    throw new AppError('Providers are not authorized to create job posts.', HTTP_STATUS.FORBIDDEN);
  }

  const client = req.user._id;
  const { title, description, ...jobData } = req.body;
  const { attachments: attachmentsFromJson } = req.body;

   const existingJob = await JobPost.findOne({
    client,
    $or: [
      { title: title.trim() },
      { description: description.trim() }
    ]
  });

  if (existingJob) {
    throw new AppError('You have already created a job post with a similar title or description.', HTTP_STATUS.CONFLICT);
  }

  let attachments = [];

  if (req.files && req.files.length > 0) {
    try {
      const uploadPromises = req.files.map(async (file) => {
        const job = await mediaQueue.add('upload-image', {
          fileBuffer: file.buffer,
          folder: 'job_attachments',
        });
        
        const result = await job.finished({ timeout: 15000 }).catch(() => {
          throw new Error('Media upload timed out.');
        });

        if (!result?.url || !result?.public_id) {
          throw new Error('Failed to upload one or more attachments.');
        }

        return {
          url: result.url,
          public_id: result.public_id,
        };
      });

      attachments = await Promise.all(uploadPromises);
    } catch (error) {
      throw new AppError(`Media upload failed: ${error.message}`, HTTP_STATUS.INTERNAL_SERVER_ERROR);
    }
  } 
  else if (attachmentsFromJson && Array.isArray(attachmentsFromJson)) {
    if (environment.isDevelopment) {
      const isValidFormat = attachmentsFromJson.every(att => att.url && att.public_id);
      
      if (!isValidFormat) {
        throw new AppError('Each attachment in JSON must contain both url and public_id properties.', HTTP_STATUS.BAD_REQUEST);
      }

      attachments = attachmentsFromJson;
      logger.warn('[Job Controller] Using JSON attachment payloads in Development mode.');
    } else {
      throw new AppError('Attachments must be uploaded as multipart/form-data files in production.', HTTP_STATUS.BAD_REQUEST);
    }
  }

   const jobPost = await JobPost.create({
    title,
    description,
    ...jobData,
    client,
    attachments,
  });

   await notificationQueue.add('send-job-match-alerts', {
    jobId: jobPost._id,
    jobTitle: jobPost.title,
    categories: jobPost.categories,
    skillsRequired: jobPost.skillsRequired,
    jobType: jobPost.jobType,
    location: jobPost.location,
    clientId: client,
  });

  logger.info(`[Job Controller] Job created successfully (${jobPost._id}) and notification job dispatched.`);

  res.status(HTTP_STATUS.CREATED).send(
    ApiResponse('Job post created successfully.', jobPost)
  );
});

 // 2---------- Get All Job Posts-------------  
 export const getJobs = AsyncHandler(async (req, res) => {
  const result = await getCursorPagination(JobPost, req.query, {
    baseQuery: { hiddenByBan: { $ne: true } },
    searchFields: ['title', 'description', 'skillsRequired'],  
    allowedFilters: [
      'status', 
      'jobType', 
      'budgetType', 
      'categories', 
      'skillsRequired',
      'location.addressString' 
    ],  
    rangeFilters: ['budget.min', 'budget.max']  
  });

  if (!result.data || result.data.length === 0) {
    throw new AppError('No job posts found.', HTTP_STATUS.NOT_FOUND);
  }

  res.status(HTTP_STATUS.OK).send(ApiResponse('Job posts retrieved successfully.', result));
});

 
// 3- ----------Get Job By ID------------  
 export const getJobById = AsyncHandler(async (req, res) => {
  const job = await JobPost.findOneAndUpdate(
    { _id: req.params.id, hiddenByBan: { $ne: true } },
    { $inc: { viewsCount: 1 } },
    { new: true }
  )
    .populate('client', 'name email avatar')
    .lean()
    .exec();

  if (!job) throw new AppError('Job post not found.', HTTP_STATUS.NOT_FOUND);

  res.status(HTTP_STATUS.OK).send(ApiResponse('Job post retrieved successfully.', job));
});

 // 4-------- Update Job Post-----------  
 export const updateJob = AsyncHandler(async (req, res) => {
  const { id } = req.params;
  const job = await JobPost.findById(id).exec();

  if (!job) throw new AppError('Job post not found.', HTTP_STATUS.NOT_FOUND);

  const isAdmin = req.user.role === 'admin';
  const isOwner = job.client.toString() === req.user._id.toString();

  if (!isAdmin && !isOwner) {
    throw new AppError('Not authorized to update this job post.', HTTP_STATUS.FORBIDDEN);
  }

  const allowedUpdates = [
    'title', 'description', 'categories', 'budgetType', 
    'budget', 'skillsRequired', 'jobType', 'location', 'status', 'isActive'
  ];

  allowedUpdates.forEach((field) => {
    if (req.body[field] !== undefined) {
      job[field] = req.body[field];
    }
  });

   const { attachments: attachmentsFromJson } = req.body;
  let newAttachments = null;

   if (req.files && req.files.length > 0) {
     if (job.attachments && job.attachments.length > 0) {
      for (const att of job.attachments) {
        if (att.public_id) {
          await mediaDeleteQueue.add('delete-media', { publicId: att.public_id }).catch((err) => {
            logger.error(`[Job Controller] Failed to queue media deletion for ${att.public_id}: ${err.message}`);
          });
        }
      }
    }

    try {
      const uploadPromises = req.files.map(async (file) => {
        const uploadJob = await mediaQueue.add('upload-image', {
          fileBuffer: file.buffer,
          folder: 'job_attachments',
        });
        
        const result = await uploadJob.finished({ timeout: 15000 }).catch(() => {
          throw new Error('Media upload timed out.');
        });

        if (!result?.url || !result?.public_id) {
          throw new Error('Failed to upload one or more attachments.');
        }

        return {
          url: result.url,
          public_id: result.public_id,
        };
      });

      newAttachments = await Promise.all(uploadPromises);
    } catch (error) {
      throw new AppError(`Failed to upload new attachments: ${error.message}`, HTTP_STATUS.INTERNAL_SERVER_ERROR);
    }
  } 
   else if (attachmentsFromJson) {
    if (environment.isDevelopment) {
      if (!Array.isArray(attachmentsFromJson)) {
        throw new AppError('Attachments must be an array.', HTTP_STATUS.BAD_REQUEST);
      }

      const isValidFormat = attachmentsFromJson.every(att => att.url && att.public_id);
      if (!isValidFormat) {
        throw new AppError('Each attachment in JSON must contain both url and public_id properties.', HTTP_STATUS.BAD_REQUEST);
      }

      newAttachments = attachmentsFromJson;
      logger.warn('[Job Controller] Using JSON attachment payloads in Development mode for update.');
    } else {
      throw new AppError('Attachments must be uploaded as multipart/form-data files in production.', HTTP_STATUS.BAD_REQUEST);
    }
  }

   if (newAttachments !== null) {
    job.attachments = newAttachments;
  }

  await job.save();

   if (job.status === 'open') {
    await notificationQueue.add('send-job-match-alerts', {
      jobId: job._id,
      jobTitle: job.title,
      categories: job.categories,
      skillsRequired: job.skillsRequired,
      jobType: job.jobType,
      location: job.location,
      clientId: job.client,
    });
    logger.info(`[Job Controller] Job updated (${job._id}) and notification re-dispatched.`);
  }

  res.status(HTTP_STATUS.OK).send(ApiResponse('Job post updated successfully.', job));
});
 // 5------- Delete Job Post---------------  
 export const deleteJob = AsyncHandler(async (req, res) => {
  const job = await JobPost.findById(req.params.id).exec();
  if (!job) throw new AppError('Job post not found.', HTTP_STATUS.NOT_FOUND);

  const isAdmin = req.user.role === 'admin';
  const isOwner = job.client.toString() === req.user._id.toString();

  if (!isAdmin && !isOwner) {
    throw new AppError('Not authorized to delete this job post.', HTTP_STATUS.FORBIDDEN);
  }

  if (job.attachments && job.attachments.length > 0) {
    for (const att of job.attachments) {
      if (att.public_id) {
        await mediaDeleteQueue.add('delete-media', { publicId: att.public_id }).catch(() => {});
      }
    }
  }

  await JobPost.findByIdAndDelete(req.params.id).exec();

  res.status(HTTP_STATUS.OK).send(ApiResponse('Job post deleted successfully.'));
});