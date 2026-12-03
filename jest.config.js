module.exports = {
  roots: ['<rootDir>/src/main'],
  testRegex: '(/src/test/.*|\\.test)\\.(ts|js)$',
  testEnvironment: 'node',
  preset: 'ts-jest/presets/js-with-ts',
  transform: {
    '^.+\\.[tj]s$': 'ts-jest',
  },
  moduleFileExtensions: ['ts', 'js', 'json'],
  setupFilesAfterEnv: ['jest-extended', '<rootDir>/src/test/setup/load-test-env.js'],
  moduleNameMapper: {
    '@hmcts/nodejs-logging': '<rootDir>/src/test/unit/mocks/hmcts/nodejs-logging',
  },
  coverageProvider: 'v8',
  coverageThreshold: {},
  verbose: true,
  transformIgnorePatterns: [
    '<rootDir>/node_modules/(?!@dr.pogodin/csurf|node-emoji|axios|otplib|@otplib|@scure|query-string|decode-uri-component|filter-obj|split-on-first|sanitize-html|htmlparser2|domhandler|domelementtype|domutils|dom-serializer|deepmerge|escape-string-regexp|is-plain-object|parse-srcset|postcss|launder|entities|uuid)',
  ],
};
