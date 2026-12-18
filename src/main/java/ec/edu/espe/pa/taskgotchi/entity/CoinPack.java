package ec.edu.espe.pa.taskgotchi.entity;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

import java.math.BigDecimal;
import java.util.Arrays;
import java.util.Optional;

/**
 * Paquetes de TaskCoins que se pagan con PayPal. El precio sale de aquí y nunca del
 * navegador, para que nadie pueda pagar 1 dólar por el paquete de 20.
 */
@Getter
@RequiredArgsConstructor
public enum CoinPack {
    PACK_80(new BigDecimal("1.00"), 80),
    PACK_400(new BigDecimal("5.00"), 400),
    PACK_800(new BigDecimal("10.00"), 800),
    PACK_1600(new BigDecimal("20.00"), 1600);

    private final BigDecimal price;
    private final int taskcoins;

    public static Optional<CoinPack> find(String id) {
        return Arrays.stream(values()).filter(pack -> pack.name().equals(id)).findFirst();
    }
}
