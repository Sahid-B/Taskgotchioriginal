package ec.edu.espe.pa.taskgotchi.service.impl;

import ec.edu.espe.pa.taskgotchi.dto.ProductivityResponse;
import ec.edu.espe.pa.taskgotchi.functional.ProductivityAnalyzer;
import ec.edu.espe.pa.taskgotchi.functional.TaskSnapshot;
import ec.edu.espe.pa.taskgotchi.repository.TaskRepository;
import ec.edu.espe.pa.taskgotchi.security.CurrentUserProvider;
import ec.edu.espe.pa.taskgotchi.service.ProductivityService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.function.Supplier;

/** Parte impura (base de datos y reloj); el cálculo está en {@link ProductivityAnalyzer}. */
@Service
@RequiredArgsConstructor
public class ProductivityServiceImpl implements ProductivityService {

    private final TaskRepository taskRepository;
    private final CurrentUserProvider currentUserProvider;
    private final Supplier<LocalDateTime> clock = LocalDateTime::now;

    @Override
    @Transactional(readOnly = true)
    public ProductivityResponse getProductivity() {
        List<TaskSnapshot> tasks = taskRepository.findByUserId(currentUserProvider.getCurrentUserId()).stream()
                .map(TaskSnapshot::from)
                .toList();
        return ProductivityAnalyzer.analyze(tasks, clock.get());
    }
}
