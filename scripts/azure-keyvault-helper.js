#!/usr/bin/env node

// Azure Key Vault Helper Utility
// Node.js utility for managing Azure Key Vault secrets similar to AWS SSM Parameter Store

const { DefaultAzureCredential } = require("@azure/identity");
const { SecretClient } = require("@azure/keyvault-secrets");
const fs = require('fs');

// Command line argument parsing
const args = process.argv.slice(2);
const command = args[0];

// Configuration
const config = {
    keyVaultUrl: process.env.KEY_VAULT_URL,
    environment: process.env.ENVIRONMENT || 'dev',
    verbose: args.includes('--verbose') || args.includes('-v')
};

// Color codes for console output
const colors = {
    reset: '\x1b[0m',
    bright: '\x1b[1m',
    red: '\x1b[31m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m'
};

function log(level, message, data = null) {
    let color = colors.blue;
    
    switch (level) {
        case 'ERROR':
            color = colors.red;
            break;
        case 'WARN':
            color = colors.yellow;
            break;
        case 'SUCCESS':
            color = colors.green;
            break;
        case 'INFO':
            color = colors.blue;
            break;
    }
    
    const prefix = `${color}[${level}]${colors.reset}`;
    const logMessage = data ? `${message} ${JSON.stringify(data)}` : message;
    
    console.log(`${prefix} ${logMessage}`);
    
    if (config.verbose && data && level !== 'ERROR') {
        console.log(`${colors.blue}[DEBUG]${colors.reset}`, JSON.stringify(data, null, 2));
    }
}

function showUsage() {
    console.log(`
Azure Key Vault Helper - Trinet Configuration Management

USAGE:
    node azure-keyvault-helper.js <command> [options]

COMMANDS:
    list                    List all secrets for the environment
    get <secret-name>       Get a specific secret value
    set <secret-name> <value>  Set a secret value
    delete <secret-name>    Delete a secret
    export                  Export all secrets as environment variables
    import <file>           Import secrets from .env file
    validate                Validate all required secrets exist

OPTIONS:
    --environment, -e       Environment (dev|prod) [default: dev]
    --key-vault-url, -k     Key Vault URL [required]
    --verbose, -v           Enable verbose output
    --dry-run, -d           Show what would be done without making changes
    --help, -h              Show this help message

ENVIRONMENT VARIABLES:
    KEY_VAULT_URL          Azure Key Vault URL
    ENVIRONMENT            Target environment (dev|prod)

EXAMPLES:
    # List all secrets in development environment
    KEY_VAULT_URL="https://dev-trinet-kv.vault.azure.net/" \\
        node azure-keyvault-helper.js list --environment dev

    # Set a specific secret
    KEY_VAULT_URL="https://dev-trinet-kv.vault.azure.net/" \\
        node azure-keyvault-helper.js set trinet-api-url "https://api.trinet.com"

    # Import secrets from .env file for SWDS organization
    KEY_VAULT_URL="https://dev-trinet-kv.vault.azure.net/" \\
        node azure-keyvault-helper.js import .env.swds.dev

    # Export all secrets as environment variables
    KEY_VAULT_URL="https://dev-trinet-kv.vault.azure.net/" \\
        node azure-keyvault-helper.js export > current-config.env

    # Validate configuration
    KEY_VAULT_URL="https://dev-trinet-kv.vault.azure.net/" \\
        node azure-keyvault-helper.js validate
`);
}

