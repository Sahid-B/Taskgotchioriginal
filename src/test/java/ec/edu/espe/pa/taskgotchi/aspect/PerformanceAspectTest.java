package ec.edu.espe.pa.taskgotchi.aspect;

import ec.edu.espe.pa.taskgotchi.service.SlowSampleService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.aop.aspectj.annotation.AspectJProxyFactory;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

import java.time.Duration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

@ExtendWith(OutputCaptureExtension.class)
class PerformanceAspectTest {

    private static SlowSampleService proxied() {
        AspectJProxyFactory factory = new AspectJProxyFactory(new SlowSampleService());
        factory.addAspect(new PerformanceAspect(50));
        return factory.getProxy();
    }

    @Test
    void measuresFutureUntilItCompletes(CapturedOutput output) {
        assertThat(proxied().future().join()).isEqualTo("ok");
        assertThat(output).contains("Método lento: SlowSampleService.future");
    }

    @Test
    void measuresMonoUntilItTerminates(CapturedOutput output) {
        assertThat(proxied().mono().block()).isEqualTo("ok");
        // El registro se escribe en otro hilo, justo después de entregar el resultado.
        await().atMost(Duration.ofSeconds(2)).untilAsserted(() ->
                assertThat(output).contains("Método lento: SlowSampleService.mono"));
    }

    @Test
    void acceptsMethodsThatReturnNull() {
        assertThat(proxied().nothing()).isNull();
    }
}
