// @ts-nocheck
import moment from "moment-timezone";
import { BlobServiceClient } from "@azure/storage-blob";
import { DefaultAzureCredential } from "@azure/identity";
moment.tz.setDefault('America/Toronto');
import logger from "#lib/logger.ts";

const blobServiceClient = new BlobServiceClient(
  `https://${process.env.STORAGE_ACCOUNT_NAME}.blob.core.windows.net`,
  new DefaultAzureCredential()
);

export const backupUserToBlob = async (adUser, employeeId) => {

  console.log('Backing up user to blob storage...', process.env.STORAGE_ACCOUNT_NAME, process.env.STORAGE_CONTAINER_NAME);
  // ONLY AVAILABLE IN NODE.JS RUNTIME
  // If you are using the browser, you can use the InteractiveBrowserCredential provided via @azure/identity or any
  // other feasible implementation of TokenCredential. DefaultAzureCredential will first look for Azure Active Directory
  // (AAD) client secret credential information in the following environment variables:
  //
  // - AZURE_TENANT_ID: The ID of your AAD tenant
  // - AZURE_CLIENT_ID: The ID of your AAD app registration (client)
  // - AZURE_CLIENT_SECRET: The client secret for your AAD app registration
  //
  // If those environment variables aren't found and your application is deployed
  // to an Azure VM or App Service instance, the managed service identity endpoint
  // will be used as a fallback authentication source.

  // Create a container
  const time = moment();
  const timeNow = time.hour(); 
  const timeFormatted = time.year() + '-' + time.month() + '-' + time.day();

  const containerName = process.env.STORAGE_CONTAINER_NAME;
  const blobName = `ID-${employeeId}_${timeFormatted}_${timeNow}.json`;
  // console.log('blobName', blobName);
  // console.log('user', JSON.stringify(adUser), JSON.stringify(adUser).length);

  try {
    const containerClient = blobServiceClient.getContainerClient(containerName);
    const blockBlobClient = containerClient.getBlockBlobClient(blobName);
    const uploadBlobResponse = await blockBlobClient.upload(JSON.stringify(adUser), JSON.stringify(adUser).length);
    logger(`Upload block blob ${blobName} successfully`, uploadBlobResponse.requestId);
  } catch (err) {
    console.log('ERROR')
    console.log(`Upload block blob ${blobName} failed`);
    console.log(err);
  }
};