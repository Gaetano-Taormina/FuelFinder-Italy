/* oxlint-disable no-console */
export const globalErrorHandler = (err, req, res, next) => {
    /* v8 ignore start */
    if (process.env.NODE_ENV !== 'test') {
        console.error(`[Error] ${err.name || 'Error'}: ${err.message}`);
        if (process.env.NODE_ENV === 'development') {
            console.error(err.stack);
        }
    }
    /* v8 ignore stop */

    const errMsg = err.message || err.toString();
    
    // 2. Critical errors that require process restart
    /* v8 ignore start */
    if (errMsg.includes('SQLITE_CORRUPT') || errMsg.includes('malformed')) {
        console.error("[FATAL] Corrupted database detected. Closing process to trigger auto-recovery.");
        process.exit(1); // This will force PM2 / Render / Nodemon to restart the app
    }

    if (res.headersSent) {
        return next(err);
    }
    /* v8 ignore stop */

    let status = err.status || 500;
    let message = err.message || 'Internal server error.';

    /* v8 ignore start */
    const knownErrors = [
        [() => err.name === 'SyntaxError' && err.type === 'entity.parse.failed', 400, 'Bad Request: Invalid or malformed payload.'],
        [() => err.name === 'UnauthorizedError', 401, 'Unauthorized: Authentication required.'],
        [() => err.name === 'ForbiddenError', 403, 'Forbidden: Access denied.'],
        [() => err.name === 'NotFoundError', 404, 'Not Found: Resource does not exist.'],
        [() => err.code === 'ETIMEDOUT', 408, 'Request Timeout: The server timed out waiting for the request.'],
        [() => err.code === 'SQLITE_CONSTRAINT' || err.code === 'SQLITE_CONSTRAINT_UNIQUE', 409, 'Conflict: Resource already exists.'],
        [() => err.type === 'RateLimitError' || status === 429, 429, 'Too Many Requests: Please try again later.'],
        [() => err.code === 'ENOTFOUND' || err.code === 'ECONNREFUSED', 502, 'Bad Gateway: Upstream server is down.'],
        [() => err.code === 'SQLITE_BUSY', 503, 'Service Unavailable: Database is busy.'],
        [() => status === 501 || err.name === 'NotImplementedError', 501, 'Not Implemented: The requested feature is not supported.'],
    ];

    const matched = knownErrors.find(([match]) => match());
    if (matched) {
        [, status, message] = matched;
    }
    /* v8 ignore stop */

    // 5. Protection in production (do not leak internal details on generic 500)
    if (status >= 500 && !err.expose) {
        message = 'Internal server error. Please try again later.';
    }

    res.status(status).json({
        success: false,
        error: message,
        /* v8 ignore start */
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
        /* v8 ignore stop */
    });
};
