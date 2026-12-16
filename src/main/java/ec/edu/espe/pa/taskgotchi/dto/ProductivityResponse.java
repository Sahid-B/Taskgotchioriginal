package ec.edu.espe.pa.taskgotchi.dto;

import ec.edu.espe.pa.taskgotchi.entity.TaskDifficulty;

import java.util.List;
import java.util.Map;

public record ProductivityResponse(
        int totalTasks,
        int completedTasks,
        int completionRate,
        int earnedXp,
        Map<TaskDifficulty, Long> completedByDifficulty,
        List<String> topKeywords,
        List<TaskUrgencyResponse> urgentTasks
) {}
