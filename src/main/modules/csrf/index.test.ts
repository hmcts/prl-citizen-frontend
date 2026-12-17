import express, { NextFunction, Request, Response } from 'express';
import session from 'express-session';
import request from 'supertest';

import { CSRF_TOKEN_ERROR_URL } from '../../steps/urls';

import { CSRFToken } from './index';

describe('CSRF middleware error handling', () => {
  afterEach(() => jest.restoreAllMocks());

  const createApp = () => {
    const app = express();
    const store = new session.MemoryStore();
    const downstream = jest.fn((_req: Request, res: Response) => res.send('OK'));
    const errors: Error[] = [];
    app.use(express.urlencoded({ extended: false }));
    app.use(session({ secret: 'test-session-secret', resave: false, saveUninitialized: false, store }));
    new CSRFToken().enableFor(app);
    app.get('/form', (_req, res) => res.json({ token: res.locals.csrfToken }));
    app.get('/', downstream);
    app.post('/form', downstream);
    app.use((error: Error, _req: Request, res: Response, next: NextFunction) => {
      if (res.headersSent) {
        next(error);
        return;
      }
      errors.push(error);
      res.status(500).send('Internal Server Error');
    });
    return { app, store, downstream, errors };
  };

  test('a session-store failure reaches the error handler and prevents normal route execution', async () => {
    const { app, store, downstream, errors } = createApp();
    const browser = request.agent(app);
    await browser.get('/form').expect(200);
    const redisError = Object.assign(new Error('Session store unavailable'), { code: 'ETIMEDOUT' });
    jest.spyOn(store, 'get').mockImplementation((_id, callback) => callback(redisError));

    await browser.get('/').expect(500);

    expect(errors).toEqual([redisError]);
    expect(downstream).not.toHaveBeenCalled();
  });

  test('an unrelated upstream error is preserved without requiring a session', async () => {
    const app = express();
    const upstreamError = new Error('Upstream middleware failed');
    const downstream = jest.fn((_req: Request, res: Response) => res.send('OK'));
    const errors: Error[] = [];
    app.use((_req, _res, next) => next(upstreamError));
    new CSRFToken().enableFor(app);
    app.get('/', downstream);
    app.use((error: Error, _req: Request, res: Response, next: NextFunction) => {
      if (res.headersSent) {
        next(error);
        return;
      }
      errors.push(error);
      res.status(500).end();
    });

    await request(app).get('/').expect(500);

    expect(errors).toEqual([upstreamError]);
    expect(downstream).not.toHaveBeenCalled();
  });

  test('invalid CSRF tokens still redirect to the CSRF error page', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { app, downstream, errors } = createApp();
    const browser = request.agent(app);
    await browser.get('/form').expect(200);

    const response = await browser.post('/form').type('form').send({ _csrf: 'invalid-token' }).expect(302);

    expect(response.headers.location).toBe(CSRF_TOKEN_ERROR_URL);
    expect(downstream).not.toHaveBeenCalled();
    expect(errors).toHaveLength(0);
  });

  test('valid CSRF tokens still reach the requested route', async () => {
    const { app, downstream, errors } = createApp();
    const browser = request.agent(app);
    const form = await browser.get('/form').expect(200);

    await browser.post('/form').type('form').send({ _csrf: form.body.token }).expect(200);

    expect(downstream).toHaveBeenCalledTimes(1);
    expect(errors).toHaveLength(0);
  });
});
