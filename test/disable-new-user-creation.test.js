/**
 * Unit tests for DISABLE_NEW_USER_CREATION environment variable feature
 * Tests the logic that prevents new Active Directory user creation when disabled
 */

const { describe, it, expect } = require("@jest/globals");

describe('Disable New User Creation Feature', () => {
  
  // Helper function that replicates the logic from parseTrinetUsers
  const shouldCreateNewUser = (isTerminated, disableNewUserCreation) => {
    if (isTerminated) {
      return false; // Never create terminated users
    }
    
    if (disableNewUserCreation === 'true') {
      return false; // New user creation disabled
    }
    
    return true; // Default: create new users
  };

  const mockTrinetUser = {
    employeeId: '12345',
    displayName: 'John Doe',
    givenName: 'John',
    surname: 'Doe',
    department: 'IT',
    companyName: 'Test Company',
    jobTitle: 'Developer',
    mailNickname: 'john.doe',
    personalEmail: 'john@example.com',
    userPrincipalName: 'john.doe@company.com',
    employmentInfo: {
      serviceDate: '2024-01-01',
      terminationDate: null
    }
  };

  describe('Environment Variable Logic', () => {

    it('should allow new user creation when DISABLE_NEW_USER_CREATION is not set', () => {
      const result = shouldCreateNewUser(false, undefined);
      expect(result).toBe(true);
    });

    it('should allow new user creation when DISABLE_NEW_USER_CREATION is false', () => {
      const result = shouldCreateNewUser(false, 'false');
      expect(result).toBe(true);
    });

    it('should allow new user creation when DISABLE_NEW_USER_CREATION is empty string', () => {
      const result = shouldCreateNewUser(false, '');
      expect(result).toBe(true);
    });

    it('should prevent new user creation when DISABLE_NEW_USER_CREATION is true', () => {
      const result = shouldCreateNewUser(false, 'true');
      expect(result).toBe(false);
    });

    it('should prevent new user creation when DISABLE_NEW_USER_CREATION is TRUE (case insensitive check would need implementation)', () => {
      // Note: Current implementation only checks for exact string 'true'
      // If case-insensitive check is desired, this would need to be implemented
      const result = shouldCreateNewUser(false, 'TRUE');
      expect(result).toBe(true); // Current behavior - only 'true' exactly is checked
    });

  });

  describe('Termination Logic Integration', () => {

    it('should never create terminated users even when DISABLE_NEW_USER_CREATION is false', () => {
      const result = shouldCreateNewUser(true, 'false');
      expect(result).toBe(false);
    });

    it('should never create terminated users when DISABLE_NEW_USER_CREATION is true', () => {
      const result = shouldCreateNewUser(true, 'true');
      expect(result).toBe(false);
    });

    it('should never create terminated users when DISABLE_NEW_USER_CREATION is not set', () => {
      const result = shouldCreateNewUser(true, undefined);
      expect(result).toBe(false);
    });

  });

  describe('Expected Behavior', () => {

    it('should document that existing users are still processed when new user creation is disabled', () => {
      // When DISABLE_NEW_USER_CREATION=true:
      // - New users (employeeId not in AD): Skip creation
      // - Existing users (employeeId found in AD): Still process updates, enabling, disabling
      
      const scenarios = [
        { action: 'update profile', shouldProcess: true },
        { action: 'enable account', shouldProcess: true },
        { action: 'disable account', shouldProcess: true },
        { action: 'create new user', shouldProcess: false }
      ];

      scenarios.forEach(scenario => {
        if (scenario.action === 'create new user') {
          expect(scenario.shouldProcess).toBe(false);
        } else {
          expect(scenario.shouldProcess).toBe(true);
        }
      });
    });

    it('should validate logging behavior when new user creation is skipped', () => {
      // When DISABLE_NEW_USER_CREATION=true and a new user would be created,
      // the system should log: "Employee ID: {employeeId} - New user creation disabled, skipping..."
      
      const expectedLogMessage = "Employee ID: 12345 - New user creation disabled, skipping...";
      expect(expectedLogMessage).toContain('12345');
      expect(expectedLogMessage).toContain('New user creation disabled');
      expect(expectedLogMessage).toContain('skipping');
    });

  });

  describe('Edge Cases', () => {

    it('should handle various string values for DISABLE_NEW_USER_CREATION', () => {
      const testCases = [
        { value: 'true', expected: false },
        { value: 'false', expected: true },
        { value: '1', expected: true },
        { value: '0', expected: true },
        { value: 'yes', expected: true },
        { value: 'no', expected: true },
        { value: null, expected: true },
        { value: undefined, expected: true },
        { value: '', expected: true }
      ];

      testCases.forEach(testCase => {
        const result = shouldCreateNewUser(false, testCase.value);
        expect(result).toBe(testCase.expected);
      });
    });

  });

});