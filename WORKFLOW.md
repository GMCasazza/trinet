# Trinet to Azure AD Synchronization Workflow

## Overview

This document describes the application workflow for synchronizing employee data from Trinet HR system to Azure Active Directory (EntraID). The application runs identically on both AWS Lambda and Azure Functions platforms.

**Execution Context**:
- **Local Development**: `npm start` executes `node --experimental-strip-types index.ts`
- **AWS Lambda**: Triggered by `lambda-handler.ts` (EventBridge schedule or manual invocation)  
- **Azure Functions**: Triggered by `azure-handler.ts` (Logic Apps schedule or HTTP trigger)

## High-Level Workflow

The synchronization workflow executes the same process regardless of deployment platform:

1. **Load Configuration**: Retrieves environment variables from AWS SSM or Azure Key Vault
2. **Fetch Trinet Users**: Retrieves all employee data from Trinet API
3. **Fetch Azure AD Users**: Retrieves all users from Azure Active Directory via Microsoft Graph API
4. **Compare and Sync**: Compares the two datasets and performs necessary operations
5. **Send Notifications**: Sends summary notifications via Slack and Teams (unless disabled)

## Detailed Process Flow

### 1. Configuration Loading

The application loads environment variables differently based on the deployment platform:

#### AWS Lambda Configuration
- **Method**: AWS SSM Parameter Store
- **Location**: `/trinet/{environment}/config` parameter
- **Format**: Single parameter containing all environment variables in .env format
- **Loading**: Via `lib/ssm-config.ts` using AWS SDK
- **Authentication**: Lambda execution role with SSM permissions

#### Azure Functions Configuration  
- **Method**: Azure Key Vault individual secrets
- **Location**: Individual secrets prefixed with environment (e.g., `dev-trinet-api-url`)
- **Format**: One secret per environment variable
- **Loading**: Via `lib/azure-keyvault-config.ts` using Azure SDK
- **Authentication**: Function App managed identity with Key Vault access

#### Local Development Configuration
- **Method**: Environment variables or `.env` file
- **Usage**: `TRINET_ENV="$(cat .env.local)" npm run dev`

### 2. Data Retrieval

#### Trinet API Integration
- **Authentication**: Uses OAuth client credentials flow with `TRINET_CLIENT_ID` and `TRINET_CLIENT_SECRET`
- **Endpoint**: `https://api.trinet.com/v1/company/{company}/employees`
- **Pagination**: Automatically handles pagination with 100 employee offset increments
- **Data Scope**: Fetches all employees with `viewType=All`

#### Azure AD Integration  
- **Authentication**: Uses MSAL (Microsoft Authentication Library) with client credentials
- **Endpoint**: Microsoft Graph API `/beta/users`
- **Pagination**: Handles Microsoft Graph pagination using `@odata.nextLink`
- **Permissions Required**: User.ReadWrite.All, Mail.Send

### 3. Data Transformation

#### Trinet to Azure AD Field Mapping

| Trinet Field | Azure AD Field | Processing Logic |
|--------------|----------------|------------------|
| **Preferred Name Logic** | `givenName` | **NEW**: Fetches biographical details, prioritizes preferred names over primary names |
| **Preferred Name Logic** | `surname` | **NEW**: Uses preferred lastName if available, fallback to primary name |
| **Preferred Names** | `displayName` | **NEW**: Uses preferred firstName + lastName if available, otherwise primary names |
| `employmentInfo.businessTitle` | `jobTitle` | Direct mapping, null if not provided |
| `employmentInfo.department.deptName` | `department` | Extracted from nested department object |
| `process.env.COMPANY_NAME` | `companyName` | Set from environment variable |
| `employeeId` | `employeeId` | Direct mapping - primary key for matching |
| **Preferred firstName.lastName** | `mailNickname` | **NEW**: Generated from preferred names if available, spaces removed |
| **Preferred firstName.lastName@{DOMAIN}** | `userPrincipalName` | **NEW**: Generated email using preferred names when available |

#### Preferred Name Processing

The application now includes sophisticated preferred name handling:

1. **Biographical Details Fetch**: For each employee, the system calls `/identity/{companyId}/{employeeId}/biographical-details`
2. **Name Prioritization Logic**:
   ```javascript
   // Sort names by type and effective date
   sortedNames = biographicalDetails.names.sort((a, b) => {
     // Prioritize 'preferred' over 'primary' name types
     if (a.nameType === 'preferred' && b.nameType !== 'preferred') return -1;
     if (b.nameType === 'preferred' && a.nameType !== 'preferred') return 1;
     
     // Then sort by most recent effective date
     return new Date(b.effectiveDate) - new Date(a.effectiveDate);
   });
   ```
