package ec.edu.espe.pa.taskgotchi.service;

import reactor.core.publisher.Mono;

import java.time.Duration;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

/** Servicio de muestra para PerformanceAspectTest: retorna al instante, pero termina 100 ms después. */
public class SlowSampleService {

    public CompletableFuture<String> future() {
        return CompletableFuture.supplyAsync(() -> "ok", CompletableFuture.delayedExecutor(100, TimeUnit.MILLISECONDS));
    }

    public Mono<String> mono() {
        return Mono.delay(Duration.ofMillis(100)).thenReturn("ok");
    }

    public String nothing() {
        return null;
    }
}
