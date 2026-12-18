package ec.edu.espe.pa.taskgotchi.entity;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

import java.util.Arrays;
import java.util.Optional;

/** Catálogo de la tienda. Los precios están en TaskCoins y viven solo en el servidor. */
@Getter
@RequiredArgsConstructor
public enum ShopItem {
    STAR_SHIRT("Camiseta estelar", "Azul noche con una estrella dorada en el pecho.", ItemSlot.SHIRT, 80),
    EXPLORER_JACKET("Chaqueta de explorador", "Lista para cualquier expedición por el bosque.", ItemSlot.SHIRT, 150),
    DENIM_PANTS("Vaqueros", "Unos jeans clásicos con costuras claras.", ItemSlot.PANTS, 100),
    ADVENTURE_CAP("Gorra de aventurero", "Roja, con visera, para los días de sol.", ItemSlot.HAT, 120),
    DINO_COSTUME("Disfraz de dinosaurio", "Capucha con púas y cola incluida. ¡Rawr!", ItemSlot.COSTUME, 400);

    private final String displayName;
    private final String description;
    private final ItemSlot slot;
    private final int price;

    public static Optional<ShopItem> find(String id) {
        return Arrays.stream(values()).filter(item -> item.name().equals(id)).findFirst();
    }
}
