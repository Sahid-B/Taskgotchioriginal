package ec.edu.espe.pa.taskgotchi.dto;

/** "credited" son las TaskCoins sumadas en esta llamada; 0 si la orden ya se había acreditado antes. */
public record PaymentCaptureResponse(int credited, int taskcoins) {}
