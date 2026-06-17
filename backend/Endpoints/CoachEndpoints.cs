namespace SportVlaanderen.Backend.Endpoints;

public static class CoachEndpoints
{
    public static void MapCoachEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/coach");

        group.MapPost("/register", async (RegisterCoachRequest request, ICoachService coachService) =>
        {
            var result = await coachService.RegisterCoachAsync(request);
            if (!result.Succeeded || result.Coach == null)
                return Results.BadRequest(result);
            return Results.Created($"/api/coach/{result.Coach.Id}", result);
        });

        group.MapPost("/login", async (LoginRequest request, ICoachService coachService, UserManager<Coach> userManager, SignInManager<Coach> signInManager) =>
        {
            var result = await coachService.LoginCoachAsync(request);
            if (!result.Succeeded || result.Coach == null)
                return Results.BadRequest(result);

            var coach = await userManager.FindByIdAsync(result.Coach.Id);
            if (coach == null)
                return Results.Unauthorized();

            var principal = await signInManager.CreateUserPrincipalAsync(coach);
            return TypedResults.SignIn(principal, authenticationScheme: BearerTokenDefaults.AuthenticationScheme);
        });

        group.MapGet("/me", async (ClaimsPrincipal user, UserManager<Coach> userManager) =>
        {
            var coachId = user.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrWhiteSpace(coachId))
                return Results.Unauthorized();

            var coach = await userManager.FindByIdAsync(coachId);
            if (coach == null)
                return Results.NotFound("Coach niet gevonden.");

            var isAdmin = await userManager.IsInRoleAsync(coach, "Admin");
            var profile = new CoachProfileResponse(
                coach.Id,
                coach.Email,
                coach.Name,
                coach.AgeGroupPlayers,
                isAdmin);
            return Results.Ok(profile);
        }).RequireAuthorization("Coach");

        group.MapPut("/agegroup", async (UpdateAgeGroupDto request, ClaimsPrincipal user, ICoachService coachService) =>
        {
            var coachId = user.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrWhiteSpace(coachId))
                return Results.Unauthorized();

            var result = await coachService.UpdateAgeGroupAsync(coachId, request);
            if (!result.Succeeded || result.Coach == null)
                return Results.BadRequest(result);

            return Results.Ok(result);
        }).RequireAuthorization("Coach");

        group.MapPut("/profile", async (UpdateProfileDto request, ClaimsPrincipal user, ICoachService coachService) =>
        {
            var coachId = user.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrWhiteSpace(coachId))
                return Results.Unauthorized();

            var result = await coachService.UpdateProfileAsync(coachId, request);
            if (!result.Succeeded || result.Coach == null)
                return Results.BadRequest(result);

            return Results.Ok(result);
        }).RequireAuthorization("Coach");

        group.MapDelete("/profile", async (ClaimsPrincipal user, ICoachService coachService) =>
        {
            var coachId = user.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrWhiteSpace(coachId))
                return Results.Unauthorized();

            var success = await coachService.DeleteCoachAsync(coachId);
            return success ? Results.NoContent() : Results.NotFound("Coach niet gevonden.");
        }).RequireAuthorization("Coach");

        group.MapGet("/{id}/history", async (string id, ICoachService coachService) =>
        {
            var history = await coachService.GetCoachHistoryAsync(id);
            if (history.Count == 0) return Results.NotFound("Coach niet gevonden.");
            return Results.Ok(history);
        });

        group.MapGet("/{id}/sessions", async (string id, ICoachService coachService) =>
        {
            var sessions = await coachService.GetCoachSessionsAsync(id);
            return Results.Ok(sessions.Select(s => new ChatSessionDto(s.Id, s.Title, s.CreatedAt, s.IsPinned)));
        });
    }
}
