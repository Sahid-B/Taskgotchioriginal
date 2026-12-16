package ec.edu.espe.pa.taskgotchi.reactive;

import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import reactor.core.publisher.Flux;
import reactor.core.scheduler.Schedulers;

/** Deja constancia de la actividad en vivo en el logger "LIVE", fuera del hilo que atiende al jugador. */
@Component
public class LiveEventLogger {

    private static final Logger log = LoggerFactory.getLogger("LIVE");
    private static final int BATCH_SIZE = 10;

    private final LiveEventBus bus;
    private final LiveEventSubscriber subscriber = new LiveEventSubscriber(BATCH_SIZE,
            event -> log.debug("event={} user={}", event.type(), event.userId()),
            total -> log.info("{} eventos en vivo procesados desde el arranque", total));

    public LiveEventLogger(LiveEventBus bus) {
        this.bus = bus;
    }

    @PostConstruct
    void start() {
        // prefetch = BATCH_SIZE: el cambio de hilo respeta el mismo ritmo que pide el suscriptor.
        Flux.from(bus.events()).publishOn(Schedulers.boundedElastic(), BATCH_SIZE).subscribe(subscriber);
    }

    @PreDestroy
    void stop() {
        subscriber.cancel();
    }
}
