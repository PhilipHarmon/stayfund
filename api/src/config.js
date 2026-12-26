'use strict';

// Read lazily so tests can supply their own environment.
const value = (name) => (process.env[name] || '').trim() || undefined;

module.exports = {
  get port() { return Number(value('PORT') || 4000); },
  get mongoUri() { return value('MONGODB_URI'); },
  get jwtSecret() { return value('JWT_SECRET'); },
  // Server-side base URL of the prediction service. Nothing in Phase 1 calls it (spec §8.3).
  get predictUrl() { return value('PREDICT_URL'); },

  requireEnv(...names) {
    const missing = names.filter((name) => !value(name));
    if (missing.length) {
      throw new Error(`Missing required environment variable: ${missing.join(', ')}`);
    }
  },
};
