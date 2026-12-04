FROM maven:3.9-eclipse-temurin-21-alpine AS build
WORKDIR /app
COPY backend/pom.xml .
RUN mvn -B dependency:go-offline
COPY backend/src ./src
RUN mvn -B package -DskipTests

FROM eclipse-temurin:21-jre-alpine
VOLUME /tmp
COPY --from=build /app/target/*.jar app.jar
COPY docker/certs /tmp/custom-certs
RUN for cert in /tmp/custom-certs/*.crt; do \
      if [ -f "$cert" ]; then \
        keytool -importcert -noprompt -trustcacerts -alias "$(basename "$cert" .crt)" -file "$cert" -keystore "$JAVA_HOME/lib/security/cacerts" -storepass changeit; \
      fi; \
    done && rm -rf /tmp/custom-certs
EXPOSE 9003
ENTRYPOINT ["java", "-jar", "/app.jar"]
