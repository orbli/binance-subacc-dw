import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import jwksClient from 'jwks-rsa';
import { config } from '../config';
import logger from '../utils/logger';

export interface AuthRequest extends Request {
  user?: {
    email: string;
    sub: string;
    preferred_username?: string;
  };
}

const client = jwksClient({
  jwksUri: `${config.keycloak.url}/realms/${config.keycloak.realm}/protocol/openid-connect/certs`,
  cache: true,
  cacheMaxAge: 600000, // 10 minutes
});

function getKey(header: jwt.JwtHeader, callback: jwt.SigningKeyCallback) {
  client.getSigningKey(header.kid, (err, key) => {
    if (err) {
      callback(err);
      return;
    }
    const signingKey = key?.getPublicKey();
    callback(null, signingKey);
  });
}

export const authenticate = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Missing or invalid authorization header' });
      return;
    }

    const token = authHeader.substring(7);

    // Verify the token
    jwt.verify(
      token,
      getKey,
      {
        algorithms: ['RS256'],
        issuer: `${config.keycloak.url}/realms/${config.keycloak.realm}`,
        audience: config.keycloak.clientId,
      },
      (err, decoded) => {
        if (err) {
          logger.error('JWT verification failed', { error: err.message });
          res.status(401).json({ error: 'Invalid or expired token' });
          return;
        }

        const payload = decoded as jwt.JwtPayload;

        // Extract email from token
        if (!payload.email) {
          logger.error('Token missing email claim');
          res.status(401).json({ error: 'Token missing email claim' });
          return;
        }

        // Attach user info to request
        req.user = {
          email: payload.email,
          sub: payload.sub!,
          preferred_username: payload.preferred_username,
        };

        logger.info('User authenticated', { email: req.user.email });
        next();
      }
    );
  } catch (error) {
    logger.error('Authentication error', { error });
    res.status(500).json({ error: 'Internal server error' });
  }
};
