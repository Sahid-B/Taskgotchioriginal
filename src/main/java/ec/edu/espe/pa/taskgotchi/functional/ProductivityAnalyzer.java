package ec.edu.espe.pa.taskgotchi.functional;

import ec.edu.espe.pa.taskgotchi.dto.ProductivityResponse;
import ec.edu.espe.pa.taskgotchi.dto.TaskUrgencyResponse;
import ec.edu.espe.pa.taskgotchi.entity.TaskDifficulty;

import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Estadísticas de productividad calculadas con la Streams API. Es una función pura:
 * con la misma lista y la misma hora devuelve siempre lo mismo, y no modifica nada.
 */
public final class ProductivityAnalyzer {

    private static final int MAX_KEYWORDS = 5;
    private static final int MAX_URGENT = 5;
    private static final int MIN_KEYWORD_LENGTH = 4;

    private ProductivityAnalyzer() {
    }

    public static ProductivityResponse analyze(List<TaskSnapshot> tasks, LocalDateTime now) {
        // filter(): solo las misiones entregadas.
        List<TaskSnapshot> completed = tasks.stream().filter(TaskRules.COMPLETED).toList();

        // map() + reduce(): suma de la XP ganada.
        int earnedXp = completed.stream().map(TaskSnapshot::xpReward).reduce(0, Integer::sum);

        // collect() + Collectors: agrupar y contar por dificultad.
        Map<TaskDifficulty, Long> byDifficulty = completed.stream()
                .collect(Collectors.groupingBy(TaskSnapshot::difficulty,
                        () -> new EnumMap<>(TaskDifficulty.class), Collectors.counting()));

        int completionRate = tasks.isEmpty() ? 0 : Math.round(completed.size() * 100f / tasks.size());

        return new ProductivityResponse(tasks.size(), completed.size(), completionRate, earnedXp,
                byDifficulty, keywords(tasks), urgent(tasks, now));
    }

    /** flatMap(): cada título se convierte en varias palabras dentro de un único stream. */
    private static List<String> keywords(List<TaskSnapshot> tasks) {
        Map<String, Long> frequency = tasks.stream()
                .flatMap(task -> Arrays.stream(task.title().toLowerCase(Locale.ROOT).split("[^\\p{L}\\p{N}]+")))
                .filter(word -> word.length() >= MIN_KEYWORD_LENGTH)
                .collect(Collectors.groupingBy(Function.identity(), Collectors.counting()));

        return frequency.entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue(Comparator.reverseOrder())
                        .thenComparing(Map.Entry.comparingByKey()))
                .limit(MAX_KEYWORDS)
                .map(Map.Entry::getKey)
                .toList();
    }

    /**
     * parallelStream(): reparte el cálculo entre núcleos. Es seguro porque los datos son
     * inmutables y la función es pura. Con pocas misiones no acelera nada; solo
     * compensa con listas grandes. Nunca debe haber acceso a la base de datos aquí dentro.
     */
    private static List<TaskUrgencyResponse> urgent(List<TaskSnapshot> tasks, LocalDateTime now) {
        return tasks.parallelStream()
                .filter(TaskRules.needsAttention(now))
                .map(TaskRules.urgencyAt(now))
                .sorted(Comparator.comparingInt(TaskUrgencyResponse::score).reversed()
                        .thenComparing(TaskUrgencyResponse::id))
                .limit(MAX_URGENT)
                .toList();
    }
}
