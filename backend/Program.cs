LoadDotEnv();

var builder = WebApplication.CreateBuilder(args);

// 1. Database & Context
var connectionString = ResolveConfigValue(builder.Configuration.GetConnectionString("PostgresDb"));
if (string.IsNullOrWhiteSpace(connectionString)) throw new InvalidOperationException("Missing connection string 'PostgresDb'.");

var connBuilder = new Npgsql.NpgsqlConnectionStringBuilder(connectionString.Trim('"', '\''));
if (!builder.Environment.IsDevelopment() && connBuilder.SslMode != Npgsql.SslMode.Disable) 
{
    connBuilder.SslMode = Npgsql.SslMode.Require;
}

builder.Services.AddDbContext<AppDbContext>(options => options.UseNpgsql(connBuilder.ConnectionString));

// 2. Identity
builder.Services.AddIdentityCore<Coach>(options => options.User.RequireUniqueEmail = true)
    .AddRoles<IdentityRole>()
    .AddEntityFrameworkStores<AppDbContext>()
    .AddSignInManager();

// 3. Services & Infrastructure
builder.Services.AddAutoMapper(typeof(MappingProfile));
builder.Services.AddValidatorsFromAssemblyContaining<RegisterCoachRequestValidator>();
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
builder.Services.AddProblemDetails();
builder.Services.AddSignalR();

var aiServiceUrl = ResolveConfigValue(builder.Configuration["AiService:BaseUrl"]) ?? "http://ai-service:8000";
builder.Services.AddHttpClient("AiService", client =>
{
    client.BaseAddress = new Uri(aiServiceUrl.TrimEnd('/') + "/");
    client.Timeout = TimeSpan.FromMinutes(5);
});

builder.Services.AddHttpClient<IChatService, ChatService>(client =>
{
    client.BaseAddress = new Uri(aiServiceUrl.TrimEnd('/') + "/");
    client.Timeout = TimeSpan.FromMinutes(5);
});

builder.Services.AddScoped<ICoachService, CoachService>();
builder.Services.AddScoped<ICoachRepository, CoachRepository>();
builder.Services.AddScoped<IChatRepository, ChatRepository>();
builder.Services.AddScoped<IAdminService, AdminService>();
builder.Services.AddScoped<IAdminRepository, AdminRepository>();
builder.Services.AddScoped<IModerationService, ModerationService>();
builder.Services.AddScoped<IDocumentExtractorService, DocumentExtractorService>();
builder.Services.AddScoped<IDocumentService, DocumentService>();
builder.Services.AddScoped<IDatabaseInitializer, DatabaseInitializer>();

// 4. Rate Limiting
builder.Services.AddAppRateLimiter(builder.Configuration);

// 5. Security
builder.Services.AddAuthentication(BearerTokenDefaults.AuthenticationScheme)
    .AddBearerToken(options =>
    {
        options.BearerTokenExpiration = TimeSpan.FromMinutes(60);
        options.RefreshTokenExpiration = TimeSpan.FromDays(7);
    });

builder.Services.AddAuthorization(options =>
{
    options.AddPolicy("Coach", policy => policy.RequireRole("Coach", "Admin"));
    options.AddPolicy("Admin", policy => policy.RequireRole("Admin"));
});

builder.Services.AddCors(options =>
{
    options.AddPolicy("Frontend", policy =>
    {
        var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];
        if (allowedOrigins.Length > 0 && allowedOrigins[0] != "*")
            policy.WithOrigins(allowedOrigins).AllowAnyHeader().AllowAnyMethod().AllowCredentials();
        else
            policy.SetIsOriginAllowed(_ => true).AllowAnyHeader().AllowAnyMethod().AllowCredentials();
    });
});

var app = builder.Build();

// 6. Pipeline
app.UseExceptionHandler();
app.UseCors("Frontend");
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

// 7. Endpoints
app.MapHub<ModerationHub>("/hubs/moderation");
app.MapCoachEndpoints();
app.MapChatEndpoints();
app.MapAdminEndpoints();

// 8. Initialization
await app.StartAsync();

using (var scope = app.Services.CreateScope())
{
    var initializer = scope.ServiceProvider.GetRequiredService<IDatabaseInitializer>();
    await initializer.InitializeAsync();
}

await app.WaitForShutdownAsync();

#region Helper Methods
static void LoadDotEnv()
{
    var current = Directory.GetCurrentDirectory();
    string? envPath = null;
    for (var i = 0; i < 5; i++)
    {
        var candidate = Path.Combine(current, ".env");
        if (File.Exists(candidate)) { envPath = candidate; break; }
        var parent = Directory.GetParent(current);
        if (parent == null) break;
        current = parent.FullName;
    }
    if (envPath == null) return;

    foreach (var line in File.ReadAllLines(envPath))
    {
        var trimmed = line.Trim();
        if (string.IsNullOrWhiteSpace(trimmed) || trimmed.StartsWith('#')) continue;
        var parts = trimmed.Split('=', 2);
        if (parts.Length != 2) continue;
        var key = parts[0].Trim();
        var value = parts[1].Trim().Trim('"');
        if (!string.IsNullOrWhiteSpace(key) && Environment.GetEnvironmentVariable(key) == null)
            Environment.SetEnvironmentVariable(key, value);
    }
}

static string? ResolveConfigValue(string? value)
{
    if (string.IsNullOrWhiteSpace(value)) return value;
    return Regex.Replace(value, @"\${([^}]+)}", match =>
    {
        var envKey = match.Groups[1].Value;
        return Environment.GetEnvironmentVariable(envKey) ?? match.Value;
    });
}
#endregion

public partial class Program { }
