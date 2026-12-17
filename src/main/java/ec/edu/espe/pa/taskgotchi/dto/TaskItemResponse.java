package ec.edu.espe.pa.taskgotchi.dto;

import ec.edu.espe.pa.taskgotchi.entity.TaskDifficulty;
import ec.edu.espe.pa.taskgotchi.entity.TaskPriority;
import ec.edu.espe.pa.taskgotchi.entity.TaskStatus;

import java.time.LocalDateTime;

/** Vista ligera de una misión para la API reactiva. */
public record TaskItemResponse(
        Long id,
        String code,
        String title,
        TaskStatus status,
        TaskPriority priority,
        TaskDifficulty difficulty,
        LocalDateTime dueDate,
        Integer xpReward,
        Integer coinReward
) {}
