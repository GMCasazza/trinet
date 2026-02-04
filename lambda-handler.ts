import { Context, APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';

/**
 * AWS Lambda handler for Trinet application
 * This wraps the main application logic for Lambda execution
 */
export const handler = async (
  event: APIGatewayProxyEvent | any,
  context: Context
): Promise<APIGatewayProxyResult | any> => {
  console.log('Lambda function invoked');
  console.log('Event:', JSON.stringify(event, null, 2));
  console.log('Context:', JSON.stringify(context, null, 2));

  try {
    // Import and run your main application
    // Since this is a CLI tool, we'll execute it directly
    const { spawn } = await import('child_process');
    
    return new Promise((resolve) => {
      const child = spawn('npx', ['tsx', 'index.ts'], {
        stdio: 'pipe',
        env: {
          ...process.env,
          // Add any Lambda-specific environment variables here
        }
      });

      let stdout = '';
      let stderr = '';

      child.stdout.on('data', (data: Buffer) => {
        const output = data.toString();
        console.log('STDOUT:', output);
        stdout += output;
      });

      child.stderr.on('data', (data: Buffer) => {
        const output = data.toString();
        console.error('STDERR:', output);
        stderr += output;
      });

      child.on('close', (code: number) => {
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

      child.on('error', (error: Error) => {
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
        error: error instanceof Error ? error.message : 'Unknown error',
        executionTime: new Date().toISOString()
      })
    };
  }
};