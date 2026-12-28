export class AppError extends Error {
  constructor(message, { code = 'INTERNAL_ERROR', details = null, formValues = null } = {}) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    this.details = details;
    this.formValues = formValues;
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Validation failed.', details = null, formValues = null) {
    super(message, { code: 'VALIDATION_ERROR', details, formValues });
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found.') {
    super(message, { code: 'NOT_FOUND' });
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Resource conflict.', details = null, formValues = null) {
    super(message, { code: 'CONFLICT', details, formValues });
  }
}

export class BadGatewayError extends AppError {
  constructor(message = 'External service returned an invalid response.') {
    super(message, { code: 'BAD_GATEWAY' });
  }
}

export class GatewayTimeoutError extends AppError {
  constructor(message = 'External service timed out.') {
    super(message, { code: 'GATEWAY_TIMEOUT' });
  }
}
