namespace SportVlaanderen.Backend.Services;

public interface IDatabaseInitializer
{
    Task InitializeAsync();
}

public class DatabaseInitializer(
    IServiceProvider serviceProvider,
    IConfiguration configuration,
    ILogger<DatabaseInitializer> logger) : IDatabaseInitializer
{
    public async Task InitializeAsync()
    {
        using var scope = serviceProvider.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var roleManager = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole>>();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<Coach>>();

        await MigrateDatabaseAsync(db);
        await SeedRolesAsync(roleManager);
        await SeedAdminUserAsync(userManager);
    }

    private async Task MigrateDatabaseAsync(AppDbContext db)
    {
        var retryCount = 0;
        var maxRetries = 15;
        var delay = TimeSpan.FromSeconds(5);

        while (retryCount < maxRetries)
        {
            try
            {
                logger.LogInformation("Attempting database migration (Attempt {RetryCount}/{MaxRetries})...", retryCount + 1, maxRetries);
                await db.Database.MigrateAsync();
                logger.LogInformation("Database migration successful.");
                break;
            }
            catch (Exception ex)
            {
                retryCount++;
                logger.LogWarning(ex, "Database migration attempt {RetryCount} failed. Retrying in {Delay}...", retryCount, delay);
                if (retryCount >= maxRetries)
                {
                    logger.LogCritical(ex, "Database migration failed after {MaxRetries} attempts.", maxRetries);
                    throw;
                }
                await Task.Delay(delay);
            }
        }
    }

    private async Task SeedRolesAsync(RoleManager<IdentityRole> roleManager)
    {
        string[] roles = ["Coach", "Admin"];
        foreach (var role in roles)
        {
            if (!await roleManager.RoleExistsAsync(role))
            {
                await roleManager.CreateAsync(new IdentityRole(role));
                logger.LogInformation("Created role: {Role}", role);
            }
        }
    }

    private async Task SeedAdminUserAsync(UserManager<Coach> userManager)
    {
        var adminEmail = ResolveConfigValue(configuration["Admin:Email"]);
        var adminPassword = ResolveConfigValue(configuration["Admin:Password"]);

        if (string.IsNullOrWhiteSpace(adminEmail) || string.IsNullOrWhiteSpace(adminPassword))
        {
            logger.LogWarning("Admin email or password not configured. Skipping admin seeding.");
            return;
        }

        var existingAdmin = await userManager.FindByEmailAsync(adminEmail);
        if (existingAdmin == null)
        {
            var adminCoach = new Coach
            {
                UserName = adminEmail,
                Email = adminEmail,
                Name = "Admin",
                AgeGroupPlayers = "Admin"
            };

            var result = await userManager.CreateAsync(adminCoach, adminPassword);
            if (result.Succeeded)
            {
                await userManager.AddToRoleAsync(adminCoach, "Admin");
                logger.LogInformation("Seeded admin user: {Email}", adminEmail);
            }
            else
            {
                logger.LogError("Failed to seed admin user: {Errors}", string.Join(", ", result.Errors.Select(e => e.Description)));
            }
        }
        else
        {
            if (!await userManager.IsInRoleAsync(existingAdmin, "Admin"))
            {
                await userManager.AddToRoleAsync(existingAdmin, "Admin");
                logger.LogInformation("Added Admin role to existing user: {Email}", adminEmail);
            }
        }
    }

    private static string? ResolveConfigValue(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return value;
        return Regex.Replace(value, @"\${([^}]+)}", match =>
        {
            var envKey = match.Groups[1].Value;
            return Environment.GetEnvironmentVariable(envKey) ?? match.Value;
        });
    }
}
