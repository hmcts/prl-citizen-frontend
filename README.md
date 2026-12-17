### prl-citizen-frontend


Updated with Release 4.0

## Getting Started

### Prerequisites

Running the application requires the following tools to be installed in your environment:

- [Node.js](https://nodejs.org/) v12.0.0 or later
- [yarn](https://yarnpkg.com/)
- [Docker](https://www.docker.com)

#### Running the application

Install dependencies by executing the following command:

```bash
$ yarn install
```

Bundle:

```bash
$ yarn webpack
```

Run:

```bash
$ yarn start
```

The applications's home page will be available at https://localhost:3001

### Running with CFTLib

The application can be run so it works in a local development environment that uses [CFTLib](https://github.com/hmcts/prl-cos-api/tree/master?tab=readme-ov-file#running-the-application-with-rse-cft-lib) to provide the backend services.

Start Docker Desktop, then run:

```bash
$ yarn start:cftlib
```

This command starts Redis 7 using [docker-compose.cftlib.yml](docker-compose.cftlib.yml), waits for its health check to pass, then starts the frontend at http://localhost:3005. Redis runs locally in the `prl-citizen-redis` container.

The local settings are defined in [config/cftlib.yaml](config/cftlib.yaml):

| Setting | Local CFTLib | Deployed environments |
| --- | --- | --- |
| Redis host | `127.0.0.1` | Existing environment-specific `REDIS_HOST` |
| Port | `6379` | `6380` |
| TLS | Disabled | Enabled |
| Password | Not required | Existing Redis secret |

The container port is bound only to localhost. The Redis client created by `SessionStorage.getStore()` is shared by session storage and the duplicate-callback guard. This allows local testing of the same atomic code-claim operation used in deployed environments. Local keys use the `cftlib:prl-citizen-frontend:` prefix.

The local Redis container is limited to 0.25 CPU and 128 MiB of memory, with container swap disabled. Redis has a 64 MiB memory limit, leaving headroom for process overhead. Its `noeviction` policy prevents sessions and callback claims from being evicted to make room for new writes. Health checks run every two seconds during startup, then every 30 seconds once healthy.

To check that Redis is running:

```bash
$ docker compose -f docker-compose.cftlib.yml ps
$ docker exec prl-citizen-redis redis-cli ping
```

The container should be healthy and the ping should return `PONG`.

Ctrl+C stops the frontend and leaves Redis running for the next local session. When finished developing, stop and remove the local Redis container:

```bash
$ yarn stop:cftlib:redis
```

Docker Desktop on macOS also runs a Linux virtual machine, whose resource use is separate from the Redis container limits. Enable [Resource Saver](https://docs.docker.com/desktop/use-desktop/resource-saver/) in Docker Desktop's Resources settings so the virtual machine can stop when no containers are running. Other CFTLib containers must also be stopped before Docker can become idle.

Redis persistence is disabled for local development. Restarting or removing the container clears local sessions and callback claims, so sign in again afterwards.

The frontend's existing Azure CLI secret loading for its other AAT dependencies still applies. The local Redis connection requires no AAT Redis credentials or Kubernetes tunnel. Production, preview and other deployed environments retain their existing Redis connections.

### Running with Docker

Create docker image:

```bash
  docker-compose build
```

Run the application by executing the following command:

```bash
  docker-compose up
```

This will start the frontend container exposing the application's port
(set to `3001` in this template app).

In order to test if the application is up, you can visit https://localhost:3001 in your browser.
You should get a very basic home page (no styles, etc.).

## Developing

### Code style

We use [ESLint](https://github.com/typescript-eslint/typescript-eslint)
alongside [sass-lint](https://github.com/sasstools/sass-lint)

Running the linting with auto fix:

```bash
$ yarn lint --fix
```

### Running the tests

This template app uses [Jest](https://jestjs.io//) as the test engine. You can run unit tests by executing
the following command:

```bash
$ yarn test
```

#### Test credential environment variables

Credential-dependent pact tests require test credentials. In CI these are loaded globally from Azure Key Vault.
For local runs, add them to your untracked `.env` file (see `.env.example`):

- `IDAM_API_TEST_USERNAME` (Key Vault secret: `idam-api-test-username`)
- `IDAM_API_TEST_PASSWORD` (Key Vault secret: `idam-api-test-password`)
- `IDAM_API_TEST_CLIENT_SECRET` (Key Vault secret: `idam-api-test-client-secret`)
- `OIDC_INTEGRATION_TEST_USERNAME` (Key Vault secret: `oidc-integration-test-username`)

Preferred variables are `IDAM_API_TEST_*`. CI fallback vars are also supported for pact tests: `CITIZEN_USERNAME`, `CITIZEN_PW`, and `CITIZEN_IDAM_SECRET`.

#### Functional End-to-End (E2E) Tests

Functional end-to-end (E2E) tests are hosted in the [prl-e2e-tests](https://github.com/hmcts/prl-e2e-tests) repository.


Smoke tests from this repository are executed by triggering a build job in Jenkins.

To run E2E tests on your PR build, add the label `enable-prl-e2e-tests`. This will initiate a Playwright smoke test. Developers should add this label when their changes are ready for code review.

The smoke test is run against **AAT** in the master build.

How to single jest test and see details :
jest src/main/steps/tasklistresponse/summary/postController.test.ts --detectOpenHandles

### Security

#### CSRF prevention

[Cross-Site Request Forgery](https://github.com/pillarjs/understanding-csrf) prevention has already been
set up in this template, at the application level. However, you need to make sure that CSRF token
is present in every HTML form that requires it. For that purpose you can use the `csrfProtection` macro,
included in this template app. Your njk file would look like this:

```
{% from "macros/csrf.njk" import csrfProtection %}
...
<form ...>
  ...
    {{ csrfProtection(csrfToken) }}
  ...
</form>
...
```

#### Helmet

This application uses [Helmet](https://helmetjs.github.io/), which adds various security-related HTTP headers
to the responses. Apart from default Helmet functions, following headers are set:

- [Referrer-Policy](https://helmetjs.github.io/docs/referrer-policy/)
- [Content-Security-Policy](https://helmetjs.github.io/docs/csp/)

There is a configuration section related with those headers, where you can specify:

- `referrerPolicy` - value of the `Referrer-Policy` header

Here's an example setup:

```json
    "security": {
      "referrerPolicy": "origin",
    }
```

Make sure you have those values set correctly for your application.

#### Troubleshooting

### Managing Preview environment PODs
Make sure you have added the label 'enable_keep_helm' while creating the PR. Otherwise, add the label and re-trigger the build.

### Healthcheck

The application exposes a health endpoint (https://localhost:3001/health), created with the use of
[Nodejs Healthcheck](https://github.com/hmcts/nodejs-healthcheck) library. This endpoint is defined
in [health.ts](src/main/routes/health.ts) file. Make sure you adjust it correctly in your application.
In particular, remember to replace the sample check with checks specific to your frontend app,
e.g. the ones verifying the state of each service it depends on.

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details

## Luxon Cheatsheet
Luxon is a time/date library for parsing, validating, manipulating and formatting dates in JavaScript.
https://moment.github.io/luxon/#/formatting?id=table-of-tokens
## Test
