package ec.edu.espe.pa.taskgotchi.service;

import ec.edu.espe.pa.taskgotchi.dto.ReactiveSummaryResponse;
import ec.edu.espe.pa.taskgotchi.dto.TaskItemResponse;
import ec.edu.espe.pa.taskgotchi.entity.TaskStatus;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

import java.util.Optional;

public interface ReactiveTaskService {
    Flux<TaskItemResponse> getTasks(Long userId, Optional<TaskStatus> status);
    Mono<TaskItemResponse> getTask(Long userId, Long taskId);
    Mono<ReactiveSummaryResponse> getSummary(Long userId, String authorization);
}
