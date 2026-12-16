package ec.edu.espe.pa.taskgotchi.reactive;

import ec.edu.espe.pa.taskgotchi.dto.TaskItemResponse;
import ec.edu.espe.pa.taskgotchi.entity.TaskDifficulty;
import ec.edu.espe.pa.taskgotchi.entity.TaskPriority;
import ec.edu.espe.pa.taskgotchi.entity.TaskStatus;
import io.r2dbc.spi.Readable;
import org.springframework.r2dbc.core.DatabaseClient;
import org.springframework.stereotype.Repository;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

import java.time.LocalDateTime;
import java.util.Map;

/**
 * Consultas de misiones con R2DBC. Solo lectura: las escrituras siguen en la capa JPA, que
 * aplica las reglas de negocio. Toda consulta filtra por usuario.
 */
@Repository
public class ReactiveTaskRepository {

    // CAST: en H2 Hibernate crea estas columnas como ENUM nativo, que el driver no lee como texto.
    private static final String SELECT = """
            SELECT id, code, title, CAST(status AS VARCHAR(20)) AS status,
                   CAST(priority AS VARCHAR(20)) AS priority, CAST(difficulty AS VARCHAR(20)) AS difficulty,
                   due_date, xp_reward, coin_reward
              FROM tasks
             WHERE user_id = :userId
            """;

    private final DatabaseClient db;

    public ReactiveTaskRepository(DatabaseClient db) {
        this.db = db;
    }

    public Flux<TaskItemResponse> findByUserId(Long userId) {
        return db.sql(SELECT + " ORDER BY id").bind("userId", userId).map(ReactiveTaskRepository::toTask).all();
    }

    public Mono<TaskItemResponse> findByIdAndUserId(Long id, Long userId) {
        return db.sql(SELECT + " AND id = :id").bind("userId", userId).bind("id", id)
                .map(ReactiveTaskRepository::toTask).one();
    }

    public Mono<Map<TaskStatus, Long>> countByStatus(Long userId) {
        return db.sql("""
                        SELECT CAST(status AS VARCHAR(20)) AS status, COUNT(*) AS total
                          FROM tasks WHERE user_id = :userId GROUP BY status
                        """)
                .bind("userId", userId)
                .map(row -> Map.entry(TaskStatus.valueOf(row.get("status", String.class)), row.get("total", Long.class)))
                .all()
                .collectMap(Map.Entry::getKey, Map.Entry::getValue);
    }

    private static TaskItemResponse toTask(Readable row) {
        return new TaskItemResponse(
                row.get("id", Long.class),
                row.get("code", String.class),
                row.get("title", String.class),
                TaskStatus.valueOf(row.get("status", String.class)),
                TaskPriority.valueOf(row.get("priority", String.class)),
                TaskDifficulty.valueOf(row.get("difficulty", String.class)),
                row.get("due_date", LocalDateTime.class),
                row.get("xp_reward", Integer.class),
                row.get("coin_reward", Integer.class));
    }
}
