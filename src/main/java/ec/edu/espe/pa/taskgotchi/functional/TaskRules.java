package ec.edu.espe.pa.taskgotchi.functional;

import ec.edu.espe.pa.taskgotchi.dto.TaskUrgencyResponse;
import ec.edu.espe.pa.taskgotchi.entity.TaskPriority;
import ec.edu.espe.pa.taskgotchi.entity.TaskStatus;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.function.Function;
import java.util.function.Predicate;

/** Predicados y funciones puras sobre misiones, pensados para combinarse entre sí. */
public final class TaskRules {

    public static final Predicate<TaskSnapshot> COMPLETED = task -> task.status() == TaskStatus.COMPLETED;
    public static final Predicate<TaskSnapshot> OPEN = COMPLETED.negate();
    public static final Predicate<TaskSnapshot> HIGH_PRIORITY = task -> task.priority() == TaskPriority.HIGH;

    private static final Duration SOON = Duration.ofDays(2);

    private TaskRules() {
    }

    /** Vence antes de "limit". Las misiones sin fecha nunca cumplen. */
    public static Predicate<TaskSnapshot> dueBefore(LocalDateTime limit) {
        return task -> task.dueDate() != null && task.dueDate().isBefore(limit);
    }

    /** Composición de predicados: abierta Y (prioridad alta O vence en menos de dos días). */
    public static Predicate<TaskSnapshot> needsAttention(LocalDateTime now) {
        return OPEN.and(HIGH_PRIORITY.or(dueBefore(now.plus(SOON))));
    }

    /** Puntaje de urgencia. La hora entra como parámetro para que la función siga siendo pura. */
    public static Function<TaskSnapshot, TaskUrgencyResponse> urgencyAt(LocalDateTime now) {
        return task -> {
            int priority = switch (task.priority()) {
                case LOW -> 10;
                case MEDIUM -> 20;
                case HIGH -> 40;
            };
            int deadline = dueBefore(now).test(task) ? 50 : dueBefore(now.plus(SOON)).test(task) ? 30 : 0;
            return new TaskUrgencyResponse(task.id(), task.title(), priority + deadline);
        };
    }
}
