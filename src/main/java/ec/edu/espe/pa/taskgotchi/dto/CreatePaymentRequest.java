package ec.edu.espe.pa.taskgotchi.dto;

import jakarta.validation.constraints.NotBlank;

public record CreatePaymentRequest(@NotBlank(message = "Elige un paquete de TaskCoins") String packId) {}
