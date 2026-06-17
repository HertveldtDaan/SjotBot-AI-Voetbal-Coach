namespace SportVlaanderen.Backend.Extensions;

public static class RateLimiterExtensions
{
    public static IServiceCollection AddAppRateLimiter(this IServiceCollection services, IConfiguration configuration)
    {
        var authLimit  = configuration.GetValue<int>("RateLimit:AuthenticatedPermitLimit", 20);
        var guestLimit = configuration.GetValue<int>("RateLimit:GuestPermitLimit", 10);
        var windowSecs = configuration.GetValue<int>("RateLimit:WindowSeconds", 60);

        services.AddRateLimiter(options =>
        {
            options.AddPolicy("AuthenticatedUser", context =>
                RateLimitPartition.GetFixedWindowLimiter(
                    partitionKey: context.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? "anonymous",
                    factory: _ => new FixedWindowRateLimiterOptions
                    {
                        AutoReplenishment = true,
                        PermitLimit = authLimit,
                        Window = TimeSpan.FromSeconds(windowSecs),
                    }));

            options.AddPolicy("GuestUser", context =>
                RateLimitPartition.GetFixedWindowLimiter(
                    partitionKey: context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                    factory: _ => new FixedWindowRateLimiterOptions
                    {
                        AutoReplenishment = true,
                        PermitLimit = guestLimit,
                        Window = TimeSpan.FromSeconds(windowSecs),
                    }));

            options.OnRejected = async (context, token) =>
            {
                context.HttpContext.Response.StatusCode = StatusCodes.Status429TooManyRequests;
                await context.HttpContext.Response.WriteAsync(
                    "Te veel verzoeken. Probeer het later opnieuw.", token);
            };
        });

        return services;
    }
}
