import { Logger } from '@hmcts/nodejs-logging';
import config from 'config';
import { Application, NextFunction, Response } from 'express';

import { getEndGlobalSessionUrl, getRedirectUrl, getUserDetails } from '../../app/auth/user/oidc';
import { caseApi } from '../../app/case/C100CaseApi';
import { getCaseApi } from '../../app/case/CaseApi';
import { AppRequest } from '../../app/controller/AppRequest';
import { getFeatureToggle } from '../../app/utils/featureToggles';
import { parseUrl } from '../../steps/common/url-parser';
import { getLoginUrl } from '../../steps/common/utils';
import { getCasePartyType } from '../../steps/prl-cases/dashboard/utils';
import {
  ANONYMOUS_URLS,
  C100_URL,
  CALLBACK_URL,
  DASHBOARD_URL,
  KEEP_ALIVE,
  LOCAL_API_SESSION,
  SAFEGAURD_EXCLUDE_URLS,
  SCREENING_QUESTIONS,
  SIGNED_OUT,
  SIGN_IN_URL,
  SIGN_OUT_URL,
  TESTING_SUPPORT,
} from '../../steps/urls';
import * as Urls from '../../steps/urls';
import { RAProvider } from '../reasonable-adjustments';

const logger = Logger.getLogger('index');

/**
 * Adds the oidc middleware to add oauth authentication
 */
