package ec.edu.espe.pa.taskgotchi.service.impl;

import ec.edu.espe.pa.taskgotchi.aspect.Auditable;
import ec.edu.espe.pa.taskgotchi.dto.CoinPackResponse;
import ec.edu.espe.pa.taskgotchi.dto.PaymentCaptureResponse;
import ec.edu.espe.pa.taskgotchi.dto.PaymentOrderResponse;
import ec.edu.espe.pa.taskgotchi.dto.ShopItemResponse;
import ec.edu.espe.pa.taskgotchi.dto.ShopStateResponse;
import ec.edu.espe.pa.taskgotchi.entity.CoinPack;
import ec.edu.espe.pa.taskgotchi.entity.ItemSlot;
import ec.edu.espe.pa.taskgotchi.entity.PaymentOrder;
import ec.edu.espe.pa.taskgotchi.entity.PaymentStatus;
import ec.edu.espe.pa.taskgotchi.entity.ShopItem;
import ec.edu.espe.pa.taskgotchi.entity.User;
import ec.edu.espe.pa.taskgotchi.entity.UserItem;
import ec.edu.espe.pa.taskgotchi.exception.BusinessRuleException;
import ec.edu.espe.pa.taskgotchi.exception.ResourceNotFoundException;
import ec.edu.espe.pa.taskgotchi.payment.PayPalCapture;
import ec.edu.espe.pa.taskgotchi.payment.PayPalClient;
import ec.edu.espe.pa.taskgotchi.payment.PayPalException;
import ec.edu.espe.pa.taskgotchi.repository.PaymentOrderRepository;
import ec.edu.espe.pa.taskgotchi.repository.UserItemRepository;
import ec.edu.espe.pa.taskgotchi.repository.UserRepository;
import ec.edu.espe.pa.taskgotchi.security.CurrentUserProvider;
import ec.edu.espe.pa.taskgotchi.service.ShopService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Tienda: compra de TaskCoins con PayPal y de ropa con TaskCoins.
 * <p>
 * Las llamadas a PayPal se hacen fuera de cualquier transacción, para no tener una conexión
 * a la base de datos abierta mientras se espera a PayPal. Las monedas se acreditan con una
 * actualización condicional: aunque se capture dos veces la misma orden, se suman una sola vez.
 */
@Service
public class ShopServiceImpl implements ShopService {

    private static final Logger log = LoggerFactory.getLogger(ShopServiceImpl.class);

    private final UserRepository userRepository;
    private final UserItemRepository userItemRepository;
    private final PaymentOrderRepository paymentOrderRepository;
    private final CurrentUserProvider currentUserProvider;
    private final PayPalClient paypal;
    private final TransactionTemplate transaction;

    public ShopServiceImpl(UserRepository userRepository, UserItemRepository userItemRepository,
                           PaymentOrderRepository paymentOrderRepository, CurrentUserProvider currentUserProvider,
                           PayPalClient paypal, PlatformTransactionManager transactionManager) {
        this.userRepository = userRepository;
        this.userItemRepository = userItemRepository;
        this.paymentOrderRepository = paymentOrderRepository;
        this.currentUserProvider = currentUserProvider;
        this.paypal = paypal;
        this.transaction = new TransactionTemplate(transactionManager);
    }

    @Override
    @Transactional(readOnly = true)
    public ShopStateResponse getShop() {
        return state(currentUserProvider.getCurrentUserId());
    }

    @Override
    public PaymentOrderResponse createPayment(String packId) {
        CoinPack pack = CoinPack.find(packId)
                .orElseThrow(() -> new ResourceNotFoundException("Paquete de TaskCoins no encontrado: " + packId));
        requirePaypal();
        Long userId = currentUserProvider.getCurrentUserId();
        String orderId = paypal.createOrder(pack, "taskgotchi-" + UUID.randomUUID());
        transaction.executeWithoutResult(status -> paymentOrderRepository.save(PaymentOrder.builder()
                .user(userRepository.getReferenceById(userId))
                .pack(pack)
                .amount(pack.getPrice())
                .currency(paypal.currency())
                .taskcoins(pack.getTaskcoins())
                .paypalOrderId(orderId)
                .build()));
        return new PaymentOrderResponse(orderId);
    }

