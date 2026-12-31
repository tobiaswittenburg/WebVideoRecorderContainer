// fetch() hides the actual network problem in error.cause.
export const describeError = (error) => error.cause?.message ? `${error.message}: ${error.cause.message}` : error.message;
