package ec.edu.espe.pa.taskgotchi.service;

import ec.edu.espe.pa.taskgotchi.dto.AvatarDto;
import ec.edu.espe.pa.taskgotchi.entity.Pet;
import ec.edu.espe.pa.taskgotchi.entity.User;
import ec.edu.espe.pa.taskgotchi.repository.PetRepository;
import ec.edu.espe.pa.taskgotchi.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

/** Crea una cuenta nueva con su mascota inicial. Lo usan el registro normal y el acceso con Google o GitHub. */
@Component
@RequiredArgsConstructor
public class AccountProvisioner {

    private final UserRepository userRepository;
    private final PetRepository petRepository;

    @Transactional(propagation = Propagation.MANDATORY)
    public User createWithPet(String username, String email, String passwordHash, AvatarDto avatar) {
        AvatarDto look = avatar == null ? AvatarDto.defaults() : avatar;
        User user = userRepository.save(User.builder()
                .avatarGender(look.gender())
                .shirtColor(look.shirtColor().toLowerCase(Locale.ROOT))
                .pantsColor(look.pantsColor().toLowerCase(Locale.ROOT))
                .hairColor(look.hairColor().toLowerCase(Locale.ROOT))
                .username(username)
                .email(email)
                .passwordHash(passwordHash)
                .taskcoins(0)
                .build());
        petRepository.save(Pet.builder().user(user).name("Gotchi de " + user.getUsername()).build());
        return user;
    }
}
