import { spawn } from 'child_process';

/**
 * AWS Lambda handler for Trinet application
 */
export const handler = async (event, context) => {
  console.log('Lambda function invoked');
  console.log('Event:', JSON.stringify(event, null, 2));
  console.log('Context:', JSON.stringify(context, null, 2));

  try {
    return new Promise((resolve, reject) => {
      const child = spawn('npx', ['tsx', 'index.ts'], {
        stdio: 'pipe',
        env: {
          ...process.env,
          // Add any Lambda-specific environment variables here
        }
      });

      let stdout = '';
      let stderr = '';

      child.stdout.on('data', (data) => {
        const output = data.toString();
        console.log('STDOUT:', output);
        stdout += output;
      });

      child.stderr.on('data', (data) => {
        const output = data.toString();
        console.error('STDERR:', output);
        stderr += output;
      });

      child.on('close', (code) => {
        console.log(`Application finished with exit code: ${code}`);
        
        if (code === 0) {
          resolve({
            statusCode: 200,
            body: JSON.stringify({
              message: 'Trinet application executed successfully',
              stdout: stdout,
              executionTime: new Date().toISOString()
            })
          });
        } else {
          resolve({
            statusCode: 500,
            body: JSON.stringify({
              message: 'Trinet application failed',
              error: stderr,
              stdout: stdout,
              exitCode: code,
              executionTime: new Date().toISOString()
            })
          });
        }
      });

      child.on('error', (error) => {
        console.error('Process error:', error);
        resolve({
          statusCode: 500,
          body: JSON.stringify({
            message: 'Failed to start Trinet application',
            error: error.message,
            executionTime: new Date().toISOString()
          })
        });
      });
    });

  } catch (error) {
    console.error('Lambda handler error:', error);
    
    return {
      statusCode: 500,
      body: JSON.stringify({
        message: 'Lambda handler error',
        error: error.message,
        executionTime: new Date().toISOString()
      })
    };
  }
};