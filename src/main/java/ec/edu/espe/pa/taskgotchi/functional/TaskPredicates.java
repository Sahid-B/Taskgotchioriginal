package ec.edu.espe.pa.taskgotchi.functional;

import ec.edu.espe.pa.taskgotchi.entity.Task;
import ec.edu.espe.pa.taskgotchi.entity.TaskPriority;
import ec.edu.espe.pa.taskgotchi.entity.TaskStatus;

import java.time.LocalDateTime;
import java.util.function.Predicate;

/**
 * Predicados reutilizables sobre tareas. Permiten componer reglas de filtrado
 * de forma declarativa (and / or / negate) en lugar de cadenas de if.
 */
public final class TaskPredicates {

    private TaskPredicates() {
    }

    public static final Predicate<Task> IS_ACTIVE = task -> Boolean.TRUE.equals(task.getActive());

    public static final Predicate<Task> IS_COMPLETED = task -> task.getStatus() == TaskStatus.COMPLETED;

    public static final Predicate<Task> IS_PENDING = task -> task.getStatus() == TaskStatus.PENDING;

    public static final Predicate<Task> HAS_COMPLETION_DATE = task -> task.getCompletedAt() != null;

    public static final Predicate<Task> HAS_BOSS = task -> task.getBoss() != null;

    /** Composicion: completada y con fecha de completado valida (usada en estadisticas). */
    public static final Predicate<Task> COUNTS_FOR_STATS = IS_COMPLETED.and(HAS_COMPLETION_DATE);

    /** Negacion reutilizable. */
    public static final Predicate<Task> IS_NOT_COMPLETED = IS_COMPLETED.negate();

    public static Predicate<Task> hasPriority(TaskPriority priority) {
        return task -> task.getPriority() == priority;
    }

    public static Predicate<Task> dueBefore(LocalDateTime limit) {
        return task -> task.getDueDate() != null && task.getDueDate().isBefore(limit);
    }

    /** Vencida: no completada y con fecha limite ya pasada. */
    public static Predicate<Task> isOverdueAt(LocalDateTime moment) {
        return IS_NOT_COMPLETED.and(dueBefore(moment));
    }

    /** Urgente: activa y (alta prioridad o ya vencida). */
    public static Predicate<Task> isUrgentAt(LocalDateTime moment) {
        return IS_ACTIVE.and(hasPriority(TaskPriority.HIGH).or(isOverdueAt(moment)));
    }
}
