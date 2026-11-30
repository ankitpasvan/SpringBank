# Multi-stage build: Render (or any Docker host) can build from a clean clone.
# The repo has no .mvn wrapper directory, so the Maven image is used
# instead of ./mvnw, which would fail without its wrapper jar.
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml ./
COPY src ./src
RUN mvn -q clean package -DskipTests

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /app/target/banking-system-0.0.1-SNAPSHOT.jar app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]