    @Override
    @Auditable("TASKCOINS_PURCHASED")
    public PaymentCaptureResponse capturePayment(String paypalOrderId) {
        Long userId = currentUserProvider.getCurrentUserId();
        PaymentOrder order = paymentOrderRepository.findByPaypalOrderIdAndUserId(paypalOrderId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Orden de pago no encontrada"));
        if (order.getStatus() == PaymentStatus.COMPLETED) {
            return new PaymentCaptureResponse(0, balance(userId));
        }
        if (order.getStatus() == PaymentStatus.FAILED) {
            throw new BusinessRuleException("Esta orden de pago fue rechazada. Empieza una compra nueva.");
        }
        requirePaypal();

        PayPalCapture capture = capture(paypalOrderId, order.getId());

        if (!capture.completed()) {
            throw new BusinessRuleException("PayPal todavía no confirma el pago (estado "
                    + capture.orderStatus() + "). No se sumaron TaskCoins.");
        }
        boolean paidInFull = capture.amount() != null && capture.amount().compareTo(order.getAmount()) == 0
                && order.getCurrency().equals(capture.currency());
        if (!paidInFull) {
            log.error("Importe cobrado distinto al esperado en la orden {}: {} {} en vez de {} {}", paypalOrderId,
                    capture.amount(), capture.currency(), order.getAmount(), order.getCurrency());
            transaction.executeWithoutResult(status -> paymentOrderRepository.close(order.getId(), PaymentStatus.FAILED,
                    capture.captureId(), LocalDateTime.now()));
            throw new BusinessRuleException("El importe cobrado no coincide con el paquete. No se sumaron TaskCoins.");
        }

        Integer credited = transaction.execute(status -> {
            if (paymentOrderRepository.close(order.getId(), PaymentStatus.COMPLETED, capture.captureId(), LocalDateTime.now()) == 0) {
                return 0;
            }
            userRepository.addTaskcoins(userId, order.getTaskcoins());
            return order.getTaskcoins();
        });
        return new PaymentCaptureResponse(credited == null ? 0 : credited, balance(userId));
    }

    @Override
    @Transactional
    @Auditable("SHOP_ITEM_PURCHASED")
    public ShopStateResponse buyItem(String itemId) {
        ShopItem item = findItem(itemId);
        Long userId = currentUserProvider.getCurrentUserId();
        if (userItemRepository.existsByUserIdAndItem(userId, item)) {
            throw new BusinessRuleException("Ya tienes " + item.getDisplayName() + ".");
        }
        if (userRepository.spendTaskcoins(userId, item.getPrice()) == 0) {
            throw new BusinessRuleException("No tienes suficientes TaskCoins para " + item.getDisplayName() + ".");
        }
        userItemRepository.save(UserItem.builder().user(userRepository.getReferenceById(userId)).item(item).build());
        return state(userId);
    }

    @Override
    @Transactional
    public ShopStateResponse equipItem(String itemId, boolean equipped) {
        ShopItem item = findItem(itemId);
        Long userId = currentUserProvider.getCurrentUserId();
        UserItem owned = userItemRepository.findByUserIdAndItem(userId, item)
                .orElseThrow(() -> new BusinessRuleException("Primero compra " + item.getDisplayName() + "."));
        if (equipped) {
            // Una sola prenda por parte del cuerpo. El disfraz tapa la ropa, así que ponerse
            // otra prenda lo quita; si no, la prenda nueva no se vería.
            userItemRepository.findByUserIdAndEquippedTrue(userId).stream()
                    .filter(other -> other.getItem().getSlot() == item.getSlot()
                            || (item.getSlot() != ItemSlot.COSTUME && other.getItem().getSlot() == ItemSlot.COSTUME))
                    .forEach(other -> other.setEquipped(false));
        }
        owned.setEquipped(equipped);
        userItemRepository.flush();
        return state(userId);
    }

    /** Si un intento anterior ya cobró la orden (p. ej. se cortó la conexión), se lee el cobro existente. */
    private PayPalCapture capture(String paypalOrderId, Long orderId) {
        try {
            return paypal.captureOrder(paypalOrderId, "taskgotchi-capture-" + orderId);
        } catch (PayPalException ex) {
            if (!PayPalException.ORDER_ALREADY_CAPTURED.equals(ex.getIssue())) {
                throw ex;
            }
            return paypal.getOrder(paypalOrderId);
        }
    }

    private ShopStateResponse state(Long userId) {
        Map<ShopItem, UserItem> owned = userItemRepository.findByUserId(userId).stream()
                .collect(Collectors.toMap(UserItem::getItem, Function.identity()));
        return new ShopStateResponse(
                balance(userId),
                paypal.currency(),
                paypal.isConfigured() ? paypal.clientId() : null,
                Arrays.stream(CoinPack.values())
                        .map(pack -> new CoinPackResponse(pack.name(), pack.getPrice(), pack.getTaskcoins()))
                        .toList(),
                Arrays.stream(ShopItem.values())
                        .map(item -> new ShopItemResponse(item.name(), item.getDisplayName(), item.getDescription(),
                                item.getSlot(), item.getPrice(), owned.containsKey(item),
                                owned.containsKey(item) && owned.get(item).isEquipped()))
                        .toList());
    }

    private int balance(Long userId) {
        Integer coins = userRepository.findById(userId).map(User::getTaskcoins)
                .orElseThrow(() -> new ResourceNotFoundException("Usuario no encontrado"));
        return coins == null ? 0 : coins;
    }

    private static ShopItem findItem(String itemId) {
        return ShopItem.find(itemId).orElseThrow(() -> new ResourceNotFoundException("Artículo no encontrado: " + itemId));
    }

    private void requirePaypal() {
        if (!paypal.isConfigured()) {
            throw new BusinessRuleException("PayPal no está configurado: define PAYPAL_CLIENT_ID y PAYPAL_CLIENT_SECRET.");
        }
    }
}
