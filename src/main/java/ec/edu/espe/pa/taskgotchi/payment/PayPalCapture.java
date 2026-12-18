package ec.edu.espe.pa.taskgotchi.payment;

import java.math.BigDecimal;

/** Lo que importa de una orden capturada: estado, ID del cobro e importe realmente cobrado. */
public record PayPalCapture(String orderStatus, String captureId, String captureStatus, BigDecimal amount, String currency) {

    public boolean completed() {
        return "COMPLETED".equals(orderStatus) && "COMPLETED".equals(captureStatus);
    }
}
