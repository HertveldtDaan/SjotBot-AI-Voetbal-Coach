namespace SportVlaanderen.Backend.Validators;

public class RegisterCoachRequestValidator : AbstractValidator<RegisterCoachRequest>
{
    public RegisterCoachRequestValidator()
    {
        RuleFor(request => request.Name)
            .NotEmpty().WithMessage("Naam is verplicht.");

        RuleFor(request => request.AgeGroupPlayers)
            .NotEmpty().WithMessage("Leeftijdsgroep is verplicht.");

        RuleFor(request => request.Email)
            .NotEmpty().WithMessage("E-mailadres is verplicht.")
            .EmailAddress().WithMessage("Ongeldig e-mailadres.");

        RuleFor(request => request.Password)
            .Cascade(CascadeMode.Stop)
            .NotEmpty().WithMessage("Wachtwoord is verplicht.")
            .MinimumLength(6).WithMessage("Wachtwoord moet minstens 6 tekens lang zijn.");
    }
}
