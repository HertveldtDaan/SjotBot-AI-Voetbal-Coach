namespace SportVlaanderen.Backend.Services;

public interface ICoachService
{
    Task<CoachRegistrationResult> RegisterCoachAsync(RegisterCoachRequest request);
    Task<CoachRegistrationResult> LoginCoachAsync(LoginRequest request);
    Task<CoachRegistrationResult> UpdateAgeGroupAsync(string coachId, UpdateAgeGroupDto request);
    Task<CoachRegistrationResult> UpdateProfileAsync(string coachId, UpdateProfileDto request);
    Task<bool> DeleteCoachAsync(string coachId);
    Task<IReadOnlyList<ChatMessage>> GetCoachHistoryAsync(string coachId);
    Task<IReadOnlyList<ChatSession>> GetCoachSessionsAsync(string coachId);
    Task<IReadOnlyList<ChatMessage>> GetChatSessionMessagesAsync(int sessionId, string coachId);
    Task<ChatSessionDto?> CreateChatSessionAsync(string coachId);
}

public class CoachService(
    ICoachRepository _repository,
    IChatRepository _chatRepository,
    UserManager<Coach> _userManager,
    IMapper _mapper,
    IValidator<RegisterCoachRequest> _registerValidator,
    IValidator<LoginRequest> _loginValidator,
    IValidator<UpdateAgeGroupDto> _updateAgeGroupValidator,
    IValidator<UpdateProfileDto> _updateProfileValidator) : ICoachService
{
    private async Task<CoachProfileResponse> BuildProfileAsync(Coach coach)
    {
        var isAdmin = await _userManager.IsInRoleAsync(coach, "Admin");
        return new CoachProfileResponse(
            coach.Id,
            coach.Email,
            coach.Name,
            coach.AgeGroupPlayers,
            isAdmin);
    }

    public async Task<CoachRegistrationResult> RegisterCoachAsync(RegisterCoachRequest request)
    {
        var validation = await _registerValidator.ValidateAsync(request);
        if (!validation.IsValid)
        {
            var errors = validation.Errors
                .GroupBy(error => error.PropertyName)
                .ToDictionary(
                    group => group.Key,
                    group => group.Select(error => error.ErrorMessage).ToArray());
            return CoachRegistrationResult.Failure(errors);
        }

        var coach = _mapper.Map<Coach>(request);
        var result = await _userManager.CreateAsync(coach, request.Password);
        if (!result.Succeeded)
        {
            var passwordError = result.Errors.FirstOrDefault(error => IsPasswordError(error.Code));
            var errors = new Dictionary<string, string[]>();

            if (passwordError != null)
            {
                errors["Password"] = [passwordError.Description];
            }

            foreach (var errorGroup in result.Errors.Where(error => !IsPasswordError(error.Code)).GroupBy(error => error.Code))
            {
                errors[errorGroup.Key] = errorGroup.Select(error => error.Description).ToArray();
            }

            return CoachRegistrationResult.Failure(errors);
        }

        await _userManager.AddToRoleAsync(coach, "Coach");

        var profile = await BuildProfileAsync(coach);
        return CoachRegistrationResult.Success(profile);
    }

    public async Task<CoachRegistrationResult> LoginCoachAsync(LoginRequest request)
    {
        var validation = await _loginValidator.ValidateAsync(request);
        if (!validation.IsValid)
        {
            var errors = validation.Errors
                .GroupBy(error => error.PropertyName)
                .ToDictionary(
                    group => group.Key,
                    group => group.Select(error => error.ErrorMessage).ToArray());
            return CoachRegistrationResult.Failure(errors);
        }

        var coach = await _userManager.FindByEmailAsync(request.Email);
        if (coach == null)
        {
            return CoachRegistrationResult.Failure(new Dictionary<string, string[]>
            {
                { "Credentials", ["Ongeldig e-mailadres of wachtwoord."] }
            });
        }

        var validPassword = await _userManager.CheckPasswordAsync(coach, request.Password);
        if (!validPassword)
        {
            return CoachRegistrationResult.Failure(new Dictionary<string, string[]>
            {
                { "Credentials", ["Ongeldig e-mailadres of wachtwoord."] }
            });
        }

        var hasCoachRole = await _userManager.IsInRoleAsync(coach, "Coach");
        if (!hasCoachRole)
        {
            await _userManager.AddToRoleAsync(coach, "Coach");
        }

        var profile = await BuildProfileAsync(coach);
        return CoachRegistrationResult.Success(profile);
    }

    public async Task<CoachRegistrationResult> UpdateAgeGroupAsync(string coachId, UpdateAgeGroupDto request)
    {
        var validation = await _updateAgeGroupValidator.ValidateAsync(request);
        if (!validation.IsValid)
        {
            var errors = validation.Errors
                .GroupBy(error => error.PropertyName)
                .ToDictionary(
                    group => group.Key,
                    group => group.Select(error => error.ErrorMessage).ToArray());
            return CoachRegistrationResult.Failure(errors);
        }

        var coach = await _userManager.FindByIdAsync(coachId);
        if (coach == null)
        {
            return CoachRegistrationResult.Failure(new Dictionary<string, string[]>
            {
                { "Coach", ["Coach not found."] }
            });
        }

        coach.AgeGroupPlayers = request.AgeGroupPlayers;
        var updateResult = await _userManager.UpdateAsync(coach);
        if (!updateResult.Succeeded)
        {
            var errors = updateResult.Errors
                .GroupBy(error => error.Code)
                .ToDictionary(
                    group => group.Key,
                    group => group.Select(error => error.Description).ToArray());
            return CoachRegistrationResult.Failure(errors);
        }

        var profile = await BuildProfileAsync(coach);
        return CoachRegistrationResult.Success(profile);
    }

    public async Task<CoachRegistrationResult> UpdateProfileAsync(string coachId, UpdateProfileDto request)
    {
        var validation = await _updateProfileValidator.ValidateAsync(request);
        if (!validation.IsValid)
        {
            var errors = validation.Errors
                .GroupBy(error => error.PropertyName)
                .ToDictionary(
                    group => group.Key,
                    group => group.Select(error => error.ErrorMessage).ToArray());
            return CoachRegistrationResult.Failure(errors);
        }

        var coach = await _userManager.FindByIdAsync(coachId);
        if (coach == null)
        {
            return CoachRegistrationResult.Failure(new Dictionary<string, string[]>
            {
                { "Coach", ["Coach not found."] }
            });
        }

        coach.Name = request.Name;
        coach.AgeGroupPlayers = request.AgeGroupPlayers;
        var updateResult = await _userManager.UpdateAsync(coach);
        if (!updateResult.Succeeded)
        {
            var errors = updateResult.Errors
                .GroupBy(error => error.Code)
                .ToDictionary(
                    group => group.Key,
                    group => group.Select(error => error.Description).ToArray());
            return CoachRegistrationResult.Failure(errors);
        }

        var profile = await BuildProfileAsync(coach);
        return CoachRegistrationResult.Success(profile);
    }

    public async Task<bool> DeleteCoachAsync(string coachId)
    {
        var coach = await _userManager.FindByIdAsync(coachId);
        if (coach == null) return false;

        // Eerst de interactielogs verwijderen (VUB onderzoek)
        await _chatRepository.DeleteLogsByCoachIdAsync(coachId);

        var result = await _userManager.DeleteAsync(coach);
        return result.Succeeded;
    }

    public async Task<IReadOnlyList<ChatMessage>> GetCoachHistoryAsync(string coachId)
    {
        var coach = await _repository.GetCoachWithHistoryAsync(coachId);
        if (coach == null)
        {
            return [];
        }

        return coach.ChatMessages
            .OrderBy(message => message.Timestamp)
            .ToList();
    }

    public async Task<IReadOnlyList<ChatSession>> GetCoachSessionsAsync(string coachId)
    {
        return await _repository.GetSessionsByCoachAsync(coachId);
    }

    public async Task<IReadOnlyList<ChatMessage>> GetChatSessionMessagesAsync(int sessionId, string coachId)
    {
        var session = await _chatRepository.GetSessionWithMessagesAsync(sessionId, coachId);
        if (session == null)
        {
            return [];
        }

        if (session.Messages.Count == 0)
        {
            var coach = await _chatRepository.GetCoachWithHistoryAsync(coachId);
            if (coach != null)
            {
                await _chatRepository.AddMessageAsync(new ChatMessage
                {
                    CoachId = coach.Id,
                    SessionId = session.Id,
                    Role = "bot",
                    Content = $"Hallo {coach.Name}, kan ik je vandaag helpen reflecteren over je trainingen met de {coach.AgeGroupPlayers}?"
                });

                session = await _chatRepository.GetSessionWithMessagesAsync(sessionId, coachId) ?? session;
            }
        }

        return session.Messages
            .OrderBy(message => message.Timestamp)
            .ToList();
    }

    private static bool IsPasswordError(string code)
    {
        return code is nameof(IdentityErrorDescriber.PasswordTooShort)
            or nameof(IdentityErrorDescriber.PasswordRequiresNonAlphanumeric)
            or nameof(IdentityErrorDescriber.PasswordRequiresDigit)
            or nameof(IdentityErrorDescriber.PasswordRequiresLower)
            or nameof(IdentityErrorDescriber.PasswordRequiresUpper)
            or nameof(IdentityErrorDescriber.PasswordRequiresUniqueChars);
    }

    public async Task<ChatSessionDto?> CreateChatSessionAsync(string coachId)
    {
        var coach = await _chatRepository.GetCoachWithHistoryAsync(coachId);
        if (coach == null)
        {
            return null;
        }

        var dutch = new System.Globalization.CultureInfo("nl-BE");
        var title = $"Reflectie · {DateTime.UtcNow.ToString("d MMMM", dutch)}";
        var session = new ChatSession { CoachId = coachId, Title = title };
        var created = await _chatRepository.CreateSessionAsync(session);

        await _chatRepository.AddMessageAsync(new ChatMessage
        {
            CoachId = coach.Id,
            SessionId = created.Id,
            Role = "bot",
            Content = $"Hallo {coach.Name}, kan ik je vandaag helpen reflecteren over je trainingen met de {coach.AgeGroupPlayers}?"
        });

        return new ChatSessionDto(created.Id, created.Title, created.CreatedAt);
    }
}
