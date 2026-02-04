// Name examples:
// displayName - "firstName lastName"
// userPrincipalName - "firstName.lastName"
export interface ADUser {
  displayName: string;
  givenName: string;
  surname: string;
  jobTitle: string | null;
  mailNickname?: string;
  employeeId: string;
  passwordProfile?: {
    forceChangePasswordNextSignIn?: boolean;
    password?: string;
  }
  accountEnabled?: boolean;
  id: string;
  department: string;
  companyName: string;
  userPrincipalName: string;
}

export interface UpdateADUser {
  displayName?: string;
  givenName?: string;
  surname?: string;
  jobTitle?: string | null;
  mailNickname?: string;
  employeeId?: string;
  passwordProfile?: {
    forceChangePasswordNextSignIn?: boolean;
    password?: string;
  }
  accountEnabled?: boolean;
  id: string;
  department?: string;
  companyName?: string;
  userPrincipalName?: string;
}