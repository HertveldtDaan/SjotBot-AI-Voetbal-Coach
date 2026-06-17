namespace SportVlaanderen.Backend.Validators;

public class ChatRequestDtoValidator : AbstractValidator<ChatRequestDto>
{
    public ChatRequestDtoValidator()
    {
        RuleFor(request => request.CoachId)
            .NotEmpty();

        RuleFor(request => request.Question)
            .NotEmpty();
    }
}
