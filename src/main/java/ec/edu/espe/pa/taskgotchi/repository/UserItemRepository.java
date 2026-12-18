package ec.edu.espe.pa.taskgotchi.repository;

import ec.edu.espe.pa.taskgotchi.entity.ShopItem;
import ec.edu.espe.pa.taskgotchi.entity.UserItem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface UserItemRepository extends JpaRepository<UserItem, Long> {
    List<UserItem> findByUserId(Long userId);
    List<UserItem> findByUserIdAndEquippedTrue(Long userId);
    Optional<UserItem> findByUserIdAndItem(Long userId, ShopItem item);
    boolean existsByUserIdAndItem(Long userId, ShopItem item);
}
