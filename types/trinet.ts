export interface TrinetEmployeeContact {
  accessType: string,
  effectiveDate: string,
  media: string,
  notes: string,
  telephoneNumber: string,
  workPhoneExtn: string,
  url: string,
}

export interface TrinetEmployee {
  employmentInfo: {
    earlyAccessDate: string | null,
    serviceDate: string | null,
    workEmail: string,
    jobCode: string,
    workersCompCode: string | null,
    employmentStatus: string | null,
    terminationDate: string | null,
    eventDesc: string | null,
    businessTitle: string | null,
    reasonCode: string | null,
    department: {
      deptId: string,
      deptName: string,
    }
    employeeClass: string | null,
    regularTemporary: string | null,
    standardHours: string | null,
    flsaCode: string | null,
    payGroup: string | null,
    eventCode: string | null,
    customGroupB: string | null,
    employeeType: string | null,
    customGroupA: string | null,
    workPhone: string | null,
    location: any,
    effectiveDate: string | null,
    supervisor: any,
    reasonDesc: string | null,
  },
  employeePhoto: null,
  customFields: null,
  roles: any
  employeeContacts: TrinetEmployeeContact[],
  employeeId: string,
  emergencyContacts: any,
  nationalIds: { country: string, idType: string, id: string },
  alternateId: ' ',
  names: [{
    firstName: string,
    lastName: string,
    middleName: string | null,
  }],
  workEligibility: {
    citizenshipStatus: string | null,
    visa: string | null,
    USWorkEligibility: string | null,
    effectiveDate: string | null,
  },
  payInfo: {
    addlAllowancePer: null,
    compFrequency: 'H',
    lastIncreasedAmt: 0,
    compRate: 0,
    bonus: null,
    addlAllowanceAmt: null,
    lastIncreaseDate: string | null,
    additionalPay: null
  },
  departmentSplit: null,
  homeAddress: {
    country: string | null,
    shortLocationDesc: null,
    address3: string | null,
    address2: string | null,
    city: string | null,
    address1: string | null,
    postalCode: string | null,
    county: string | null,
    address4: string | null,
    state: string | null,
    effectiveDate: string | null,
    primaryInd: number | null
  }
}

export interface TrinetADEmployee extends TrinetEmployee {
  displayName: string,
  givenName: string,
  surname: string,
  jobTitle: string | null,
  department: string,
  companyName: string,
  mailNickname: string,
  userPrincipalName: string,
  employeeId: string,
  personalEmail: string,
  accountEnabled?: boolean,
  passwordProfile?: {
    forceChangePasswordNextSignIn?: boolean,
    password?: string
  } | null
  id?: string
}

export interface EmployeeNotification {
  employeeId: string,
  displayName: string,
  principalName: string
}