jest.mock('config');
const mockRedisClient = { on: jest.fn() };
const mockCreateClient = jest.fn(() => mockRedisClient);
jest.mock('redis', () => {
  return {
    __esModule: true,
    createClient: mockCreateClient,
  };
});

const mockSessionFileStore = jest.fn();
jest.mock('session-file-store', () => {
  return {
    __esModule: true,
    default: jest.fn(() => jest.fn().mockImplementation(() => mockSessionFileStore)),
  };
});

const mockRedisStore = jest.fn();
const mockRedisStoreConstructor = jest.fn(() => mockRedisStore);
jest.mock('connect-redis', () => {
  return {
    __esModule: true,
    default: jest.fn(() => mockRedisStoreConstructor),
  };
});

const mockSession = jest.fn(() => 'MOCK session');
jest.mock('express-session', () => {
  return {
    __esModule: true,
    default: mockSession,
  };
});

jest.mock('cookie-parser', () => {
  return {
    __esModule: true,
    default: jest.fn(() => 'MOCKED cookie-parser'),
  };
});

import { Logger } from '@hmcts/nodejs-logging';
import config from 'config';
import { Application } from 'express';

import { SessionStorage } from '.';

describe('session', () => {
  let mockApp;

  beforeEach(() => {
    config.get = jest.fn().mockImplementationOnce(() => 'MOCK_SECRET');
    mockApp = {
      locals: {
        developmentMode: false,
      },
      use: jest.fn(callback => callback),
    } as unknown as Application;

    new SessionStorage().enableFor(mockApp);
  });

  test('should use cookieParser middleware', () => {
    expect(mockApp.use).toHaveBeenNthCalledWith(1, 'MOCKED cookie-parser');
  });

  test('should use session middleware with FileStore', () => {
    expect(mockSession).toHaveBeenCalledWith({
      name: 'prl-citizen-frontend-session',
      resave: false,
      saveUninitialized: false,
      secret: 'MOCK_SECRET',
      cookie: {
        httpOnly: true,
        maxAge: 1800000,
        sameSite: 'lax',
      },
      rolling: true,
      store: mockSessionFileStore,
    });
    expect(mockApp.use).toHaveBeenNthCalledWith(2, 'MOCK session');
  });

  describe('when redis host is available in config', () => {
    beforeEach(() => {
      config.get = jest
        .fn()
        .mockImplementationOnce(() => 'MOCK_SECRET')
        .mockImplementationOnce(() => 'true')
        .mockImplementationOnce(() => 'MOCK_REDIS_HOST')
        .mockImplementationOnce(() => 'MOCK_REDIS_KEY')
        .mockImplementationOnce(() => 6380)
        .mockImplementationOnce(() => true)
        .mockImplementationOnce(() => '');
      mockApp = {
        use: jest.fn(callback => callback),
        locals: { developmentMode: true },
      } as unknown as Application;

      new SessionStorage().enableFor(mockApp);
    });

    test('should create redis client', () => {
      expect(mockCreateClient).toHaveBeenCalledWith({
        host: 'MOCK_REDIS_HOST',
        password: 'MOCK_REDIS_KEY',
        port: 6380,
        tls: true,
        connect_timeout: 15000,
      });
    });

    test('connects CFTLib to local Docker Redis without TLS or a password', () => {
      config.get = jest
        .fn()
        .mockImplementationOnce(() => 'MOCK_SECRET')
        .mockImplementationOnce(() => 'true')
        .mockImplementationOnce(() => '127.0.0.1')
        .mockImplementationOnce(() => null)
        .mockImplementationOnce(() => '6379')
        .mockImplementationOnce(() => 'false')
        .mockImplementationOnce(() => 'cftlib:prl-citizen-frontend:');

      new SessionStorage().enableFor(mockApp);

      expect(mockCreateClient).toHaveBeenLastCalledWith({
        host: '127.0.0.1',
        port: 6379,
        tls: false,
        connect_timeout: 15000,
      });
      expect(mockRedisStoreConstructor).toHaveBeenLastCalledWith({
        client: mockRedisClient,
        prefix: 'cftlib:prl-citizen-frontend:sess:',
      });
    });

    test('should use session middleware with SessionStore', () => {
      expect(mockApp.locals.redisClient).toEqual(mockRedisClient);
      expect(mockRedisClient.on).toHaveBeenCalledWith('error', expect.any(Function));
      expect(mockRedisStoreConstructor).toHaveBeenLastCalledWith({ client: mockRedisClient, prefix: 'sess:' });
      expect(mockApp.use).toHaveBeenNthCalledWith(2, 'MOCK session');
    });

    test('logs the Redis error code without logging the raw error or credentials', () => {
      const logger = Logger.getLogger('session');
      const listener = mockRedisClient.on.mock.calls.find(([event]) => event === 'error')![1];
      const error = Object.assign(new Error('Connection failed'), { code: 'ETIMEDOUT', password: 'test-secret' });
      listener(error);

      expect(logger.error).toHaveBeenCalledWith('Redis connection error', { code: 'ETIMEDOUT' });
    });
  });

  describe('Redis configuration validation', () => {
    test.each([0, 65536, 1.5, 'invalid'])('rejects invalid port %s before opening a Redis connection', port => {
      const values = {
        'session.secret': 'MOCK_SECRET',
        'session.secureCookie': 'true',
        'session.redis.host': '127.0.0.1',
        'session.redis.key': null,
        'session.redis.port': port,
        'session.redis.tls': false,
      };
      config.get = jest.fn(key => values[key]);
      mockCreateClient.mockClear();

      expect(() => new SessionStorage().enableFor(mockApp)).toThrow('Invalid Redis port configuration');
      expect(mockCreateClient).not.toHaveBeenCalled();
    });

    test.each(['invalid', '', 0, null])('rejects invalid TLS setting %s before opening a Redis connection', tls => {
      const values = {
        'session.secret': 'MOCK_SECRET',
        'session.secureCookie': 'true',
        'session.redis.host': '127.0.0.1',
        'session.redis.key': null,
        'session.redis.port': 6379,
        'session.redis.tls': tls,
      };
      config.get = jest.fn(key => values[key]);
      mockCreateClient.mockClear();

      expect(() => new SessionStorage().enableFor(mockApp)).toThrow('Invalid Redis TLS configuration');
      expect(mockCreateClient).not.toHaveBeenCalled();
    });
  });
});
