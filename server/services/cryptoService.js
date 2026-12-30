const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { getJwtSecret } = require('../config/jwt');

const deriveEncryptionKey = () =>
  crypto.createHash('sha256').update(getJwtSecret()).digest();

const CryptoService = {
  /**
   * Generate dynamic 6-digit numeric OTP using CSPRNG
   */
  generateOTP() {
    return crypto.randomInt(100000, 999999).toString();
  },

  /**
   * Compute SHA-256 hash of OTP for secure storage
   */
  hashOTP(otp) {
    return crypto.createHash('sha256').update(otp.toString().trim()).digest('hex');
  },

  /**
   * Encrypt OTP with AES-256-GCM strictly for pending seller retrieval (cleared on completion/cancel).
   */
  encryptOTP(otp) {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', deriveEncryptionKey(), iv);
    const encrypted = Buffer.concat([cipher.update(otp.toString(), 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
  },

  /**
   * Decrypt pending OTP for the authenticated seller.
   */
  decryptOTP(payload) {
    if (!payload || typeof payload !== 'string') return '';
    try {
      const [ivHex, tagHex, dataHex] = payload.split(':');
      if (!ivHex || !tagHex || !dataHex) return '';
      const decipher = crypto.createDecipheriv(
        'aes-256-gcm',
        deriveEncryptionKey(),
        Buffer.from(ivHex, 'hex')
      );
      decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
      const decrypted = Buffer.concat([
        decipher.update(Buffer.from(dataHex, 'hex')),
        decipher.final(),
      ]);
      return decrypted.toString('utf8');
    } catch {
      return '';
    }
  },

  /**
   * Compare submitted OTP with stored hash using constant-time equality
   * to strictly mitigate timing attacks.
   */
  verifyOTPHash(submittedOTP, storedHash) {
    if (!submittedOTP || !storedHash) return false;
    try {
      const computedHash = this.hashOTP(submittedOTP);
      const computedBuf = Buffer.from(computedHash, 'utf8');
      const storedBuf = Buffer.from(storedHash, 'utf8');

      if (computedBuf.length !== storedBuf.length) return false;
      return crypto.timingSafeEqual(computedBuf, storedBuf);
    } catch (e) {
      console.error('Error during timingSafeEqual OTP verification:', e);
      return false;
    }
  },

  /**
   * Generate an encrypted ephemeral QR payload JWT
   */
  generateQRPayload({ transactionId, buyerId, sellerId, otp }) {
    return jwt.sign(
      {
        transactionId: transactionId.toString(),
        buyerId: buyerId.toString(),
        sellerId: sellerId.toString(),
        otp,
        iat: Math.floor(Date.now() / 1000),
      },
      getJwtSecret(),
      { expiresIn: '15m' }
    );
  },

  /**
   * Verify and decode ephemeral QR JWT
   */
  verifyQRPayload(qrJwt) {
    try {
      return jwt.verify(qrJwt, getJwtSecret());
    } catch {
      return null;
    }
  },
};

module.exports = CryptoService;
