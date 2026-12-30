const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  const isProd = process.env.NODE_ENV === 'production';

  if (secret && secret.trim().length > 0) {
    if (isProd && secret.trim().length < 32) {
      throw new Error('FATAL: JWT_SECRET must be at least 32 characters in production.');
    }
    return secret.trim();
  }

  if (isProd) {
    throw new Error('FATAL: JWT_SECRET environment variable is required in production.');
  }

  return 'campusconnect_dev_secret_local_only_change_in_prod';
};

module.exports = { getJwtSecret };
