import { Logger } from '@hmcts/nodejs-logging';
import config from 'config';
import express, { Application, NextFunction, Request, RequestHandler, Response } from 'express';
import session from 'express-session';
import request from 'supertest';

import { getRedirectUrl, getUserDetails } from '../../app/auth/user/oidc';
import { AppRequest, UserDetails } from '../../app/controller/AppRequest';
import { CALLBACK_URL, DASHBOARD_URL, SIGN_IN_URL } from '../../steps/urls';
import { CSRFToken } from '../csrf';
import { Nunjucks } from '../nunjucks';

import { OidcCallbackGuard } from './callback-guard';

import { OidcMiddleware } from './index';

jest.mock('../../app/auth/user/oidc');
jest.mock('../reasonable-adjustments', () => ({ RAProvider: { init: jest.fn(), destroy: jest.fn() } }));

const sessionCookie = 'prl-citizen-frontend-session';
const user: UserDetails = {
  id: 'test-citizen',
  accessToken: 'test-access-token',
  email: 'citizen@example.test',
  givenName: 'Test',
  familyName: 'Citizen',
};
const browserUserAgent =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 Version/27.2 Mobile/15E148 Safari/604.1';
const logger = Logger.getLogger('oidc-callback');
type RedisReply = (error: Error | null, reply?: string | null) => void;

