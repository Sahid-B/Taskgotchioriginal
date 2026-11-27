package ec.edu.espe.pa.taskgotchi.service.impl;

import ec.edu.espe.pa.taskgotchi.dto.DashboardSummaryResponse;
import ec.edu.espe.pa.taskgotchi.dto.PetEventResponse;
import ec.edu.espe.pa.taskgotchi.dto.PetResponse;
import ec.edu.espe.pa.taskgotchi.dto.WeeklyStatsResponse;
import ec.edu.espe.pa.taskgotchi.functional.TaskStatistics;
import ec.edu.espe.pa.taskgotchi.mapper.PetMapper;
import ec.edu.espe.pa.taskgotchi.entity.Pet;
import ec.edu.espe.pa.taskgotchi.entity.Task;
import ec.edu.espe.pa.taskgotchi.entity.TaskStatus;
import ec.edu.espe.pa.taskgotchi.repository.HabitLogRepository;
import ec.edu.espe.pa.taskgotchi.repository.HabitRepository;
import ec.edu.espe.pa.taskgotchi.repository.PetEventRepository;
import ec.edu.espe.pa.taskgotchi.repository.PetRepository;
import ec.edu.espe.pa.taskgotchi.repository.TaskRepository;
import ec.edu.espe.pa.taskgotchi.security.CurrentUserProvider;
import ec.edu.espe.pa.taskgotchi.service.DashboardService;
import ec.edu.espe.pa.taskgotchi.service.PetService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class DashboardServiceImpl implements DashboardService {

    private final TaskRepository taskRepository;
    private final HabitRepository habitRepository;
    private final HabitLogRepository habitLogRepository;
    private final PetEventRepository petEventRepository;
    private final PetRepository petRepository;
    private final PetService petService;
    private final CurrentUserProvider currentUserProvider;
    private final PetMapper petMapper;

    @Override
    @Transactional
    public DashboardSummaryResponse getSummary() {
        Long userId = currentUserProvider.getCurrentUserId();

        long pendingTasks = taskRepository.countByUserIdAndStatus(userId, TaskStatus.PENDING);
        long overdueTasks = taskRepository.countByUserIdAndStatus(userId, TaskStatus.OVERDUE);
        long completedTasks = taskRepository.countByUserIdAndStatus(userId, TaskStatus.COMPLETED);

        int maxStreak = TaskStatistics.maxStreak(habitRepository.findByUserId(userId));

        PetResponse pet = petService.getPetStatus();

        return new DashboardSummaryResponse(
                pendingTasks,
                overdueTasks,
                completedTasks,
                maxStreak,
                pet
        );
    }

    @Override
    @Transactional(readOnly = true)
    public WeeklyStatsResponse getWeeklyStats() {
        Long userId = currentUserProvider.getCurrentUserId();
        LocalDate startOfWeekDate = LocalDate.now().with(DayOfWeek.MONDAY);
        LocalDateTime startOfWeek = startOfWeekDate.atStartOfDay();

        List<Task> completedThisWeek = taskRepository.findByUserIdAndStatusAndCompletedAtAfter(userId, TaskStatus.COMPLETED, startOfWeek);
        long habitsCompletedThisWeek = habitLogRepository.countByHabitUserIdAndDateGreaterThanEqual(userId, startOfWeekDate);

        // Agrupacion declarativa con Streams (groupingBy + summingInt)
        Map<String, Integer> tasksByDay = TaskStatistics.countCompletedByDay(completedThisWeek);

        // reduce: XP total acumulado en la semana
        int totalXpEarnedThisWeek = TaskStatistics.totalXpEarned(completedThisWeek);
        // sorted + limit: tareas mas valiosas de la semana
        List<String> topTasksByXp = TaskStatistics.topTasksByXp(completedThisWeek, 3);
        // groupingBy + counting: distribucion por prioridad
        Map<String, Long> tasksByPriority = TaskStatistics.countByPriorityName(completedThisWeek);

        return new WeeklyStatsResponse(
                completedThisWeek.size(),
                habitsCompletedThisWeek,
                tasksByDay,
                totalXpEarnedThisWeek,
                topTasksByXp,
                tasksByPriority
        );
    }

    @Override
    @Transactional(readOnly = true)
    public List<PetEventResponse> getPetHistory() {
        Long userId = currentUserProvider.getCurrentUserId();
        Pet pet = petRepository.findByUserId(userId).orElse(null);

        if (pet == null) {
            return List.of();
        }

        return petEventRepository.findTop10ByPetIdOrderByCreatedAtDesc(pet.getId()).stream()
                .map(petMapper::toEventResponse)
                .toList();
    }
}
