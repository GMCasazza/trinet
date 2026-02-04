import 'dotenv/config'

import * as msal from '#services/msal.ts';
import logger from '#lib/logger.ts';
import * as trinetToAD from '#lib/trinetToAD.ts';
import { getTrinetUsers } from '#services/trinet.ts';
import { loadKeyVaultConfig } from '#lib/azure-keyvault-config.ts';

import yargs from 'yargs';
import { hideBin } from 'yargs/helpers';

interface ArgvType {
  op?: string;
  [x: string]: unknown;
  _: (string | number)[];
  $0: string;
};

const argv: ArgvType = await yargs(hideBin(process.argv)).parse();

async function main() {
  logger(`Starting main function. Lambda function: ${process.env.AWS_LAMBDA_FUNCTION_NAME || 'not-lambda'}`);
  logger(`Current working directory: ${process.cwd()}`);
  
  // Load configuration from Azure Key Vault
  try {
    logger('Loading configuration from Azure Key Vault');
    await loadKeyVaultConfig();
    
    // Verify key environment variables were loaded
    logger(`Post-Key Vault check - TRINET_CLIENT_ID: ${process.env.TRINET_CLIENT_ID ? 'loaded' : 'missing'}`);
    logger(`Post-Key Vault check - AZURE_CLIENT_ID: ${process.env.AZURE_CLIENT_ID ? 'loaded' : 'missing'}`);
    logger(`Post-Key Vault check - TRINET_COMPANY: ${process.env.TRINET_COMPANY ? 'loaded' : 'missing'}`);
  } catch (error) {
    logger(`Failed to load configuration: ${error}`);
    logger(`Stack trace: ${error instanceof Error ? error.stack : 'no stack'}`);
    throw error; // Fail fast if config can't be loaded
  }

  let response;
  
  logger(`You have selected: ${argv.op}`);
  
  try {

    switch (argv.op) {

      case 'trinet-users':
        // Test Fetch Zenefits users
        response = await getTrinetUsers();
        console.log(response);
        break;
      case 'ad-users':
        // Test Fetch AD users
        response = await msal.getUsers();
        console.log(response);
        break;
      case 'create-ad-user':
        // Test Create AD user
        // response = await msal.createUser();
        console.log(response);
        break;
      case 'update-ad-user':
        // Test Update AD user
        // response = await msal.updateUser();
        console.log(response);
        break;
      case 'delete-ad-user':
        // Test Delete AD user
        // response = await msal.deleteUser();
        console.log(response);
        break;
      case 'write-jira':
        // Test write jira ticket
        // response = await notifications.jiraNotification(mockAdUser.displayName, moment());
        console.log(response);
        break;
      case 'send-email':
        // Test send email
        response = await msal.sendEmail({ 
          sendEmail: 'David.Peterka.Admin@dev.slate-rx.com', 
          recipientEmail: 'ghuthinson@petabloc.com', 
          content: 'helloworld', 
          subject: 'hello' });
        console.log(response);
        break;
      default:
        try {
          const trinetUsers = await getTrinetUsers();
          console.log('trinetUsers', trinetUsers.length)
          const adUsers = await msal.getUsers();
          console.log('adUsers', adUsers?.length)

          const updatedEmployeeLists = await trinetToAD.parseTrinetUsers(trinetUsers, adUsers);
          console.log('updatedEmployeeLists', updatedEmployeeLists);
          if (!process.env.DISABLE_NOTIFICATIONS) {
            await trinetToAD.sendNotifications(updatedEmployeeLists);
          }
        } catch (err) {
          console.error('Error in main workflow:', err);
          logger(`Main workflow failed: ${err instanceof Error ? err.message : err}`);
          
          // Send error notification if enabled
          if (!process.env.DISABLE_NOTIFICATIONS) {
            try {
              await trinetToAD.sendErrorEmail();
            } catch (emailError) {
              console.error('Failed to send error email:', emailError);
            }
          }
          
          // Re-throw the error to ensure Lambda marks as failed
          throw err;
        }
        break;
    
    } 
  } catch (error) {
    console.error('Critical error in main function:', error);
    logger(`Critical error: ${error instanceof Error ? error.message : error}`);
    
    // Log stack trace for debugging
    if (error instanceof Error && error.stack) {
      logger(`Stack trace: ${error.stack}`);
    }
    
    // Re-throw to ensure Lambda execution is marked as failed
    throw error;
  }
}

// Execute main function and handle any uncaught errors
try {
  await main();
} catch (error) {
  console.error('Uncaught error from main():', error);
  process.exit(1); // Ensure Lambda execution is marked as failed
}