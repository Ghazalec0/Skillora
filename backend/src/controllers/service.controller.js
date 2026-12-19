 import AsyncHandler from 'express-async-handler';
import { HTTP_STATUS ,environment} from '../config/index.config.js';
import { Service } from '../models/Service.model.js';
import { ApiResponse, AppError ,logger} from '../utils/index.util.js';
import { mediaQueue, mediaDeleteQueue } from '../queue/index.queue.js';
 import { getCursorPagination } from '../middlewares/Pagination.middleware.js';

//////////////////////////////////////////////////////
// 1------------- Create Service  -------------
 export const createService = AsyncHandler(async (req, res) => {
  if (!['provider', 'admin'].includes(req.user.role)) {
    throw new AppError('Only service providers and admins are authorized to create services.', HTTP_STATUS.FORBIDDEN);
  }

  const ownerId = req.user._id;
  const { title, images: imagesFromJson, ...serviceData } = req.body;

  if (!title) {
    throw new AppError('Service title is required.', HTTP_STATUS.BAD_REQUEST);
  }

  const existingService = await Service.findOne({ 
    title: { $regex: new RegExp(`^${title}$`, 'i') }, 
    owner: ownerId 
  }).lean().exec();

  if (existingService) {
    throw new AppError('You have already created a service with this title.', HTTP_STATUS.CONFLICT);
  }

  let images = [];
  
  if (req.files && req.files.length > 0) {
    try {
      const fileBuffers = req.files.map(file => file.buffer);

      const mediaJob = await mediaQueue.add('upload-images', {
        fileBuffers: fileBuffers,
        folderName: 'service_images',
        userId: req.user._id,
      });
      
      const jobResult = await mediaJob.finished({ timeout: 20000 }).catch(() => {
        throw new Error('Media upload timed out.');
      });

      if (!jobResult?.results || jobResult.results.length === 0) {
        throw new Error('Failed to upload service images.');
      }

      images = jobResult.results.map(res => ({
        url: res.url,
        public_id: res.public_id,
      }));

    } catch (error) {
      throw new AppError(`Media upload failed: ${error.message}`, HTTP_STATUS.INTERNAL_SERVER_ERROR);
    }
  }
  else if (imagesFromJson && Array.isArray(imagesFromJson)) {
    if (environment.isDevelopment) {
      const isValidFormat = imagesFromJson.every(img => img.url && img.public_id);
      if (!isValidFormat) {
        throw new AppError('Each image in JSON must contain both url and public_id properties.', HTTP_STATUS.BAD_REQUEST);
      }
      images = imagesFromJson;
      logger.warn('[Service Controller] Using JSON image payloads in Development mode.');
    } else {
      throw new AppError('Images must be uploaded as multipart/form-data files in production.', HTTP_STATUS.BAD_REQUEST);
    }
  }

  const service = await Service.create({
    ...serviceData,
    title,
    owner: ownerId,
    images,
  });

  logger.info(`[Service Controller] Service created successfully (${service._id}) by owner (${ownerId}).`);

  res.status(HTTP_STATUS.CREATED).send(
    ApiResponse('Service created successfully.', service)
  );
});
 // 2-   ---------------Get Services---------------   
 export const getServices = AsyncHandler(async (req, res) => {
  const { lat, lng, maxDistance = 20, ...otherQuery } = req.query;
  const paginationQuery = { ...otherQuery };

  let geoNearStage = null;

  if (lat && lng) {
    const latitude = parseFloat(lat);
    const longitude = parseFloat(lng);
    const maxDistMeters = parseFloat(maxDistance) * 1000;

    if (isNaN(latitude) || isNaN(longitude)) {
      throw new AppError('Invalid latitude or longitude coordinates.', HTTP_STATUS.BAD_REQUEST);
    }

    geoNearStage = {
      near: {
        type: 'Point',
        coordinates: [longitude, latitude],
      },
      distanceField: 'distance',
      maxDistance: maxDistMeters,
      spherical: true,
      query: { serviceType: 'onsite' },
    };
  }

  const result = await getCursorPagination(Service, paginationQuery, {
    baseQuery: { hiddenByBan: { $ne: true } },
    searchFields: ['title', 'description', 'tags'],
    allowedFilters: ['serviceType', 'priceType', 'categories', 'isActive', 'owner'],
    rangeFilters: ['price', 'priceRange.min', 'priceRange.max', 'averageRating'],
    populateOptions: {
      path: 'owner',
      select: 'name email avatar rating skills',
    },
    customGeoNear: geoNearStage,
  });

  if (!result.data || result.data.length === 0) {
    throw new AppError('No services found matching your criteria or location.', HTTP_STATUS.NOT_FOUND);
  }

  const responseMessage = lat && lng 
    ? 'Services retrieved successfully with location filter.' 
    : 'Services retrieved successfully.';

  res.status(HTTP_STATUS.OK).send(
    ApiResponse(responseMessage, result)
  );
});
 
 // 3------------------ Get Service By ID-----------
 export const getServiceById = AsyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id)
    .populate('owner', 'name email avatar rating skills')
    .lean()
    .exec();

  if (!service || service.hiddenByBan) {
    throw new AppError('Service not found.', HTTP_STATUS.NOT_FOUND);
  }

  res.status(HTTP_STATUS.OK).send(ApiResponse('Service retrieved successfully.', service));
});

 // 4-------------------- Update Service------------  
 export const updateService = AsyncHandler(async (req, res) => {
  const { id } = req.params;
  const service = await Service.findById(id).exec();

  if (!service) {
    throw new AppError('Service not found.', HTTP_STATUS.NOT_FOUND);
  }

   if (service.owner.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    throw new AppError('Not authorized to update this service.', HTTP_STATUS.FORBIDDEN);
  }

  const { images: imagesFromJson, ...serviceData } = req.body;
  const isDevelopment = process.env.NODE_ENV === 'development';
  let newImages = [];

   if (req.files && req.files.length > 0) {
    try {
      const uploadPromises = req.files.map(async (file) => {
        const mediaJob = await mediaQueue.add('upload-image', {
          fileBuffer: file.buffer,
          folder: 'service_images',
        });
        
        const result = await mediaJob.finished({ timeout: 15000 }).catch(() => {
          throw new Error('Media upload timed out.');
        });

        if (!result?.url || !result?.public_id) {
          throw new Error('Failed to upload one or more service images.');
        }

        return {
          url: result.url,
          public_id: result.public_id,
        };
      });

      newImages = await Promise.all(uploadPromises);

       if (service.images && service.images.length > 0) {
        for (const oldImg of service.images) {
          if (oldImg.public_id) {
            await mediaDeleteQueue.add('delete-media', { publicId: oldImg.public_id }).catch(() => {});
          }
        }
      }

       service.images = newImages;

    } catch (error) {
      throw new AppError(`Media upload failed: ${error.message}`, HTTP_STATUS.INTERNAL_SERVER_ERROR);
    }
  } 
   else if (imagesFromJson && Array.isArray(imagesFromJson)) {
    if (isDevelopment) {
      service.images = imagesFromJson;
      logger.warn('[Service Controller] Using JSON image payloads for update in Development mode.');
    } else {
      throw new AppError('Images must be uploaded as multipart/form-data files in production.', HTTP_STATUS.BAD_REQUEST);
    }
  }

   const allowedUpdates = [
    'title',
    'description',
    'categories',
    'priceType',
    'price',
    'priceRange',
    'serviceType',
    'location',
    'tags',
    'isActive',
  ];

  allowedUpdates.forEach((field) => {
    if (serviceData[field] !== undefined) {
      service[field] = serviceData[field];
    }
  });

  await service.save();

  logger.info(`[Service Controller] Service updated successfully (${service._id}).`);

  res.status(HTTP_STATUS.OK).send(ApiResponse('Service updated successfully.', service));
});

 // 5- ---------------Delete Service----------------   
 export const deleteService = AsyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id).exec();
  if (!service) {
    throw new AppError('Service not found.', HTTP_STATUS.NOT_FOUND);
  }

  const isOwner = service.owner.toString() === req.user._id.toString();
  const isAdmin = req.user.role === 'admin';

  if (!isOwner && !isAdmin) {
    throw new AppError('Not authorized to delete this service.', HTTP_STATUS.FORBIDDEN);
  }

   if (service.images && service.images.length > 0) {
    for (const img of service.images) {
      if (img.public_id) {
        await mediaDeleteQueue.add('delete-media', { publicId: img.public_id }).catch(() => {});
      }
    }
  }

  await Service.findByIdAndDelete(req.params.id).exec();

  res.status(HTTP_STATUS.OK).send(ApiResponse('Service deleted successfully.'));
});