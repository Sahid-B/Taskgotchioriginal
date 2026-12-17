package ec.edu.espe.pa.taskgotchi.aspect;

import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.aspectj.lang.annotation.Pointcut;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import reactor.core.publisher.Mono;
import reactor.core.publisher.Flux;

import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;

/**
 * Aspecto de rendimiento: envuelve (@Around) todos los métodos públicos de la capa
 * de servicio y mide su duración. Los que superan el umbral se registran como WARN;
 * el resto, en DEBUG. Las excepciones se registran y se vuelven a lanzar sin cambios,
 * para que GlobalExceptionHandler siga generando la respuesta HTTP.
 * Si el método devuelve un CompletableFuture o un Mono, el tiempo se mide cuando la
 * operación termina de verdad, no cuando el método retorna. Los Flux no se miden: pueden
 * ser infinitos (SSE) y su duración depende de lo rápido que lea el cliente.
 */
@Aspect
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class PerformanceAspect {

    private static final Logger log = LoggerFactory.getLogger(PerformanceAspect.class);

    private final long slowMethodMs;

    public PerformanceAspect(@Value("${taskgotchi.monitoring.slow-method-ms:500}") long slowMethodMs) {
        this.slowMethodMs = slowMethodMs;
    }

    @Pointcut("within(ec.edu.espe.pa.taskgotchi.service..*) && execution(public * *(..))")
    void serviceLayer() {
    }

    @Around("serviceLayer()")
    public Object measure(ProceedingJoinPoint joinPoint) throws Throwable {
        long start = System.nanoTime();
        String method = joinPoint.getSignature().getDeclaringType().getSimpleName() + "." + joinPoint.getSignature().getName();
        Object result;
        try {
            result = joinPoint.proceed();
        } catch (Throwable ex) {
            logFailure(method, ex);
            logElapsed(method, start, "ERROR", ex);
            throw ex;
        }
        return switch (result) {
            case CompletableFuture<?> future -> future.whenComplete((value, ex) -> {
                if (ex != null) {
                    logFailure(method, ex);
                }
                logElapsed(method, start, ex == null ? "OK" : "ERROR", ex);
            });
            case Mono<?> mono -> Mono.defer(() -> {
                long subscribedAt = System.nanoTime();
                return mono.doOnError(ex -> {
                    logFailure(method, ex);
                    logElapsed(method, subscribedAt, "ERROR", ex);
                }).doFinally(signal -> {
                    if (signal != reactor.core.publisher.SignalType.ON_ERROR) {
                        logElapsed(method, subscribedAt, signal == reactor.core.publisher.SignalType.CANCEL ? "CANCELLED" : "OK", null);
                    }
                });
            });
            case Flux<?> flux -> flux;
            case null, default -> {
                logElapsed(method, start, "OK", null);
                yield result;
            }
        };
    }

    private void logFailure(String method, Throwable ex) {
        Throwable cause = ex instanceof CompletionException && ex.getCause() != null ? ex.getCause() : ex;
        log.debug("{} lanzó {}", method, cause.getClass().getSimpleName());
    }

    private void logElapsed(String method, long start, String result, Throwable failure) {
        long elapsedMs = (System.nanoTime() - start) / 1_000_000;
        String thread = Thread.currentThread().getName();
        Throwable cause = failure instanceof CompletionException && failure.getCause() != null ? failure.getCause() : failure;
        String error = cause == null ? null : cause.getClass().getSimpleName();
        if (elapsedMs >= slowMethodMs) {
            log.warn("Método lento: {} thread={} elapsedMs={} result={} error={} thresholdMs={}",
                    method, thread, elapsedMs, result, error, slowMethodMs);
        } else if (log.isDebugEnabled()) {
            log.debug("Proceso principal: method={} thread={} elapsedMs={} result={} error={}",
                    method, thread, elapsedMs, result, error);
        }
    }
}
