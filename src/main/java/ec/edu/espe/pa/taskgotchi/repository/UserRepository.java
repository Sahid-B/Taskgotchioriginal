package ec.edu.espe.pa.taskgotchi.repository;

import ec.edu.espe.pa.taskgotchi.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByUsername(String username);
    Optional<User> findByEmail(String email);
    boolean existsByUsername(String username);
    boolean existsByEmail(String email);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update User u set u.taskcoins = coalesce(u.taskcoins, 0) + :amount where u.id = :id")
    int addTaskcoins(@Param("id") Long id, @Param("amount") int amount);

    /** Descuenta solo si alcanza el saldo: la comprobación y el descuento son una única sentencia. */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update User u set u.taskcoins = u.taskcoins - :amount where u.id = :id and u.taskcoins >= :amount")
    int spendTaskcoins(@Param("id") Long id, @Param("amount") int amount);
}
