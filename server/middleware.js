export function logApiFailures(logger) {
  return (req, res, next) => {
    const json = res.json.bind(res);
    res.json = (body) => {
      res.locals.error = body?.error;
      return json(body);
    };
    res.on("finish", () => {
      if (res.statusCode < 400) return;
      logger.error("api",
        `${req.method} ${req.originalUrl} failed (${res.statusCode}): ${res.locals.error || res.statusMessage}`,
        res.locals.detail);
    });
    next();
  };
}

export function handleApiErrors(logger) {
  return (error, _req, res, next) => {
    res.locals.detail = error.stack;
    if (res.headersSent) {
      logger.warning("api", `Response interrupted: ${error.message}`);
      return next(error);
    }
    res.status(error.status || 500).json({ error: error.message });
  };
}
