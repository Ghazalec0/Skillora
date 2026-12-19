import { HTTP_STATUS } from '../config/constants.js'
import { AppError } from '../utils/AppError.util.js'

const validate = (schema, property = 'body') => {
  return (req, _res, next) => {
    const objectToValidate = req[property]

    const { value, error } = schema.validate(objectToValidate, {
      abortEarly: false,
      stripUnknown: true,
    })

    if (error) {
       const errorDetails = error.details.map((err) => ({
        field: err.path.join('.'),
        message: err.message.replace(/['"]/g, ''),
      }))

       const errorMessage = error.details.map((err) => err.message).join(', ')

      const validationError = new AppError(errorMessage, HTTP_STATUS.UNPROCESSABLE_ENTITY, {
        cause: error,
         details: errorDetails, 
      })
      
      return next(validationError)
    }

    if (property === 'query' || property === 'params') {
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        Object.keys(value).forEach((key) => {
          req[property][key] = value[key]
        })
      }
    } else {
      req[property] = value
    }

    next()
  }
}

export default validate
// validate(createMealSchema, 'body'),