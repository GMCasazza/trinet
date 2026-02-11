import type { EmployeeNotification, TrinetADEmployee, TrinetEmployee, TrinetEmployeeContact } from "#types/trinet.ts";
import type { ADUser } from "#types/activeDirectory.ts";
import logger from "#lib/logger.ts";
import * as msal from "#services/msal.ts";
import moment from "moment";
import { generatePassword } from "#lib/utils.ts";
import * as notifications from '#services/notifications.ts';
import { getPreferredName } from '#services/trinet.ts';

export const translateTrinetUsersToADUsers = async (trinetUsers: TrinetEmployee[]): Promise<TrinetADEmployee[]> => {
  const translatedUsers: TrinetADEmployee[] = [];

  for (const trinetUser of trinetUsers) {
    // Check for preferred name in employee's names array (no API call needed)
    const preferredName = getPreferredName(trinetUser.names);

    // Use preferred name if available, otherwise fallback to primary name
    const firstName = preferredName?.firstName || trinetUser.names[0].firstName;
    const lastName = preferredName?.lastName || trinetUser.names[0].lastName;

    logger(`Employee ${trinetUser.employeeId}: Using name ${firstName} ${lastName} (${preferredName ? preferredName.nameType : 'PRI'})`);

    const principalName = `${firstName}.${lastName}`;
    const genEmail = principalName.replace(/\s/g, '');

    trinetUser.employeeContacts.sort((a: TrinetEmployeeContact, b: TrinetEmployeeContact) => {
      // If one has a URL and the other doesn't, prioritize the one with URL
      if (a?.url && !b?.url) return -1;
      if (!a?.url && b?.url) return 1;

      const dateA = new Date(a.effectiveDate);
      const dateB = new Date(b.effectiveDate);

      // Sort in descending order (latest date first)
      return dateB.getTime() - dateA.getTime();
    });

    const personalEmail = trinetUser.employeeContacts[0]?.url || "";

    translatedUsers.push({
      ...trinetUser,
      displayName: `${firstName} ${lastName}`,
      jobTitle: trinetUser.employmentInfo.businessTitle || null,
      givenName: firstName,
      surname: lastName,
      department: trinetUser.employmentInfo.department.deptName || "",
      companyName: process.env.COMPANY_NAME || "",
      mailNickname: genEmail,
      personalEmail,
      userPrincipalName: `${genEmail}@${process.env.OFFICE_365_DOMAIN}`,
    });
  }

  return translatedUsers;
}

// create new active directory user 
const createNewADUser = async (trinetADUser: TrinetADEmployee) => {
  logger(`Employee ID: ${trinetADUser.employeeId} - Creating user in AD...`);

  try {
    const password = generatePassword(12);
    const adUser = msal.createAdUserObj(trinetADUser)

    // Set the generated password for new user creation
    adUser.passwordProfile = {
      forceChangePasswordNextSignIn: true,
      password
    };

    await msal.createUser(adUser);
    return {
      employeeId: adUser.employeeId,
      displayName: adUser.displayName,
      principalName: adUser.userPrincipalName
    };
  } catch (err: Error | any) {
    logger('Error creating new AD user:', err);
  }
  return null;
};


// check for any changes made to zenefits user and then update active directory user if necessary
const modifyUserIfUpdated = async (trinetUser: TrinetADEmployee, adUser: ADUser): Promise<EmployeeNotification | null> => {
  logger('comparing trinet user to AD...');

  const { employeeId: trinetEmployeeId, displayName: trinetDisplayName, companyName: trinetCompanyName, givenName: trinetGivenName, surname: trinetSurname, department: trinetDepartment, jobTitle: trinetJobTitle } = trinetUser;
  const { employeeId, displayName, companyName, givenName, surname, department, jobTitle, userPrincipalName } = adUser;

  // // logger(display_name, displayName, zenUser);
  if (trinetEmployeeId !== employeeId ||
    trinetDisplayName !== displayName ||
    givenName !== trinetGivenName ||
    surname !== trinetSurname ||
    // generated_email !== mailNickname ||
    trinetCompanyName !== companyName ||
    trinetDepartment !== department ||
    trinetJobTitle !== jobTitle) {
    // user has changed

    // write blob to container backup
    // TODO: implement blob storage backup
    // try {
    //   await blobStorage.backupUserToBlob(adUser, trinetEmployeeId);

    // } catch (err) {
    //   logger('Error writing blob backup:', err);
    // }

    // mailNickname: generated_email, what if they change their name? wouldnt this cause issue?
    await msal.updateUser({
      id: adUser.id,
      employeeId: trinetEmployeeId,
      displayName: trinetDisplayName,
      givenName: trinetGivenName,
      surname: trinetSurname,
      companyName: trinetCompanyName,
      department: trinetDepartment,
      jobTitle: trinetJobTitle
    });
    return {
      employeeId: trinetEmployeeId,
      displayName: trinetDisplayName,
      principalName: userPrincipalName // unchanged, we're not changing on updates?
    };
  } else {
    logger('No differences found between Trinet and AD for Employee ID:', trinetEmployeeId);
  }
  return null;
};

