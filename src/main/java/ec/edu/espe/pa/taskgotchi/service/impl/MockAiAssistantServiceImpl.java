package ec.edu.espe.pa.taskgotchi.service.impl;

import ec.edu.espe.pa.taskgotchi.dto.AssistantMessageResponse;
import ec.edu.espe.pa.taskgotchi.dto.DailyMissionResponse;
import ec.edu.espe.pa.taskgotchi.dto.PetMessageRequest;
import ec.edu.espe.pa.taskgotchi.dto.SplitTaskRequest;
import ec.edu.espe.pa.taskgotchi.dto.SplitTaskResponse;
import ec.edu.espe.pa.taskgotchi.entity.Pet;
import ec.edu.espe.pa.taskgotchi.functional.PetMessageRules;
import ec.edu.espe.pa.taskgotchi.functional.TaskStatistics;
import ec.edu.espe.pa.taskgotchi.repository.PetRepository;
import ec.edu.espe.pa.taskgotchi.security.CurrentUserProvider;
import ec.edu.espe.pa.taskgotchi.service.AiAssistantService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.function.Function;
import java.util.function.Supplier;

@Service
@RequiredArgsConstructor
public class MockAiAssistantServiceImpl implements AiAssistantService {

    private final PetRepository petRepository;
    private final CurrentUserProvider currentUserProvider;

    /** Plantillas de subtareas como funciones composables (String -> String). */
    private static final Function<String, String> PREFIX_RESEARCH = name -> "Investigar y recopilar información inicial para " + name;
    private static final Function<String, String> PREFIX_OUTLINE = name -> "Estructurar el borrador o esquema de " + name;
    private static final Function<String, String> PREFIX_DEVELOP = name -> "Desarrollar y revisar la solución de " + name;
    private static final Function<String, String> PREFIX_DELIVER = name -> "Realizar la entrega final o verificación de " + name;

    private static final List<Function<String, String>> SUBTASK_TEMPLATES =
            List.of(PREFIX_RESEARCH, PREFIX_OUTLINE, PREFIX_DEVELOP, PREFIX_DELIVER);

    /** Misiones diarias como Suppliers (construccion perezosa). */
    private static final List<Supplier<DailyMissionResponse>> DAILY_MISSIONS = List.of(
            () -> new DailyMissionResponse("m1", "Completar 3 Tareas", "Completa 3 tareas cualesquiera hoy para mantener alegre a tu mascota", 50, 30, false),
            () -> new DailyMissionResponse("m2", "Registrar un Hábito", "Cumple al menos 1 hábito saludable en el día", 30, 20, false),
            () -> new DailyMissionResponse("m3", "Alimentar a la Mascota", "Alimenta a tu mascota para recuperar su hambre", 20, 10, false)
    );

    @Override
    public AssistantMessageResponse getPetMessage(PetMessageRequest request) {
        Long userId = currentUserProvider.getCurrentUserId();
        Pet pet = petRepository.findByUserId(userId).orElse(null);

        // Reglas declarativas: primera condicion que se cumple gana
        return PetMessageRules.resolve(pet);
    }

    @Override
    public SplitTaskResponse splitTask(SplitTaskRequest request) {
        String taskName = request.taskDescription();
        // map + collect sobre las plantillas funcionales
        List<String> suggestedSubtasks = TaskStatistics.buildSubtasks(taskName, SUBTASK_TEMPLATES);

        return new SplitTaskResponse(taskName, suggestedSubtasks);
    }

    @Override
    public List<DailyMissionResponse> getDailyMissions() {
        // Streams + referencia a metodo: cada Supplier produce su mision
        return DAILY_MISSIONS.stream()
                .map(Supplier::get)
                .toList();
    }
}
