import { createHash } from 'crypto';

import { Logger } from '@hmcts/nodejs-logging';
import config from 'config';
import { Application, RequestHandler } from 'express';
import { RedisClient } from 'redis';

import { AppRequest } from '../../app/controller/AppRequest';
import { ErrorController, HTTPError } from '../../steps/error/error.controller';
import { CALLBACK_URL, SIGN_IN_URL } from '../../steps/urls';

const logger = Logger.getLogger('oidc-callback');
const errorController = new ErrorController();
const previewUserAgents = /facebookexternalhit|facebot|twitterbot/i;
// Keep claims well beyond short-lived authorisation codes and the 30-second token exchange.
const codeClaimTtlSeconds = 24 * 60 * 60;
const redisClaimTimeoutMs = 5000;

export class OidcCallbackGuard {
  public enableFor(app: Application): void {
    // Register before session and CSRF middleware: ignored callbacks must not set cookies.
    app.get(CALLBACK_URL, this.handle);
  }

  private handle: RequestHandler = async (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (previewUserAgents.test(req.get('User-Agent') || '')) {
      logger.info('OIDC preview callback ignored', { userAgent: req.get('User-Agent') });
      res.status(200).end();
      return;
    }

    const code = req.query.code;
    if (typeof code !== 'string' || !code.trim()) {
      res.redirect(SIGN_IN_URL);
      return;
    }

    const client = req.app.locals.redisClient as (RedisClient & { ready: boolean }) | undefined;
    try {
      if (!client?.ready) {
        throw new Error('Redis is unavailable');
      }

      const clientId: string = config.get('services.idam.clientID');
      const hash = createHash('sha256')
        .update(JSON.stringify([clientId, code]))
        .digest('hex');
      const key = `${config.get('session.redis.keyPrefix')}oidc:callback:${hash}`;
      const isDuplicateCode = await this.claimCodeAndCheckForDuplicate(client, key);
      if (isDuplicateCode) {
        logger.info('Duplicate OIDC callback ignored', { codeHash: hash, userAgent: req.get('User-Agent') });
        res.status(200).end();
        return;
      }
    } catch {
      // Do not log the callback URL, code, Redis credentials or a raw error object.
      errorController.internalServerError(
        new HTTPError('OIDC callback stopped: Redis could not confirm the code claim', 503),
        req as AppRequest,
        res
      );
      return;
    }

    next();
  };

  private claimCodeAndCheckForDuplicate(client: RedisClient, key: string): Promise<boolean> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Redis code claim timed out')), redisClaimTimeoutMs);
      try {
        // One atomic command across all pods. Never delete the claim, even if IDAM fails.
        client.set(key, '1', 'NX', 'EX', codeClaimTtlSeconds, (error, result) => {
          clearTimeout(timer);
          if (error) {
            reject(error);
          } else if (result === 'OK' || result === null) {
            // A null reply means another request already claimed this code.
            resolve(result === null);
          } else {
            reject(new Error('Unexpected Redis code claim response'));
          }
        });
      } catch (error) {
        clearTimeout(timer);
        reject(error);
      }
    });
  }
}
