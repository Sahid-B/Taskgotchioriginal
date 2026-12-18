package ec.edu.espe.pa.taskgotchi.dto;

import ec.edu.espe.pa.taskgotchi.entity.ItemSlot;

public record ShopItemResponse(String id, String name, String description, ItemSlot slot, int price,
                               boolean owned, boolean equipped) {}