// Secret mappings - matches the structure in azure-keyvault-config.ts
const SECRET_MAPPINGS = [
    // Trinet API Configuration
    { name: 'trinet-api-url', envVar: 'TRINET_API_URL', required: true },
    { name: 'trinet-client-id', envVar: 'TRINET_CLIENT_ID', required: true },
    { name: 'trinet-client-secret', envVar: 'TRINET_CLIENT_SECRET', required: true },
    { name: 'trinet-company', envVar: 'TRINET_COMPANY', required: true },
    
    // Azure AD Configuration
    { name: 'azure-client-id', envVar: 'AZURE_CLIENT_ID', required: true },
    { name: 'azure-client-secret', envVar: 'AZURE_CLIENT_SECRET', required: true },
    { name: 'azure-tenant-id', envVar: 'AZURE_TENANT_ID', required: true },
    { name: 'office-365-domain', envVar: 'OFFICE_365_DOMAIN', required: true },
    
    // Company Configuration
    { name: 'company-name', envVar: 'COMPANY_NAME', required: true },
    { name: 'default-password', envVar: 'DEFAULT_PASS', required: true },
    
    // Notification Configuration
    { name: 'slack-webhook-uri', envVar: 'SLACK_URI', required: false },
    { name: 'teams-webhook-uri', envVar: 'TEAMS_URI', required: false },
    { name: 'send-email-address', envVar: 'SEND_EMAIL_ADDRESS', required: false },
    { name: 'it-support-email', envVar: 'IT_SUPPORT_EMAIL', required: false },
    
    // Optional Configuration
    { name: 'disable-notifications', envVar: 'DISABLE_NOTIFICATIONS', required: false },
    { name: 'disable-new-user-creation', envVar: 'DISABLE_NEW_USER_CREATION', required: false },
    { name: 'disable-user-lifecycle', envVar: 'DISABLE_USER_LIFECYCLE', required: false },
    { name: 'test-to-email-address', envVar: 'TEST_TO_EMAIL_ADDRESS', required: false },
    { name: 'aad-endpoint', envVar: 'AAD_ENDPOINT', required: false },
    { name: 'graph-endpoint', envVar: 'GRAPH_ENDPOINT', required: false }
];

class AzureKeyVaultHelper {
    constructor() {
        if (!config.keyVaultUrl) {
            log('ERROR', 'KEY_VAULT_URL environment variable is required');
            process.exit(1);
        }
        
        this.credential = new DefaultAzureCredential();
        this.client = new SecretClient(config.keyVaultUrl, this.credential);
        this.environment = config.environment;
        this.dryRun = args.includes('--dry-run') || args.includes('-d');
        
        log('INFO', 'Initialized Azure Key Vault Helper', {
            keyVaultUrl: config.keyVaultUrl,
            environment: this.environment,
            dryRun: this.dryRun
        });
    }
    
    getSecretName(name) {
        return `${this.environment}-${name}`;
    }
    
    async listSecrets() {
        try {
            log('INFO', 'Listing secrets for environment', { environment: this.environment });
            
            const secrets = [];
            const secretProperties = this.client.listPropertiesOfSecrets();
            
            for await (const secret of secretProperties) {
                if (secret.name.startsWith(`${this.environment}-`)) {
                    secrets.push({
                        name: secret.name,
                        enabled: secret.enabled,
                        createdOn: secret.createdOn,
                        updatedOn: secret.updatedOn
                    });
                }
            }
            
            if (secrets.length === 0) {
                log('WARN', 'No secrets found for environment', { environment: this.environment });
                return;
            }
            
            log('SUCCESS', `Found ${secrets.length} secrets`);
            
            console.log('\nSecrets:');
            secrets.forEach(secret => {
                const shortName = secret.name.replace(`${this.environment}-`, '');
                const status = secret.enabled ? 'Enabled' : 'Disabled';
                const updated = secret.updatedOn.toISOString().split('T')[0];
                console.log(`  ${shortName} (${status}, updated: ${updated})`);
            });
            
        } catch (error) {
            log('ERROR', 'Failed to list secrets', { error: error.message });
            throw error;
        }
    }
    
    async getSecret(secretName) {
        try {
            const fullSecretName = this.getSecretName(secretName);
            log('INFO', 'Getting secret', { secretName: fullSecretName });
            
            const secret = await this.client.getSecret(fullSecretName);
            
            if (config.verbose) {
                log('SUCCESS', 'Secret retrieved successfully', {
                    name: secret.name,
                    contentType: secret.properties.contentType,
                    enabled: secret.properties.enabled
                });
            } else {
                log('SUCCESS', 'Secret retrieved successfully');
            }
            
            console.log(secret.value);
            
        } catch (error) {
            log('ERROR', 'Failed to get secret', { 
                secretName, 
                error: error.message 
            });
            throw error;
        }
    }
    
