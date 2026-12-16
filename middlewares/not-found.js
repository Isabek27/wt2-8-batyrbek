import { NotFoundError } from '../lib/errors.js';

export function notFound(req, res, next) {
  next(new NotFoundError(`The requested resource "${req.originalUrl}" was not found.`));
}
