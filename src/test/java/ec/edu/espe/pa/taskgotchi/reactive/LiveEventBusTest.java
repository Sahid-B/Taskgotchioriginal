package ec.edu.espe.pa.taskgotchi.reactive;

import org.junit.jupiter.api.Test;
import reactor.core.publisher.Flux;
import reactor.test.StepVerifier;
import reactor.test.publisher.TestPublisher;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class LiveEventBusTest {

    private final LiveEventBus bus = new LiveEventBus();

    private static LiveEvent event(long userId, String type) {
        return new LiveEvent(userId, type, Map.of());
    }

    @Test
    void eachStudentOnlyReceivesTheirOwnEvents() {
        StepVerifier.create(bus.eventsOf(1L).map(LiveEvent::type))
                .then(() -> {
                    bus.publish(event(2L, "AJENO"));
                    bus.publish(event(1L, "PROPIO"));
                    bus.close();
                })
                .expectNext("PROPIO")
                .verifyComplete();
    }

    @Test
    void slowSubscriberLosesOldestEventsWithoutBlockingThePublisher() {
        int extra = 6;
        // Demanda inicial 0: el suscriptor todavía no puede recibir nada.
        StepVerifier.create(bus.eventsOf(1L).map(LiveEvent::type), 0)
                .then(() -> {
                    for (int i = 0; i < LiveEventBus.BUFFER_SIZE + extra; i++) {
                        bus.publish(event(1L, "E" + i));
                    }
                })
                .thenRequest(1)
                .expectNext("E" + extra)
                .thenCancel()
                .verify();
    }

    @Test
    void publishingWithoutSubscribersDoesNotFail() {
        bus.publish(event(1L, "NADIE"));
    }

    @Test
    void subscriberRequestsTheNextBatchOnlyAfterProcessingThePreviousOne() {
        TestPublisher<LiveEvent> publisher = TestPublisher.create();
        List<Long> requests = new ArrayList<>();
        List<String> received = new ArrayList<>();
        List<Integer> batches = new ArrayList<>();
        Flux.from(publisher).doOnRequest(requests::add)
                .subscribe(new LiveEventSubscriber(2, e -> received.add(e.type()), batches::add));

        assertThat(requests).containsExactly(2L);
        publisher.next(event(1L, "A"));
        assertThat(requests).containsExactly(2L);
        publisher.next(event(1L, "B"));

        assertThat(requests).containsExactly(2L, 2L);
        assertThat(received).containsExactly("A", "B");
        assertThat(batches).containsExactly(2);
    }
}
