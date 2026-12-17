package ec.edu.espe.pa.taskgotchi.functional;

import ec.edu.espe.pa.taskgotchi.dto.ProductivityResponse;
import ec.edu.espe.pa.taskgotchi.dto.TaskUrgencyResponse;
import ec.edu.espe.pa.taskgotchi.entity.TaskDifficulty;
import ec.edu.espe.pa.taskgotchi.entity.TaskPriority;
import ec.edu.espe.pa.taskgotchi.entity.TaskStatus;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class ProductivityAnalyzerTest {

    private static final LocalDateTime NOW = LocalDateTime.of(2026, 12, 16, 12, 0);

    private static TaskSnapshot task(long id, String title, TaskDifficulty difficulty, TaskPriority priority,
                                     TaskStatus status, int xp, LocalDateTime due) {
        return new TaskSnapshot(id, title, difficulty, priority, status, xp, due);
    }

    @Test
    void summarizesTasks() {
        ProductivityResponse result = ProductivityAnalyzer.analyze(List.of(
                task(1, "Informe de redes", TaskDifficulty.EASY, TaskPriority.LOW, TaskStatus.COMPLETED, 20, null),
                task(2, "Informe final", TaskDifficulty.HARD, TaskPriority.HIGH, TaskStatus.COMPLETED, 100, null),
                task(3, "Leer capítulo", TaskDifficulty.EASY, TaskPriority.LOW, TaskStatus.PENDING, 20, null),
                task(4, "Estudiar redes", TaskDifficulty.EASY, TaskPriority.LOW, TaskStatus.OVERDUE, 20, NOW.minusDays(1)),
                task(5, "Proyecto", TaskDifficulty.HARD, TaskPriority.HIGH, TaskStatus.PENDING, 100, NOW.plusDays(1)),
                task(6, "Examen", TaskDifficulty.HARD, TaskPriority.HIGH, TaskStatus.PENDING, 100, NOW.plusDays(30))), NOW);

        assertThat(result.completedTasks()).isEqualTo(2);
        assertThat(result.completionRate()).isEqualTo(33);
        assertThat(result.earnedXp()).isEqualTo(120);
        assertThat(result.completedByDifficulty()).isEqualTo(Map.of(TaskDifficulty.EASY, 1L, TaskDifficulty.HARD, 1L));
        assertThat(result.topKeywords()).startsWith("informe", "redes").hasSize(5);
        // Ni las completadas ni la de prioridad baja sin fecha; ordenadas de más a menos urgente.
        assertThat(result.urgentTasks()).containsExactly(
                new TaskUrgencyResponse(5L, "Proyecto", 70),
                new TaskUrgencyResponse(4L, "Estudiar redes", 60),
                new TaskUrgencyResponse(6L, "Examen", 40));
    }

    @Test
    void emptyListDoesNotFail() {
        ProductivityResponse result = ProductivityAnalyzer.analyze(List.of(), NOW);
        assertThat(result.completionRate()).isZero();
        assertThat(result.urgentTasks()).isEmpty();
    }
}
