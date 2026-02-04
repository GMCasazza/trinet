// Azure Key Vault Configuration Loader
// This module provides Key Vault integration similar to AWS SSM Parameter Store
// Uses a single configuration secret containing all environment variables

import { DefaultAzureCredential } from "@azure/identity"
import { SecretClient } from "@azure/keyvault-secrets"
import logger from "./logger"

export interface KeyVaultConfigOptions {
    keyVaultUrl?: string
    secretName?: string
    environment?: string
}

/**
 * Loads environment configuration from Azure Key Vault (similar to AWS SSM Parameter Store)
 */
export async function loadKeyVaultConfig(options: KeyVaultConfigOptions = {}): Promise<void> {
    const {
        keyVaultUrl = process.env.KEY_VAULT_URL,
        secretName = process.env.KEY_VAULT_SECRET_NAME,
        environment = process.env.ENVIRONMENT || "dev"
    } = options

    // Skip Key Vault loading if we're in local development (no Key Vault URL)
    if (!keyVaultUrl) {
        logger('No Key Vault URL specified, skipping Key Vault config loading')
        return
    }

    if (!secretName) {
        logger('No Key Vault secret name specified, skipping Key Vault config loading')
        return
    }

    logger(`Loading configuration from Key Vault secret: ${secretName}`)

    try {
        // Use managed identity for authentication
        const credential = new DefaultAzureCredential()
        const secretClient = new SecretClient(keyVaultUrl, credential)

        logger(`Fetching secret from Key Vault...`)
        
        const secret = await secretClient.getSecret(secretName)
        
        logger(`Key Vault response received, Secret exists: ${!!secret.value}`)

        if (!secret.value) {
            throw new Error('Key Vault secret value is empty')
        }

        const envContent = secret.value
        logger(`Key Vault secret content length: ${envContent.length} characters`)
        logger(`Raw Key Vault content preview: ${envContent.substring(0, 200)}...`)

        // Parse the environment content line by line
        const envLines = envContent.split('\n').filter(line => {
            const trimmed = line.trim()
            return trimmed && !trimmed.startsWith('#') && trimmed.includes('=')
        })

        logger(`Found ${envLines.length} non-empty lines in Key Vault secret`)

        let loadedCount = 0
        envLines.forEach(line => {
            const equalIndex = line.indexOf('=')
            if (equalIndex > 0) {
                const key = line.substring(0, equalIndex).trim()
                const value = line.substring(equalIndex + 1).trim()
                
                if (key && value) {
                    process.env[key] = value
                    loadedCount++
                    logger(`Set environment variable: ${key}`)
                }
            }
        })

        logger(`Successfully loaded ${loadedCount} environment variables from Key Vault secret ${secretName}`)

    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error)
        logger(`Failed to load Key Vault configuration: ${errorMessage}`)
        
        // In Azure Functions environment, we want to fail fast if Key Vault config can't be loaded
        if (process.env.AZURE_FUNCTIONS_ENVIRONMENT || process.env.FUNCTIONS_WORKER_RUNTIME) {
            throw new Error(`Critical: Failed to load Key Vault configuration in Azure Functions environment: ${errorMessage}`)
        }
        
        // In local development, we can continue without Key Vault config
        logger('Continuing without Key Vault configuration (local development mode)')
    }
}

/**
 * Wrapper function that loads Key Vault config before executing the main function
 */
export async function withKeyVaultConfig<T>(
    fn: () => Promise<T>,
    keyVaultOptions?: KeyVaultConfigOptions
): Promise<T> {
    await loadKeyVaultConfig(keyVaultOptions)
    return await fn()
}

/**
 * Get the Key Vault secret name based on environment
 */
export function getKeyVaultSecretName(): string | undefined {
    if (process.env.KEY_VAULT_SECRET_NAME) {
        return process.env.KEY_VAULT_SECRET_NAME
    }
    
    const environment = process.env.ENVIRONMENT || "dev"
    return `${environment}-config`
}