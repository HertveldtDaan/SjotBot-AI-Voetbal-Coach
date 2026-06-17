namespace SportVlaanderen.Backend.Validators;

public class UpdateAgeGroupDtoValidator : AbstractValidator<UpdateAgeGroupDto>
{
    public UpdateAgeGroupDtoValidator()
    {
        RuleFor(request => request.AgeGroupPlayers)
            .NotEmpty();
    }
}
