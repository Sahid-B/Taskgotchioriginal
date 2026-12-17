package ec.edu.espe.pa.taskgotchi.reactive;

import io.r2dbc.pool.ConnectionPool;
import io.r2dbc.pool.ConnectionPoolConfiguration;
import io.r2dbc.spi.ConnectionFactories;
import io.r2dbc.spi.ConnectionFactoryOptions;
import jakarta.annotation.PreDestroy;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.r2dbc.core.DatabaseClient;

/**
 * Acceso no bloqueante (R2DBC) a la misma base de datos que usa JPA.
 * <p>
 * El ConnectionPool no se publica como bean a propósito: si Spring Boot encuentra un
 * ConnectionFactory, deja de crear el DataSource y JPA no arranca. Por lo mismo se usa
 * spring-r2dbc directamente y no spring-boot-starter-data-r2dbc.
 */
@Configuration
public class R2dbcConfig {

    private final ConnectionPool pool;

    public R2dbcConfig(@Value("${taskgotchi.reactive.r2dbc-url}") String url,
                       @Value("${spring.datasource.username}") String username,
                       @Value("${spring.datasource.password:}") String password,
                       @Value("${taskgotchi.reactive.r2dbc-pool-size:5}") int poolSize) {
        ConnectionFactoryOptions options = ConnectionFactoryOptions.parse(url).mutate()
                .option(ConnectionFactoryOptions.USER, username)
                .option(ConnectionFactoryOptions.PASSWORD, password)
                .build();
        // initialSize 0: se conecta con la primera consulta, no al arrancar.
        this.pool = new ConnectionPool(ConnectionPoolConfiguration.builder(ConnectionFactories.get(options))
                .initialSize(0).maxSize(poolSize).build());
    }

    @Bean
    public DatabaseClient databaseClient() {
        return DatabaseClient.create(pool);
    }

    @PreDestroy
    void close() {
        pool.dispose();
    }
}