export class OidcMiddleware {
  public enableFor(app: Application): void {
    const protocol = app.locals.developmentMode ? 'http://' : 'https://';
    const port = app.locals.developmentMode ? `:${config.get('port')}` : '';
    const { errorHandler } = app.locals;

    app.get(SIGN_IN_URL, (req, res) => {
      if (req.query?.callback && req.query?.callback !== '/') {
        req.session.cookie.path = req.query?.callback as string;
      }
      const url = getRedirectUrl(`${protocol}${res.locals.host}${port}`, CALLBACK_URL);
      res.redirect(url);
    });

    app.get(SIGN_OUT_URL, async (req, res, next: NextFunction) => {
      await RAProvider.destroy(req as AppRequest);
      const userId = (req.session as AppRequest['session']).user?.id;
      const endSessionUrl: string = getEndGlobalSessionUrl(`${protocol}${res.locals.host}${port}`);

      req.session.destroy(err => {
        if (err) {
          logger.error(`Error logging out user ${userId}`, err);
          return next(err);
        }
        logger.info(`User logout successful ${userId}`);
        res.clearCookie('prl-citizen-frontend-session');
        res.redirect(endSessionUrl);
      });
    });

    app.get(
      CALLBACK_URL,
      errorHandler(async (req, res) => {
        if (typeof req.query.code === 'string') {
          try {
            req.session.user = await getUserDetails(
              `${protocol}${res.locals.host}${port}`,
              req.query.code,
              CALLBACK_URL
            );
          } catch (error) {
            // Axios errors can contain client secrets and tokens; log only the status.
            logger.error('OIDC token exchange failed; a new sign-in is required', {
              status: error.response?.status,
            });
            const cookiePath = req.session.cookie.path || '/';
            await new Promise<void>(resolve => {
              // Redis can also be unavailable during cleanup. Still expire the browser cookie.
              const timer = setTimeout(resolve, 5000);
              req.session.destroy(destroyError => {
                clearTimeout(timer);
                if (destroyError) {
                  logger.error('Unable to remove the session after an OIDC token exchange failure');
                }
                resolve();
              });
            });
            res.clearCookie('prl-citizen-frontend-session', { path: cookiePath });
            if (cookiePath !== '/') {
              res.clearCookie('prl-citizen-frontend-session', { path: '/' });
            }
            res.redirect(SIGN_IN_URL);
            return;
          }
          RAProvider.init(req);
          logger.info(`User login successful ${req.session.user.id}`);
          if (req.session.cookie.path) {
            const caseId = req.session.cookie.path.split('/').pop();
            if (parseInt(caseId)) {
              req.session.save(() => res.redirect(req.session.cookie.path));
            } else {
              req.session.save(() => res.redirect(DASHBOARD_URL));
            }
          } else {
            req.session.save(() => res.redirect(DASHBOARD_URL));
          }
        } else {
          await RAProvider.destroy(req as AppRequest);
          res.redirect(SIGN_IN_URL);
        }
      })
    );

    app.get(KEEP_ALIVE, (req, res) => {
      if (req.session) {
        req.session.touch(); // extend session expiry
      }
      res.sendStatus(200);
    });

    app.use(
      errorHandler(async (req: AppRequest, res: Response, next: NextFunction) => {
        if (app.locals.developmentMode) {
          req.session.c100RebuildLdFlag = config.get('launchDarkly.offline');
          req.session.testingSupport = config.get('launchDarkly.offline');
          req.session.enableCaseTrainTrack =
            config.get('launchDarkly.offline') === true
              ? config.get('featureToggles.enableCaseTrainTrack')
              : config.get('launchDarkly.offline');
          req.session.enableC100CaseProgressionTrainTrack =
            config.get('launchDarkly.offline') === true
              ? config.get('featureToggles.enableC100CaseProgressionTrainTrack')
              : config.get('launchDarkly.offline');
        }

        req.session.testingSupport = req.session.testingSupport ?? (await getFeatureToggle().isTestingSupportEnabled());
        req.session.enableCaseTrainTrack =
          req.session.enableCaseTrainTrack ?? (await getFeatureToggle().isCaseTrainTrackEnabled());
        req.session.enableC100CaseProgressionTrainTrack =
          req.session.enableC100CaseProgressionTrainTrack ??
          (await getFeatureToggle().isC100CaseProgressionTrainTrackEnabled());

        req.session.save(async () => {
          if (req.path.startsWith(SIGNED_OUT)) {
            return next();
          }

          const isAnonymousPage = ANONYMOUS_URLS.some(url => url.includes(req.path));

          if (isAnonymousPage) {
            const isScreeningPage = SCREENING_QUESTIONS.some(url => url.includes(req.path));
            if (req.session?.user && isScreeningPage) {
              return res.redirect(DASHBOARD_URL);
            }
            return next();
          }

          if (req.session?.user) {
            RAProvider.init(req);
            res.locals.isLoggedIn = true;
            req.locals.api = getCaseApi(req.session.user, req.locals.logger);

            if (!req.locals.C100Api) {
              req.locals.C100Api = caseApi(req.session.user, req.locals.logger);
            }

            if (!req.session.c100RebuildLdFlag) {
              req.session.c100RebuildLdFlag = await getFeatureToggle().isC100reBuildEnabled();
            }

            //If C100-Rebuild URL is not part of the path, then we need to redirect user to dashboard even if they click on case
            if (req.path.startsWith(C100_URL)) {
              if (req.session.c100RebuildLdFlag) {
                return next();
              } else {
                return res.redirect(DASHBOARD_URL);
              }
            }
            //If testing support URL is not part of the path, then we need to redirect user to dashboard even if they click on link
            if (req.path.startsWith(TESTING_SUPPORT) || req.path.startsWith(LOCAL_API_SESSION)) {
              if (req.session.testingSupport) {
                return next();
              } else {
                return res.redirect(DASHBOARD_URL);
              }
            }

            if (req.session.userCase) {
              const partyType = getCasePartyType(req.session.userCase, req.session.user.id);
              if (
                !SAFEGAURD_EXCLUDE_URLS.some(url => {
                  const _url = parseUrl(url).url;
                  return _url.split('/').every(chunk => req.path.split('/').includes(chunk));
                }) &&
                !req.path.split('/').includes(partyType)
              ) {
                return res.redirect(DASHBOARD_URL);
              }
            }
            return next();
          } else {
            if (req.originalUrl.includes('.css')) {
              return next();
            }
            await RAProvider.destroy(req);
            res.redirect(getLoginUrl(Urls, req));
          }
        });
      })
    );
  }
}
