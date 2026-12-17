package ec.edu.espe.pa.taskgotchi.functional;

import ec.edu.espe.pa.taskgotchi.entity.Task;
import ec.edu.espe.pa.taskgotchi.entity.TaskDifficulty;
import ec.edu.espe.pa.taskgotchi.entity.TaskPriority;
import ec.edu.espe.pa.taskgotchi.entity.TaskStatus;

import java.time.LocalDateTime;

/**
 * Copia inmutable de una misión. Las entidades JPA son mutables y están atadas a su
 * sesión de Hibernate, así que no se deben usar desde varios hilos; este record sí
 * (lo necesita parallelStream en {@link ProductivityAnalyzer}).
 */
public record TaskSnapshot(
        Long id,
        String title,
        TaskDifficulty difficulty,
        TaskPriority priority,
        TaskStatus status,
        int xpReward,
        LocalDateTime dueDate
) {
    public static TaskSnapshot from(Task task) {
        return new TaskSnapshot(task.getId(), task.getTitle(), task.getDifficulty(), task.getPriority(),
                task.getStatus(), task.getXpReward(), task.getDueDate());
    }
}