// Implement the logic to check if an employee is terminated based on Trinet data.
const checkIsTerminated = (terminationDate: string | null): boolean => {
  if (terminationDate) {
    console.log('Checking if employee is terminated with termination date:', terminationDate);
    console.log(new Date(terminationDate).getTime() <= new Date().getTime());
    return new Date(terminationDate).getTime() <= new Date().getTime();
  }
  return false;
};

// check if a currently enabled account needs to be disabled due to termination
const disableUserIfTerminated = async (trinetUser: TrinetADEmployee, adUser: ADUser, isTerminated: boolean) => {
  if (adUser.accountEnabled && isTerminated) {

    logger(`Employee ${trinetUser.employeeId} is terminated`);

    // has to happen after 5 oclock
    if (moment().hours() > 17) {
      await msal.updateUser({
        id: adUser.id,
        accountEnabled: false
      });
      if (!process.env.DISABLE_NOTIFICATIONS) {
        // Not being used right now
        // notifications.jiraNotification(adUser.displayName, moment());
      }
      return {
        employeeId: trinetUser.employeeId,
        displayName: trinetUser.displayName,
        principalName: trinetUser.userPrincipalName
      };
    } else {
      logger('Account is planned to be disabled by 5PM ET. Employee ID: ', trinetUser.employeeId);
    }
  }
  return null;
};

// check if an active directory user needs to be enabled based on zenefits hire date
const enableUserIfOnboarding = async (trinetUser: TrinetADEmployee, adUser: ADUser, isTerminated: boolean) => {
  if (!adUser.accountEnabled && !isTerminated && moment(trinetUser.employmentInfo.serviceDate) <= moment()) {
    logger('updating user', adUser.id);

    const password = generatePassword(12);

    await msal.updateUser({
      id: adUser.id,
      accountEnabled: true,
      passwordProfile: {
        forceChangePasswordNextSignIn: true,
        password
      }
    });
    const content = `Your account has been enabled.\nPlease sign in with the temporary password: ${password}`;
    logger('emailing user', trinetUser.personalEmail);
    logger('email content', content);

    if (!process.env.DISABLE_NOTIFICATIONS && process.env.SEND_EMAIL_ADDRESS) {
      const recipientEmail = process.env.TEST_TO_EMAIL_ADDRESS || trinetUser.personalEmail;
      msal.sendEmail({ subject: 'Your new account', content, sendEmail: process.env.SEND_EMAIL_ADDRESS, recipientEmail });
    }
    return {
      employeeId: trinetUser.employeeId,
      displayName: trinetUser.displayName,
      principalName: trinetUser.userPrincipalName
    };
  }
  return null;
};

// send email in the event of an error when processing script
export const sendErrorEmail = async () => {
  if (process.env.SEND_EMAIL_ADDRESS && process.env.IT_SUPPORT_EMAIL) {
    const emailPayload = {
      sendEmail: process.env.SEND_EMAIL_ADDRESS,
      subject: 'Graph or Trinet API has failed.',
      content: 'Please see Verbose logging and troubleshoot.',
      recipientEmail: process.env.IT_SUPPORT_EMAIL
    };
    await msal.sendEmail(emailPayload);
  }
};