3. **Fallback Strategy**: If no preferred name exists, the system uses the primary name from the main employee record
4. **Azure AD Integration**: All Azure AD fields (displayName, givenName, surname, mailNickname, userPrincipalName) are generated using the selected preferred name

#### Personal Email Extraction
- **Source**: `employeeContacts` array from Trinet
- **Logic**: Sorts contacts by effective date (newest first) and prioritizes entries with URL field
- **Usage**: Used for sending account activation emails to employees

### 4. User Lifecycle Management

The system handles four main user operations:

#### New User Creation
- **Trigger**: Employee exists in Trinet but not in Azure AD, and is not terminated
- **Action**: Creates disabled Azure AD account with default password
- **Fields Set**: All mapped fields plus `accountEnabled: false`

#### User Updates
- **Trigger**: Existing Azure AD user has different information than Trinet
- **Comparison Fields**: displayName, givenName, surname, companyName, department, jobTitle
- **Action**: Updates Azure AD user with current Trinet data
- **Note**: userPrincipalName is not updated during modifications

#### Account Activation
- **Trigger**: User has `serviceDate` <= current date and account is disabled and not terminated
- **Action**: 
  - Enables Azure AD account (`accountEnabled: true`)
  - Generates random 12-character password
  - Sets `forceChangePasswordNextSignIn: true`
  - Sends activation email to personal email address

#### Account Deactivation
- **Trigger**: User has termination date <= current date and account is currently enabled
- **Time Restriction**: Only executes after 5:00 PM (17:00 hours)
- **Action**: Sets `accountEnabled: false`
- **Logging**: Logs planned deactivations that occur before 5 PM

### 5. DateTime Processing Rules

#### Termination Date Logic
```javascript
checkIsTerminated(terminationDate) {
  if (terminationDate) {
    return new Date(terminationDate).getTime() <= new Date().getTime();
  }
  return false;
}
```
- Compares termination date to current timestamp
- Returns true if termination date is in the past or today

#### Service Date Logic
```javascript
moment(serviceDate) <= moment()
```
- Uses moment.js for date comparison
- Enables accounts when service date is today or in the past

#### Deactivation Time Restriction
```javascript
moment().hours() > 17
```
- Only deactivates terminated accounts after 5:00 PM
- Prevents mid-day account lockouts

#### Contact Sorting Logic
```javascript
employeeContacts.sort((a, b) => {
  // Prioritize contacts with URL (email addresses)
  if (a?.url && !b?.url) return -1;
  if (!a?.url && b?.url) return 1;
  
  // Sort by effectiveDate (newest first)
  const dateA = new Date(a.effectiveDate);
  const dateB = new Date(b.effectiveDate);
  return dateB.getTime() - dateA.getTime();
});
```

### 6. Notification System

#### Summary Notifications
After processing, the system sends notifications containing:
- **New Employees**: Count and employee IDs
- **Modified Employees**: Count and employee IDs  
- **Enabled Employees**: Count and employee IDs
- **Terminated Employees**: Count and employee IDs

#### Notification Channels
- **Slack**: Posts to webhook with employee IDs
- **Teams**: Posts MessageCard format with employee email addresses
- **Email**: Sends individual activation emails and error notifications

#### Error Handling
- Sends error email to IT support if Trinet or Graph API fails
- Uses `SEND_EMAIL_ADDRESS` and `IT_SUPPORT_EMAIL` environment variables

### 7. Testing and Development Features

#### Command Line Operations
The system supports various test operations via `--op` parameter:
- `trinet-users`: Test Trinet API connection
- `ad-users`: Test Azure AD API connection  
- `create-ad-user`: Test user creation (commented out)
- `update-ad-user`: Test user updates (commented out)
- `delete-ad-user`: Test user deletion (commented out)
- `send-email`: Test email functionality
- `write-jira`: Test Jira notifications (commented out)

#### Test Data Functions
- `testEnableUser()`: Modifies service date for testing account activation
- `testTerminateUser()`: Sets termination date for testing account deactivation

### 8. Environment Configuration

The application requires the same environment variables regardless of deployment platform. The storage and retrieval methods differ:

