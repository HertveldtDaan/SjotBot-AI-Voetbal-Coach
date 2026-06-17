// =============================================================================
// main.bicep — Gecorrigeerde versie (Quota Fix + Syntax Fix)
// =============================================================================

param location string = 'spaincentral'
param projectName string = 'voetbal-coach'
param ghUserName string = 'marginetvince'
param ghRepoName string = 'ai-voetbal-coach-team-1'

@secure()
param ghToken string

@secure()
param groqApiKey string

@secure()
param adminEmail string

@secure()
param adminPassword string

@secure()
param dbUser string

@secure()
param dbPassword string

// Helper om image namen altijd lowercase te maken (Docker requirement)
var imageRepoPath = toLower('${ghUserName}/${ghRepoName}')

// --- 1. AI FOUNDRY (Azure OpenAI) ---
resource aiAccount 'Microsoft.CognitiveServices/accounts@2023-05-01' = {
  name: '${projectName}-ai-${uniqueString(subscription().subscriptionId, resourceGroup().id, 'v3')}'
  location: location
  kind: 'OpenAI'
  sku: { name: 'S0' }
  properties: {
    customSubDomainName: '${projectName}-${uniqueString(subscription().subscriptionId, resourceGroup().id, 'v3')}'
    publicNetworkAccess: 'Enabled'
  }
}

// GPT-4.1-mini — Capaciteit verlaagd naar 8 om Quota errors te voorkomen
resource chatDeployment 'Microsoft.CognitiveServices/accounts/deployments@2023-05-01' = {
  parent: aiAccount
  name: 'gpt-4.1-mini'
  sku: {
    name: 'GlobalStandard'
    capacity: 8 // Verlaagd van 50 naar 8
  }
  properties: {
    model: {
      format: 'OpenAI'
      name: 'gpt-4.1-mini'
      version: '2025-04-14'
    }
  }
}

// Embeddings model — STRIKT SEQUENTIEEL
resource embedDeployment 'Microsoft.CognitiveServices/accounts/deployments@2023-05-01' = {
  parent: aiAccount
  name: 'text-embedding-3-small'
  sku: {
    name: 'GlobalStandard'
    capacity: 8 // Verlaagd van 50 naar 8
  }
  properties: {
    model: {
      format: 'OpenAI'
      name: 'text-embedding-3-small'
      version: '1'
    }
  }
  dependsOn: [
    chatDeployment
  ]
}

// --- 2. MANAGED POSTGRESQL (AS A SERVICE) ---
resource postgresServer 'Microsoft.DBforPostgreSQL/flexibleServers@2023-03-01-preview' = {
  name: '${projectName}-db-${uniqueString(resourceGroup().id)}'
  location: location
  sku: {
    name: 'Standard_B1ms'
    tier: 'Burstable'
  }
  properties: {
    administratorLogin: dbUser
    administratorLoginPassword: dbPassword
    version: '16'
    storage: {
      storageSizeGB: 32
    }
    backup: {
      backupRetentionDays: 7
      geoRedundantBackup: 'Disabled'
    }
    highAvailability: {
      mode: 'Disabled'
    }
  }
}

// Enable pgvector extension
resource postgresConfig 'Microsoft.DBforPostgreSQL/flexibleServers/configurations@2023-03-01-preview' = {
  parent: postgresServer
  name: 'azure.extensions'
  properties: {
    value: 'VECTOR'
    source: 'user-override'
  }
}

// Allow Azure Services to connect (Firewall Rule)
resource postgresFirewall 'Microsoft.DBforPostgreSQL/flexibleServers/firewallRules@2023-03-01-preview' = {
  parent: postgresServer
  name: 'AllowAllAzureInternal'
  properties: {
    startIpAddress: '0.0.0.0'
    endIpAddress: '0.0.0.0'
  }
}

resource postgresDb 'Microsoft.DBforPostgreSQL/flexibleServers/databases@2023-03-01-preview' = {
  parent: postgresServer
  name: 'vts_db'
}

// --- 3. STORAGE & ENVIRONMENT ---
resource storageAccount 'Microsoft.Storage/storageAccounts@2023-01-01' = {
  name: 'st${uniqueString(resourceGroup().id)}'
  location: location
  sku: { name: 'Standard_LRS' }
  kind: 'StorageV2'
}

resource fileService 'Microsoft.Storage/storageAccounts/fileServices@2023-01-01' = {
  parent: storageAccount
  name: 'default'
}

resource courseShare 'Microsoft.Storage/storageAccounts/fileServices/shares@2023-01-01' = {
  parent: fileService
  name: 'course-material'
}

resource env 'Microsoft.App/managedEnvironments@2024-03-01' = {
  name: '${projectName}-env'
  location: location
  properties: {
    workloadProfiles: [{ name: 'Consumption', workloadProfileType: 'Consumption' }]
  }
}

resource envStorage 'Microsoft.App/managedEnvironments/storages@2024-03-01' = {
  parent: env
  name: 'app-storage'
  properties: {
    azureFile: {
      accountName: storageAccount.name
      accountKey: storageAccount.listKeys().keys[0].value
      shareName: courseShare.name
      accessMode: 'ReadWrite'
    }
  }
}