// parse all the trinet users, add/disable/modify AD Users to match what's in zenefits
export const parseTrinetUsers = async (trinetUsers: TrinetADEmployee[], adUsers: ADUser[] = []) => {

  const newEmployees = [];
  const terminatedEmployees = [];
  const modifiedEmployees = [];
  const enabledEmployees = [];

  for (let i = 0; i < trinetUsers.length; i++) {
    const trinetUser = trinetUsers[i];
    const adUserIndex = adUsers.findIndex(user => user.employeeId === trinetUser.employeeId);
    const isTerminated: boolean = checkIsTerminated(trinetUser?.employmentInfo?.terminationDate);

    if (adUserIndex !== -1) {
      logger(`Employee ID: ${trinetUser.employeeId} - Found existing user in AD...`);

      const adUser: ADUser = adUsers[adUserIndex]; // active directory user

      // Only perform enable/disable operations if lifecycle management is not disabled
      if (process.env.DISABLE_USER_LIFECYCLE !== 'true') {
        const disabledEmployee = await disableUserIfTerminated(trinetUser, adUser, isTerminated);
        const enabledEmployee = await enableUserIfOnboarding(trinetUser, adUser, isTerminated);

        if (disabledEmployee) { terminatedEmployees.push(disabledEmployee); }
        if (enabledEmployee) { enabledEmployees.push(enabledEmployee); }
      } else {
        logger(`Employee ID: ${trinetUser.employeeId} - User lifecycle management disabled, skipping enable/disable operations...`);
      }

      const modifiedEmployee = await modifyUserIfUpdated(trinetUser, adUser);
      if (modifiedEmployee) { modifiedEmployees.push(modifiedEmployee); }
    } else {
      if (!isTerminated) {
        // Check if new user creation is disabled
        if (process.env.DISABLE_NEW_USER_CREATION === 'true') {
          logger(`Employee ID: ${trinetUser.employeeId} - New user creation disabled, skipping...`);
        } else {
          const newEmployee = await createNewADUser(trinetUser);
          if (newEmployee) { newEmployees.push(newEmployee); }
        }
      }
    }
  }

  return {
    terminatedEmployees,
    modifiedEmployees,
    enabledEmployees,
    newEmployees
  };
};

// notify via slack and teams webhook of the enabledEmployees, modifiedEmployees, newEmployees, terminatedEmployees
export const sendNotifications = async ({ enabledEmployees, modifiedEmployees, newEmployees, terminatedEmployees }: { enabledEmployees: EmployeeNotification[], modifiedEmployees: EmployeeNotification[], newEmployees: EmployeeNotification[], terminatedEmployees: EmployeeNotification[] }) => {
  // Only send notifications if there are actual changes
  const hasChanges = (enabledEmployees?.length > 0) || (modifiedEmployees?.length > 0) || (newEmployees?.length > 0) || (terminatedEmployees?.length > 0);

  if (!hasChanges) {
    console.log('No changes detected - skipping notifications');
    return;
  }

  const slackBody = {
    'text': `${newEmployees?.length} New users - Employee IDs: ${newEmployees?.map(employee => employee.employeeId).join(',')}
${modifiedEmployees?.length} Modified users - Employee IDs: ${modifiedEmployees?.map(employee => employee.employeeId).join(',')}
${enabledEmployees?.length} Enabled users - Employee IDs: ${enabledEmployees?.map(employee => employee.employeeId).join(',')}
${terminatedEmployees?.length} Terminated users - Employee IDs: ${terminatedEmployees?.map(employee => employee.employeeId).join(',')}`
  };

  const teamsBody = {
    '@type': 'MessageCard',
    '@context': '<http://schema.org/extensions>',
    'summary': 'Zenefits Sync',
    'themeColor': '0078D7',
    'title': 'Zenefits Sync',
    'text': `${newEmployees?.length} New users - Employee Email: ${newEmployees?.map(employee => employee.principalName).join(',')} \n
${modifiedEmployees?.length} Modified users - Employee Email: ${modifiedEmployees?.map(employee => employee.principalName).join(',')} \n
${enabledEmployees?.length} Enabled users - Employee Email: ${enabledEmployees?.map(employee => employee.principalName).join(',')} \n
${terminatedEmployees?.length} Terminated users - Employee Email: ${terminatedEmployees?.map(employee => employee.principalName).join(',')}`
  };

  await notifications.slackNotification(slackBody);
  await notifications.teamsNotification(teamsBody);
};