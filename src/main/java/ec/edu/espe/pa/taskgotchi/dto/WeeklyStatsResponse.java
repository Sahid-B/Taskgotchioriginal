package ec.edu.espe.pa.taskgotchi.dto;

import java.util.List;
import java.util.Map;

public record WeeklyStatsResponse(
        long completedTasksThisWeek,
        long habitsCompletedThisWeek,
        Map<String, Integer> tasksByDay,
        int totalXpEarnedThisWeek,
        List<String> topTasksByXp,
        Map<String, Long> tasksByPriority
) {}
