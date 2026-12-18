package ec.edu.espe.pa.taskgotchi.controller;

import ec.edu.espe.pa.taskgotchi.dto.CreatePaymentRequest;
import ec.edu.espe.pa.taskgotchi.dto.PaymentCaptureResponse;
import ec.edu.espe.pa.taskgotchi.dto.PaymentOrderResponse;
import ec.edu.espe.pa.taskgotchi.dto.ShopStateResponse;
import ec.edu.espe.pa.taskgotchi.service.ShopService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/shop")
@RequiredArgsConstructor
@Tag(name = "Tienda", description = "TaskCoins con PayPal (sandbox) y ropa para el personaje")
public class ShopController {

    private final ShopService shopService;

    @GetMapping
    @Operation(summary = "Estado de la tienda", description = "Saldo de TaskCoins, paquetes, artículos y Client ID de PayPal.")
    public ResponseEntity<ShopStateResponse> getShop() {
        return ResponseEntity.ok(shopService.getShop());
    }

    @PostMapping("/payments")
    @Operation(summary = "Crear pago con PayPal", description = "Crea la orden en PayPal con el precio del paquete elegido.")
    public ResponseEntity<PaymentOrderResponse> createPayment(@Valid @RequestBody CreatePaymentRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(shopService.createPayment(request.packId()));
    }

    @PostMapping("/payments/{orderId}/capture")
    @Operation(summary = "Cobrar pago de PayPal", description = "Cobra la orden aprobada y suma las TaskCoins una sola vez.")
    public ResponseEntity<PaymentCaptureResponse> capturePayment(@PathVariable String orderId) {
        return ResponseEntity.ok(shopService.capturePayment(orderId));
    }

    @PostMapping("/items/{itemId}/purchase")
    @Operation(summary = "Comprar artículo", description = "Descuenta las TaskCoins y añade el artículo al armario.")
    public ResponseEntity<ShopStateResponse> buyItem(@PathVariable String itemId) {
        return ResponseEntity.ok(shopService.buyItem(itemId));
    }

    @PutMapping("/items/{itemId}/equip")
    @Operation(summary = "Ponerse un artículo", description = "Quita la prenda que ocupaba la misma parte del cuerpo.")
    public ResponseEntity<ShopStateResponse> equip(@PathVariable String itemId) {
        return ResponseEntity.ok(shopService.equipItem(itemId, true));
    }

    @DeleteMapping("/items/{itemId}/equip")
    @Operation(summary = "Quitarse un artículo")
    public ResponseEntity<ShopStateResponse> unequip(@PathVariable String itemId) {
        return ResponseEntity.ok(shopService.equipItem(itemId, false));
    }
}
