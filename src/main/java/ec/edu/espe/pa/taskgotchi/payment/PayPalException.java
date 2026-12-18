package ec.edu.espe.pa.taskgotchi.payment;

import lombok.Getter;

/** Error devuelto por PayPal. "issue" es el código de PayPal, p. ej. INSTRUMENT_DECLINED. */
@Getter
public class PayPalException extends RuntimeException {

    public static final String INSTRUMENT_DECLINED = "INSTRUMENT_DECLINED";
    public static final String ORDER_ALREADY_CAPTURED = "ORDER_ALREADY_CAPTURED";

    private final int status;
    private final String issue;

    public PayPalException(int status, String issue, String message) {
        super(message);
        this.status = status;
        this.issue = issue;
    }
}