describe('OIDC callback protection', () => {
  let claims: Map<string, string>;
  let redisSet: jest.Mock;
  let keyPrefix: string;
  const mockedGetUserDetails = jest.mocked(getUserDetails);

  const createApp = () => {
    const app = express();
    const store = new session.MemoryStore();
    const afterGuard = jest.fn((_req: Request, _res: Response, next: NextFunction) => next());
    app.locals.redisClient = { ready: true, set: redisSet };
    app.locals.developmentMode = false;
    app.locals.errorHandler = (handler: RequestHandler): RequestHandler => {
      return (req, res, next) => {
        Promise.resolve(handler(req, res, next)).catch(next);
      };
    };
    app.use((req, _res, next) => {
      req['locals'] = { logger };
      next();
    });
    new OidcCallbackGuard().enableFor(app);
    new Nunjucks().enableFor(app);
    app.locals.developmentMode = true;
    app.use(afterGuard);
    app.use(
      session({
        name: sessionCookie,
        secret: 'test-session-secret',
        resave: false,
        saveUninitialized: false,
        rolling: true,
        store,
      })
    );
    new CSRFToken().enableFor(app);
    app.use((req, res, next) => {
      res.locals.host = req.hostname;
      next();
    });
    app.get('/test-session', (req, res) => res.json({ user: (req as AppRequest).session.user }));
    new OidcMiddleware().enableFor(app);
    return { app, store, afterGuard };
  };

  beforeEach(() => {
    claims = new Map();
    keyPrefix = '';
    redisSet = jest.fn((key: string, value: string, _nx: string, _ex: string, _ttl: number, reply: RedisReply) => {
      const claimed = !claims.has(key);
      if (claimed) {
        claims.set(key, value);
      }
      process.nextTick(() => reply(null, claimed ? 'OK' : null));
    });
    jest.spyOn(config, 'get').mockImplementation(key => {
      if (key === 'port') {
        return 3001;
      }
      if (key === 'services.idam.clientID') {
        return 'prl-citizen-frontend';
      }
      if (key === 'session.redis.keyPrefix') {
        return keyPrefix;
      }
      throw new Error(`Unexpected test config: ${key}`);
    });
    mockedGetUserDetails.mockResolvedValue(user);
    jest.mocked(getRedirectUrl).mockReturnValue('https://idam.example.test/o/authorize');
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
    jest.useRealTimers();
  });

  test('normal iPhone Safari login exchanges the code once and saves a working session', async () => {
    const { app } = createApp();
    const browser = request.agent(app);
    const response = await browser.get(CALLBACK_URL).query({ code: 'normal-code' }).set('User-Agent', browserUserAgent);

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe(DASHBOARD_URL);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.headers['set-cookie']).toHaveLength(1);
    expect(mockedGetUserDetails).toHaveBeenCalledWith('http://127.0.0.1:3001', 'normal-code', CALLBACK_URL);
    expect(redisSet).toHaveBeenCalledWith(
      expect.stringMatching(/^oidc:callback:[a-f0-9]{64}$/),
      '1',
      'NX',
      'EX',
      86400,
      expect.any(Function)
    );
    expect(JSON.stringify([...claims])).not.toContain('normal-code');
    expect(logger.info).not.toHaveBeenCalledWith('Duplicate OIDC callback ignored', expect.anything());
    expect((await browser.get('/test-session')).body.user).toEqual(user);
  });

  test.each([
    'facebookexternalhit/1.1',
    'FaCeBoT',
    'Twitterbot/1.0',
    `${browserUserAgent} facebookexternalhit/1.1 Facebot Twitterbot/1.0`,
  ])('ignores preview %s before session and CSRF and allows the subsequent browser callback', async userAgent => {
    const { app, afterGuard } = createApp();
    const response = await request(app).get(CALLBACK_URL).query({ code: 'preview-code' }).set('User-Agent', userAgent);

    expect(response.status).toBe(200);
    expect(response.text).toBe('');
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.headers['set-cookie']).toBeUndefined();
    expect(afterGuard).not.toHaveBeenCalled();
    expect(redisSet).not.toHaveBeenCalled();
    expect(mockedGetUserDetails).not.toHaveBeenCalled();
    expect(logger.info).toHaveBeenCalledWith('OIDC preview callback ignored', { userAgent });
    expect(logger.info).not.toHaveBeenCalledWith('Duplicate OIDC callback ignored', expect.anything());

    await request(app)
      .get(CALLBACK_URL)
      .query({ code: 'preview-code' })
      .set('User-Agent', browserUserAgent)
      .expect(302);
    expect(mockedGetUserDetails).toHaveBeenCalledTimes(1);
  });

  test.each([
    { userAgent: browserUserAgent, duplicateCount: 1, previewCount: 0 },
    { userAgent: 'facebookexternalhit/1.1 Facebot Twitterbot/1.0', duplicateCount: 0, previewCount: 1 },
  ])(
    'a later callback with User-Agent $userAgent preserves the successful browser session',
    async ({ userAgent, duplicateCount, previewCount }) => {
      const { app, store, afterGuard } = createApp();
      const browser = request.agent(app);
      await browser.get(CALLBACK_URL).query({ code: 'used-code' }).expect(302);
      afterGuard.mockClear();
      const readSession = jest.spyOn(store, 'get');
      const saveSession = jest.spyOn(store, 'set');
      const destroySession = jest.spyOn(store, 'destroy');

      const response = await browser.get(CALLBACK_URL).query({ code: 'used-code' }).set('User-Agent', userAgent);
      expect(response.status).toBe(200);
      expect(response.text).toBe('');
      expect(response.headers['set-cookie']).toBeUndefined();
      expect(afterGuard).not.toHaveBeenCalled();
      expect(readSession).not.toHaveBeenCalled();
      expect(saveSession).not.toHaveBeenCalled();
      expect(destroySession).not.toHaveBeenCalled();
      expect(mockedGetUserDetails).toHaveBeenCalledTimes(1);
      expect(logger.info.mock.calls.filter(([message]) => message === 'Duplicate OIDC callback ignored')).toEqual(
        Array.from({ length: duplicateCount }, () => [
          'Duplicate OIDC callback ignored',
          { codeHash: redisSet.mock.calls[0][0].replace('oidc:callback:', ''), userAgent },
        ])
      );
      expect(logger.info.mock.calls.filter(([message]) => message === 'OIDC preview callback ignored')).toHaveLength(
        previewCount
      );
      expect((await browser.get('/test-session')).body.user).toEqual(user);
    }
  );

  test('simultaneous callbacks on two app instances have only one claimant', async () => {
    const first = createApp();
    const second = createApp();
    const responses = await Promise.all(
      Array.from({ length: 12 }, (_, i) =>
        request(i % 2 ? first.app : second.app)
          .get(CALLBACK_URL)
          .query({ code: 'racing-code' })
      )
    );

    expect(responses.filter(response => response.status === 302)).toHaveLength(1);
    expect(responses.filter(response => response.status === 200)).toHaveLength(11);
    expect(responses.filter(response => response.headers['set-cookie'])).toHaveLength(1);
    expect(mockedGetUserDetails).toHaveBeenCalledTimes(1);
    expect(claims.size).toBe(1);
    expect(logger.info.mock.calls.filter(([message]) => message === 'Duplicate OIDC callback ignored')).toHaveLength(
      11
    );
  });

  test('a duplicate is stopped while the successful claimant is still waiting for IDAM', async () => {
    const first = createApp();
    const second = createApp();
    let finishExchange: (details: UserDetails) => void;
    let exchangeStarted: () => void;
    const started = new Promise<void>(resolve => (exchangeStarted = resolve));
    mockedGetUserDetails.mockImplementationOnce(() => {
      exchangeStarted();
      return new Promise(resolve => (finishExchange = resolve));
    });
    const original = request(first.app)
      .get(CALLBACK_URL)
      .query({ code: 'in-flight-code' })
      .then(response => response);
    await started;
    try {
      const duplicate = await request(second.app).get(CALLBACK_URL).query({ code: 'in-flight-code' }).expect(200);
      expect(duplicate.headers['set-cookie']).toBeUndefined();
      expect(mockedGetUserDetails).toHaveBeenCalledTimes(1);
    } finally {
      finishExchange!(user);
      await original;
    }
  });

  test.each(['different-code', 'code/with+reserved=characters'])('allows another distinct code: %s', async code => {
    const { app } = createApp();
    await request(app).get(CALLBACK_URL).query({ code: 'first-code' }).expect(302);
    await request(app).get(CALLBACK_URL).query({ code }).expect(302);

    expect(mockedGetUserDetails).toHaveBeenCalledTimes(2);
    expect(claims.size).toBe(2);
  });

  test('the claim includes the client identifier', async () => {
    const { app } = createApp();
    await request(app).get(CALLBACK_URL).query({ code: 'same-code' }).expect(302);
    jest.spyOn(config, 'get').mockReturnValue('another-client');
    await request(app).get(CALLBACK_URL).query({ code: 'same-code' }).expect(302);

    expect(claims.size).toBe(2);
  });

  test('CFTLib claims use their own prefix when sharing Redis with AAT', async () => {
    const { app } = createApp();
    await request(app).get(CALLBACK_URL).query({ code: 'same-code' }).expect(302);
    keyPrefix = 'cftlib:prl-citizen-frontend:';
    await request(app).get(CALLBACK_URL).query({ code: 'same-code' }).expect(302);
    await request(app).get(CALLBACK_URL).query({ code: 'same-code' }).expect(200);

    expect([...claims.keys()]).toEqual([
      expect.stringMatching(/^oidc:callback:[a-f0-9]{64}$/),
      expect.stringMatching(/^cftlib:prl-citizen-frontend:oidc:callback:[a-f0-9]{64}$/),
    ]);
    expect(mockedGetUserDetails).toHaveBeenCalledTimes(2);
  });

  test.each([{}, { code: '' }, { code: '  ' }, { code: ['one', 'two'] }, { error: 'access_denied' }])(
    'invalid callback %j returns to sign-in without touching a session or IDAM',
    async query => {
      const { app, afterGuard } = createApp();
      const response = await request(app).get(CALLBACK_URL).query(query).expect(302);
      expect(response.headers.location).toBe(SIGN_IN_URL);
      expect(response.headers['set-cookie']).toBeUndefined();
      expect(afterGuard).not.toHaveBeenCalled();
      expect(redisSet).not.toHaveBeenCalled();
      expect(mockedGetUserDetails).not.toHaveBeenCalled();
    }
  );

  test.each(['missing', 'not-ready', 'error', 'unexpected-reply', 'throw'])(
    'Redis %s stops the exchange before session middleware',
    async failure => {
      const { app, afterGuard } = createApp();
      if (failure === 'missing') {
        delete app.locals.redisClient;
      } else if (failure === 'not-ready') {
        app.locals.redisClient.ready = false;
      } else if (failure === 'throw') {
        redisSet.mockImplementationOnce(() => {
          throw new Error('Redis unavailable');
        });
      } else {
        redisSet.mockImplementationOnce((_key, _value, _nx, _ex, _ttl, reply: RedisReply) => {
          reply(failure === 'error' ? new Error('Redis unavailable') : null, undefined);
        });
      }

      const response = await request(app).get(CALLBACK_URL).query({ code: 'unconfirmed-code' }).expect(503);
      expect(response.headers['set-cookie']).toBeUndefined();
      expect(response.headers['cache-control']).toBe('no-store');
      expect(response.text).toContain('Sorry, there is a problem with the online Private Law service');
      expect(response.text).not.toContain('unconfirmed-code');
      expect(afterGuard).not.toHaveBeenCalled();
      expect(mockedGetUserDetails).not.toHaveBeenCalled();
      expect(logger.info).not.toHaveBeenCalledWith('Duplicate OIDC callback ignored', expect.anything());
    }
  );

  test('a late Redis success after a claim timeout never proceeds to IDAM', async () => {
    jest.useFakeTimers();
    let reply: RedisReply;
    redisSet.mockImplementationOnce((_key, _value, _nx, _ex, _ttl, callback: RedisReply) => (reply = callback));
    const register = jest.fn();
    new OidcCallbackGuard().enableFor({ get: register } as unknown as Application);
    const handler = register.mock.calls[0][1] as RequestHandler;
    const req = {
      query: { code: 'slow-redis' },
      originalUrl: CALLBACK_URL,
      path: CALLBACK_URL,
      locals: { logger },
      get: () => browserUserAgent,
      app: { locals: { redisClient: { ready: true, set: redisSet } } },
    };
    const res = {
      locals: {},
      set: jest.fn().mockReturnThis(),
      status: jest.fn().mockReturnThis(),
      render: jest.fn(),
    };
    const next = jest.fn();
    const pending = handler(req as unknown as Request, res as unknown as Response, next);
    await jest.advanceTimersByTimeAsync(5001);
    await pending;
    reply!(null, 'OK');

    expect(res.status).toHaveBeenCalledWith(503);
    expect(res.render).toHaveBeenCalledWith(
      'error/error',
      expect.objectContaining({ title: 'Sorry, there is a problem with the online Private Law service' })
    );
    expect(next).not.toHaveBeenCalled();
  });

  test.each([new Error('invalid grant'), Object.assign(new Error('timeout'), { code: 'ECONNABORTED' })])(
    'an exchange failure (%s) destroys the session, keeps the claim and offers a fresh login',
    async error => {
      const { app, store } = createApp();
      const browser = request.agent(app);
      await browser.get(CALLBACK_URL).query({ code: 'previous-login' }).expect(302);
      const destroySession = jest.spyOn(store, 'destroy');
      mockedGetUserDetails.mockRejectedValueOnce(error);

      const failed = await browser.get(CALLBACK_URL).query({ code: 'failed-login' }).expect(302);
      expect(failed.headers.location).toBe(SIGN_IN_URL);
      expect(failed.headers['set-cookie']).toEqual([expect.stringContaining(`${sessionCookie}=;`)]);
      expect(destroySession).toHaveBeenCalledTimes(1);
      expect(claims.size).toBe(2);

      const duplicate = await browser.get(CALLBACK_URL).query({ code: 'failed-login' }).expect(200);
      expect(duplicate.headers['set-cookie']).toBeUndefined();
      expect(mockedGetUserDetails).toHaveBeenCalledTimes(2);
      expect((await browser.get('/test-session')).body.user).toBeUndefined();

      const login = await browser.get(SIGN_IN_URL).expect(302);
      expect(login.headers.location).toBe('https://idam.example.test/o/authorize');
      await browser.get(CALLBACK_URL).query({ code: 'fresh-login' }).expect(302);
      expect((await browser.get('/test-session')).body.user).toEqual(user);
    }
  );

  test('an exchange failure still expires the browser cookie if deleting the stored session fails', async () => {
    const { app, store } = createApp();
    jest.spyOn(store, 'destroy').mockImplementation((_id, callback) => callback?.(new Error('Redis unavailable')));
    mockedGetUserDetails.mockRejectedValueOnce(new Error('invalid grant'));
    const response = await request(app).get(CALLBACK_URL).query({ code: 'failed-cleanup' }).expect(302);

    expect(response.headers.location).toBe(SIGN_IN_URL);
    expect(response.headers['set-cookie']).toEqual([expect.stringContaining(`${sessionCookie}=;`)]);
  });

  test('a preview is ignored even while Redis is unavailable', async () => {
    const { app, afterGuard } = createApp();
    delete app.locals.redisClient;
    const response = await request(app)
      .get(CALLBACK_URL)
      .query({ code: 'preview-during-outage' })
      .set('User-Agent', 'Facebot')
      .expect(200);

    expect(response.headers['set-cookie']).toBeUndefined();
    expect(afterGuard).not.toHaveBeenCalled();
    expect(mockedGetUserDetails).not.toHaveBeenCalled();
  });

  test('session cleanup cannot indefinitely delay a fresh sign-in route', async () => {
    jest.useFakeTimers();
    const register = jest.fn();
    const app = {
      locals: { developmentMode: true, errorHandler: handler => handler },
      get: register,
      use: jest.fn(),
    };
    new OidcMiddleware().enableFor(app as unknown as Application);
    const handler = register.mock.calls.find(([route]) => route === CALLBACK_URL)[1];
    const req = { query: { code: 'failed-token' }, session: { cookie: { path: '/dashboard' }, destroy: jest.fn() } };
    const res = { locals: { host: 'localhost' }, clearCookie: jest.fn(), redirect: jest.fn() };
    mockedGetUserDetails.mockRejectedValueOnce(new Error('invalid grant'));
    const pending = handler(req, res);
    await jest.advanceTimersByTimeAsync(5001);
    await pending;

    expect(req.session.destroy).toHaveBeenCalledTimes(1);
    expect(res.clearCookie).toHaveBeenCalledWith(sessionCookie, { path: '/dashboard' });
    expect(res.clearCookie).toHaveBeenCalledWith(sessionCookie, { path: '/' });
    expect(res.redirect).toHaveBeenCalledWith(SIGN_IN_URL);
  });
});
