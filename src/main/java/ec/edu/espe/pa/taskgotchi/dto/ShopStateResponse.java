package ec.edu.espe.pa.taskgotchi.dto;

import java.util.List;

/** Todo lo que necesita la tienda. "paypalClientId" es null si PayPal no está configurado. */
public record ShopStateResponse(
        int taskcoins,
        String currency,
        String paypalClientId,
        List<CoinPackResponse> packs,
        List<ShopItemResponse> items
) {}
