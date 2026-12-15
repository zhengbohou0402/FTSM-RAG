FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /src
COPY ftsm-java .
RUN --mount=type=cache,target=/root/.m2 mvn -B -q -DskipTests package
FROM eclipse-temurin:17-jre
WORKDIR /app
COPY --from=build /src/ftsm-*/target/ftsm-*-0.1.0.jar ./
ENV JAVA_TOOL_OPTIONS="-Xms48m -Xmx320m -XX:ActiveProcessorCount=2"
