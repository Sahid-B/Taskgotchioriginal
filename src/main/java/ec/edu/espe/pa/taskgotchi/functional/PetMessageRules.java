package ec.edu.espe.pa.taskgotchi.functional;

import ec.edu.espe.pa.taskgotchi.dto.AssistantMessageResponse;
import ec.edu.espe.pa.taskgotchi.entity.Pet;

import java.util.List;
import java.util.function.Predicate;
import java.util.function.Supplier;

/**
 * Reglas declarativas del mensaje de la mascota: una lista ordenada de
 * (condicion, mensaje) evaluada con Streams en lugar de if/else anidados.
 */
public final class PetMessageRules {

    private PetMessageRules() {
    }

    /** Regla = Predicate (condicion) + Supplier (respuesta perezosa). */
    public record MessageRule(Predicate<Pet> condition, Supplier<AssistantMessageResponse> message) {
    }

    private static final Predicate<Pet> IS_HUNGRY = pet -> pet.getHunger() < 30;
    private static final Predicate<Pet> IS_SAD = pet -> pet.getMood() < 30;
    private static final Predicate<Pet> IS_TIRED = pet -> pet.getEnergy() < 30;

    public static final Supplier<AssistantMessageResponse> NO_PET_MESSAGE =
            () -> new AssistantMessageResponse("¡Hola! Estoy listo para acompañarte en tus tareas.", "HAPPY");

    public static final Supplier<AssistantMessageResponse> DEFAULT_MESSAGE =
            () -> new AssistantMessageResponse("¡Eres el mejor estudiante! ¡Vamos a cumplir todos nuestros objetivos de hoy!", "ECSTATIC");

    /** El orden de la lista define la prioridad de las reglas. */
    private static final List<MessageRule> RULES = List.of(
            new MessageRule(IS_HUNGRY, () -> new AssistantMessageResponse(
                    "¡Tengo mucha hambre! Por favor alimentame antes de seguir estudiando.", "HUNGRY")),
            new MessageRule(IS_SAD, () -> new AssistantMessageResponse(
                    "Me siento un poco triste... ¿Jugamos un rato o completamos una tarea?", "SAD")),
            new MessageRule(IS_TIRED, () -> new AssistantMessageResponse(
                    "¡Uff! Estoy exhausto. Necesito tomar una siesta.", "TIRED"))
    );

    /** filter + findFirst + map: primera regla que se cumple, o el mensaje por defecto. */
    public static AssistantMessageResponse resolve(Pet pet) {
        if (pet == null) {
            return NO_PET_MESSAGE.get();
        }
        return RULES.stream()
                .filter(rule -> rule.condition().test(pet))
                .findFirst()
                .map(MessageRule::message)
                .orElse(DEFAULT_MESSAGE)
                .get();
    }
}
