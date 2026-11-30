package com.example.banking.config;

import java.util.ArrayList;
import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class CorsConfig implements WebMvcConfigurer {

    private final String frontendUrl;
    private final String frontendUrls;

    public CorsConfig(
            @Value("${FRONTEND_URL:http://localhost:3000}") String frontendUrl,
            @Value("${FRONTEND_URLS:}") String frontendUrls) {
        this.frontendUrl = frontendUrl;
        this.frontendUrls = frontendUrls;
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        List<String> origins = new ArrayList<>();
        origins.add(frontendUrl.trim());
        for (String extra : frontendUrls.split(",")) {
            String origin = extra.trim();
            if (!origin.isEmpty() && !origins.contains(origin)) {
                origins.add(origin);
            }
        }
        if (!origins.contains("http://localhost:3000")) {
            origins.add("http://localhost:3000");
        }

        registry.addMapping("/api/**")
                .allowedOrigins(origins.toArray(new String[0]))
                .allowedMethods("GET", "POST", "PUT", "DELETE", "OPTIONS")
                .allowedHeaders("Authorization", "Content-Type", "Idempotency-Key")
                .allowCredentials(true)
                .maxAge(3600);
    }
}