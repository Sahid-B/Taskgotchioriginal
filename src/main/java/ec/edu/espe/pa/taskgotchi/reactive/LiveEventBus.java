package ec.edu.espe.pa.taskgotchi.reactive;

import jakarta.annotation.PreDestroy;
import org.reactivestreams.Publisher;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import reactor.core.publisher.BufferOverflowStrategy;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Sinks;

import java.time.Duration;

/**
 * Modelo publicador-suscriptor: {@code LiveEventAspect} publica y se suscriben tanto los
 * clientes conectados por SSE como {@link LiveEventSubscriber}.
 * <p>
 * Backpressure: cada suscriptor tiene su propio búfer limitado. Si uno es lento, pierde sus
 * eventos más antiguos, pero no frena al juego ni a los demás ni agota la memoria.
 */
@Component
public class LiveEventBus {

    private static final Logger log = LoggerFactory.getLogger(LiveEventBus.class);
    static final int BUFFER_SIZE = 64;

    private final Sinks.Many<LiveEvent> sink = Sinks.many().multicast().directBestEffort();

    /** Puede llamarse desde varios hilos a la vez: si otro está emitiendo, reintenta un instante. */
    public void publish(LiveEvent event) {
        sink.emitNext(event, Sinks.EmitFailureHandler.busyLooping(Duration.ofMillis(100)));
    }

    /** Todos los eventos, como Publisher estándar de Reactive Streams. */
    public Publisher<LiveEvent> events() {
        return buffered(sink.asFlux());
    }

    /** Solo los eventos de un estudiante: nadie recibe los de otra cuenta. */
    public Flux<LiveEvent> eventsOf(Long userId) {
        return buffered(sink.asFlux().filter(event -> userId.equals(event.userId())));
    }

    private static Flux<LiveEvent> buffered(Flux<LiveEvent> source) {
        return source.onBackpressureBuffer(BUFFER_SIZE,
                dropped -> log.warn("Suscriptor lento: se descartó {}", dropped.type()),
                BufferOverflowStrategy.DROP_OLDEST);
    }

    @PreDestroy
    void close() {
        sink.tryEmitComplete();
    }
}
