package com.studylens;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class StudyLensApplication {

    public static void main(String[] args) {
        SpringApplication.run(StudyLensApplication.class, args);
    }
}
