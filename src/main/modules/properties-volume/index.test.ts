import { execSync } from 'child_process';

import * as propertiesVolume from '@hmcts/properties-volume';
import config from 'config';
import { Application } from 'express';
import { set } from 'lodash';

import { PropertiesVolume } from './index';

jest.mock('child_process');
jest.mock('@hmcts/properties-volume');
jest.mock('config');
jest.mock('lodash');

const redisSecretCommand = 'az keyvault secret show --vault-name prl-aat -o tsv --query value --name redis-access-key';

describe('secret loading', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(execSync).mockReturnValue(Buffer.from('test-secret\n'));
  });

  test('local development does not load a Redis key or change the session signing secret', () => {
    new PropertiesVolume().enableFor({ locals: { developmentMode: true } } as unknown as Application);

    expect(execSync).not.toHaveBeenCalledWith(redisSecretCommand);
    expect(set).not.toHaveBeenCalledWith(config, 'session.redis.key', expect.anything());
    expect(set).not.toHaveBeenCalledWith(config, 'session.secret', expect.anything());
    expect(config.get).not.toHaveBeenCalled();
  });

  test('deployed environments continue to load their secrets from the properties volume', () => {
    config.has = jest.fn(() => false);
    new PropertiesVolume().enableFor({ locals: { developmentMode: false } } as unknown as Application);

    expect(propertiesVolume.addTo).toHaveBeenCalledWith(config);
    expect(execSync).not.toHaveBeenCalled();
  });
});
