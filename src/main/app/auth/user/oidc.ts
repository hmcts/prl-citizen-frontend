/* eslint-disable import/no-named-as-default */
import Axios, { AxiosResponse } from 'axios';
import config from 'config';
import jwt_decode from 'jwt-decode';

import { PageLink } from '../../../steps/urls';
import { CosApiClient } from '../../case/CosApiClient';
import { CaseWithId } from '../../case/case';
import { AppRequest, UserDetails } from '../../controller/AppRequest';

export const getRedirectUrl = (serviceUrl: string, callbackUrlPageLink: PageLink): string => {
  const clientId: string = config.get('services.idam.clientID');
  const loginUrl: string = config.get('services.idam.authorizationURL');
  const callbackUrl = serviceUrl + callbackUrlPageLink;
  const scope: string = config.get('services.idam.authorizationScope');

  const params = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    scope,
    redirect_uri: callbackUrl,
  });

  return `${loginUrl}?${params.toString()}`;
};

export const getEndGlobalSessionUrl = (serviceUrl: string, req: AppRequest): string => {
  const endSessionUrl: string = config.get('services.idam.endSessionURL');
  const postLogoutRedirectUri = encodeURIComponent(serviceUrl);

  return `${endSessionUrl}?id_token_hint=${req.session.user?.idToken}&post_logout_redirect_uri=${postLogoutRedirectUri}`;
};

export const getUserDetails = async (
  serviceUrl: string,
  rawCode: string,
  callbackUrlPageLink: PageLink
): Promise<UserDetails> => {
  const id: string = config.get('services.idam.clientID');
  const secret: string = config.get('services.idam.citizenClientSecret');
  const tokenUrl: string = config.get('services.idam.tokenURL');
  const callbackUrl = encodeURI(serviceUrl + callbackUrlPageLink);

  const code = encodeURIComponent(rawCode);
  const data = `client_id=${id}&client_secret=${secret}&grant_type=authorization_code&redirect_uri=${callbackUrl}&code=${code}`;
  const headers = { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' };
  const response: AxiosResponse<OidcResponse> = await Axios.post(tokenUrl, data, { headers });
  const jwt: IdTokenJwtPayload = jwt_decode(response.data.id_token);
  return {
    accessToken: response.data.access_token,
    idToken: response.data.id_token,
    id: jwt.uid,
    email: jwt.sub,
    givenName: jwt.given_name,
    familyName: jwt.family_name,
  };
};

export const getSystemUser = async (): Promise<UserDetails> => {
  const id: string = config.get('services.idam.clientID');
  const secret: string = config.get('services.idam.citizenClientSecret');
  const tokenUrl: string = config.get('services.idam.tokenURL');
  const systemUsername: string = config.get('services.idam.systemUsername');
  const systemPassword: string = config.get('services.idam.systemPassword');

  const headers = { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' };
  const data = `grant_type=password&username=${systemUsername}&password=${systemPassword}&client_id=${id}&client_secret=${secret}&scope=openid%20profile%20roles%20openid%20roles%20profile`;
  const response: AxiosResponse<OidcResponse> = await Axios.post(tokenUrl, data, { headers });
  const jwt: IdTokenJwtPayload = jwt_decode(response.data.id_token);
  return {
    accessToken: response.data.access_token,
    idToken: response.data.id_token,
    id: jwt.uid,
    email: jwt.sub,
    givenName: jwt.given_name,
    familyName: jwt.family_name,
  };
};

export const getCaseDetails = async (req: AppRequest): Promise<CaseWithId[]> => {
  const cosApiClient = new CosApiClient(req.session.user.accessToken, req.locals.logger);
  const response = await cosApiClient.retrieveCasesByUserId();
  return response;
};

interface IdTokenJwtPayload {
  uid: string;
  sub: string;
  given_name: string;
  family_name: string;
  roles: string[];
}

export interface OidcResponse {
  id_token: string;
  access_token: string;
}
