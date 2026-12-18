package ec.edu.espe.pa.taskgotchi.service;

import ec.edu.espe.pa.taskgotchi.dto.PaymentCaptureResponse;
import ec.edu.espe.pa.taskgotchi.dto.PaymentOrderResponse;
import ec.edu.espe.pa.taskgotchi.dto.ShopStateResponse;

public interface ShopService {
    ShopStateResponse getShop();
    PaymentOrderResponse createPayment(String packId);
    PaymentCaptureResponse capturePayment(String paypalOrderId);
    ShopStateResponse buyItem(String itemId);
    ShopStateResponse equipItem(String itemId, boolean equipped);
}
