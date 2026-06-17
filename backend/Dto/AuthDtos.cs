namespace SportVlaanderen.Backend.Dto;

public record RegisterCoachRequest(
    string Name,
    string AgeGroupPlayers,
    string Email,
    string Password);

public record LoginRequest(
    string Email,
    string Password);

public record CoachProfileResponse(
    string Id,
    string? Email,
    string Name,
    string AgeGroupPlayers,
    bool IsAdmin);