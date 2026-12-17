package ec.edu.espe.pa.taskgotchi.service.impl;

import ec.edu.espe.pa.taskgotchi.dto.PetResponse;
import ec.edu.espe.pa.taskgotchi.dto.ReactiveSummaryResponse;
import ec.edu.espe.pa.taskgotchi.dto.TaskItemResponse;
import ec.edu.espe.pa.taskgotchi.entity.TaskStatus;
import ec.edu.espe.pa.taskgotchi.exception.ResourceNotFoundException;
import ec.edu.espe.pa.taskgotchi.reactive.PetApiClient;
import ec.edu.espe.pa.taskgotchi.reactive.ReactiveTaskRepository;
import ec.edu.espe.pa.taskgotchi.service.ReactiveTaskService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

import java.util.Map;
import java.util.Optional;

/** Recibe el ID del usuario como parámetro: en Netty no hay un hilo por petición ni SecurityContextHolder. */
@Service
@RequiredArgsConstructor
public class ReactiveTaskServiceImpl implements ReactiveTaskService {

    private static final int ROWS_PER_REQUEST = 50;

    private final ReactiveTaskRepository taskRepository;
    private final PetApiClient petApiClient;

    @Override
    public Flux<TaskItemResponse> getTasks(Long userId, Optional<TaskStatus> status) {
        return taskRepository.findByUserId(userId)
                .filter(task -> status.map(wanted -> wanted == task.status()).orElse(true))
                // Backpressure: pide las filas de 50 en 50 en vez de todas a la vez.
                .limitRate(ROWS_PER_REQUEST);
    }

    @Override
    public Mono<TaskItemResponse> getTask(Long userId, Long taskId) {
        return taskRepository.findByIdAndUserId(taskId, userId)
                .switchIfEmpty(Mono.error(() -> new ResourceNotFoundException("Tarea no encontrada con ID: " + taskId)));
    }

    /** zip(): lanza a la vez la consulta SQL y la llamada HTTP, y las une cuando ambas terminan. */
    @Override
    public Mono<ReactiveSummaryResponse> getSummary(Long userId, String authorization) {
        Mono<Map<TaskStatus, Long>> counts = taskRepository.countByStatus(userId);
        Mono<Optional<PetResponse>> pet = petApiClient.getPet(authorization)
                .map(Optional::of)
                .defaultIfEmpty(Optional.empty());
        return Mono.zip(counts, pet, (byStatus, found) -> new ReactiveSummaryResponse(byStatus, found.orElse(null)));
    }
}
