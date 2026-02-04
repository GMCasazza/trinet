import { callApi } from "#lib/fetch.ts";
import type { TrinetADEmployee } from "#types/trinet.ts";
import { translateTrinetUsersToADUsers } from "#lib/trinetToAD.ts";
import logger from "#lib/logger.ts";

const trinetAPI = "https://api.trinet.com"

function getTrinetConfig() {
  const config = {
    company: process.env.TRINET_COMPANY,
    clientId: process.env.TRINET_CLIENT_ID,
    clientSecret: process.env.TRINET_CLIENT_SECRET
  };
  
  // Validate required configuration
  if (!config.company) {
    throw new Error('TRINET_COMPANY environment variable is required but not found');
  }
  if (!config.clientId) {
    throw new Error('TRINET_CLIENT_ID environment variable is required but not found');
  }
  if (!config.clientSecret) {
    throw new Error('TRINET_CLIENT_SECRET environment variable is required but not found');
  }
  
  logger(`Using Trinet config - Company: ${config.company}, ClientId: ${config.clientId.substring(0, 8)}...`);
  return config;
}

export const obtainTrinetToken = async () => {
  const url = `${trinetAPI}/oauth/accesstoken?grant_type=client_credentials`;
  const trinetConfig = getTrinetConfig();

  const accessToken = Buffer.from(`${trinetConfig.clientId}:${trinetConfig.clientSecret}`).toString('base64');
  
  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: { 'Authorization': `Basic ${accessToken}` }
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    const trinetAccessToken = data.access_token;
    
    console.log('Trinet access token obtained successfully:', trinetAccessToken);
    return trinetAccessToken
  } catch (error) {
    console.error('Error obtaining Trinet token:', error);
    throw error;
  }
}

// Test functions for development (unused in production)
// const _testEnableUser = (employees: TrinetADEmployee[]) => {
//   const arr = employees.slice(2, 3)
//   arr[0].employmentInfo.serviceDate = '2025-07-05T00:00:00Z'; // Set a service date for testing
//   return arr;
// }

// const _testTerminateUser = (employees: TrinetADEmployee[]) => {
//   const arr = employees.slice(0, 1)
//   arr[0].employmentInfo.terminationDate = '2025-07-05T00:00:00Z'; // Set a service date for testing
//   return arr;
// }

/**
 * Extract preferred name from employee names array, fallback to primary name
 * Note: Trinet uses 'PRF' for preferred names and 'PRI' for primary names
 */
export const getPreferredName = (names: any[]) => {
  if (!names || !Array.isArray(names)) {
    return null;
  }
  
  // Sort names by effectiveDate (most recent first) and prioritize preferred names
  const sortedNames = names.sort((a: any, b: any) => {
    // First prioritize by nameType (PRF over PRI)
    if (a.nameType === 'PRF' && b.nameType !== 'PRF') return -1;
    if (b.nameType === 'PRF' && a.nameType !== 'PRF') return 1;
    
    // Then sort by effectiveDate (most recent first)
    const dateA = new Date(a.effectiveDate || '1900-01-01');
    const dateB = new Date(b.effectiveDate || '1900-01-01');
    return dateB.getTime() - dateA.getTime();
  });
  
  // Return the first name (most recent preferred, or most recent primary)
  const selectedName = sortedNames[0];
  
  if (selectedName) {
    logger(`Selected name: ${selectedName.firstName} ${selectedName.lastName} (${selectedName.nameType || 'unknown'})`);
    return {
      firstName: selectedName.firstName || '',
      lastName: selectedName.lastName || '',
      nameType: selectedName.nameType || 'primary',
      effectiveDate: selectedName.effectiveDate
    };
  }
  
  return null;
};

export const getTrinetUsers = async () => {
  try {
    let offset = 1;
    let trinetUserData = { hasMore: true, employeeData: [], employeesTotal: 0 }
    let trinetUsersResponse = { data: trinetUserData };
    const employees: TrinetADEmployee[] = [];

    const trinetAccessToken = await obtainTrinetToken();
    const trinetConfig = getTrinetConfig();

    while(trinetUserData?.hasMore) {
      trinetUsersResponse = await callApi(`${trinetAPI}/v1/company/${trinetConfig.company}/employees?viewType=All&offset=${offset}`, 
        trinetAccessToken, 
        'GET', 
      );

      if(trinetUsersResponse) 
        trinetUserData =  trinetUsersResponse?.data
        // trinetUserData.hasMore = false; // FOR TESTING PURPOSES
        if(trinetUserData) {
          if(trinetUserData?.employeeData) {
            const translatedUsers = await translateTrinetUsersToADUsers(trinetUserData.employeeData);
            employees.push(...translatedUsers);
          }
          logger('hasMoreUsers', trinetUserData?.hasMore)
          logger('fetched users so far', employees?.length)
          logger('Total trinet users', trinetUsersResponse?.data?.employeesTotal)
          offset += 100;
        }
    }
    // return testEnableUser(employees); // Test hiring a user by setting a service date
    // return testTerminateUser(employees); // Test terminating a user by setting a termination date
    return employees;
  } catch (error) {
    console.error('Error fetching Trinet users:', error);
    throw error;
  }
}