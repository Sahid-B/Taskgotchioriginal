package ec.edu.espe.pa.taskgotchi.mapper;

import ec.edu.espe.pa.taskgotchi.dto.UserResponse;
import ec.edu.espe.pa.taskgotchi.dto.AvatarDto;
import ec.edu.espe.pa.taskgotchi.entity.User;
import ec.edu.espe.pa.taskgotchi.repository.UserItemRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
@RequiredArgsConstructor
public class UserMapper {

    private final UserItemRepository userItemRepository;

    public UserResponse toResponse(User user) {
        if (user == null) return null;
        AvatarDto defaults = AvatarDto.defaults();
        return new UserResponse(
                user.getId(),
                user.getUsername(),
                user.getEmail(),
                user.getCreatedAt(),
                new AvatarDto(
                        user.getAvatarGender() == null ? defaults.gender() : user.getAvatarGender(),
                        user.getShirtColor() == null ? defaults.shirtColor() : user.getShirtColor(),
                        user.getPantsColor() == null ? defaults.pantsColor() : user.getPantsColor(),
                        user.getHairColor() == null ? defaults.hairColor() : user.getHairColor()),
                user.getTaskcoins() == null ? 0 : user.getTaskcoins(),
                user.getId() == null ? List.of() : userItemRepository.findByUserIdAndEquippedTrue(user.getId()).stream()
                        .map(owned -> owned.getItem().name())
                        .sorted()
                        .toList()
        );
    }
}
