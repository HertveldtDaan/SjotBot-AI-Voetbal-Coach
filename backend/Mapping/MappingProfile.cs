namespace SportVlaanderen.Backend.Mapping;

public class MappingProfile : Profile
{
    public MappingProfile()
    {
        CreateMap<RegisterCoachRequest, Coach>()
            .ForMember(dest => dest.UserName, opt => opt.MapFrom(src => src.Email))
            .ForMember(dest => dest.Email, opt => opt.MapFrom(src => src.Email))
            .ForMember(dest => dest.Name, opt => opt.MapFrom(src => src.Name != null ? src.Name.Trim() : string.Empty))
            .ForMember(dest => dest.AgeGroupPlayers, opt => opt.MapFrom(src => src.AgeGroupPlayers != null ? src.AgeGroupPlayers.Trim() : string.Empty));

        CreateMap<ChatRequestDto, ChatMessage>()
            .ForMember(dest => dest.CoachId, opt => opt.MapFrom(src => src.CoachId))
            .ForMember(dest => dest.Content, opt => opt.MapFrom(src => src.Question))
            .ForMember(dest => dest.Role, opt => opt.MapFrom(_ => "user"));

        CreateMap<ChatMessage, ChatResponseDto>()
            .ForMember(dest => dest.Reply, opt => opt.MapFrom(src => src.Content));
    }
}
