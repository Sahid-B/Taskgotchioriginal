package ec.edu.espe.pa.taskgotchi.aspect;

import ec.edu.espe.pa.taskgotchi.service.SlowSampleService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.aop.aspectj.annotation.AspectJProxyFactory;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

import java.time.Duration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.awaitility.Awaitility.await;

@ExtendWith(OutputCaptureExtension.class)
class PerformanceAspectTest {

    private static SlowSampleService proxied() {
        return proxied(50);
    }

    private static SlowSampleService proxied(long threshold) {
        AspectJProxyFactory factory = new AspectJProxyFactory(new SlowSampleService());
        factory.addAspect(new PerformanceAspect(threshold));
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

    @Test
    void preservesSynchronousFailureAndItsStructuredLog(CapturedOutput output) {
        assertThatThrownBy(() -> proxied(0).failure()).isInstanceOf(IllegalStateException.class)
                .hasMessage("fallo controlado");
        assertThat(output).contains("SlowSampleService.failure", "thread=", "elapsedMs=",
                "result=ERROR", "error=IllegalStateException");
    }

    @Test
    void preservesFutureFailureAndItsStructuredLog(CapturedOutput output) {
        assertThatThrownBy(() -> proxied(0).failedFuture().join())
                .hasCauseInstanceOf(IllegalStateException.class);
        assertThat(output).contains("SlowSampleService.failedFuture", "thread=", "result=ERROR",
                "error=IllegalStateException");
    }

    @Test
    void preservesMonoFailureAndItsStructuredLog(CapturedOutput output) {
        assertThatThrownBy(() -> proxied(0).failedMono().block())
                .isInstanceOf(IllegalStateException.class).hasMessage("fallo controlado");
        assertThat(output).contains("SlowSampleService.failedMono", "thread=", "result=ERROR",
                "error=IllegalStateException");
    }

    @Test
    void doesNotReportAnUnsubscribedFluxAsCompleted(CapturedOutput output) {
        assertThat(proxied(0).events()).isNotNull();
        assertThat(output).doesNotContain("SlowSampleService.events");
    }
}
