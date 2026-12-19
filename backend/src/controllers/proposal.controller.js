import AsyncHandler from 'express-async-handler';
import { HTTP_STATUS,environment } from '../config/index.config.js';
import { Proposal,JobPost } from '../models/index.model.js';
 import { ApiResponse, AppError ,logger} from '../utils/index.util.js';
import { mediaQueue, mediaDeleteQueue, notificationQueue } from '../queue/index.queue.js';
 import { getCursorPagination } from '../middlewares/Pagination.middleware.js';

 // 1--------- Create Proposal------- 
 export const createProposal = AsyncHandler(async (req, res) => { 
  if (!['provider', 'admin'].includes(req.user.role)) {
    throw new AppError('Only service providers and admins are authorized to submit proposals.', HTTP_STATUS.FORBIDDEN);
  }

  const providerId = req.user._id;
  const { jobPost: jobPostId, attachments: attachmentsFromJson, ...proposalData } = req.body;

   const job = await JobPost.findById(jobPostId).exec();
  if (!job || job.hiddenByBan) {
    throw new AppError('Job post not found.', HTTP_STATUS.NOT_FOUND);
  }
  if (job.status !== 'open') {
    throw new AppError('Cannot submit a proposal to a closed or inactive job.', HTTP_STATUS.BAD_REQUEST);
  }

   if (job.client.toString() === providerId.toString() && req.user.role !== 'admin') {
    throw new AppError('You cannot submit a proposal to your own job post.', HTTP_STATUS.BAD_REQUEST);
  }

  let attachments = [];

   if (req.files && req.files.length > 0) {
    try {
      const uploadPromises = req.files.map(async (file) => {
        const mediaJob = await mediaQueue.add('upload-image', {
          fileBuffer: file.buffer,
          folder: 'proposal_attachments',
        });
        
        const result = await mediaJob.finished({ timeout: 15000 }).catch(() => {
          throw new Error('Media upload timed out.');
        });

        if (!result?.url || !result?.public_id) {
          throw new Error('Failed to upload one or more proposal attachments.');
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
   else if (attachmentsFromJson) {
    if (environment.isDevelopment) {
      if (!Array.isArray(attachmentsFromJson)) {
        throw new AppError('Attachments must be an array.', HTTP_STATUS.BAD_REQUEST);
      }

      const isValidFormat = attachmentsFromJson.every(att => att.url && att.public_id);
      if (!isValidFormat) {
        throw new AppError('Each attachment in JSON must contain both url and public_id properties.', HTTP_STATUS.BAD_REQUEST);
      }

      attachments = attachmentsFromJson;
      logger.warn('[Proposal Controller] Using JSON attachment payloads in Development mode.');
    } else {
      throw new AppError('Attachments must be uploaded as multipart/form-data files in production.', HTTP_STATUS.BAD_REQUEST);
    }
  }

   let proposal;
  try {
    proposal = await Proposal.create({
      ...proposalData,
      jobPost: jobPostId,
      provider: providerId,
      client: job.client,
      attachments,
    });
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError('You have already submitted a proposal for this job post.', HTTP_STATUS.CONFLICT);
    }
    throw error;
  }

   await notificationQueue.add('send-proposal-notification', {
    clientId: job.client,
    providerId: providerId,
    providerName: req.user.name,
    jobId: job._id,
    jobTitle: job.title,
    proposalId: proposal._id,
    bidAmount: proposal.bidAmount,
  });

  logger.info(`[Proposal Controller] Proposal created successfully (${proposal._id}) and notification dispatched to client (${job.client}).`);

  res.status(HTTP_STATUS.CREATED).send(
    ApiResponse('Proposal submitted successfully.', proposal)
  );
});

 // 2- ---------Get Proposals----------------------  
  export const getProposals = AsyncHandler(async (req, res) => {
  const { jobPostId } = req.query;
  const filter = {};

   if (req.user.role === 'client') {
    filter.client = req.user._id;
    if (jobPostId) {
      const jobExists = await JobPost.exists({ _id: jobPostId, client: req.user._id });
      if (!jobExists) {
        throw new AppError('Job post not found or unauthorized access.', HTTP_STATUS.NOT_FOUND);
      }
      filter.jobPost = jobPostId;
    }
  }
   else if (req.user.role === 'provider') {
    filter.provider = req.user._id;
    if (jobPostId) filter.jobPost = jobPostId;
  }
   else if (req.user.role === 'admin') {
    if (jobPostId) filter.jobPost = jobPostId;
  }

   const paginatedResult = await getCursorPagination(Proposal, filter, req.query, {
    populate: [
      { path: 'provider', select: 'name email avatar skills' },
      { path: 'jobPost', select: 'title budget jobType status' }
    ],
    sort: { createdAt: -1 },
  });

  res.status(HTTP_STATUS.OK).send(
    ApiResponse('Proposals retrieved successfully.', paginatedResult)
  );
});

 // 3----- Get Proposal By ID------------
 export const getProposalById = AsyncHandler(async (req, res) => {
  const proposal = await Proposal.findById(req.params.id)
    .populate('provider', 'name email avatar skills')
    .populate('jobPost', 'title budget jobType status client')
    .lean()
    .exec();

  if (!proposal) throw new AppError('Proposal not found.', HTTP_STATUS.NOT_FOUND);

   const isOwnerProvider = proposal.provider._id.toString() === req.user._id.toString();
  const isOwnerClient = proposal.jobPost.client.toString() === req.user._id.toString();
  const isAdmin = req.user.role === 'admin';

  if (!isOwnerProvider && !isOwnerClient && !isAdmin) {
    throw new AppError('Not authorized to view this proposal.', HTTP_STATUS.FORBIDDEN);
  }

  res.status(HTTP_STATUS.OK).send(ApiResponse('Proposal retrieved successfully.', proposal));
});

 // 4- ----------------Update Proposal-----------------  
 export const updateProposal = AsyncHandler(async (req, res) => {
  const { id } = req.params;
  const proposal = await Proposal.findById(id).exec();

  if (!proposal) throw new AppError('Proposal not found.', HTTP_STATUS.NOT_FOUND);

  if (proposal.provider.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    throw new AppError('Not authorized to update this proposal.', HTTP_STATUS.FORBIDDEN);
  }

  if (proposal.status !== 'pending') {
    throw new AppError('Cannot update a proposal that has already been accepted or rejected.', HTTP_STATUS.BAD_REQUEST);
  }

  const allowedUpdates = ['bidAmount', 'deliveryTime', 'coverLetter', 'status'];
  allowedUpdates.forEach((field) => {
    if (req.body[field] !== undefined) {
      proposal[field] = req.body[field];
    }
  });

  const { attachments: attachmentsFromJson } = req.body;
  let newAttachments = null;

   if (req.files && req.files.length > 0) {
     if (proposal.attachments && proposal.attachments.length > 0) {
      for (const att of proposal.attachments) {
        if (att.public_id) {
          await mediaDeleteQueue.add('delete-media', { publicId: att.public_id }).catch((err) => {
            logger.error(`[Proposal Controller] Failed to queue media deletion for ${att.public_id}: ${err.message}`);
          });
        }
      }
    }

    try {
      const uploadPromises = req.files.map(async (file) => {
        const uploadJob = await mediaQueue.add('upload-image', {
          fileBuffer: file.buffer,
          folder: 'proposal_attachments',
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
      logger.warn('[Proposal Controller] Using JSON attachment payloads in Development mode for update.');
    } else {
      throw new AppError('Attachments must be uploaded as multipart/form-data files in production.', HTTP_STATUS.BAD_REQUEST);
    }
  }

   if (newAttachments !== null) {
    proposal.attachments = newAttachments;
  }

  await proposal.save();

  res.status(HTTP_STATUS.OK).send(ApiResponse('Proposal updated successfully.', proposal));
});

 // 5- ----------Delete / Withdraw Proposal-------------
 export const deleteProposal = AsyncHandler(async (req, res) => {
  const proposal = await Proposal.findById(req.params.id).exec();
  if (!proposal) throw new AppError('Proposal not found.', HTTP_STATUS.NOT_FOUND);

  const isOwner = proposal.provider.toString() === req.user._id.toString();
  const isAdmin = req.user.role === 'admin';

  if (!isOwner && !isAdmin) {
    throw new AppError('Not authorized to delete this proposal.', HTTP_STATUS.FORBIDDEN);
  }

  if (proposal.attachments && proposal.attachments.length > 0) {
    for (const att of proposal.attachments) {
      if (att.public_id) {
        await mediaDeleteQueue.add('delete-media', { publicId: att.public_id }).catch(() => {});
      }
    }
  }

  await Proposal.findByIdAndDelete(req.params.id).exec();

  res.status(HTTP_STATUS.OK).send(ApiResponse('Proposal withdrawn/deleted successfully.'));
});