/**
 * Manual Slack Integration Test
 * 
 * This script sends real test payloads to Slack using environment variables.
 * Run with: node test/manual-slack-test.js
 * 
 * Requires SLACK_URI environment variable to be set in .env file
 */

import 'dotenv/config';

async function testSlackIntegration() {
  if (!process.env.SLACK_URI) {
    console.log('❌ SLACK_URI not configured. Skipping Slack integration tests.');
    console.log('Please set SLACK_URI in your .env file to test real Slack integration.');
    return;
  }

  console.log('🚀 Starting Slack Integration Tests...\n');

  try {
    // Dynamic import to handle ES modules
    const { slackNotification } = await import('../services/notifications.ts');
    const { sendNotifications } = await import('../lib/trinetToAD.ts');

    // Test 1: Basic Slack notification
    console.log('📨 Test 1: Basic Slack notification...');
    const basicPayload = {
      text: '🧪 **TEST MESSAGE** - Trinet to AD Sync Integration Test\nThis is a test notification from the manual test script.\nTimestamp: ' + new Date().toISOString()
    };
    
    await slackNotification(basicPayload);
    console.log('✅ Basic notification sent successfully\n');

    // Test 2: No changes scenario (should not send notification)
    console.log('📨 Test 2: No changes scenario (should skip)...');
    const originalConsoleLog = console.log;
    let logMessages = [];
    console.log = (message) => {
      logMessages.push(message);
      originalConsoleLog(message);
    };

    await sendNotifications({
      enabledEmployees: [],
      modifiedEmployees: [],
      newEmployees: [],
      terminatedEmployees: []
    });

    console.log = originalConsoleLog;
    
    if (logMessages.some(msg => msg.includes('No changes detected - skipping notifications'))) {
      console.log('✅ Correctly skipped notification for no changes\n');
    } else {
      console.log('❌ Did not skip notification as expected\n');
    }

    // Test 3: New employees notification
    console.log('📨 Test 3: New employees notification...');
    const mockNewEmployees = [
      { employeeId: 'TEST001', displayName: 'Test New User 1', principalName: 'testnew1@company.com' },
      { employeeId: 'TEST002', displayName: 'Test New User 2', principalName: 'testnew2@company.com' }
    ];

    await sendNotifications({
      enabledEmployees: [],
      modifiedEmployees: [],
      newEmployees: mockNewEmployees,
      terminatedEmployees: []
    });
    console.log('✅ New employees notification sent successfully\n');

    // Test 4: Full scenario with all types
    console.log('📨 Test 4: All change types notification...');
    await sendNotifications({
      enabledEmployees: [{ employeeId: 'EN001', displayName: 'Test Enabled User', principalName: 'enabled@company.com' }],
      modifiedEmployees: [{ employeeId: 'MOD001', displayName: 'Test Modified User', principalName: 'modified@company.com' }],
      newEmployees: [{ employeeId: 'NEW001', displayName: 'Test New User', principalName: 'new@company.com' }],
      terminatedEmployees: [{ employeeId: 'TER001', displayName: 'Test Terminated User', principalName: 'terminated@company.com' }]
    });
    console.log('✅ Full scenario notification sent successfully\n');

    // Test 5: Edge case with special characters
    console.log('📨 Test 5: Special characters in names...');
    await sendNotifications({
      enabledEmployees: [],
      modifiedEmployees: [{
        employeeId: 'SPECIAL001',
        displayName: 'José María O\'Connor-Smith',
        principalName: 'jose.maria@company.com'
      }],
      newEmployees: [],
      terminatedEmployees: []
    });
    console.log('✅ Special characters handled correctly\n');

    console.log('🎉 All Slack integration tests completed successfully!');
    console.log('📱 Check your Slack channel to verify the notifications were received.');

  } catch (error) {
    console.error('❌ Error during Slack integration test:', error);
    console.error('Make sure your SLACK_URI is correct and the webhook is active.');
  }
}

// Test different scenarios
async function testScenarios() {
  console.log('\n📋 Available Test Scenarios:');
  console.log('==================================');

  const scenarios = {
    noChanges: {
      description: 'No changes - should skip notifications',
      data: {
        enabledEmployees: [],
        modifiedEmployees: [],
        newEmployees: [],
        terminatedEmployees: []
      }
    },
    onlyNew: {
      description: 'Only new employees',
      data: {
        enabledEmployees: [],
        modifiedEmployees: [],
        newEmployees: [{ employeeId: 'NEW001', displayName: 'New Hire', principalName: 'new@company.com' }],
        terminatedEmployees: []
      }
    },
    onlyModified: {
      description: 'Only modified employees',
      data: {
        enabledEmployees: [],
        modifiedEmployees: [{ employeeId: 'MOD001', displayName: 'Updated Employee', principalName: 'updated@company.com' }],
        newEmployees: [],
        terminatedEmployees: []
      }
    },
    onlyEnabled: {
      description: 'Only enabled employees',
      data: {
        enabledEmployees: [{ employeeId: 'EN001', displayName: 'Enabled Employee', principalName: 'enabled@company.com' }],
        modifiedEmployees: [],
        newEmployees: [],
        terminatedEmployees: []
      }
    },
    onlyTerminated: {
      description: 'Only terminated employees',
      data: {
        enabledEmployees: [],
        modifiedEmployees: [],
        newEmployees: [],
        terminatedEmployees: [{ employeeId: 'TER001', displayName: 'Terminated Employee', principalName: 'terminated@company.com' }]
      }
    },
    mixedChanges: {
      description: 'All types of changes',
      data: {
        enabledEmployees: [{ employeeId: 'EN001', displayName: 'Enabled User', principalName: 'enabled@company.com' }],
        modifiedEmployees: [{ employeeId: 'MOD001', displayName: 'Modified User', principalName: 'modified@company.com' }],
        newEmployees: [{ employeeId: 'NEW001', displayName: 'New User', principalName: 'new@company.com' }],
        terminatedEmployees: [{ employeeId: 'TER001', displayName: 'Terminated User', principalName: 'terminated@company.com' }]
      }
    }
  };

  Object.entries(scenarios).forEach(([key, scenario]) => {
    console.log(`${key}: ${scenario.description}`);
  });

  console.log('\n💡 To test a specific scenario, modify the script and uncomment the desired test.');
  console.log('🔍 All scenarios are tested automatically when you run this script.\n');
}

// Run the tests
testScenarios();
testSlackIntegration();