// --- 4. CONTAINERS ---

// AI-SERVICE
resource aiServiceApp 'Microsoft.App/containerApps@2024-03-01' = {
  name: 'ai-service'
  location: location
  properties: {
    managedEnvironmentId: env.id
    configuration: {
      activeRevisionsMode: 'Single'
      registries: [{ server: 'ghcr.io', username: ghUserName, passwordSecretRef: 'gh-token' }]
      secrets: [
        { name: 'gh-token', value: ghToken }
        { name: 'azure-key', value: aiAccount.listKeys().key1 }
        { name: 'groq-key', value: groqApiKey }
      ]
      ingress: { external: false, targetPort: 8000 }
    }
    template: {
      containers: [
        {
          name: 'ai-service'
          image: 'ghcr.io/${imageRepoPath}/ai-service:latest'
          env: [
            { name: 'DATABASE_URL', value: 'postgresql://${dbUser}:${dbPassword}@${postgresServer.properties.fullyQualifiedDomainName}:5432/vts_db?sslmode=require' }
            { name: 'AZURE_OPENAI_KEY', secretRef: 'azure-key' }
            { name: 'AZURE_OPENAI_ENDPOINT', value: 'https://${aiAccount.properties.customSubDomainName}.openai.azure.com/' }
            { name: 'GROQ_API_KEY', secretRef: 'groq-key' }
            { name: 'AZURE_EMBEDDING_DEPLOYMENT', value: 'text-embedding-3-small' }
            { name: 'CHAT_MODEL', value: 'gpt-4.1-mini' }
            { name: 'COURSE_MATERIAL_PATH', value: '/app/data/course-material' }
          ]
          resources: {
            cpu: json('0.5')
            memory: '1.0Gi'
          }
          volumeMounts: [{ volumeName: 'course-volume', mountPath: '/app/data/course-material' }]
        }
      ]
      scale: {
        minReplicas: 1
        maxReplicas: 1
      }
      volumes: [{ name: 'course-volume', storageName: 'app-storage', storageType: 'AzureFile' }]
    }
  }
  dependsOn: [ envStorage, embedDeployment, postgresDb ]
}

// BACKEND
resource backendApp 'Microsoft.App/containerApps@2024-03-01' = {
  name: 'backend'
  location: location
  properties: {
    managedEnvironmentId: env.id
    configuration: {
      activeRevisionsMode: 'Single'
      registries: [{ server: 'ghcr.io', username: ghUserName, passwordSecretRef: 'gh-token' }]
      secrets: [{ name: 'gh-token', value: ghToken }, { name: 'admin-password', value: adminPassword }]
      ingress: { 
        external: true 
        targetPort: 8080
        transport: 'auto'
        stickySessions: {
          affinity: 'sticky'
        }
      }
    }
    template: {
      containers: [
        {
          name: 'backend'
          image: 'ghcr.io/${imageRepoPath}/backend:latest'
          env: [
            { name: 'ConnectionStrings__PostgresDb', value: 'Host=${postgresServer.properties.fullyQualifiedDomainName};Port=5432;Database=vts_db;Username=${dbUser};Password=${dbPassword};SslMode=Require' }
            { name: 'AiService__BaseUrl', value: 'http://ai-service' }
            { name: 'ADMIN_EMAIL', value: adminEmail }
            { name: 'ADMIN_PASSWORD', secretRef: 'admin-password' }
            { name: 'COURSE_MATERIAL_PATH', value: '/app/data/course-material' }
            { name: 'ASPNETCORE_ENVIRONMENT', value: 'Development' }
            { name: 'ASPNETCORE_HTTP_PORTS', value: '8080' }
            { name: 'Cors__AllowedOrigins__0', value: '*' }
          ]
          resources: {
            cpu: json('0.5')
            memory: '1.0Gi'
          }
          volumeMounts: [{ volumeName: 'course-volume', mountPath: '/app/data/course-material' }]
        }
      ]
      scale: {
        minReplicas: 1
        maxReplicas: 1
      }
      volumes: [{ name: 'course-volume', storageName: 'app-storage', storageType: 'AzureFile' }]
    }
  }
  dependsOn: [ envStorage, postgresDb, aiServiceApp ]
}

// FRONTEND
resource frontendApp 'Microsoft.App/containerApps@2024-03-01' = {
  name: 'frontend'
  location: location
  properties: {
    managedEnvironmentId: env.id
    configuration: {
      activeRevisionsMode: 'Single'
      registries: [{ server: 'ghcr.io', username: ghUserName, passwordSecretRef: 'gh-token' }]
      secrets: [{ name: 'gh-token', value: ghToken }]
      ingress: { external: true, targetPort: 80 }
    }
    template: {
      containers: [
        {
          name: 'frontend'
          image: 'ghcr.io/${imageRepoPath}/frontend:latest'
          resources: {
            cpu: json('0.25')
            memory: '0.5Gi'
          }
        }
      ]
    }
  }
  dependsOn: [ backendApp ]
}

output frontendUrl string = frontendApp.properties.configuration.ingress.fqdn
output backendUrl string = backendApp.properties.configuration.ingress.fqdn
output storageAccountName string = storageAccount.name