    async setSecret(secretName, value) {
        try {
            const fullSecretName = this.getSecretName(secretName);
            
            if (this.dryRun) {
                log('INFO', '[DRY RUN] Would set secret', { secretName: fullSecretName });
                return;
            }
            
            log('INFO', 'Setting secret', { secretName: fullSecretName });
            
            await this.client.setSecret(fullSecretName, value, {
                contentType: 'text/plain',
                tags: {
                    environment: this.environment,
                    managedBy: 'azure-keyvault-helper'
                }
            });
            
            log('SUCCESS', 'Secret set successfully', { secretName: fullSecretName });
            
        } catch (error) {
            log('ERROR', 'Failed to set secret', { 
                secretName, 
                error: error.message 
            });
            throw error;
        }
    }
    
    async deleteSecret(secretName) {
        try {
            const fullSecretName = this.getSecretName(secretName);
            
            if (this.dryRun) {
                log('INFO', '[DRY RUN] Would delete secret', { secretName: fullSecretName });
                return;
            }
            
            log('INFO', 'Deleting secret', { secretName: fullSecretName });
            
            const deleteOperation = await this.client.beginDeleteSecret(fullSecretName);
            await deleteOperation.pollUntilDone();
            
            log('SUCCESS', 'Secret deleted successfully', { secretName: fullSecretName });
            
        } catch (error) {
            log('ERROR', 'Failed to delete secret', { 
                secretName, 
                error: error.message 
            });
            throw error;
        }
    }
    
    async exportSecrets() {
        try {
            log('INFO', 'Exporting secrets as environment variables');
            
            const exports = [];
            
            for (const mapping of SECRET_MAPPINGS) {
                try {
                    const fullSecretName = this.getSecretName(mapping.name);
                    const secret = await this.client.getSecret(fullSecretName);
                    
                    if (secret.value) {
                        exports.push(`${mapping.envVar}="${secret.value}"`);
                    }
                    
                } catch {
                    if (mapping.required) {
                        log('ERROR', 'Required secret not found', { 
                            secretName: mapping.name,
                            envVar: mapping.envVar 
                        });
                    } else {
                        log('WARN', 'Optional secret not found', { 
                            secretName: mapping.name,
                            envVar: mapping.envVar 
                        });
                    }
                }
            }
            
            if (exports.length > 0) {
                console.log('\n# Environment variables exported from Azure Key Vault');
                console.log(`# Environment: ${this.environment}`);
                console.log(`# Generated: ${new Date().toISOString()}`);
                console.log('');
                exports.forEach(line => console.log(line));
            }
            
            log('SUCCESS', `Exported ${exports.length} environment variables`);
            
        } catch (error) {
            log('ERROR', 'Failed to export secrets', { error: error.message });
            throw error;
        }
    }
    
    async importSecrets(filePath) {
        try {
            if (!fs.existsSync(filePath)) {
                throw new Error(`File not found: ${filePath}`);
            }
            
            log('INFO', 'Importing secrets from file', { filePath });
            
            const content = fs.readFileSync(filePath, 'utf8');
            const lines = content.split('\n');
            
            let imported = 0;
            let skipped = 0;
            
            for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed || trimmed.startsWith('#')) {
                    continue;
                }
                
                const [key, ...valueParts] = trimmed.split('=');
                if (!key || valueParts.length === 0) {
                    continue;
                }
                
                const envVar = key.trim();
                const value = valueParts.join('=').replace(/^["']|["']$/g, '');
                
                // Find the corresponding secret mapping
                const mapping = SECRET_MAPPINGS.find(m => m.envVar === envVar);
                if (!mapping) {
                    log('WARN', 'Unknown environment variable, skipping', { envVar });
                    skipped++;
                    continue;
                }
                
                await this.setSecret(mapping.name, value);
                imported++;
            }
            
            log('SUCCESS', 'Import completed', { imported, skipped });
            
        } catch (error) {
            log('ERROR', 'Failed to import secrets', { 
                filePath, 
                error: error.message 
            });
            throw error;
        }
    }
    
