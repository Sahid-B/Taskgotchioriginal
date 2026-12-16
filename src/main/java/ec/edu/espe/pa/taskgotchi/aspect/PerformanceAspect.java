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
            logElapsed(method, start);
            throw ex;
        }
        return switch (result) {
            case CompletableFuture<?> future -> future.whenComplete((value, ex) -> {
                if (ex != null) {
                    logFailure(method, ex);
                }
                logElapsed(method, start);
            });
            case Mono<?> mono -> Mono.defer(() -> {
                long subscribedAt = System.nanoTime();
                return mono.doOnError(ex -> logFailure(method, ex)).doFinally(signal -> logElapsed(method, subscribedAt));
            });
            case null, default -> {
                logElapsed(method, start);
                yield result;
            }
        };
    }

    private void logFailure(String method, Throwable ex) {
        Throwable cause = ex instanceof CompletionException && ex.getCause() != null ? ex.getCause() : ex;
        log.debug("{} lanzó {}", method, cause.getClass().getSimpleName());
    }

    private void logElapsed(String method, long start) {
        long elapsedMs = (System.nanoTime() - start) / 1_000_000;
        if (elapsedMs >= slowMethodMs) {
            log.warn("Método lento: {} tardó {} ms (umbral {} ms)", method, elapsedMs, slowMethodMs);
        } else if (log.isDebugEnabled()) {
            log.debug("{} tardó {} ms", method, elapsedMs);
        }
    }
}
