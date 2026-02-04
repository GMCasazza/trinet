import { SSMClient, GetParameterCommand } from '@aws-sdk/client-ssm';
import logger from '#lib/logger.ts';

export interface SSMConfigOptions {
  parameterName?: string;
  region?: string;
  timeout?: number;
}

/**
 * Loads environment configuration from AWS SSM Parameter Store
 * The parameter should contain environment file content as a SecureString
 */
export async function loadSSMConfig(options: SSMConfigOptions = {}): Promise<void> {
  const {
    parameterName = process.env.SSM_PARAMETER_NAME,
    region = process.env.AWS_REGION || 'us-east-1',
    timeout = 10000
  } = options;

  // Skip SSM loading if we're in local development (no parameter name)
  if (!parameterName) {
    logger('No SSM parameter name specified, skipping SSM config loading');
    return;
  }

  logger(`Loading configuration from SSM parameter: ${parameterName} in region: ${region}`);
  logger(`Current environment variables: AWS_LAMBDA_FUNCTION_NAME=${process.env.AWS_LAMBDA_FUNCTION_NAME}, ENVIRONMENT=${process.env.ENVIRONMENT}`);

  try {
    const ssmClient = new SSMClient({
      region,
      requestHandler: {
        requestTimeout: timeout
      }
    });

    const command = new GetParameterCommand({
      Name: parameterName,
      WithDecryption: true
    });

    logger(`Sending GetParameter request to SSM...`);
    const response = await ssmClient.send(command);
    logger(`SSM response received, Parameter exists: ${!!response.Parameter}`);
    
    if (!response.Parameter?.Value) {
      throw new Error('SSM parameter value is empty');
    }

    // Use parameter value directly (no base64 decoding needed)
    const envContent = response.Parameter.Value;
    logger(`SSM parameter content length: ${envContent.length} characters`);
    
    // Parse environment variables and set them
    logger(`Raw SSM content preview: ${envContent.substring(0, 200)}...`);
    
    const envLines = envContent.split('\n').filter(line => line.trim() && !line.startsWith('#'));
    logger(`Found ${envLines.length} non-empty lines in SSM parameter`);
    
    let loadedCount = 0;
    for (const line of envLines) {
      const [key, ...valueParts] = line.split('=');
      if (key && valueParts.length > 0) {
        const value = valueParts.join('=').trim();
        // Remove quotes if present
        const cleanValue = value.replace(/^["']|["']$/g, '');
        process.env[key.trim()] = cleanValue;
        logger(`Loaded environment variable: ${key.trim()} = ${cleanValue.substring(0, 20)}...`);
        loadedCount++;
      } else {
        logger(`Skipped invalid line: ${line}`);
      }
    }

    logger(`Successfully loaded ${loadedCount} environment variables from SSM parameter ${parameterName}`);

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger(`Failed to load SSM configuration: ${errorMessage}`);
    
    // In Lambda environment, we want to fail fast if SSM config can't be loaded
    if (process.env.AWS_LAMBDA_FUNCTION_NAME) {
      throw new Error(`Critical: Failed to load SSM configuration in Lambda environment: ${errorMessage}`);
    }
    
    // In local development, we can continue without SSM config
    logger('Continuing without SSM configuration (local development mode)');
  }
}

/**
 * Wrapper function that loads SSM config before executing the main function
 * This can be used to ensure environment variables are loaded before any other operations
 */
export async function withSSMConfig<T>(
  mainFunction: () => Promise<T>,
  ssmOptions?: SSMConfigOptions
): Promise<T> {
  await loadSSMConfig(ssmOptions);
  return await mainFunction();
}

/**
 * Get the SSM parameter name based on environment
 * This helps determine which parameter to load (dev vs prod)
 */
export function getSSMParameterName(): string | undefined {
  // Check if explicitly set
  if (process.env.SSM_PARAMETER_NAME) {
    return process.env.SSM_PARAMETER_NAME;
  }

  // Determine based on Lambda function name or environment
  const functionName = process.env.AWS_LAMBDA_FUNCTION_NAME;
  if (functionName) {
    if (functionName.includes('dev-')) {
      return '/trinet/dev/config';
    } else if (functionName.includes('prod-')) {
      return '/trinet/prod/config';
    }
  }

  // Fallback to environment variable
  const environment = process.env.ENVIRONMENT || process.env.NODE_ENV;
  if (environment === 'development') {
    return '/trinet/dev/config';
  } else if (environment === 'production') {
    return '/trinet/prod/config';
  }

  return undefined;
}