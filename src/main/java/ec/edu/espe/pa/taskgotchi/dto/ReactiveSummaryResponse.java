package ec.edu.espe.pa.taskgotchi.dto;

import ec.edu.espe.pa.taskgotchi.entity.TaskStatus;

import java.util.Map;

/** "pet" es null si la API principal no respondió a tiempo. */
public record ReactiveSummaryResponse(Map<TaskStatus, Long> tasksByStatus, PetResponse pet) {}
