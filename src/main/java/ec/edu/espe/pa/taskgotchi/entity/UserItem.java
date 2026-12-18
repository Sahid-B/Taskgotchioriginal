package ec.edu.espe.pa.taskgotchi.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

/** Artículo de la tienda que un usuario ya compró. */
@Entity
@Table(name = "user_items", uniqueConstraints = {
        @UniqueConstraint(name = "uk_user_items_user_item", columnNames = {"user_id", "item_id"})
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UserItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(name = "item_id", nullable = false, length = 40)
    private ShopItem item;

    @Column(nullable = false)
    private boolean equipped;

    @Column(nullable = false)
    private LocalDateTime purchasedAt;

    @PrePersist
    public void prePersist() {
        if (purchasedAt == null) {
            purchasedAt = LocalDateTime.now();
        }
    }
}
