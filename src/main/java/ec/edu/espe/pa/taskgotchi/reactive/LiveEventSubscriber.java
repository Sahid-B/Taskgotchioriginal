package ec.edu.espe.pa.taskgotchi.reactive;

import org.reactivestreams.Subscription;
import reactor.core.publisher.BaseSubscriber;

import java.util.function.Consumer;

/**
 * Subscriber propio que controla el ritmo (backpressure): pide los eventos en lotes con
 * request(n) y no solicita el siguiente lote hasta haber procesado el anterior.
 */
public class LiveEventSubscriber extends BaseSubscriber<LiveEvent> {

    private final int batchSize;
    private final Consumer<LiveEvent> onEvent;
    private final Consumer<Integer> onBatch;
    private int processed;

    public LiveEventSubscriber(int batchSize, Consumer<LiveEvent> onEvent, Consumer<Integer> onBatch) {
        this.batchSize = batchSize;
        this.onEvent = onEvent;
        this.onBatch = onBatch;
    }

    @Override
    protected void hookOnSubscribe(Subscription subscription) {
        request(batchSize);
    }

    @Override
    protected void hookOnNext(LiveEvent event) {
        onEvent.accept(event);
        processed++;
        if (processed % batchSize == 0) {
            onBatch.accept(processed);
            request(batchSize);
        }
    }
}
