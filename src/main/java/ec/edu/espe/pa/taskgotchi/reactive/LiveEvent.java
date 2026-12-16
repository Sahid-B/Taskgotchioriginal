package ec.edu.espe.pa.taskgotchi.reactive;

import java.time.LocalDateTime;
import java.util.Map;

/** Evento del juego (misión completada, mascota alimentada...) listo para enviarse en vivo. Inmutable. */
public record LiveEvent(Long userId, String type, Map<String, Object> details, LocalDateTime at) {

    public LiveEvent {
        details = Map.copyOf(details);
    }

    public LiveEvent(Long userId, String type, Map<String, Object> details) {
        this(userId, type, details, LocalDateTime.now());
    }
}
