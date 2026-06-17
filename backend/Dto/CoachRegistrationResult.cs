namespace SportVlaanderen.Backend.Dto;

public sealed record CoachRegistrationResult(
    bool Succeeded,
    CoachProfileResponse? Coach,
    IReadOnlyDictionary<string, string[]> Errors)
{
    public static CoachRegistrationResult Success(CoachProfileResponse coach)
    {
        return new CoachRegistrationResult(true, coach, new Dictionary<string, string[]>());
    }

    public static CoachRegistrationResult Failure(IReadOnlyDictionary<string, string[]> errors)
    {
        return new CoachRegistrationResult(false, null, errors);
    }
}