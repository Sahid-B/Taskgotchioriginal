package ec.edu.espe.pa.taskgotchi.aspect;

import ec.edu.espe.pa.taskgotchi.reactive.LiveEvent;
import ec.edu.espe.pa.taskgotchi.reactive.LiveEventBus;
import ec.edu.espe.pa.taskgotchi.security.AuthenticatedUser;
import org.aspectj.lang.JoinPoint;
import org.aspectj.lang.annotation.AfterReturning;
import org.aspectj.lang.annotation.Aspect;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Publica en {@link LiveEventBus} cada método {@link Auditable} que termina bien, sin tocar
 * los servicios. Si hay una transacción abierta espera al commit: así nunca se anuncia
 * una recompensa que después se revierte.
 */
@Aspect
@Component
public class LiveEventAspect {

    private static final Logger log = LoggerFactory.getLogger(LiveEventAspect.class);

    private final LiveEventBus bus;

    public LiveEventAspect(LiveEventBus bus) {
        this.bus = bus;
    }

    @AfterReturning(pointcut = "@annotation(auditable)", returning = "result")
    public void publish(JoinPoint joinPoint, Auditable auditable, Object result) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof AuthenticatedUser user)) {
            return;
        }
        Map<String, Object> details = new LinkedHashMap<>(BusinessAuditAspect.ids(joinPoint));
        if (BusinessAuditAspect.summarize(result) instanceof Map<?, ?> summary) {
            summary.forEach((key, value) -> details.put("result." + key, value));
        }
        LiveEvent event = new LiveEvent(user.id(), auditable.value(), details);

        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    send(event);
                }
            });
        } else {
            send(event);
        }
    }

    /** Un fallo al notificar no debe convertir en error una operación que ya se guardó. */
    private void send(LiveEvent event) {
        try {
            bus.publish(event);
        } catch (RuntimeException ex) {
            log.warn("No se pudo publicar el evento en vivo {}", event.type(), ex);
        }
    }
}
