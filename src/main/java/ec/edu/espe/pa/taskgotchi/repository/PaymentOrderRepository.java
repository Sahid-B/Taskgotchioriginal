package ec.edu.espe.pa.taskgotchi.repository;

import ec.edu.espe.pa.taskgotchi.entity.PaymentOrder;
import ec.edu.espe.pa.taskgotchi.entity.PaymentStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Optional;

public interface PaymentOrderRepository extends JpaRepository<PaymentOrder, Long> {
    Optional<PaymentOrder> findByPaypalOrderIdAndUserId(String paypalOrderId, Long userId);

    /** Pasa a un estado final solo si la orden seguía abierta: devuelve 1 una sola vez por orden. */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            update PaymentOrder o
               set o.status = :status, o.paypalCaptureId = :captureId, o.completedAt = :now
             where o.id = :id and o.status = ec.edu.espe.pa.taskgotchi.entity.PaymentStatus.CREATED
            """)
    int close(@Param("id") Long id, @Param("status") PaymentStatus status,
              @Param("captureId") String captureId, @Param("now") LocalDateTime now);
}
