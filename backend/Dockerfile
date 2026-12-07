FROM maven:3.9-eclipse-temurin-21-alpine AS build
WORKDIR /build

COPY DtosCompartidos/pom.xml DtosCompartidos/pom.xml
COPY DtosCompartidos/src DtosCompartidos/src
RUN mvn -f DtosCompartidos/pom.xml install -DskipTests

COPY backend/pom.xml backend/pom.xml
RUN mvn -f backend/pom.xml dependency:go-offline
COPY backend/src backend/src
RUN mvn -f backend/pom.xml package -DskipTests

FROM eclipse-temurin:21-jre-alpine
VOLUME /tmp
COPY --from=build /build/backend/target/*.jar app.jar
COPY docker/certs /tmp/custom-certs
RUN for cert in /tmp/custom-certs/*.crt; do \
      if [ -f "$cert" ]; then \
        keytool -importcert -noprompt -trustcacerts -alias "$(basename "$cert" .crt)" -file "$cert" -keystore "$JAVA_HOME/lib/security/cacerts" -storepass changeit; \
      fi; \
    done && rm -rf /tmp/custom-certs
EXPOSE 9003
ENTRYPOINT ["java", "-jar", "/app.jar"]
