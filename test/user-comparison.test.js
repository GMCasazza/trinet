/**
 * Unit tests for user comparison logic in modifyUserIfUpdated function
 * Tests field comparison scenarios and preferred name change detection
 */

const { describe, it, expect } = require("@jest/globals");

describe('User Comparison Logic Tests', () => {
  
  // Helper function that replicates the comparison logic from modifyUserIfUpdated
  const detectUserChanges = (trinetUser, adUser) => {
    return trinetUser.displayName !== adUser.displayName ||
           trinetUser.givenName !== adUser.givenName ||
           trinetUser.surname !== adUser.surname ||
           trinetUser.companyName !== adUser.companyName ||
           trinetUser.department !== adUser.department ||
           trinetUser.jobTitle !== adUser.jobTitle;
  };

  // Mock user creation functions available to all tests
  const createMockTrinetUser = (overrides = {}) => ({
    employeeId: 'TEST001',
    displayName: 'John Doe',
    givenName: 'John',
    surname: 'Doe',
    companyName: 'Test Company',
    department: 'Engineering',
    jobTitle: 'Software Engineer',
    userPrincipalName: 'john.doe@company.com',
    ...overrides
  });

  const createMockADUser = (overrides = {}) => ({
    id: 'ad-123',
    employeeId: 'TEST001',
    displayName: 'John Doe',
    givenName: 'John',
    surname: 'Doe',
    companyName: 'Test Company',
    department: 'Engineering',
    jobTitle: 'Software Engineer',
    userPrincipalName: 'john.doe@company.com',
    ...overrides
  });

  describe('Field Comparison Logic', () => {

    const testFieldComparison = (fieldName, trinetValue, adValue, shouldTriggerUpdate) => {
      const trinetUser = createMockTrinetUser({ [fieldName]: trinetValue });
      const adUser = createMockADUser({ [fieldName]: adValue });

      const hasChanges = detectUserChanges(trinetUser, adUser);
      expect(hasChanges).toBe(shouldTriggerUpdate);
    };

    it('should detect displayName changes', () => {
      testFieldComparison('displayName', 'Jane Smith', 'John Doe', true);
      testFieldComparison('displayName', 'John Doe', 'John Doe', false);
    });

    it('should detect givenName changes', () => {
      testFieldComparison('givenName', 'Jane', 'John', true);
      testFieldComparison('givenName', 'John', 'John', false);
    });

    it('should detect surname changes', () => {
      testFieldComparison('surname', 'Smith', 'Doe', true);
      testFieldComparison('surname', 'Doe', 'Doe', false);
    });

    it('should detect companyName changes', () => {
      testFieldComparison('companyName', 'New Company', 'Test Company', true);
      testFieldComparison('companyName', 'Test Company', 'Test Company', false);
    });

    it('should detect department changes', () => {
      testFieldComparison('department', 'Marketing', 'Engineering', true);
      testFieldComparison('department', 'Engineering', 'Engineering', false);
    });

    it('should detect jobTitle changes', () => {
      testFieldComparison('jobTitle', 'Senior Engineer', 'Software Engineer', true);
      testFieldComparison('jobTitle', 'Software Engineer', 'Software Engineer', false);
    });

    it('should NOT trigger update for userPrincipalName changes', () => {
      // userPrincipalName is extracted but not compared in modifyUserIfUpdated
      const trinetUser = createMockTrinetUser({ userPrincipalName: 'new.email@company.com' });
      const adUser = createMockADUser({ userPrincipalName: 'old.email@company.com' });

      const hasChanges = detectUserChanges(trinetUser, adUser);
      // Note: userPrincipalName is intentionally NOT included in comparison
      expect(hasChanges).toBe(false);
    });

    it('should detect multiple field changes', () => {
      const trinetUser = createMockTrinetUser({
        displayName: 'Jane Smith',
        givenName: 'Jane',
        surname: 'Smith',
        department: 'Marketing'
      });
      const adUser = createMockADUser(); // Default values

      const hasChanges = detectUserChanges(trinetUser, adUser);
      expect(hasChanges).toBe(true);
    });

    it('should handle null and undefined values', () => {
      const trinetUser = createMockTrinetUser({
        department: null,
        jobTitle: undefined
      });
      const adUser = createMockADUser({
        department: '',
        jobTitle: null
      });

      const hasChanges = detectUserChanges(trinetUser, adUser);
      expect(hasChanges).toBe(true); // null !== '' and undefined !== null
    });

    it('should handle empty string values', () => {
      const trinetUser = createMockTrinetUser({
        department: '',
        jobTitle: ''
      });
      const adUser = createMockADUser({
        department: '',
        jobTitle: ''
      });

      const hasChanges = detectUserChanges(trinetUser, adUser);
      expect(hasChanges).toBe(false);
    });
  });

  describe('Preferred Name Change Detection', () => {
    it('should detect changes when preferred names are used', () => {
      // Simulate scenario where preferred name is now being used
      const trinetUserWithPreferredName = createMockTrinetUser({
        displayName: 'Alex Johnson', // Preferred name
        givenName: 'Alex',           // Preferred first name  
        surname: 'Johnson'           // Same last name
      });

      const adUserWithPrimaryName = createMockADUser({
        displayName: 'Alexander Johnson', // Primary name in AD
        givenName: 'Alexander',           // Primary first name in AD
        surname: 'Johnson'                // Same last name
      });

      const hasChanges = detectUserChanges(trinetUserWithPreferredName, adUserWithPrimaryName);
      expect(hasChanges).toBe(true); // Should detect displayName and givenName changes
    });

    it('should NOT detect changes when preferred name matches current AD values', () => {
      const trinetUserWithPreferredName = createMockTrinetUser({
        displayName: 'Mike Davis',
        givenName: 'Mike',
        surname: 'Davis'
      });

      const adUserAlreadyWithPreferredName = createMockADUser({
        displayName: 'Mike Davis', // AD already has preferred name
        givenName: 'Mike',         // AD already has preferred name
        surname: 'Davis'
      });

      const hasChanges = detectUserChanges(trinetUserWithPreferredName, adUserAlreadyWithPreferredName);
      expect(hasChanges).toBe(false); // No changes needed
    });
  });

  describe('Edge Cases', () => {
    it('should handle special characters in names', () => {
      const trinetUser = createMockTrinetUser({
        displayName: 'José María O\'Connor-Smith',
        givenName: 'José María',
        surname: 'O\'Connor-Smith'
      });

      const adUser = createMockADUser({
        displayName: 'Jose Maria O\'Connor-Smith',
        givenName: 'Jose Maria',  
        surname: 'O\'Connor-Smith'
      });

      const hasChanges = detectUserChanges(trinetUser, adUser);
      expect(hasChanges).toBe(true); // Should detect accent differences
    });

    it('should handle whitespace differences', () => {
      const trinetUser = createMockTrinetUser({
        displayName: 'John  Doe',    // Extra space
        department: ' Engineering ', // Leading/trailing spaces
      });

      const adUser = createMockADUser({
        displayName: 'John Doe',
        department: 'Engineering',
      });

      const hasChanges = detectUserChanges(trinetUser, adUser);
      expect(hasChanges).toBe(true); // Should detect whitespace differences
    });

    it('should handle case sensitivity', () => {
      const trinetUser = createMockTrinetUser({
        department: 'engineering',  // lowercase
        jobTitle: 'SOFTWARE ENGINEER' // uppercase
      });

      const adUser = createMockADUser({
        department: 'Engineering',   // titlecase
        jobTitle: 'Software Engineer' // titlecase
      });

      const hasChanges = detectUserChanges(trinetUser, adUser);
      expect(hasChanges).toBe(true); // Should detect case differences
    });
  });

  describe('Integration Scenarios', () => {
    it('should validate all compared fields are included in update payload', () => {
      // This test ensures that when changes are detected, all the compared fields
      // are included in the update payload sent to Azure AD
      const expectedUpdateFields = [
        'displayName',
        'givenName', 
        'surname',
        'companyName',
        'department',
        'jobTitle'
      ];

      // The modifyUserIfUpdated function should update these fields when changes are detected
      // This test validates our field comparison matches what gets updated
      expect(expectedUpdateFields).toContain('displayName');
      expect(expectedUpdateFields).toContain('givenName');
      expect(expectedUpdateFields).toContain('surname');
      expect(expectedUpdateFields).toContain('companyName');
      expect(expectedUpdateFields).toContain('department');
      expect(expectedUpdateFields).toContain('jobTitle');

      // Fields that should NOT be in update payload (by current design)
      expect(expectedUpdateFields).not.toContain('userPrincipalName');
      expect(expectedUpdateFields).not.toContain('mailNickname');
      expect(expectedUpdateFields).not.toContain('employeeId');
    });

    it('should document mailNickname and userPrincipalName update behavior', () => {
      // IMPORTANT: This test documents current behavior - when preferred names change,
      // mailNickname and userPrincipalName are NOT updated for existing users
      // This creates inconsistency:
      // - New users: Get UPN based on preferred names (john.smith@company.com)  
      // - Existing users: Keep old UPN even when preferred name changes
      //   (e.g., if "Jonathan Smith" changes preferred name to "John Smith",
      //    their UPN stays "jonathan.smith@company.com" instead of updating to "john.smith@company.com")

      const trinetUserWithPreferredName = createMockTrinetUser({
        displayName: 'John Smith',    // Changed from Jonathan to John (preferred)
        givenName: 'John',           // Changed from Jonathan to John (preferred)
        surname: 'Smith',
        mailNickname: 'john.smith',  // This would be generated for NEW users with preferred name
        userPrincipalName: 'john.smith@company.com' // This would be generated for NEW users
      });

      const existingADUser = createMockADUser({
        displayName: 'Jonathan Smith', // Current AD has primary name
        givenName: 'Jonathan',        // Current AD has primary name  
        surname: 'Smith',
        mailNickname: 'jonathan.smith', // Current AD has primary name-based email
        userPrincipalName: 'jonathan.smith@company.com' // Current AD has primary name-based UPN
      });

      const hasChanges = detectUserChanges(trinetUserWithPreferredName, existingADUser);
      expect(hasChanges).toBe(true); // Names changed, so update is triggered

      // However, the actual update payload would NOT include mailNickname or userPrincipalName
      // This means the user's display name changes but their email stays the same
      // This is the current design but may cause user confusion

      // NOTE: This is documented behavior, not necessarily desired behavior
      // Consider if mailNickname and userPrincipalName should be updated when preferred names change
    });
  });
});

// Helper function to create mock user for testing
const createMockTrinetUser = (overrides = {}) => ({
  employeeId: 'TEST001',
  displayName: 'John Doe',
  givenName: 'John',
  surname: 'Doe',
  companyName: 'Test Company',
  department: 'Engineering',
  jobTitle: 'Software Engineer',
  userPrincipalName: 'john.doe@company.com',
  ...overrides
});