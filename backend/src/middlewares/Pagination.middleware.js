import { HTTP_STATUS } from '../config/constants.js';
import { AppError } from '../utils/AppError.util.js';

export const getCursorPagination = async (model, reqQuery = {}, options = {}) => {
  const limit = Math.min(parseInt(options.limit || reqQuery.limit, 10) || 20, 100);
  const lastId = options.lastId || reqQuery.lastId;
  
  const filter = { ...(options.baseQuery || {}) };

  const searchFields = options.searchFields || ['name'];
  const allowedFilters = options.allowedFilters || [];
  const rangeFilters = options.rangeFilters || [];

  const standardAllowedKeys = ['search', 'limit', 'lastId'];
  const dynamicRangeKeys = rangeFilters.flatMap(f => {
    const cap = f.charAt(0).toUpperCase() + f.slice(1);
    return [`min${cap}`, `max${cap}`];
  });
  
  const allValidQueryKeys = [...standardAllowedKeys, ...allowedFilters, ...dynamicRangeKeys];

  const sentKeys = Object.keys(reqQuery);
  const invalidKeys = sentKeys.filter(key => !allValidQueryKeys.includes(key));

  if (invalidKeys.length > 0) {
    throw new AppError(
      `Invalid query parameters or filter fields: [${invalidKeys.join(', ')}]. You cannot search or filter by these fields.`,
      HTTP_STATUS.BAD_REQUEST
    );
  }

  const search = typeof reqQuery.search === 'string' ? reqQuery.search.trim().slice(0, 50) : '';
  if (search && searchFields.length > 0) {
    filter.$or = searchFields.map(field => ({
      [field]: { $regex: search, $options: 'i' }
    }));
  }

   allowedFilters.forEach(field => {
    if (reqQuery[field] !== undefined) {
      const val = reqQuery[field];
      
     
      if (['categories', 'skillsRequired'].includes(field)) {
        const valuesArray = Array.isArray(val) ? val : val.split(',').map(v => v.trim());
        filter[field] = { $in: valuesArray };
      } else {
        filter[field] = val;
      }
    }
  });

  rangeFilters.forEach(field => {
    const capitalizedField = field.charAt(0).toUpperCase() + field.slice(1);
    const minParamKey = `min${capitalizedField}`;
    const maxParamKey = `max${capitalizedField}`;

    const minVal = reqQuery[minParamKey];
    const maxVal = reqQuery[maxParamKey];

    const minNum = minVal !== undefined ? Number.parseFloat(minVal) : NaN;
    const maxNum = maxVal !== undefined ? Number.parseFloat(maxVal) : NaN;

    if (!Number.isNaN(minNum) || !Number.isNaN(maxNum)) {
      filter[field] = {};
      if (!Number.isNaN(minNum)) filter[field].$gte = minNum;
      if (!Number.isNaN(maxNum)) filter[field].$lte = maxNum;
    }
  });

  if (lastId) {
    if (!model.db.base.Types.ObjectId.isValid(lastId)) {
      throw new AppError('Invalid pagination cursor ID provided.', HTTP_STATUS.BAD_REQUEST);
    }
    filter._id = { $lt: lastId };
  }

  const sortField = options.sortField || '_id';
  const sortOrder = options.sortOrder === 'asc' ? 1 : -1;
  const sortQuery = { [sortField]: sortOrder };

  const documents = await model
    .find(filter)
    .sort(sortQuery)
    .limit(limit + 1)
    .collation({ locale: 'en', strength: 2 })
    .lean();

  const hasNextPage = documents.length > limit;
  if (hasNextPage) {
    documents.pop();
  }

  const nextCursor = documents.length > 0 ? documents[documents.length - 1]._id : null;

  return {
    data: documents,
    pagination: {
      limit,
      hasNextPage,
      nextCursor,
    },
  };
};