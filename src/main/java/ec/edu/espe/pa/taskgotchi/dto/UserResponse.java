package ec.edu.espe.pa.taskgotchi.dto;

import java.time.LocalDateTime;
import java.util.List;

public record UserResponse(
        Long id,
        String username,
        String email,
        LocalDateTime createdAt,
        AvatarDto avatar,
        int taskcoins,
        List<String> equippedItems
) {}