#### Required Environment Variables
- `TRINET_API_URL`: Trinet API base URL (defaults to https://api.trinet.com)
- `TRINET_COMPANY`: Trinet company identifier
- `TRINET_CLIENT_ID`: Trinet OAuth client ID
- `TRINET_CLIENT_SECRET`: Trinet OAuth client secret
- `AZURE_CLIENT_ID`: Azure AD application client ID
- `AZURE_TENANT_ID`: Azure AD tenant ID
- `AZURE_CLIENT_SECRET`: Azure AD application secret
- `OFFICE_365_DOMAIN`: Domain for generating email addresses
- `COMPANY_NAME`: Company name for AD user profiles
- `SEND_EMAIL_ADDRESS`: Email address for sending notifications
- `IT_SUPPORT_EMAIL`: Email for error notifications
- `DEFAULT_PASS`: Default password for new accounts

#### Optional Environment Variables
- `DISABLE_NOTIFICATIONS`: Disables Slack/Teams/email notifications
- `DISABLE_NEW_USER_CREATION`: Set to 'true' to disable creation of new AD users (existing users will still be updated/enabled/disabled)
- `TEST_TO_EMAIL_ADDRESS`: Redirects activation emails for testing
- `AAD_ENDPOINT`: Azure AD endpoint (defaults to standard)
- `GRAPH_ENDPOINT`: Microsoft Graph endpoint (defaults to standard)
- `SLACK_URI`: Slack webhook URL for notifications
- `TEAMS_URI`: Teams webhook URL for notifications

#### Platform-Specific Configuration Management

**AWS Lambda**:
- All variables stored in single SSM parameter `/trinet/{env}/config`
- Updated via GitHub Actions during deployment
- Loaded at runtime via `lib/ssm-config.ts`

**Azure Functions**:
- Each variable stored as individual Key Vault secret (e.g., `dev-trinet-api-url`)
- Updated via GitHub Actions using `scripts/update-azure-secrets.sh`
- Loaded at runtime via `lib/azure-keyvault-config.ts`

### 9. Security Considerations

#### Password Management
- New accounts get random 12-character passwords
- `forceChangePasswordNextSignIn` is always set to true
- Default password used as fallback in environment configuration

#### API Security
- Uses OAuth client credentials for Trinet API
- Uses Azure AD service principal for Graph API access
- All API tokens are acquired fresh for each operation

#### Data Handling
- Personal email addresses extracted from Trinet for activation emails
- Employee IDs used as primary matching key between systems
- No sensitive data logged in standard operation mode

#### Configuration Security
**AWS Lambda**:
- SSM Parameter Store uses encryption at rest with AWS KMS
- Lambda execution role has least-privilege access to SSM parameters
- Network isolation via VPC (optional)

**Azure Functions**:
- Key Vault secrets encrypted at rest with Azure-managed keys
- Function App uses managed identity for Key Vault access
- Network isolation via VNet integration (optional)

### 10. Error Handling and Logging

#### Error Scenarios
- API authentication failures
- Network connectivity issues
- Data transformation errors
- Individual user operation failures

#### Logging Strategy
**AWS Lambda**:
- Logs written to CloudWatch Logs with configurable retention
- Log group: `/aws/lambda/{function-name}`
- Structured logging with JSON format

**Azure Functions**:
- Logs written to Application Insights with configurable retention
- Automatic correlation and performance tracking
- Integration with Azure Monitor

**Common Logging**:
- Standard operations log employee ID and action taken
- Verbose logging available for debugging
- Error notifications sent to IT support email
- Failed operations don't stop entire synchronization process

## Platform-Specific Execution

### AWS Lambda Execution
- **Trigger**: EventBridge schedule or manual invocation
- **Handler**: `lambda-handler.ts` → `index.ts` → `main()`
- **Configuration Loading**: SSM Parameter Store via AWS SDK
- **Monitoring**: CloudWatch metrics and logs

### Azure Functions Execution
- **Triggers**: 
  - Timer trigger (Logic Apps schedule)
  - HTTP trigger (manual invocation)
- **Handler**: `azure-handler.ts` → `index.ts` → `main()`
- **Configuration Loading**: Key Vault via Azure SDK
- **Monitoring**: Application Insights telemetry

### Execution Flow Consistency
Both platforms execute the identical synchronization logic in `lib/trinetToAD.ts`. The only differences are:
1. **Configuration loading method** (SSM vs Key Vault)
2. **Logging integration** (CloudWatch vs Application Insights)
3. **Trigger mechanisms** (EventBridge vs Logic Apps/HTTP)

This ensures consistent behavior and results regardless of deployment platform, supporting multi-cloud deployment strategies and platform migration scenarios.