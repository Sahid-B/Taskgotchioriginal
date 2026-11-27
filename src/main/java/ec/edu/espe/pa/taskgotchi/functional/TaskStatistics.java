package ec.edu.espe.pa.taskgotchi.functional;

import ec.edu.espe.pa.taskgotchi.entity.Habit;
import ec.edu.espe.pa.taskgotchi.entity.Task;
import ec.edu.espe.pa.taskgotchi.entity.TaskPriority;

import java.time.DayOfWeek;
import java.util.Arrays;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Estadisticas calculadas con Streams API (filter, map, reduce, sorted, collect
 * y agrupaciones). Sin estado ni efectos colaterales.
 */
public final class TaskStatistics {

    private TaskStatistics() {
    }

    /** Function: tarea -> nombre del dia de la semana en que se completo. */
    public static final Function<Task, String> COMPLETION_DAY =
            task -> task.getCompletedAt().getDayOfWeek().name();

    /**
     * Agrupacion: cuenta tareas completadas por dia de la semana.
     * Todos los dias aparecen (en orden LUNES..DOMINGO), con 0 si no hubo tareas.
     */
    public static Map<String, Integer> countCompletedByDay(List<Task> tasks) {
        Map<String, Integer> counted = tasks.stream()
                .filter(TaskPredicates.COUNTS_FOR_STATS)
                .collect(Collectors.groupingBy(
                        COMPLETION_DAY,
                        Collectors.summingInt(task -> 1)));

        return Arrays.stream(DayOfWeek.values())
                .map(DayOfWeek::name)
                .collect(Collectors.toMap(
                        Function.identity(),
                        day -> counted.getOrDefault(day, 0),
                        (a, b) -> a,
                        LinkedHashMap::new));
    }

    /** Agrupacion por prioridad usando referencia a metodo. */
    public static Map<TaskPriority, Long> countByPriority(List<Task> tasks) {
        return tasks.stream()
                .collect(Collectors.groupingBy(Task::getPriority, Collectors.counting()));
    }

    /** Function compuesta con compose(): tarea -> nombre de su prioridad. */
    public static final Function<Task, String> PRIORITY_NAME =
            ((Function<TaskPriority, String>) TaskPriority::name).compose(Task::getPriority);

    /**
     * Agrupacion lista para serializar: nombre de prioridad -> cantidad.
     * Usa groupingBy + counting sobre una funcion compuesta.
     */
    public static Map<String, Long> countByPriorityName(List<Task> tasks) {
        return tasks.stream()
                .collect(Collectors.groupingBy(
                        PRIORITY_NAME,
                        TreeMap::new,
                        Collectors.counting()));
    }

    /** reduce: XP total acumulado por las tareas completadas. */
    public static int totalXpEarned(List<Task> tasks) {
        return tasks.stream()
                .filter(TaskPredicates.IS_COMPLETED)
                .map(Task::getXpReward)
                .reduce(0, Integer::sum);
    }

    /** sorted + limit + collect: tareas completadas de mayor recompensa. */
    public static List<String> topTasksByXp(List<Task> tasks, int limit) {
        return tasks.stream()
                .filter(TaskPredicates.IS_COMPLETED)
                .sorted(Comparator.comparing(Task::getXpReward).reversed()
                        .thenComparing(Task::getTitle))
                .limit(limit)
                .map(Task::getTitle)
                .toList();
    }

    /** map + max con referencia a metodo: mejor racha activa entre los habitos. */
    public static int maxStreak(List<Habit> habits) {
        return habits.stream()
                .mapToInt(Habit::getCurrentStreak)
                .max()
                .orElse(0);
    }

    /** Streams sobre texto: subtareas sugeridas por composicion de funciones. */
    public static List<String> buildSubtasks(String taskName, List<Function<String, String>> templates) {
        return templates.stream()
                .map(template -> template.apply(taskName))
                .toList();
    }

    /** Variante con Stream.of para demostrar flujos creados en memoria. */
    public static List<String> namesOf(Task... tasks) {
        return Stream.of(tasks)
                .map(Task::getTitle)
                .sorted()
                .toList();
    }
}