    async validateConfiguration() {
        try {
            log('INFO', 'Validating configuration');
            
            const requiredMappings = SECRET_MAPPINGS.filter(m => m.required);
            const results = [];
            
            for (const mapping of requiredMappings) {
                try {
                    const fullSecretName = this.getSecretName(mapping.name);
                    const secret = await this.client.getSecret(fullSecretName);
                    
                    if (secret.value) {
                        results.push({ mapping, status: 'OK' });
                    } else {
                        results.push({ mapping, status: 'EMPTY' });
                    }
                    
                } catch (error) {
                    results.push({ mapping, status: 'MISSING', error: error.message });
                }
            }
            
            const missing = results.filter(r => r.status === 'MISSING');
            const empty = results.filter(r => r.status === 'EMPTY');
            const valid = results.filter(r => r.status === 'OK');
            
            console.log('\nValidation Results:');
            console.log(`  Valid secrets: ${valid.length}`);
            console.log(`  Empty secrets: ${empty.length}`);
            console.log(`  Missing secrets: ${missing.length}`);
            
            if (missing.length > 0) {
                console.log('\nMissing required secrets:');
                missing.forEach(r => {
                    console.log(`  - ${r.mapping.name} (${r.mapping.envVar})`);
                });
            }
            
            if (empty.length > 0) {
                console.log('\nEmpty required secrets:');
                empty.forEach(r => {
                    console.log(`  - ${r.mapping.name} (${r.mapping.envVar})`);
                });
            }
            
            const isValid = missing.length === 0 && empty.length === 0;
            
            if (isValid) {
                log('SUCCESS', 'Configuration validation passed');
            } else {
                log('ERROR', 'Configuration validation failed');
                process.exit(1);
            }
            
        } catch (error) {
            log('ERROR', 'Failed to validate configuration', { error: error.message });
            throw error;
        }
    }
}

// Main execution
async function main() {
    if (args.includes('--help') || args.includes('-h') || !command) {
        showUsage();
        return;
    }
    
    // Parse environment and key vault URL from command line
    const envIndex = args.findIndex(arg => arg === '--environment' || arg === '-e');
    if (envIndex >= 0 && args[envIndex + 1]) {
        config.environment = args[envIndex + 1];
    }
    
    const kvIndex = args.findIndex(arg => arg === '--key-vault-url' || arg === '-k');
    if (kvIndex >= 0 && args[kvIndex + 1]) {
        config.keyVaultUrl = args[kvIndex + 1];
    }
    
    const helper = new AzureKeyVaultHelper();
    
    try {
        switch (command) {
            case 'list':
                await helper.listSecrets();
                break;
                
            case 'get':
                if (!args[1]) {
                    log('ERROR', 'Secret name is required for get command');
                    process.exit(1);
                }
                await helper.getSecret(args[1]);
                break;
                
            case 'set':
                if (!args[1] || !args[2]) {
                    log('ERROR', 'Secret name and value are required for set command');
                    process.exit(1);
                }
                await helper.setSecret(args[1], args[2]);
                break;
                
            case 'delete':
                if (!args[1]) {
                    log('ERROR', 'Secret name is required for delete command');
                    process.exit(1);
                }
                await helper.deleteSecret(args[1]);
                break;
                
            case 'export':
                await helper.exportSecrets();
                break;
                
            case 'import':
                if (!args[1]) {
                    log('ERROR', 'File path is required for import command');
                    process.exit(1);
                }
                await helper.importSecrets(args[1]);
                break;
                
            case 'validate':
                await helper.validateConfiguration();
                break;
                
            default:
                log('ERROR', `Unknown command: ${command}`);
                showUsage();
                process.exit(1);
        }
        
    } catch (error) {
        log('ERROR', 'Command failed', { error: error.message });
        process.exit(1);
    }
}

// Run if called directly
if (require.main === module) {
    main().catch(error => {
        console.error('Unhandled error:', error);
        process.exit(1);
    });
}

module.exports = { AzureKeyVaultHelper, SECRET_MAPPINGS };