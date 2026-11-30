import { Logger } from '@hmcts/nodejs-logging';
import config from 'config';
import ConnectRedis from 'connect-redis';
import cookieParser from 'cookie-parser';
import { Application } from 'express';
import session from 'express-session';
import * as redis from 'redis';
import FileStoreFactory from 'session-file-store';

const RedisStore = ConnectRedis(session);
const FileStore = FileStoreFactory(session);

export const cookieMaxAge = 30 * 60 * 1000; // 30 minutes

export class SessionStorage {
  public enableFor(app: Application): void {
    app.use(cookieParser());

    app.use(
      session({
        name: 'prl-citizen-frontend-session',
        resave: false,
        saveUninitialized: false,
        secret: config.get('session.secret'),
        cookie: {
          httpOnly: true,
          ...(config.get('session.secureCookie') === 'true' ? { secure: true } : {}),
          maxAge: cookieMaxAge,
          sameSite: 'lax', // required for the oauth2 redirect
        },
        rolling: true, // Renew the cookie for another 20 minutes on each request
        store: this.getStore(app),
      })
    );
  }

  private getStore(app: Application) {
    const redisHost = config.get('session.redis.host');
    if (redisHost) {
      const redisKey = config.get('session.redis.key') as string | null;
      const configuredPort = config.get('session.redis.port');
      const redisPort = typeof configuredPort === 'number' ? configuredPort : Number(configuredPort);
      if (!Number.isInteger(redisPort) || redisPort < 1 || redisPort > 65535) {
        throw new Error('Invalid Redis port configuration');
      }

      const configuredTls = config.get('session.redis.tls') as boolean | string;
      if (configuredTls !== true && configuredTls !== false && configuredTls !== 'true' && configuredTls !== 'false') {
        throw new Error('Invalid Redis TLS configuration');
      }
      const client = redis.createClient({
        host: redisHost as string,
        ...(redisKey ? { password: redisKey } : {}),
        port: redisPort,
        tls: configuredTls === true || configuredTls === 'true',
        connect_timeout: 15000,
      });

      client.on('error', error => Logger.getLogger('session').error('Redis connection error', { code: error.code }));
      app.locals.redisClient = client;
      return new RedisStore({ client, prefix: `${config.get('session.redis.keyPrefix')}sess:` });
    }

    return new FileStore({ path: '/tmp' });
  }
}
