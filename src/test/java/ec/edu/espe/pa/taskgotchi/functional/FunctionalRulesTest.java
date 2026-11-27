package ec.edu.espe.pa.taskgotchi.functional;

import ec.edu.espe.pa.taskgotchi.entity.Task;
import ec.edu.espe.pa.taskgotchi.entity.TaskDifficulty;
import ec.edu.espe.pa.taskgotchi.entity.TaskPriority;
import ec.edu.espe.pa.taskgotchi.entity.TaskStatus;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class FunctionalRulesTest {

    private Task task(String title, TaskDifficulty difficulty, TaskStatus status, LocalDateTime completedAt, int xp) {
        return Task.builder()
                .title(title)
                .difficulty(difficulty)
                .priority(TaskPriority.MEDIUM)
                .status(status)
                .completedAt(completedAt)
                .xpReward(xp)
                .coinReward(10)
                .active(true)
                .build();
    }

    @Test
    @DisplayName("Function de recompensas mantiene la tabla de dificultad")
    void rewardFunctionsKeepBusinessValues() {
        Task task = task("T", TaskDifficulty.HARD, TaskStatus.PENDING, null, 0);
        RewardRules.applyTaskRewards(task);

        assertThat(task.getXpReward()).isEqualTo(100);
        assertThat(task.getCoinReward()).isEqualTo(60);
        assertThat(RewardRules.XP_REWARD.apply(TaskDifficulty.EASY)).isEqualTo(20);
        assertThat(RewardRules.COIN_REWARD.apply(TaskDifficulty.MEDIUM)).isEqualTo(25);
    }

    @Test
    @DisplayName("Composicion de funciones calcula el XP del habito con tope de bono")
    void habitXpComposition() {
        assertThat(RewardRules.habitXp(1)).isEqualTo(20);
        assertThat(RewardRules.habitXp(4)).isEqualTo(35);
        assertThat(RewardRules.habitXp(20)).isEqualTo(65);
        assertThat(RewardRules.habitCoins(7)).isEqualTo(10);
    }

    @Test
    @DisplayName("Predicados compuestos identifican tareas urgentes y vencidas")
    void predicateComposition() {
        LocalDateTime now = LocalDateTime.now();
        Task overdue = task("Vencida", TaskDifficulty.EASY, TaskStatus.PENDING, null, 20);
        overdue.setDueDate(now.minusDays(1));

        Task highPriority = task("Alta", TaskDifficulty.EASY, TaskStatus.PENDING, null, 20);
        highPriority.setPriority(TaskPriority.HIGH);

        assertThat(TaskPredicates.isOverdueAt(now).test(overdue)).isTrue();
        assertThat(TaskPredicates.isUrgentAt(now)).matches(p -> p.test(highPriority) && p.test(overdue));
        assertThat(TaskPredicates.IS_NOT_COMPLETED.test(overdue)).isTrue();
    }

    @Test
    @DisplayName("Streams agrupan, reducen y ordenan las estadisticas de tareas")
    void streamStatistics() {
        LocalDateTime monday = LocalDateTime.of(2026, 11, 23, 10, 0);
        List<Task> tasks = List.of(
                task("A", TaskDifficulty.HARD, TaskStatus.COMPLETED, monday, 100),
                task("B", TaskDifficulty.EASY, TaskStatus.COMPLETED, monday.plusHours(2), 20),
                task("C", TaskDifficulty.MEDIUM, TaskStatus.COMPLETED, monday.plusDays(1), 50),
                task("D", TaskDifficulty.MEDIUM, TaskStatus.PENDING, null, 50)
        );

        Map<String, Integer> byDay = TaskStatistics.countCompletedByDay(tasks);
        assertThat(byDay).hasSize(7);
        assertThat(byDay.get("MONDAY")).isEqualTo(2);
        assertThat(byDay.get("TUESDAY")).isEqualTo(1);
        assertThat(byDay.get("SUNDAY")).isZero();

        assertThat(TaskStatistics.totalXpEarned(tasks)).isEqualTo(170);
        assertThat(TaskStatistics.topTasksByXp(tasks, 2)).containsExactly("A", "C");
        assertThat(TaskStatistics.countByPriority(tasks)).containsEntry(TaskPriority.MEDIUM, 4L);
    }

    @Test
    @DisplayName("compose() y andThen() encadenan las funciones de recompensa")
    void functionCompositionWithComposeAndAndThen() {
        Task task = task("T", TaskDifficulty.MEDIUM, TaskStatus.PENDING, null, 0);

        // compose: Task -> TaskDifficulty -> XP
        assertThat(RewardRules.TASK_XP_COMPOSED.apply(task)).isEqualTo(50);
        // andThen: XP -> etiqueta
        assertThat(RewardRules.XP_LABEL.apply(TaskDifficulty.HARD)).isEqualTo("100 XP");
        // andThen encadenado dos veces en el XP del habito
        assertThat(RewardRules.HABIT_XP.applyAsInt(3)).isEqualTo(30);
        // compose sobre la prioridad de la tarea
        assertThat(TaskStatistics.PRIORITY_NAME.apply(task)).isEqualTo("MEDIUM");
    }

    @Test
    @DisplayName("and(), or() y negate() combinan predicados de tareas")
    void predicateAndOrNegate() {
        LocalDateTime now = LocalDateTime.now();
        Task completed = task("Hecha", TaskDifficulty.EASY, TaskStatus.COMPLETED, now, 20);
        Task pending = task("Pendiente", TaskDifficulty.EASY, TaskStatus.PENDING, null, 20);

        // and
        assertThat(TaskPredicates.IS_COMPLETED.and(TaskPredicates.HAS_COMPLETION_DATE).test(completed)).isTrue();
        assertThat(TaskPredicates.COUNTS_FOR_STATS.test(pending)).isFalse();
        // or
        assertThat(TaskPredicates.IS_COMPLETED.or(TaskPredicates.IS_PENDING).test(pending)).isTrue();
        // negate
        assertThat(TaskPredicates.IS_COMPLETED.negate().test(pending)).isTrue();
        assertThat(TaskPredicates.IS_ACTIVE.negate().test(pending)).isFalse();
        // and + or + negate juntos
        assertThat(TaskPredicates.isUrgentAt(now).negate().test(pending)).isTrue();
    }

    @Test
    @DisplayName("countByPriorityName agrupa con claves serializables")
    void countByPriorityName() {
        Task high = task("A", TaskDifficulty.HARD, TaskStatus.COMPLETED, LocalDateTime.now(), 100);
        high.setPriority(TaskPriority.HIGH);
        Task medium = task("B", TaskDifficulty.EASY, TaskStatus.COMPLETED, LocalDateTime.now(), 20);

        assertThat(TaskStatistics.countByPriorityName(List.of(high, medium, medium)))
                .containsEntry("HIGH", 1L)
                .containsEntry("MEDIUM", 2L);
    }
}
