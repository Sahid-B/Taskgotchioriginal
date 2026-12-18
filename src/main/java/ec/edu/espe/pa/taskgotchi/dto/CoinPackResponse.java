package ec.edu.espe.pa.taskgotchi.dto;

import java.math.BigDecimal;

public record CoinPackResponse(String id, BigDecimal price, int taskcoins) {}
