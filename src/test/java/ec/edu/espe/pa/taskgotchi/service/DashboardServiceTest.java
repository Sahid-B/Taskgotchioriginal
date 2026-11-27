package ec.edu.espe.pa.taskgotchi.service;

import ec.edu.espe.pa.taskgotchi.dto.WeeklyStatsResponse;
import ec.edu.espe.pa.taskgotchi.entity.Task;
import ec.edu.espe.pa.taskgotchi.entity.TaskDifficulty;
import ec.edu.espe.pa.taskgotchi.entity.TaskPriority;
import ec.edu.espe.pa.taskgotchi.entity.TaskStatus;
import ec.edu.espe.pa.taskgotchi.mapper.PetMapper;
import ec.edu.espe.pa.taskgotchi.repository.HabitLogRepository;
import ec.edu.espe.pa.taskgotchi.repository.HabitRepository;
import ec.edu.espe.pa.taskgotchi.repository.PetEventRepository;
import ec.edu.espe.pa.taskgotchi.repository.PetRepository;
import ec.edu.espe.pa.taskgotchi.repository.TaskRepository;
import ec.edu.espe.pa.taskgotchi.security.CurrentUserProvider;
import ec.edu.espe.pa.taskgotchi.service.impl.DashboardServiceImpl;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DashboardServiceTest {

    @Mock private TaskRepository taskRepository;
    @Mock private HabitRepository habitRepository;
    @Mock private HabitLogRepository habitLogRepository;
    @Mock private PetEventRepository petEventRepository;
    @Mock private PetRepository petRepository;
    @Mock private PetService petService;
    @Mock private CurrentUserProvider currentUserProvider;
    @Mock private PetMapper petMapper;

    @InjectMocks
    private DashboardServiceImpl dashboardService;

    private Task completed(String title, TaskPriority priority, int xp, LocalDateTime completedAt) {
        return Task.builder()
                .title(title)
                .priority(priority)
                .difficulty(TaskDifficulty.MEDIUM)
                .status(TaskStatus.COMPLETED)
                .xpReward(xp)
                .coinReward(10)
                .active(true)
                .completedAt(completedAt)
                .build();
    }

    @Test
    @DisplayName("getWeeklyStats expone XP total (reduce), top de tareas (sorted) y prioridades (groupingBy)")
    void weeklyStatsIncludesFunctionalAggregations() {
        LocalDateTime monday = LocalDate.now().with(DayOfWeek.MONDAY).atTime(9, 0);
        List<Task> completedThisWeek = List.of(
                completed("Proyecto final", TaskPriority.HIGH, 100, monday),
                completed("Lectura", TaskPriority.LOW, 20, monday.plusHours(3)),
                completed("Informe", TaskPriority.HIGH, 50, monday.plusDays(1))
        );

        when(currentUserProvider.getCurrentUserId()).thenReturn(1L);
        when(taskRepository.findByUserIdAndStatusAndCompletedAtAfter(eq(1L), eq(TaskStatus.COMPLETED), any()))
                .thenReturn(completedThisWeek);
        when(habitLogRepository.countByHabitUserIdAndDateGreaterThanEqual(anyLong(), any())).thenReturn(4L);

        WeeklyStatsResponse stats = dashboardService.getWeeklyStats();

        assertThat(stats.completedTasksThisWeek()).isEqualTo(3);
        assertThat(stats.habitsCompletedThisWeek()).isEqualTo(4L);
        assertThat(stats.totalXpEarnedThisWeek()).isEqualTo(170);
        assertThat(stats.topTasksByXp()).containsExactly("Proyecto final", "Informe", "Lectura");
        assertThat(stats.tasksByPriority())
                .containsEntry("HIGH", 2L)
                .containsEntry("LOW", 1L);
        assertThat(stats.tasksByDay())
                .hasSize(7)
                .containsEntry("MONDAY", 2)
                .containsEntry("TUESDAY", 1);
    }
}
