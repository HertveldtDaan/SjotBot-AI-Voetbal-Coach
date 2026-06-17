using FluentValidation;
using SportVlaanderen.Backend.Dto;

namespace SportVlaanderen.Backend.Validators;

public class UpdateProfileDtoValidator : AbstractValidator<UpdateProfileDto>
{
    public UpdateProfileDtoValidator()
    {
        RuleFor(x => x.Name)
            .NotEmpty().WithMessage("Naam is verplicht.")
            .MaximumLength(100).WithMessage("Naam mag maximaal 100 tekens zijn.");

        RuleFor(x => x.AgeGroupPlayers)
            .NotEmpty().WithMessage("Leeftijdsgroep is verplicht.")
            .Matches(@"^U(5|6|7|8|9|10|11|12|13|14|15|16|17)$")
            .WithMessage("Ongeldige leeftijdsgroep.");
    }
}
