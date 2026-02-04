import axios from 'axios';

/**
 * Calls an endpoint with authorization bearer token and optional payload
 * @param {string} url
 * @param {string} accessToken
 * @param {string} method
 * @param {object} payload
 */
export const callApi = async (url: string, accessToken: string, method = 'get', payload = {}, headers = {}) => {
  console.log(`Making API call to: ${url}`);
  
  try {
    const response = await axios({
      method,
      url,
      data: payload,
      headers: { Authorization: `Bearer ${accessToken}`, ...headers }
    });
    console.log(`API call successful to: ${url}`);
    return response.data;
  } catch (error) {
    console.log(`API call failed to: ${url}`);
    if (error.response) {
      // The request was made and the server responded with a status code
      // that falls out of the range of 2xx
      console.log('Response data:', error.response.data);
      console.log('Response status:', error.response.status);
      console.log('Response headers:', error.response.headers);
    } else if (error.request) {
      // The request was made but no response was received
      // `error.request` is an instance of XMLHttpRequest in the browser 
      // and an instance of http.ClientRequest in node.js
      console.log('Request error:', error.request);
    } else {
      // Something happened in setting up the request that triggered an Error
      console.log('Error', error.message);
    }
    return error;  
  }
};