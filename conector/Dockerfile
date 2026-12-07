FROM maven:3.9-eclipse-temurin-21-alpine AS build
WORKDIR /build

COPY DtosCompartidos/pom.xml DtosCompartidos/pom.xml
COPY DtosCompartidos/src DtosCompartidos/src
RUN mvn -f DtosCompartidos/pom.xml install -DskipTests

COPY conector/pom.xml conector/pom.xml
RUN mvn -f conector/pom.xml dependency:go-offline
COPY conector/src conector/src
RUN mvn -f conector/pom.xml package -DskipTests

FROM eclipse-temurin:21-jre-alpine
VOLUME /tmp
COPY --from=build /build/conector/target/*.jar app.jar
EXPOSE 9002
ENTRYPOINT ["java", "-jar", "/app.jar"]
