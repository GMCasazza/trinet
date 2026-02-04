// @ts-nocheck
import * as msal from '@azure/msal-node';
import * as fetch from "#lib/fetch.ts";
import logger from '#lib/logger.ts';
import type { ADUser, UpdateADUser } from '#types/activeDirectory.ts';
import type { TrinetADEmployee } from '#types/trinet.ts';

/**
 * Configuration object to be passed to MSAL instance on creation.
 * For a full list of MSAL Node configuration parameters, visit:
 * https://github.com/AzureAD/microsoft-authentication-library-for-js/blob/dev/lib/msal-node/docs/configuration.md
 */
function getMsalConfig(): msal.Configuration {
  return {
    auth: {
      clientId: process.env.AZURE_CLIENT_ID || '',
      authority: process.env.AAD_ENDPOINT + '/' + process.env.AZURE_TENANT_ID,
      clientSecret: process.env.AZURE_CLIENT_SECRET
    }
  };
}

/**
 * With client credentials flows permissions need to be granted in the portal by a tenant administrator.
 * The scope is always in the format '<resource>/.default'. For more, visit:
 * https://learn.microsoft.com/azure/active-directory/develop/v2-oauth2-client-creds-grant-flow
 */
function getTokenRequest() {
  return {
    scopes: [process.env.GRAPH_ENDPOINT + '/.default']
  };
}

function getApiConfig() {
  return {
    uri: process.env.GRAPH_ENDPOINT
  };
}

/**
 * Lazy-loaded confidential client application instance.
 * This ensures the client is created only after environment variables are loaded.
 */
let cca: msal.ConfidentialClientApplication | null = null;

function getConfidentialClientApplication(): msal.ConfidentialClientApplication {
  if (!cca) {
    const msalConfig = getMsalConfig();

    // Validate required configuration before creating client
    if (!msalConfig.auth.clientId) {
      throw new Error('AZURE_CLIENT_ID environment variable is required but not found');
    }
    if (!msalConfig.auth.clientSecret) {
      throw new Error('AZURE_CLIENT_SECRET environment variable is required but not found');
    }
    if (!process.env.AZURE_TENANT_ID) {
      throw new Error('AZURE_TENANT_ID environment variable is required but not found');
    }
    if (!process.env.GRAPH_ENDPOINT) {
      throw new Error('GRAPH_ENDPOINT environment variable is required but not found');
    }

    logger(`Creating MSAL client with clientId: ${msalConfig.auth.clientId.substring(0, 8)}...`);
    cca = new msal.ConfidentialClientApplication(msalConfig);
  }
  return cca;
}

// https://learn.microsoft.com/en-us/graph/api/user-post-users?view=graph-rest-1.0&tabs=http
export const defaultUser = {
  accountEnabled: false,
  displayName: '',
  mailNickname: '',
  userPrincipalName: '',
  // jobTitle: '',
  // department: '',
  // companyName: '',
  passwordProfile: {
    'forceChangePasswordNextSignIn': true,
    'password': process.env.DEFAULT_PASS
  }
};

/**
 * Acquires token with client credentials.
 * @param {object} tokenRequest
 */
export const getToken = async (tokenRequest?: msal.ClientCredentialRequest): Promise<string> => {
  const cca = getConfidentialClientApplication();
  const request = tokenRequest || getTokenRequest();

  const result = await cca.acquireTokenByClientCredential(request);
  if (!result || !result.accessToken) {
    throw new Error('Failed to acquire access token');
  }
  return result.accessToken;
};

export const getUsers = async () => {
  try {
    const accessToken = await getToken();
    const apiConfig = getApiConfig();
    let nextUrl = apiConfig.uri + '/beta/users';
    let userResponse = [];
    const users = [];

    while (nextUrl) {
      userResponse = await fetch.callApi(nextUrl, accessToken);
      nextUrl = userResponse['@odata.nextLink'];
      users.push(...userResponse.value);
      if (!nextUrl) {
        return users;
      }
    }
  } catch (err: Error | any) {
    console.error(err);
    throw new Error(err);
  }
};

export const createAdUserObj = ({
  employeeId,
  displayName,
  givenName,
  surname,
  jobTitle,
  department,
  companyName,
  mailNickname,
  userPrincipalName
}: TrinetADEmployee): ADUser => {
  return {
    ...defaultUser,
    displayName,
    mailNickname,
    givenName,
    surname,
    employeeId,
    jobTitle,
    department,
    companyName,
    userPrincipalName
  };
}

// Create AD user from zen user and default AD user
export const createUser = async (user: ADUser) => {
  try {
    const accessToken = await getToken();
    const apiConfig = getApiConfig();
    logger('Write new user', user);
    return fetch.callApi(apiConfig.uri + '/v1.0/users', accessToken, 'post', user);
  } catch (err: Error | any) {
    console.error(err);
    throw new Error(err);
  }
};

// update AD user via user.id
export const updateUser = async (user: UpdateADUser) => {
  try {
    const accessToken = await getToken();
    const apiConfig = getApiConfig();
    console.log('update user', user);
    return fetch.callApi(apiConfig.uri + `/v1.0/users/${user.id}`, accessToken, 'PATCH', user);
  } catch (err: Error | any) {
    console.error(err);
    throw new Error(err);
  }
};

// Delete AD user via user.id
export const deleteUser = async (user: ADUser) => {
  try {
    const accessToken = await getToken();
    const apiConfig = getApiConfig();
    logger('delete user', user);
    return fetch.callApi(apiConfig.uri + `/v1.0/users/${user.id}`, accessToken, 'delete');
  } catch (err: Error | any) {
    console.error(err);
    throw new Error(err);
  }
};

// Send email via MS Graph
export const sendEmail = async ({ sendEmail, subject, content, recipientEmail }: { sendEmail: string, subject: string, content: string, recipientEmail: string }) => {
  try {
    const accessToken = await getToken();
    const apiConfig = getApiConfig();
    const emailPayload = {
      message: {
        subject,
        body: {
          contentType: 'Text',
          content
        },
        toRecipients: [
          {
            emailAddress: {
              address: recipientEmail
            }
          }
        ]
      },
      saveToSentItems: 'false'
    };
    return await fetch.callApi(`${apiConfig.uri}/v1.0/users/${sendEmail}/sendMail`, accessToken, 'post', emailPayload);
  } catch (err: Error | any) {
    console.error(err);
    throw new Error(err);
  }
};