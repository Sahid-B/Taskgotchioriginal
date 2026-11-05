FROM eclipse-temurin:21-jdk-alpine AS build
WORKDIR /app
COPY .mvn/ .mvn/
COPY mvnw pom.xml ./
RUN chmod +x mvnw && ./mvnw dependency:go-offline -B || true
COPY src/ src/
RUN ./mvnw clean package -DskipTests -B

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY --from=build /app/target/*.jar app.jar
ENV PORT=8080
ENV SPRING_PROFILES_ACTIVE=h2
ENV JWT_SECRET=taskgotchi_secret_key_super_segura_2026_pa
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
