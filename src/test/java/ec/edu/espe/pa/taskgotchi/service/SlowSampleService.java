package ec.edu.espe.pa.taskgotchi.service;

import reactor.core.publisher.Mono;
import reactor.core.publisher.Flux;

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

    public String failure() {
        throw new IllegalStateException("fallo controlado");
    }

    public CompletableFuture<String> failedFuture() {
        return CompletableFuture.failedFuture(new IllegalStateException("fallo controlado"));
    }

    public Mono<String> failedMono() {
        return Mono.error(new IllegalStateException("fallo controlado"));
    }

    public Flux<String> events() {
        return Flux.never();
    }
}
